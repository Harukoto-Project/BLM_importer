import { useRouter } from 'next/router'
import Link from 'next/link'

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
    </div>
  )
}
