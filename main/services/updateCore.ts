import { createHash } from 'crypto'
import { createReadStream } from 'fs'

export const REPOSITORY = 'Harukoto-Project/BLM_importer'
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPOSITORY}/releases/latest`
export const METADATA_ASSET = 'latest.json'
export const MAX_INSTALLER_SIZE = 1024 * 1024 * 1024

const DOWNLOAD_PREFIX = `/${REPOSITORY}/releases/download/`
const REDIRECT_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
])

export interface BuildInfo {
  version: string
  commit: string
  committedAt: string
  tag: string
  isDev: boolean
}

export interface ReleaseAsset {
  name: string
  url: string
  size: number
  digest: string | null
}

export interface Release {
  tag: string
  name: string
  notes: string
  url: string
  publishedAt: string | null
  assets: ReleaseAsset[]
}

export interface MetadataAsset {
  name: string
  kind: string
  url: string
  sha256: string
  size: number
}

export interface Metadata {
  version: string
  commit: string
  tag: string
  committedAt: string
  notes: string
  assets: MetadataAsset[]
}

export interface LatestRelease {
  release: Release
  metadata: Metadata | null
}

export type UpdateStatus = 'upToDate' | 'available' | 'devBuild'

export interface ReleaseInfo {
  version: string | null
  commit: string | null
  tag: string
  name: string
  notes: string
  url: string
  publishedAt: string | null
}

export interface UpdateCheck {
  status: UpdateStatus
  build: BuildInfo
  latest: ReleaseInfo | null
}

export interface Installer {
  name: string
  url: string
  size: number
  sha256: string
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function parseRelease(value: unknown): Release | null {
  const raw = record(value)
  const tag = text(raw.tag_name)
  if (!tag) throw new Error('更新情報を読み取れませんでした。')
  if (raw.draft === true || raw.prerelease === true) return null
  const htmlUrl = text(raw.html_url)
  return {
    tag,
    name: text(raw.name) || tag,
    notes: text(raw.body),
    url: htmlUrl.startsWith(`https://github.com/${REPOSITORY}/releases/`)
      ? htmlUrl
      : `https://github.com/${REPOSITORY}/releases`,
    publishedAt: text(raw.published_at) || null,
    assets: list(raw.assets).map((item) => {
      const asset = record(item)
      return {
        name: text(asset.name),
        url: text(asset.browser_download_url),
        size: count(asset.size),
        digest: text(asset.digest) || null,
      }
    }),
  }
}

export function parseMetadata(value: unknown, expectedTag?: string): Metadata {
  const raw = record(value)
  const metadata: Metadata = {
    version: text(raw.version),
    commit: text(raw.commit),
    tag: text(raw.tag),
    committedAt: text(raw.committed_at),
    notes: text(raw.notes),
    assets: list(raw.assets).map((item) => {
      const asset = record(item)
      return {
        name: text(asset.name),
        kind: text(asset.kind),
        url: text(asset.url),
        sha256: text(asset.sha256),
        size: count(asset.size),
      }
    }),
  }
  if (!metadata.version || !metadata.tag) throw new Error('更新情報を読み取れませんでした。')
  if (expectedTag !== undefined && metadata.tag !== expectedTag) {
    throw new Error('更新情報がリリースと一致しません。')
  }
  return metadata
}

interface Semver {
  core: [number, number, number]
  pre: string[]
}

function parseSemver(value: string): Semver | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim())
  if (!match) return null
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] ? match[4].split('.') : [],
  }
}

export function compareVersions(first: string, second: string): number | null {
  const a = parseSemver(first)
  const b = parseSemver(second)
  if (!a || !b) return null
  for (let i = 0; i < 3; i += 1) {
    if (a.core[i] !== b.core[i]) return a.core[i] > b.core[i] ? 1 : -1
  }
  if (a.pre.length === 0 || b.pre.length === 0) {
    if (a.pre.length === b.pre.length) return 0
    return a.pre.length === 0 ? 1 : -1
  }
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i += 1) {
    const x = a.pre[i]
    const y = b.pre[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    if (x === y) continue
    const xNum = /^\d+$/.test(x)
    const yNum = /^\d+$/.test(y)
    if (xNum && yNum) return Number(x) > Number(y) ? 1 : -1
    if (xNum !== yNum) return xNum ? -1 : 1
    return x > y ? 1 : -1
  }
  return 0
}

export function sameCommit(first: string, second: string): boolean {
  const a = first.toLowerCase()
  const b = second.toLowerCase()
  if (!/^[0-9a-f]{7,40}$/.test(a) || !/^[0-9a-f]{7,40}$/.test(b)) return false
  return a.startsWith(b) || b.startsWith(a)
}

function tagCommit(tag: string): string {
  return tag.startsWith('build-') ? tag.slice('build-'.length) : ''
}

function releaseInfo(latest: LatestRelease): ReleaseInfo {
  const { release, metadata } = latest
  const tagVersion = release.tag.startsWith('v') && parseSemver(release.tag) ? release.tag.slice(1) : ''
  return {
    version: metadata?.version || tagVersion || null,
    commit: metadata?.commit || tagCommit(release.tag) || null,
    tag: release.tag,
    name: release.name,
    notes: (metadata?.notes || release.notes).trim(),
    url: release.url,
    publishedAt: release.publishedAt,
  }
}

