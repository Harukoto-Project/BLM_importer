import { useEffect, useState } from 'react'
import { api } from '../lib/api'

interface TitleBarProps {
  title: string
}

export function TitleBar({ title }: TitleBarProps) {
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    return api.onWindowMaximizedChange(setIsMaximized)
  }, [])

  return (
    <div
      className="mac-drag-region"
      onDoubleClick={() => api.toggleMaximizeWindow()}
      style={{
        height: 'var(--mac-titlebar-height)',
        minHeight: 'var(--mac-titlebar-height)',
        display: 'flex',
        alignItems: 'center',
        position: 'relative',
        borderBottom: '1px solid var(--mac-border)',
        background: 'var(--mac-bg-sidebar)',
        backdropFilter: 'blur(20px)',
      }}
    >
      <div
        className="mac-no-drag"
        onDoubleClick={(event) => event.stopPropagation()}
        style={{ display: 'flex', gap: 8, paddingLeft: 12, alignItems: 'center' }}
      >

        <button
          type="button"
          aria-label="閉じる"
          className="mac-traffic-light mac-traffic-light-close"
          onClick={() => api.closeWindow()}
        />
        <button
          type="button"
          aria-label="最小化"
          className="mac-traffic-light mac-traffic-light-minimize"
          onClick={() => api.minimizeWindow()}
        />
        <button
          type="button"
          aria-label={isMaximized ? '元のサイズに戻す' : '最大化'}
          className="mac-traffic-light mac-traffic-light-maximize"
          onClick={() => api.toggleMaximizeWindow()}
        />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          textAlign: 'center',
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--mac-text-secondary)',
          pointerEvents: 'none',
        }}
      >
        {title}
      </div>
    </div>
  )
}
