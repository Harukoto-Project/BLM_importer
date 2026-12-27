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

export type UpdaterPhase =
  | 'idle'
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'devBuild'
  | 'downloading'
  | 'verifying'
  | 'launching'
  | 'error'

export interface UpdaterState {
  phase: UpdaterPhase
  build: {
    version: string
    commit: string
    committedAt: string
    tag: string
    isDev: boolean
  }
  latest: {
    version: string | null
    commit: string | null
    tag: string
    name: string
    notes: string
    url: string
    publishedAt: string | null
  } | null
  progress: { received: number; total: number } | null
  error: string | null
  canInstall: boolean
  available: boolean
}
