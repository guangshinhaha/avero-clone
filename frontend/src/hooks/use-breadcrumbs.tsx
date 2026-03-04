import * as React from 'react'

export interface BreadcrumbItem {
  label: string
  href: string
}

interface BreadcrumbContextValue {
  breadcrumbs: BreadcrumbItem[]
  setBreadcrumbs: (items: BreadcrumbItem[]) => void
}

const BreadcrumbContext = React.createContext<BreadcrumbContextValue | null>(null)

export function BreadcrumbProvider({ children }: { children: React.ReactNode }) {
  const [breadcrumbs, setBreadcrumbs] = React.useState<BreadcrumbItem[]>([])
  const value = React.useMemo(() => ({ breadcrumbs, setBreadcrumbs }), [breadcrumbs])
  return <BreadcrumbContext.Provider value={value}>{children}</BreadcrumbContext.Provider>
}

export function useBreadcrumbs() {
  const ctx = React.useContext(BreadcrumbContext)
  if (!ctx) throw new Error('useBreadcrumbs must be within BreadcrumbProvider')
  return ctx.breadcrumbs
}

export function useSetBreadcrumbs(breadcrumbs: BreadcrumbItem[]) {
  const ctx = React.useContext(BreadcrumbContext)
  if (!ctx) throw new Error('useSetBreadcrumbs must be within BreadcrumbProvider')
  const { setBreadcrumbs } = ctx
  React.useEffect(() => {
    setBreadcrumbs(breadcrumbs)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(breadcrumbs)])
}
