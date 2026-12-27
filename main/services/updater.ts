import { app } from 'electron'
import { spawn } from 'child_process'
import { promises as fs } from 'fs'
import path from 'path'
import { getBuildInfo } from './buildInfo'
import {
  compareRelease,
  isTrustedRedirectUrl,
  LATEST_RELEASE_URL,
  metadataUrl,
  parseMetadata,
  parseRelease,
  selectInstaller,
  verifyFile,
  type Installer,
  type LatestRelease,
} from './updateCore'
import type { UpdaterState } from '../types'

const REQUEST_TIMEOUT_MS = 20_000
const STALL_TIMEOUT_MS = 60_000
const MAX_JSON_BYTES = 2 * 1024 * 1024
const PROGRESS_STEP = 256 * 1024

function updateDirectory(): string {
  return path.join(app.getPath('userData'), 'updates')
}

function headers(accept: string): Record<string, string> {
  return { Accept: accept, 'User-Agent': `blm-importer/${getBuildInfo().version}` }
}

function networkError(): Error {
  return new Error('更新サーバーに接続できませんでした。ネットワークを確認してください。')
}

async function request(url: string, accept: string, signal: AbortSignal): Promise<Response> {
  let current = url
  for (let hop = 0; hop < 5; hop += 1) {
    let response: Response
    try {
      response = await fetch(current, { headers: headers(accept), redirect: 'manual', signal })
    } catch {
      throw networkError()
    }
    if (response.status < 300 || response.status >= 400) return response
    const location = response.headers.get('location')
    await response.body?.cancel()
    const next = location ? new URL(location, current).href : ''
    if (!isTrustedRedirectUrl(next)) {
      throw new Error('配布元が正しくないため、ダウンロードを中止しました。')
    }
    current = next
  }
  throw new Error('更新サーバーの転送回数が多すぎます。')
}

async function fetchJson(url: string, accept: string): Promise<unknown | null> {
  const response = await request(url, accept, AbortSignal.timeout(REQUEST_TIMEOUT_MS))
  if (response.status === 404) {
    await response.body?.cancel()
    return null
  }
  if (!response.ok) {
    await response.body?.cancel()
    if (response.status === 403 || response.status === 429) {
      throw new Error('更新の確認回数が上限に達しました。しばらくしてから再度お試しください。')
    }
    throw new Error(`更新情報を取得できませんでした。(HTTP ${response.status})`)
  }
  let body: string
  try {
    body = await response.text()
  } catch {
    throw networkError()
  }
  if (body.length > MAX_JSON_BYTES) throw new Error('更新情報を読み取れませんでした。')
  try {
    return JSON.parse(body)
  } catch {
    throw new Error('更新情報を読み取れませんでした。')
  }
}

async function fetchLatest(): Promise<LatestRelease | null> {
  const raw = await fetchJson(LATEST_RELEASE_URL, 'application/vnd.github+json')
  if (raw === null) return null
  const release = parseRelease(raw)
  if (!release) return null
  const url = metadataUrl(release)
  if (!url) return { release, metadata: null }
  const metadata = await fetchJson(url, 'application/json')
  if (metadata === null) throw new Error('更新情報が見つかりませんでした。')
  return { release, metadata: parseMetadata(metadata, release.tag) }
}

