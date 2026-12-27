import { IpcHandler, UpdaterHandler } from '../main/preload'

declare global {
  interface Window {
    ipc: IpcHandler
    updater: UpdaterHandler
  }
}
