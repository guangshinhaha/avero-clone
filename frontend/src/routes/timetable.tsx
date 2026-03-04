import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSetBreadcrumbs } from '@/hooks/use-breadcrumbs'

export const Route = createFileRoute('/timetable')({
  component: TimetablePage,
})

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8]

interface Slot {
  id: number
  class_name: string
  subject_name: string
  day_of_week: number
  period: number
}

function TimetablePage() {
  useSetBreadcrumbs([
    { label: 'Home', href: '/' },
    { label: 'Timetable', href: '/timetable' },
  ])

  const { data: slots = [], isLoading } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => api.get<Slot[]>('/timetable/me'),
  })

  const getSlot = (day: number, period: number) =>
    slots.find((s) => s.day_of_week === day && s.period === period)

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-xl font-semibold text-[var(--slate-12)]">My Timetable</h1>

      {isLoading ? (
        <div className="text-sm text-[var(--slate-11)]">Loading…</div>
      ) : (
        <div className="overflow-auto rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-[var(--slate-2)]">
                <th className="w-16 px-4 py-3 text-left text-xs font-medium text-[var(--slate-11)]">
                  Period
                </th>
                {DAYS.map((d) => (
                  <th
                    key={d}
                    className="px-4 py-3 text-left text-xs font-medium text-[var(--slate-11)]"
                  >
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => (
                <tr
                  key={p}
                  className="border-b transition-colors last:border-0 hover:bg-[var(--slate-2)]"
                >
                  <td className="px-4 py-3 text-xs font-medium text-[var(--slate-11)]">P{p}</td>
                  {[1, 2, 3, 4, 5].map((d) => {
                    const slot = getSlot(d, p)
                    return (
                      <td key={d} className="px-4 py-3">
                        {slot ? (
                          <div>
                            <div className="font-medium text-[var(--slate-12)]">
                              {slot.subject_name}
                            </div>
                            <div className="mt-0.5 text-xs text-[var(--twblue-9)]">
                              {slot.class_name}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[var(--slate-7)]">—</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
