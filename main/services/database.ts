import { DatabaseSync } from 'node:sqlite'
import type { BoothItemResponse } from './boothApi'

const UNCATEGORIZED_ID = 0
const UNCATEGORIZED_NAME = '未分類'

function nowIso(): string {
  return new Date().toISOString().replace(/\.\d+Z$/, 'Z')
}

export function openDatabase(dbPath: string): DatabaseSync {
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA foreign_keys = ON;')
  return db
}

export function closeDatabase(db: DatabaseSync): void {
  db.close()
}

export function getRegisteredFolderIds(db: DatabaseSync): Set<string> {
  const rows = db.prepare('SELECT id FROM registered_items').all() as Array<{ id: string }>
  return new Set(rows.map((row) => row.id))
}

function findOrCreateParentCategory(db: DatabaseSync, name: string): number {
  const existing = db
    .prepare('SELECT id FROM parent_categories WHERE name = ?')
    .get(name) as { id: number } | undefined
  if (existing) {
    return existing.id
  }
  const result = db.prepare('INSERT INTO parent_categories (name) VALUES (?)').run(name)
  return Number(result.lastInsertRowid)
}

function upsertSubCategory(
  db: DatabaseSync,
  id: number,
  name: string,
  parentCategoryId: number
): void {
  db.prepare(
    `INSERT INTO sub_categories (id, name, parent_category_id)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, parent_category_id = excluded.parent_category_id`
  ).run(id, name, parentCategoryId)
}

function upsertShop(db: DatabaseSync, subdomain: string, name: string, thumbnailUrl: string | null): void {
  db.prepare(
    `INSERT INTO shops (subdomain, name, thumbnail_url)
     VALUES (?, ?, ?)
     ON CONFLICT(subdomain) DO UPDATE SET name = excluded.name, thumbnail_url = excluded.thumbnail_url`
  ).run(subdomain, name, thumbnailUrl)
}

function upsertBoothItemRow(
  db: DatabaseSync,
  item: BoothItemResponse,
  subCategoryId: number,
  thumbnailUrl: string | null,
  updatedAt: string
): void {
  db.prepare(
    `INSERT INTO booth_items
       (id, name, shop_subdomain, thumbnail_url, sub_category, description, adult, published_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       shop_subdomain = excluded.shop_subdomain,
       thumbnail_url = excluded.thumbnail_url,
       sub_category = excluded.sub_category,
       description = excluded.description,
       adult = excluded.adult,
       published_at = excluded.published_at,
       updated_at = excluded.updated_at`
  ).run(
    item.id,
    item.name,
    item.shop.subdomain,
    thumbnailUrl,
    subCategoryId,
    item.description ?? null,
    item.is_adult ? 1 : 0,
    item.published_at,
    updatedAt
  )
}

function replaceTags(db: DatabaseSync, boothItemId: number, tags: BoothItemResponse['tags']): void {
  db.prepare('DELETE FROM booth_item_tag_relations WHERE booth_item_id = ?').run(boothItemId)
  const insertTag = db.prepare('INSERT OR IGNORE INTO booth_tags (name) VALUES (?)')
  const insertRelation = db.prepare(
    'INSERT OR IGNORE INTO booth_item_tag_relations (booth_item_id, tag) VALUES (?, ?)'
  )
  for (const tag of tags) {
    if (!tag?.name) continue
    insertTag.run(tag.name)
    insertRelation.run(boothItemId, tag.name)
  }
}

function replaceVariations(
  db: DatabaseSync,
  boothItemId: number,
  variations: BoothItemResponse['variations']
): void {
  db.prepare('DELETE FROM booth_item_variations WHERE booth_item_id = ?').run(boothItemId)
  const insertVariation = db.prepare(
    'INSERT INTO booth_item_variations (id, booth_item_id, variation_name, order_id) VALUES (?, ?, ?, ?)'
  )
  variations.forEach((variation, index) => {
    insertVariation.run(variation.id, boothItemId, variation.name ?? null, index)
  })
}

function upsertUpdateHistory(db: DatabaseSync, boothItemId: number, updatedAt: string): void {
  db.prepare(
    `INSERT INTO booth_item_update_history (booth_item_id, last_updated_at)
     VALUES (?, ?)
     ON CONFLICT(booth_item_id) DO UPDATE SET last_updated_at = excluded.last_updated_at`
  ).run(boothItemId, updatedAt)
}

function insertRegisteredItem(
  db: DatabaseSync,
  folderName: string,
  boothItemId: number,
  timestamp: string
): void {
  db.prepare(
    `INSERT OR IGNORE INTO registered_items (id, booth_item_id, created_at, updated_at)
     VALUES (?, ?, ?, ?)`
  ).run(folderName, boothItemId, timestamp, timestamp)
}

export function importBoothItem(db: DatabaseSync, folderName: string, item: BoothItemResponse): void {
  const timestamp = nowIso()
  const parentName = item.category?.parent?.name ?? UNCATEGORIZED_NAME
  const subCategoryId = item.category?.id ?? UNCATEGORIZED_ID
  const subCategoryName = item.category?.name ?? UNCATEGORIZED_NAME
  const thumbnailUrl = item.images?.[0]?.original ?? null

  db.exec('BEGIN');
  try {
    const parentCategoryId = findOrCreateParentCategory(db, parentName)
    upsertSubCategory(db, subCategoryId, subCategoryName, parentCategoryId)
    upsertShop(db, item.shop.subdomain, item.shop.name, item.shop.thumbnail_url ?? null)
    upsertBoothItemRow(db, item, subCategoryId, thumbnailUrl, timestamp)
    replaceTags(db, item.id, item.tags ?? [])
    replaceVariations(db, item.id, item.variations ?? [])
    upsertUpdateHistory(db, item.id, timestamp)
    insertRegisteredItem(db, folderName, item.id, timestamp)
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error
  }
}
