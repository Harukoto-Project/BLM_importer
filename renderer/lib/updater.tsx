import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { UpdaterState } from './types'

interface UpdaterContextValue {
  state: UpdaterState | null
  check: () => void
  install: () => void
  openRelease: () => void
}

const UpdaterContext = createContext<UpdaterContextValue>({
  state: null,
  check: () => undefined,
  install: () => undefined,
  openRelease: () => undefined,
})

export function UpdaterProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UpdaterState | null>(null)

  useEffect(() => {
    const bridge = window.updater
    if (!bridge) return
    let changed = false
    const unsubscribe = bridge.onChange((next) => {
      changed = true
      setState(next)
    })
    bridge
      .getState()
      .then((initial) => {
        if (!changed) setState(initial)
      })
      .catch(() => undefined)
    return unsubscribe
  }, [])

  const run = (action: () => Promise<UpdaterState>) => {
    action()
      .then(setState)
      .catch((error: unknown) => {
        setState((prev) =>
          prev
            ? { ...prev, phase: 'error', error: error instanceof Error ? error.message : String(error) }
            : prev
        )
      })
  }

  return (
    <UpdaterContext.Provider
      value={{
        state,
        check: () => run(() => window.updater.check()),
        install: () => run(() => window.updater.install()),
        openRelease: () => void window.updater.openRelease(),
      }}
    >
      {children}
    </UpdaterContext.Provider>
  )
}

export function useUpdater(): UpdaterContextValue {
  return useContext(UpdaterContext)
}
