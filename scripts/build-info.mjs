import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'

function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

export function resolveVersion(packageVersion, tag) {
  const match = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(tag ?? '')
  return match ? match[1] : packageVersion
}

export function readBuildInfo(cwd = process.cwd(), env = process.env) {
  const pkg = JSON.parse(readFileSync(path.join(cwd, 'package.json'), 'utf8'))
  const tag = env.BLM_BUILD_TAG || ''
  return {
    version: resolveVersion(pkg.version, tag),
    commit: env.BLM_BUILD_COMMIT || git(cwd, ['rev-parse', 'HEAD']),
    committedAt: env.BLM_BUILD_COMMITTED_AT || git(cwd, ['show', '-s', '--format=%cI', 'HEAD']),
    tag,
  }
}
