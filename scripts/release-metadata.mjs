import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveVersion } from './build-info.mjs'

function kindOf(name) {
  if (name.endsWith('-setup.exe')) return 'installer'
  if (name.endsWith('.exe')) return 'portable'
  return null
}

export function buildMetadata({ directory, repository, tag, commit, version, committedAt, pubDate, notes }) {
  const assets = readdirSync(directory)
    .sort()
    .filter((name) => kindOf(name))
    .map((name) => {
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) throw new Error(`invalid asset name: ${name}`)
      const contents = readFileSync(path.join(directory, name))
      return {
        name,
        kind: kindOf(name),
        url: `https://github.com/${repository}/releases/download/${encodeURIComponent(tag)}/${name}`,
        sha256: createHash('sha256').update(contents).digest('hex'),
        size: contents.length,
      }
    })
  if (!assets.some((asset) => asset.kind === 'installer')) throw new Error('installer not found')
  return { version, commit, tag, committed_at: committedAt, pub_date: pubDate, notes, assets }
}

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tag = required('RELEASE_TAG')
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const metadata = buildMetadata({
    directory: required('ASSET_DIR'),
    repository: required('GITHUB_REPOSITORY'),
    tag,
    commit: required('RELEASE_COMMIT'),
    version: resolveVersion(pkg.version, tag),
    committedAt: required('COMMITTED_AT'),
    pubDate: new Date().toISOString(),
    notes: readFileSync(required('NOTES_FILE'), 'utf8').trim(),
  })
  writeFileSync('latest.json', `${JSON.stringify(metadata, null, 2)}\n`)
}
