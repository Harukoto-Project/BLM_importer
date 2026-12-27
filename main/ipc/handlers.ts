import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import {
  getDefaultDbPath,
  loadConfig,
  pathExists,
  saveConfig,
} from '../services/config'
import { scanItemDirectory } from '../services/scanner'
import { closeDatabase, openDatabase } from '../services/database'
import { runImport } from '../services/importer'
import { Updater } from '../services/updater'
import { IpcChannels } from './channels'
import type { AppConfig, ImportProgressEvent } from '../types'

let cancelRequested = false
let importing = false

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
  ipcMain.handle(IpcChannels.configGet, async (): Promise<AppConfig> => {
    return loadConfig()
  })

  ipcMain.handle(IpcChannels.configSave, async (_event, config: AppConfig) => {
    await saveConfig(config)
    return { ok: true }
  })

  ipcMain.handle(IpcChannels.configDefaultDbPath, async () => {
    const defaultPath = getDefaultDbPath()
    const exists = await pathExists(defaultPath)
    return { path: defaultPath, exists }
  })

  ipcMain.handle(IpcChannels.configPathExists, async (_event, targetPath: string) => {
    return pathExists(targetPath)
  })

  ipcMain.handle(IpcChannels.configPickDbFile, async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'data.db を選択',
      properties: ['openFile'],
      filters: [
        { name: 'SQLite Database', extensions: ['db'] },
        { name: 'すべてのファイル', extensions: ['*'] },
      ],
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle(IpcChannels.configPickItemDirectory, async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'BLMアイテムディレクトリを選択',
      properties: ['openDirectory'],
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle(
    IpcChannels.scanRun,
    async (_event, payload: { dbPath: string; itemDirectoryPath: string }) => {
      const db = openDatabase(payload.dbPath)
      try {
        return await scanItemDirectory(payload.itemDirectoryPath, db)
      } finally {
        closeDatabase(db)
      }
    }
  )

  ipcMain.handle(
    IpcChannels.importStart,
    async (_event, payload: { dbPath: string; folderNames: string[] }) => {
      cancelRequested = false
      importing = true
      try {
        return await runImport({
          dbPath: payload.dbPath,
          folderNames: payload.folderNames,
          isCancelled: () => cancelRequested,
          onProgress: (event: ImportProgressEvent) => {
            mainWindow.webContents.send(IpcChannels.importProgress, event)
          },
        })
      } finally {
        importing = false
      }
    }
  )

  ipcMain.handle(IpcChannels.importCancel, async () => {
    cancelRequested = true
    return { ok: true }
  })

  ipcMain.handle(IpcChannels.windowMinimize, () => {
    mainWindow.minimize()
  })

  ipcMain.handle(IpcChannels.windowMaximize, () => {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow.maximize()
    }
  })

  ipcMain.handle(IpcChannels.windowClose, () => {
    mainWindow.close()
  })

  ipcMain.handle(IpcChannels.windowIsMaximized, () => {
    return mainWindow.isMaximized()
  })

  const updater = new Updater(
    (state) => {
      if (!mainWindow.isDestroyed()) mainWindow.webContents.send(IpcChannels.updaterChanged, state)
    },
    () => importing
  )

  const fromMain = (event: IpcMainInvokeEvent) => {
    if (event.sender !== mainWindow.webContents) throw new Error('unauthorized sender')
  }

  ipcMain.handle(IpcChannels.updaterState, (event) => {
    fromMain(event)
    return updater.getState()
  })

  ipcMain.handle(IpcChannels.updaterCheck, (event) => {
    fromMain(event)
    return updater.check()
  })

  ipcMain.handle(IpcChannels.updaterInstall, (event) => {
    fromMain(event)
    return updater.install()
  })

  ipcMain.handle(IpcChannels.updaterOpenRelease, async (event) => {
    fromMain(event)
    const url = updater.getState().latest?.url
    if (url) await shell.openExternal(url)
  })

  void updater.start()
}
