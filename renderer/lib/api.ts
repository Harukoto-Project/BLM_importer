import { IpcChannels } from './ipcChannels'
import type { AppConfig, ImportProgressEvent, ImportSummary, ScanResult } from './types'

function ipc() {
  if (typeof window === 'undefined' || !window.ipc) {
    throw new Error('ipc bridge is not available')
  }
  return window.ipc
}

export const api = {
  getConfig(): Promise<AppConfig> {
    return ipc().invoke<AppConfig>(IpcChannels.configGet)
  },
  saveConfig(config: AppConfig): Promise<{ ok: boolean }> {
    return ipc().invoke<{ ok: boolean }>(IpcChannels.configSave, config)
  },
  getDefaultDbPath(): Promise<{ path: string; exists: boolean }> {
    return ipc().invoke<{ path: string; exists: boolean }>(IpcChannels.configDefaultDbPath)
  },
  pathExists(targetPath: string): Promise<boolean> {
    return ipc().invoke<boolean>(IpcChannels.configPathExists, targetPath)
  },
  pickDbFile(): Promise<string | null> {
    return ipc().invoke<string | null>(IpcChannels.configPickDbFile)
  },
  pickItemDirectory(): Promise<string | null> {
    return ipc().invoke<string | null>(IpcChannels.configPickItemDirectory)
  },
  scan(dbPath: string, itemDirectoryPath: string): Promise<ScanResult> {
    return ipc().invoke<ScanResult>(IpcChannels.scanRun, { dbPath, itemDirectoryPath })
  },
  startImport(dbPath: string, folderNames: string[]): Promise<ImportSummary> {
    return ipc().invoke<ImportSummary>(IpcChannels.importStart, { dbPath, folderNames })
  },
  cancelImport(): Promise<{ ok: boolean }> {
    return ipc().invoke<{ ok: boolean }>(IpcChannels.importCancel)
  },
  onImportProgress(callback: (event: ImportProgressEvent) => void): () => void {
    return ipc().on<ImportProgressEvent>(IpcChannels.importProgress, callback)
  },
  minimizeWindow(): Promise<void> {
    return ipc().invoke<void>(IpcChannels.windowMinimize)
  },
  toggleMaximizeWindow(): Promise<void> {
    return ipc().invoke<void>(IpcChannels.windowMaximize)
  },
  closeWindow(): Promise<void> {
    return ipc().invoke<void>(IpcChannels.windowClose)
  },
  onWindowMaximizedChange(callback: (isMaximized: boolean) => void): () => void {
    return ipc().on<boolean>(IpcChannels.windowIsMaximized, callback)
  },
}
