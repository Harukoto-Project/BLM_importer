import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import {
  compareRelease,
  compareVersions,
  isTrustedDownloadUrl,
  isTrustedRedirectUrl,
  metadataUrl,
  parseMetadata,
  parseRelease,
  selectInstaller,
  verifyFile,
  verifySha256,
  type BuildInfo,
  type LatestRelease,
} from '../main/services/updateCore.ts'
import { resolveVersion } from '../scripts/build-info.mjs'
import { buildMetadata } from '../scripts/release-metadata.mjs'

const BASE = 'https://github.com/Harukoto-Project/BLM_importer/releases/download'
const COMMIT_A = 'a'.repeat(40)
const COMMIT_B = 'b'.repeat(40)
const CONTENT = Buffer.from('installer-bytes')
const SHA = createHash('sha256').update(CONTENT).digest('hex')
const NAME = 'blm-importer-1.0.0-setup.exe'

const build: BuildInfo = {
  version: '1.0.0',
  commit: COMMIT_A,
  committedAt: '2026-12-01T00:00:00Z',
  tag: 'build-aaaaaaa',
  isDev: false,
}

function release(tag: string, assets: unknown[] = [], extra: Record<string, unknown> = {}) {
  const parsed = parseRelease({
    tag_name: tag,
    name: tag,
    body: 'notes',
    html_url: `https://github.com/Harukoto-Project/BLM_importer/releases/tag/${tag}`,
    published_at: '2026-12-02T00:00:00Z',
    draft: false,
    prerelease: false,
    assets,
    ...extra,
  })
  assert.ok(parsed)
  return parsed
}

function asset(tag: string, name = NAME, digest: string | null = `sha256:${SHA}`) {
  return { name, browser_download_url: `${BASE}/${tag}/${name}`, size: CONTENT.length, digest }
}

function latest(
  tag = 'build-bbbbbbb',
  meta: Record<string, unknown> = {},
  metaAsset: Record<string, unknown> = {},
  assets: unknown[] = [asset(tag)]
): LatestRelease {
  return {
    release: release(tag, assets),
    metadata: parseMetadata(
      {
        version: '1.0.0',
        commit: COMMIT_B,
        tag,
        committed_at: '2026-12-02T00:00:00Z',
        assets: [
          { name: NAME, kind: 'installer', url: `${BASE}/${tag}/${NAME}`, sha256: SHA, size: CONTENT.length, ...metaAsset },
        ],
        ...meta,
      },
      tag
    ),
  }
}

test('compares semantic versions', () => {
  assert.equal(compareVersions('1.2.0', '1.1.9'), 1)
  assert.equal(compareVersions('v1.0.0', '1.0.0'), 0)
  assert.equal(compareVersions('1.0.0-beta.2', '1.0.0-beta.10'), -1)
  assert.equal(compareVersions('1.0.0', '1.0.0-rc.1'), 1)
  assert.equal(compareVersions('nope', '1.0.0'), null)
})

test('reports an update for a newer commit of the same version', () => {
  const result = compareRelease(build, latest())
  assert.equal(result.status, 'available')
  assert.equal(result.latest?.commit, COMMIT_B)
})

test('treats the same commit as up to date', () => {
  assert.equal(compareRelease(build, latest('build-aaaaaaa', { commit: COMMIT_A })).status, 'upToDate')
  assert.equal(compareRelease(build, { release: release('build-aaaaaaa'), metadata: null }).status, 'upToDate')
})

test('prefers version ordering over commit differences', () => {
  assert.equal(compareRelease(build, latest('v1.1.0', { version: '1.1.0' })).status, 'available')
  assert.equal(compareRelease(build, latest('v0.9.0', { version: '0.9.0' })).status, 'upToDate')
})

test('does not downgrade to an older commit', () => {
  assert.equal(compareRelease(build, latest('build-bbbbbbb', { committed_at: '2026-11-01T00:00:00Z' })).status, 'upToDate')
})

test('handles legacy releases without metadata', () => {
  assert.equal(compareRelease(build, { release: release('v1.0.0'), metadata: null }).status, 'upToDate')
  assert.equal(compareRelease(build, { release: release('v1.0.1'), metadata: null }).status, 'available')
  assert.equal(compareRelease(build, null).status, 'upToDate')
})

test('never offers updates to development builds', () => {
  assert.equal(compareRelease({ ...build, isDev: true }, latest()).status, 'devBuild')
})

test('ignores drafts and prereleases', () => {
  assert.equal(parseRelease({ tag_name: 'pr-1', prerelease: true }), null)
  assert.equal(parseRelease({ tag_name: 'v2.0.0', draft: true }), null)
  assert.throws(() => parseRelease({}))
  assert.throws(() => parseMetadata({ version: '1.0.0', tag: 'v1.0.0' }, 'v1.0.1'))
})

