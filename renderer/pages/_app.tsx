import '../lib/rnWebPolyfill'
import '../styles/globals.css'
import type { AppProps } from 'next/app'
import { GluestackUIProvider } from '@gluestack-ui/themed'
import { config } from '@gluestack-ui/config'
import { AppShell } from '../components/AppShell'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <GluestackUIProvider config={config}>
      <AppShell>
        <Component {...pageProps} />
      </AppShell>
    </GluestackUIProvider>
  )
}
