import { app } from 'electron'
import { promises as fs } from 'fs'
import path from 'path'
import type { AppConfig } from '../types'

const CONFIG_DIR = path.join(app.getPath('appData'), 'org.harukoto', 'blm_importer')
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json')

const DEFAULT_CONFIG: AppConfig = {
  dbPath: null,
  itemDirectoryPath: null,
}

export async function loadConfig(): Promise<AppConfig> {
  try {
    const raw = await fs.readFile(CONFIG_PATH, 'utf-8')
    const parsed = JSON.parse(raw)
    return {
      dbPath: typeof parsed.dbPath === 'string' ? parsed.dbPath : null,
      itemDirectoryPath:
        typeof parsed.itemDirectoryPath === 'string' ? parsed.itemDirectoryPath : null,
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ...DEFAULT_CONFIG }
    }
    throw error
  }
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await fs.mkdir(CONFIG_DIR, { recursive: true })
  await fs.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8')
}

export function getDefaultDbPath(): string {
  return path.join(app.getPath('appData'), 'pm.booth.library-manager', 'data.db')
}

export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath)
    return true
  } catch {
    return false
  }
}
