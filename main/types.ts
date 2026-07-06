export interface AppConfig {
  dbPath: string | null
  itemDirectoryPath: string | null
}

export type ImportItemStatus =
  | 'unregistered'
  | 'registered'
  | 'pending'
  | 'fetching'
  | 'success'
  | 'error'

export interface ScanItem {
  folderName: string
  boothItemId: number
  status: ImportItemStatus
  message?: string
}

export interface ScanResult {
  items: ScanItem[]
  totalFolders: number
  unregisteredCount: number
}

export interface ImportProgressEvent {
  folderName: string
  status: ImportItemStatus
  message?: string
  index: number
  total: number
}

export interface ImportSummary {
  succeeded: number
  failed: number
  skipped: number
}

export interface LogEvent {
  level: 'info' | 'warn' | 'error'
  message: string
  timestamp: string
}