test('selects the installer listed in latest.json', () => {
  assert.deepEqual(selectInstaller(latest()), {
    name: NAME,
    url: `${BASE}/build-bbbbbbb/${NAME}`,
    size: CONTENT.length,
    sha256: SHA,
  })
})

test('falls back to the GitHub asset digest', () => {
  const legacy = 'BLM.Importer.Setup.1.0.0.exe'
  const selected = selectInstaller({
    release: release('v1.0.0', [asset('v1.0.0', `${legacy}.blockmap`), asset('v1.0.0', 'tool.exe'), asset('v1.0.0', legacy)]),
    metadata: null,
  })
  assert.equal(selected.name, legacy)
  assert.equal(selected.sha256, SHA)
})

test('refuses installers without a trustworthy checksum', () => {
  assert.throws(() => selectInstaller({ release: release('v1.0.0', [asset('v1.0.0', NAME, null)]), metadata: null }))
  assert.throws(() => selectInstaller(latest('build-bbbbbbb', {}, { sha256: 'c'.repeat(64) })))
  assert.throws(() => selectInstaller(latest('build-bbbbbbb', {}, { sha256: 'xyz' })))
  assert.throws(() => selectInstaller(latest('build-bbbbbbb', {}, { size: 1 })))
  assert.throws(() => selectInstaller(latest('build-bbbbbbb', {}, {}, [])))
  assert.throws(() => selectInstaller({ release: release('v1.0.0', [asset('v1.0.0', 'notes.txt')]), metadata: null }))
})

test('accepts only release downloads from this repository', () => {
  const good = `${BASE}/v1.0.0/${NAME}`
  assert.ok(isTrustedDownloadUrl(good, 'v1.0.0', NAME))
  assert.ok(!isTrustedDownloadUrl(good, 'v1.0.1', NAME))
  for (const bad of [
    good.replace('https:', 'http:'),
    good.replace('github.com', 'github.com.evil.test'),
    good.replace('github.com', 'user@github.com'),
    good.replace('github.com', 'github.com:8443'),
    good.replace('BLM_importer', 'other'),
    `${good}?x=1`,
    `${good}#x`,
    `${BASE}/v1.0.0/../${NAME}`,
    `${BASE}/v1.0.0/%2e%2e`,
    `${BASE}/v1.0.0/a%2Fb.exe`,
    `${BASE}/v1.0.0`,
    'not a url',
  ]) {
    assert.ok(!isTrustedDownloadUrl(bad), bad)
  }
  assert.throws(() => selectInstaller(latest('build-bbbbbbb', {}, { url: 'https://evil.test/a.exe' })))
  assert.throws(() =>
    metadataUrl(release('v1.0.0', [{ name: 'latest.json', browser_download_url: 'https://evil.test/latest.json' }]))
  )
})

test('limits redirects to GitHub asset hosts', () => {
  assert.ok(isTrustedRedirectUrl('https://release-assets.githubusercontent.com/x?sig=1'))
  assert.ok(!isTrustedRedirectUrl('http://release-assets.githubusercontent.com/x'))
  assert.ok(!isTrustedRedirectUrl('https://evil.test/x'))
})

test('verifies SHA-256 of downloaded files', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'blm-update-'))
  try {
    const file = path.join(dir, NAME)
    writeFileSync(file, CONTENT)
    await verifyFile(file, SHA, CONTENT.length, CONTENT.length)
    await verifyFile(file, `sha256:${SHA.toUpperCase()}`, CONTENT.length, CONTENT.length)
    await assert.rejects(verifyFile(file, 'd'.repeat(64), CONTENT.length, CONTENT.length))
    await assert.rejects(verifyFile(file, null, CONTENT.length, CONTENT.length))
    await assert.rejects(verifyFile(file, SHA, CONTENT.length + 1, CONTENT.length))
    assert.throws(() => verifySha256(SHA, ''))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('generated latest.json is accepted by the updater', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'blm-meta-'))
  try {
    writeFileSync(path.join(dir, NAME), CONTENT)
    writeFileSync(path.join(dir, `${NAME}.blockmap`), 'x')
    const tag = 'build-bbbbbbb'
    const generated = buildMetadata({
      directory: dir,
      repository: 'Harukoto-Project/BLM_importer',
      tag,
      commit: COMMIT_B,
      version: '1.0.0',
      committedAt: '2026-12-02T00:00:00Z',
      pubDate: '2026-12-02T00:00:00Z',
      notes: 'notes',
    })
    assert.equal(generated.assets.length, 1)
    const candidate = { release: release(tag, [asset(tag)]), metadata: parseMetadata(generated, tag) }
    assert.equal(compareRelease(build, candidate).status, 'available')
    assert.equal(selectInstaller(candidate).sha256, SHA)
    assert.equal(resolveVersion('1.0.0', 'v1.2.3'), '1.2.3')
    assert.equal(resolveVersion('1.0.0', 'build-bbbbbbb'), '1.0.0')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
