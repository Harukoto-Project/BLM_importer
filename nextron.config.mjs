import { createRequire } from 'node:module'
import { readBuildInfo } from './scripts/build-info.mjs'

const require = createRequire(import.meta.url)
const webpack = require('webpack')

export default {
  webpack(config) {
    const info = readBuildInfo()
    config.plugins = [
      ...(config.plugins ?? []),
      new webpack.DefinePlugin({ __BLM_BUILD_INFO__: JSON.stringify(info) }),
    ]
    return config
  },
}
