import { promises as fs } from 'fs'
import type { DatabaseSync } from 'node:sqlite'
import { getRegisteredFolderIds } from './database'
import type { ScanItem, ScanResult } from '../types'

const FOLDER_PATTERN = /^b(\d+)$/i

export async function scanItemDirectory(
  itemDirectoryPath: string,
  db: DatabaseSync
): Promise<ScanResult> {
  const entries = await fs.readdir(itemDirectoryPath, { withFileTypes: true })
  const registeredIds = getRegisteredFolderIds(db)

  const items: ScanItem[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const match = FOLDER_PATTERN.exec(entry.name)
    if (!match) continue
    const boothItemId = Number(match[1])
    if (!Number.isFinite(boothItemId)) continue

    items.push({
      folderName: entry.name,
      boothItemId,
      status: registeredIds.has(entry.name) ? 'registered' : 'unregistered',
    })
  }

  items.sort((a, b) => a.boothItemId - b.boothItemId)

  return {
    items,
    totalFolders: items.length,
    unregisteredCount: items.filter((item) => item.status === 'unregistered').length,
  }
}
