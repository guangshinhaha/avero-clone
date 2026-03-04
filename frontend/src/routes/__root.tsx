import { createRootRoute, Outlet, useRouterState } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'

import { AuthProvider } from '@/lib/auth'
import { BreadcrumbProvider } from '@/hooks/use-breadcrumbs'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { AppHeader } from '@/components/layout/app-header'
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar'

export const Route = createRootRoute({
  component: RootComponent,
})

const queryClient = new QueryClient()

function RootComponent() {
  const matches = useRouterState({ select: (s) => s.matches })
  const isGuestRoute = matches.some((m) => (m.routeId as string)?.includes('_guest'))

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BreadcrumbProvider>
          {isGuestRoute ? (
            <Outlet />
          ) : (
            <AuthenticatedLayout />
          )}
          <Toaster position="bottom-center" />
        </BreadcrumbProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}

function AuthenticatedLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="h-screen overflow-hidden">
        <AppHeader />
        <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-[var(--slate-1)]">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
