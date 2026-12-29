import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export const Routes = {
  LOGIN: 'login',
  MAIN: 'main',
  LOOKUP: 'lookup',
  SHELF_LIST: 'shelflife/home',
  SHELF_NEW: 'shelflife/new',
  DAMAGED_LIST: 'damaged/home',
  DAMAGED_NEW: 'damaged/new',
  CONFERENCE_LIST: 'conference/home',
  CONFERENCE_NEW: 'conference/new',
  CONFERENCE_TARGET: 'conference/target',
  TASK_LIST: 'task/home',
  TASK_NEW: 'task/new',
  TASK_DETAIL: 'task/detail',
  TASK_ADMIN_LIST: 'task/admin/home',
  RECEIPT_HOME: 'receipt/home',
  RECEIPT_NEW_ITEM: 'receipt/item/new',
  STOCK_OCCURRENCE_LIST: 'stockoccurrence/home',
  STOCK_OCCURRENCE_NEW: 'stockoccurrence/new',
  STOCK_OCCURRENCE_DETAIL: 'stockoccurrence/detail',
  SCANNER: 'scanner',
  PROFILE: 'profile',
  MESSAGES: 'messages',
  ASSISTANT: 'assistant',
  RANK: 'rank',
  CHECKLIST: 'checklist',
  STOCK_TOOLS: 'stock-tools',
  AUDIT: 'audit',
  TASK_EXPORT: 'task/export',
  PUBLIC_EXPIRATIONS: 'expirations/public',
} as const

export type RouteName = (typeof Routes)[keyof typeof Routes]

export interface RouteEntry {
  name: RouteName
  params?: Record<string, any>
}

interface NavContextValue {
  stack: RouteEntry[]
  current: RouteEntry
  push: (name: RouteName, params?: Record<string, any>) => void
  pop: () => void
  replaceTop: (name: RouteName, params?: Record<string, any>) => void
  resetTo: (name: RouteName, params?: Record<string, any>) => void
  /** Resultado do scanner entregue à tela anterior. */
  consumeScanResult: () => string | null
  deliverScanResult: (code: string | null) => void
}

const NavContext = createContext<NavContextValue | null>(null)

export function NavProvider({ initial, children }: { initial: RouteName; children: ReactNode }) {
  const [stack, setStack] = useState<RouteEntry[]>([{ name: initial }])
  const pendingScan = useRef<string | null>(null)
  const stackRef = useRef(stack)
  stackRef.current = stack

  useEffect(() => {
    const onPop = () => {
      setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const push = useCallback((name: RouteName, params?: Record<string, any>) => {
    setStack((s) => {
      try { history.pushState({ depth: s.length + 1 }, '', `#${name}`) } catch { /* ignore */ }
      return [...s, { name, params }]
    })
  }, [])

  const pop = useCallback(() => {
    if (stackRef.current.length <= 1) return
    try { history.back() } catch { setStack((s) => s.slice(0, -1)) }
  }, [])

  const replaceTop = useCallback((name: RouteName, params?: Record<string, any>) => {
    setStack((s) => [...s.slice(0, -1), { name, params }])
  }, [])

  const resetTo = useCallback((name: RouteName, params?: Record<string, any>) => {
    setStack([{ name, params }])
  }, [])

  const deliverScanResult = useCallback((code: string | null) => {
    pendingScan.current = code
  }, [])

  const consumeScanResult = useCallback(() => {
    const v = pendingScan.current
    pendingScan.current = null
    return v
  }, [])

  const value = useMemo<NavContextValue>(() => ({
    stack,
    current: stack[stack.length - 1],
    push,
    pop,
    replaceTop,
    resetTo,
    consumeScanResult,
    deliverScanResult,
  }), [stack, push, pop, replaceTop, resetTo, consumeScanResult, deliverScanResult])

  return <NavContext.Provider value={value}>{children}</NavContext.Provider>
}

export function useNav(): NavContextValue {
  const ctx = useContext(NavContext)
  if (!ctx) throw new Error('useNav fora do NavProvider')
  return ctx
}

/** Chama onScanned quando o scanner devolver um código para esta tela. */
export function useScanResult(onScanned: (code: string) => void) {
  const { consumeScanResult } = useNav()
  const cb = useRef(onScanned)
  cb.current = onScanned
  useEffect(() => {
    const code = consumeScanResult()
    if (code) cb.current(code)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