async function downloadInstaller(
  installer: Installer,
  onProgress: (received: number, total: number) => void,
  onVerify: () => void
): Promise<string> {
  const directory = updateDirectory()
  const target = path.join(directory, installer.name)
  const part = `${target}.part`
  await fs.rm(directory, { recursive: true, force: true })
  await fs.mkdir(directory, { recursive: true })
  const controller = new AbortController()
  let timer = setTimeout(() => controller.abort(), STALL_TIMEOUT_MS)
  const touch = () => {
    clearTimeout(timer)
    timer = setTimeout(() => controller.abort(), STALL_TIMEOUT_MS)
  }
  try {
    const response = await request(installer.url, 'application/octet-stream', controller.signal)
    if (!response.ok || !response.body) {
      await response.body?.cancel()
      throw new Error(`インストーラーをダウンロードできませんでした。(HTTP ${response.status})`)
    }
    const file = await fs.open(part, 'w')
    let received = 0
    let reported = 0
    onProgress(0, installer.size)
    try {
      const reader = response.body.getReader()
      for (;;) {
        let chunk: ReadableStreamReadResult<Uint8Array>
        try {
          chunk = await reader.read()
        } catch {
          throw networkError()
        }
        if (chunk.done) break
        touch()
        received += chunk.value.byteLength
        if (received > installer.size) {
          controller.abort()
          throw new Error('ダウンロードしたファイルのサイズが一致しません。実行しません。')
        }
        await file.writeFile(chunk.value)
        if (received - reported >= PROGRESS_STEP || received === installer.size) {
          reported = received
          onProgress(received, installer.size)
        }
      }
      await file.sync()
    } finally {
      await file.close()
    }
    clearTimeout(timer)
    onVerify()
    const { size } = await fs.stat(part)
    await verifyFile(part, installer.sha256, installer.size, size)
    await fs.rename(part, target)
    return target
  } catch (error) {
    await fs.rm(part, { force: true })
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function launchInstaller(filePath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(filePath, ['--updated', '/S', '--force-run'], {
      detached: true,
      stdio: 'ignore',
    })
    child.once('error', () => reject(new Error('インストーラーを起動できませんでした。')))
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export class Updater {
  private state: UpdaterState
  private busy = false

  constructor(
    private readonly onChange: (state: UpdaterState) => void,
    private readonly isImporting: () => boolean
  ) {
    const build = getBuildInfo()
    this.state = {
      phase: 'idle',
      build,
      latest: null,
      progress: null,
      error: null,
      canInstall: process.platform === 'win32' && !build.isDev,
      available: false,
    }
  }

  getState(): UpdaterState {
    return this.state
  }

  async start(): Promise<void> {
    await fs.rm(updateDirectory(), { recursive: true, force: true }).catch(() => undefined)
    if (!this.state.build.isDev) await this.check(true)
  }

  private set(patch: Partial<UpdaterState>): UpdaterState {
    this.state = { ...this.state, ...patch }
    this.onChange(this.state)
    return this.state
  }

  async check(silent = false): Promise<UpdaterState> {
    if (this.busy) return this.state
    this.busy = true
    const previous = this.state
    this.set({ phase: 'checking', error: null, progress: null })
    try {
      const result = compareRelease(this.state.build, await fetchLatest())
      return this.set({ phase: result.status, latest: result.latest, available: result.status === 'available' })
    } catch (error) {
      if (silent) return this.set(previous)
      return this.set({ phase: 'error', error: messageOf(error) })
    } finally {
      this.busy = false
    }
  }

  async install(): Promise<UpdaterState> {
    if (this.busy) return this.state
    if (!this.state.canInstall) {
      return this.set({ phase: 'error', error: 'アプリ内の更新はWindows版でのみ利用できます。' })
    }
    if (this.isImporting()) {
      return this.set({ phase: 'error', error: 'インポートの完了後に更新してください。' })
    }
    this.busy = true
    this.set({ phase: 'downloading', error: null, progress: null })
    try {
      const latest = await fetchLatest()
      const result = compareRelease(this.state.build, latest)
      if (!latest || result.status !== 'available') {
        return this.set({ phase: result.status, latest: result.latest, available: result.status === 'available' })
      }
      this.set({ latest: result.latest, available: true })
      const installer = selectInstaller(latest)
      const filePath = await downloadInstaller(
        installer,
        (received, total) => this.set({ progress: { received, total } }),
        () => this.set({ phase: 'verifying' })
      )
      if (this.isImporting()) {
        throw new Error('インポートの完了後に更新してください。')
      }
      this.set({ phase: 'launching' })
      await launchInstaller(filePath)
      setTimeout(() => app.quit(), 300)
      return this.state
    } catch (error) {
      return this.set({ phase: 'error', error: messageOf(error), progress: null })
    } finally {
      if (this.state.phase !== 'launching') this.busy = false
    }
  }
}
