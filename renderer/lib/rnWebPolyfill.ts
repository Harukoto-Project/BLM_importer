// react-native-web expects the Metro-provided `__DEV__` global to exist.
// Next.js/Turbopack does not define it, so we polyfill it before any
// react-native / react-native-web module graph is evaluated.
const globalWithDev = globalThis as unknown as { __DEV__?: boolean }

if (typeof globalWithDev.__DEV__ === 'undefined') {
  globalWithDev.__DEV__ = process.env.NODE_ENV !== 'production'
}

export {}