function statusOf(build: BuildInfo, latest: LatestRelease, info: ReleaseInfo): UpdateStatus {
  const commits = [info.commit ?? '', tagCommit(latest.release.tag)]
  if (commits.some((commit) => sameCommit(build.commit, commit))) return 'upToDate'
  if (build.tag && build.tag === latest.release.tag && !latest.release.tag.startsWith('pr-')) {
    return 'upToDate'
  }
  const order = info.version ? compareVersions(info.version, build.version) : null
  if (order === 1) return 'available'
  if (order === -1) return 'upToDate'
  if (!info.commit || !build.commit) return 'upToDate'
  const released = Date.parse(latest.metadata?.committedAt ?? '')
  const current = Date.parse(build.committedAt)
  if (Number.isFinite(released) && Number.isFinite(current) && released <= current) return 'upToDate'
  return 'available'
}

export function compareRelease(build: BuildInfo, latest: LatestRelease | null): UpdateCheck {
  const info = latest ? releaseInfo(latest) : null
  if (build.isDev) return { status: 'devBuild', build, latest: info }
  if (!latest || !info) return { status: 'upToDate', build, latest: null }
  return { status: statusOf(build, latest, info), build, latest: info }
}

export function isTrustedDownloadUrl(value: string, tag?: string, name?: string): boolean {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (
    url.href !== value ||
    url.protocol !== 'https:' ||
    url.hostname !== 'github.com' ||
    url.port !== '' ||
    url.username !== '' ||
    url.password !== '' ||
    url.search !== '' ||
    url.hash !== '' ||
    !url.pathname.startsWith(DOWNLOAD_PREFIX)
  ) {
    return false
  }
  const parts = url.pathname.slice(DOWNLOAD_PREFIX.length).split('/')
  if (parts.length !== 2) return false
  let decoded: string[]
  try {
    decoded = parts.map((part) => decodeURIComponent(part))
  } catch {
    return false
  }
  if (decoded.some((part) => !part || part === '.' || part === '..' || /[\\/\u0000-\u001f]/.test(part))) {
    return false
  }
  if (tag !== undefined && decoded[0] !== tag) return false
  if (name !== undefined && decoded[1] !== name) return false
  return true
}

export function assertTrustedDownloadUrl(value: string, tag?: string, name?: string): void {
  if (!isTrustedDownloadUrl(value, tag, name)) {
    throw new Error('配布元が正しくないため、ダウンロードを中止しました。')
  }
}

export function isTrustedRedirectUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      url.port === '' &&
      url.username === '' &&
      url.password === '' &&
      REDIRECT_HOSTS.has(url.hostname)
    )
  } catch {
    return false
  }
}

export function metadataUrl(release: Release): string | null {
  const asset = release.assets.find((item) => item.name === METADATA_ASSET)
  if (!asset) return null
  assertTrustedDownloadUrl(asset.url, release.tag, asset.name)
  return asset.url
}

export function normalizeSha256(value: string | null | undefined): string {
  const normalized = (value ?? '').trim().toLowerCase().replace(/^sha256:/, '')
  if (!normalized) throw new Error('検証情報がないため、インストーラーは実行しません。')
  if (!/^[0-9a-f]{64}$/.test(normalized)) throw new Error('配布ファイルの検証情報が正しくありません。')
  return normalized
}

function isExecutable(name: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]*\.exe$/i.test(name)
}

function isInstallerName(name: string): boolean {
  return /(setup|installer)/i.test(name)
}

export function selectInstaller(latest: LatestRelease): Installer {
  const { release, metadata } = latest
  const listed =
    metadata?.assets.find((asset) => asset.kind === 'installer') ??
    metadata?.assets.find((asset) => isExecutable(asset.name))
  const executables = release.assets.filter((asset) => isExecutable(asset.name))
  const published = listed
    ? release.assets.find((asset) => asset.name === listed.name)
    : (executables.find((asset) => isInstallerName(asset.name)) ?? executables[0])
  if (!published) throw new Error('インストーラーが見つかりません。')
  if (!isExecutable(published.name)) throw new Error('インストーラーのファイル名が正しくありません。')
  assertTrustedDownloadUrl(published.url, release.tag, published.name)
  if (listed) {
    assertTrustedDownloadUrl(listed.url, release.tag, listed.name)
    if (listed.size !== published.size) throw new Error('配布ファイルのサイズが一致しません。')
  }
  if (published.size <= 0 || published.size > MAX_INSTALLER_SIZE) {
    throw new Error('インストーラーのサイズが正しくありません。')
  }
  const expected = listed?.sha256 ? normalizeSha256(listed.sha256) : null
  const digest = published.digest?.startsWith('sha256:') ? normalizeSha256(published.digest) : null
  if (expected && digest && expected !== digest) {
    throw new Error('配布ファイルの検証情報が食い違っているため、中止しました。')
  }
  return {
    name: published.name,
    url: published.url,
    size: published.size,
    sha256: normalizeSha256(expected ?? digest),
  }
}

export function verifySha256(actual: string, expected: string | null | undefined): void {
  if (normalizeSha256(actual) !== normalizeSha256(expected)) {
    throw new Error('ダウンロードしたファイルが壊れているか改ざんされています。実行しません。')
  }
}

export async function sha256File(filePath: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk as Buffer)
  }
  return hash.digest('hex')
}

export async function verifyFile(
  filePath: string,
  expected: string | null | undefined,
  size: number,
  actualSize: number
): Promise<void> {
  const sha256 = normalizeSha256(expected)
  if (actualSize !== size) {
    throw new Error('ダウンロードしたファイルのサイズが一致しません。実行しません。')
  }
  verifySha256(await sha256File(filePath), sha256)
}
