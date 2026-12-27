import { app } from 'electron'
import type { BuildInfo } from './updateCore'

declare const __BLM_BUILD_INFO__: Partial<BuildInfo> | undefined

export function getBuildInfo(): BuildInfo {
  const baked = typeof __BLM_BUILD_INFO__ === 'undefined' ? {} : (__BLM_BUILD_INFO__ ?? {})
  return {
    version: baked.version || app.getVersion(),
    commit: baked.commit || process.env.BLM_BUILD_COMMIT || '',
    committedAt: baked.committedAt || process.env.BLM_BUILD_COMMITTED_AT || '',
    tag: baked.tag || process.env.BLM_BUILD_TAG || '',
    isDev: process.env.NODE_ENV !== 'production',
  }
}
