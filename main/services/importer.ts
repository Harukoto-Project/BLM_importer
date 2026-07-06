import { closeDatabase, importBoothItem, openDatabase } from './database'
import { fetchBoothItem, sleep } from './boothApi'
import type { ImportProgressEvent, ImportSummary } from '../types'

const REQUEST_INTERVAL_MS = 800

export interface RunImportOptions {
  dbPath: string
  folderNames: string[]
  onProgress: (event: ImportProgressEvent) => void
  isCancelled: () => boolean
}

export async function runImport(options: RunImportOptions): Promise<ImportSummary> {
  const { dbPath, folderNames, onProgress, isCancelled } = options
  const db = openDatabase(dbPath)
  const total = folderNames.length
  const summary: ImportSummary = { succeeded: 0, failed: 0, skipped: 0 }

  try {
    for (let index = 0; index < folderNames.length; index += 1) {
      const folderName = folderNames[index]

      if (isCancelled()) {
        summary.skipped += total - index
        break
      }

      const match = /^b(\d+)$/i.exec(folderName)
      if (!match) {
        summary.failed += 1
        onProgress({
          folderName,
          status: 'error',
          message: 'フォルダ名から商品IDを解析できませんでした',
          index,
          total,
        })
        continue
      }
      const boothItemId = Number(match[1])

      onProgress({ folderName, status: 'fetching', index, total })

      try {
        const item = await fetchBoothItem(boothItemId)
        importBoothItem(db, folderName, item)
        summary.succeeded += 1
        onProgress({
          folderName,
          status: 'success',
          message: item.name,
          index,
          total,
        })
      } catch (error) {
        summary.failed += 1
        onProgress({
          folderName,
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
          index,
          total,
        })
      }

      if (index < folderNames.length - 1) {
        await sleep(REQUEST_INTERVAL_MS)
      }
    }
  } finally {
    closeDatabase(db)
  }

  return summary
}
