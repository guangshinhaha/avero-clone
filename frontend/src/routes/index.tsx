import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSetBreadcrumbs } from '@/hooks/use-breadcrumbs'
import { StatCard } from '@/components/dashboard/stat-card'
import { AnnouncementsWidget } from '@/components/dashboard/announcements-widget'
import { QuickLinksWidget } from '@/components/dashboard/quick-links-widget'
import { useAuth } from '@/lib/auth'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  useSetBreadcrumbs([{ label: 'Home', href: '/' }])
  const { user } = useAuth()

  const { data: summary } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () =>
      api.get<{ pending_tasks: number; unread_notifications: number; today_classes: number }>(
        '/dashboard/summary',
      ),
  })

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--slate-12)]">
          {greeting}, {user?.name ?? 'Teacher'}
        </h1>
        <p className="mt-1 text-sm text-[var(--slate-11)]">
          {new Date().toLocaleDateString('en-SG', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </p>
      </div>

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Pending Tasks" value={summary?.pending_tasks ?? 0} />
        <StatCard label="Notifications" value={summary?.unread_notifications ?? 0} />
        <StatCard label="Classes Today" value={summary?.today_classes ?? 0} />
      </section>

      <div className="grid grid-cols-2 gap-4">
        <AnnouncementsWidget />
        <QuickLinksWidget />
      </div>
    </main>
  )
}
