import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import { IpcChannels } from './ipc/channels'
import type { UpdaterState } from './types'

const handler = {
  invoke<T = unknown>(channel: string, ...args: unknown[]): Promise<T> {
    return ipcRenderer.invoke(channel, ...args)
  },
  send<T>(channel: string, value?: T) {
    ipcRenderer.send(channel, value)
  },
  on<T>(channel: string, callback: (...args: T[]) => void) {
    const subscription = (_event: IpcRendererEvent, ...args: T[]) => callback(...args)
    ipcRenderer.on(channel, subscription)

    return () => {
      ipcRenderer.removeListener(channel, subscription)
    }
  },
}

const updater = {
  getState(): Promise<UpdaterState> {
    return ipcRenderer.invoke(IpcChannels.updaterState)
  },
  check(): Promise<UpdaterState> {
    return ipcRenderer.invoke(IpcChannels.updaterCheck)
  },
  install(): Promise<UpdaterState> {
    return ipcRenderer.invoke(IpcChannels.updaterInstall)
  },
  openRelease(): Promise<void> {
    return ipcRenderer.invoke(IpcChannels.updaterOpenRelease)
  },
  onChange(callback: (state: UpdaterState) => void): () => void {
    return handler.on<UpdaterState>(IpcChannels.updaterChanged, callback)
  },
}

contextBridge.exposeInMainWorld('ipc', handler)
contextBridge.exposeInMainWorld('updater', updater)

export type IpcHandler = typeof handler
export type UpdaterHandler = typeof updater
