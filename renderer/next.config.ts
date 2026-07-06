import type { NextConfig } from 'next'

const reactNativeWebAliasTurbopack = {
  'react-native': 'react-native-web',
}

const reactNativeWebAliasWebpack = {
  'react-native$': 'react-native-web',
}

const transpilePackages = [
  'react-native',
  'react-native-web',
  'react-native-svg',
  '@gluestack-ui',
  '@gluestack-style',
  '@expo/html-elements',
  '@legendapp/motion',
]

const config: NextConfig = {
  output: 'export',
  distDir: process.env.NODE_ENV === 'production' ? '../app' : '.next',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  transpilePackages,
  turbopack: {
    resolveAlias: reactNativeWebAliasTurbopack,
    resolveExtensions: [
      '.web.tsx',
      '.web.ts',
      '.web.jsx',
      '.web.js',
      '.tsx',
      '.ts',
      '.jsx',
      '.js',
      '.mjs',
      '.json',
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.alias = {
      ...webpackConfig.resolve.alias,
      ...reactNativeWebAliasWebpack,
    }
    webpackConfig.resolve.extensions = [
      '.web.tsx',
      '.web.ts',
      '.web.jsx',
      '.web.js',
      ...webpackConfig.resolve.extensions,
    ]
    return webpackConfig
  },
}

export default config
