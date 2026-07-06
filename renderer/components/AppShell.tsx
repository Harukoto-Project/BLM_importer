import type { ReactNode } from 'react'
import { useRouter } from 'next/router'
import { TitleBar } from './TitleBar'
import { Sidebar } from './Sidebar'

const PAGE_TITLES: Record<string, string> = {
  '/home': 'インポート',
  '/settings': '設定',
}

interface AppShellProps {
  children: ReactNode
}

export function AppShell({ children }: AppShellProps) {
  const router = useRouter()
  const currentPath = router.pathname.replace(/\/$/, '') || '/home'
  const title = PAGE_TITLES[currentPath] ?? 'BLM Importer'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <TitleBar title={title} />
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <Sidebar />
        <div
          className="mac-scroll-area"
          style={{
            flex: 1,
            minWidth: 0,
            background: 'var(--mac-bg-content)',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
