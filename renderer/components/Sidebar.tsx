import { useRouter } from 'next/router'
import Link from 'next/link'
import { useUpdater } from '../lib/updater'

interface NavItem {
  href: string
  label: string
  icon: string
}

const NAV_ITEMS: NavItem[] = [
  { href: '/home', label: 'インポート', icon: '⇩' },
  { href: '/settings', label: '設定', icon: '⚙' },
]

export function Sidebar() {
  const router = useRouter()
  const currentPath = router.pathname.replace(/\/$/, '') || '/home'
  const { state: update } = useUpdater()
  const updating =
    update?.phase === 'downloading' || update?.phase === 'verifying' || update?.phase === 'launching'

  return (
    <div
      className="mac-drag-region"
      style={{
        width: 'var(--mac-sidebar-width)',
        minWidth: 'var(--mac-sidebar-width)',
        height: '100%',
        background: 'var(--mac-bg-sidebar)',
        backdropFilter: 'blur(20px)',
        borderRight: '1px solid var(--mac-border)',
        paddingTop: 14,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ padding: '0 16px 10px', fontSize: 11, fontWeight: 700, color: 'var(--mac-text-secondary)', letterSpacing: 0.4 }}>
        BLM IMPORTER
      </div>
      <nav className="mac-no-drag" style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '0 8px' }}>
        {NAV_ITEMS.map((item) => {
          const normalizedHref = item.href.replace(/\/$/, '')
          const isActive = currentPath === normalizedHref
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '7px 10px',
                borderRadius: 7,
                textDecoration: 'none',
                color: isActive ? '#ffffff' : 'var(--mac-text-primary)',
                background: isActive ? 'var(--mac-accent)' : 'transparent',
                fontSize: 13,
                fontWeight: isActive ? 600 : 500,
                transition: 'background 0.1s ease',
              }}
            >
              <span style={{ width: 16, textAlign: 'center', fontSize: 13 }}>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
      {update?.available || updating ? (
        <Link
          href="/settings#updates"
          className="mac-no-drag"
          style={{
            marginTop: 'auto',
            marginLeft: 8,
            marginRight: 8,
            marginBottom: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 10px',
            borderRadius: 7,
            border: '1px solid var(--mac-border)',
            background: 'var(--mac-bg-content)',
            textDecoration: 'none',
            color: 'var(--mac-text-primary)',
            fontSize: 12,
            fontWeight: 500,
          }}
        >
          <span
            aria-hidden
            style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--mac-accent)', flexShrink: 0 }}
          />
          <span>{updating ? '更新しています...' : '新しいバージョンがあります'}</span>
        </Link>
      ) : null}
    </div>
  )
}
