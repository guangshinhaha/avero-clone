import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSetBreadcrumbs } from '@/hooks/use-breadcrumbs'

export const Route = createFileRoute('/profile')({
  component: ProfilePage,
})

interface Profile {
  id: number
  email: string
  role: string
  nric_masked: string
  emp_id: string
  designation: string
  department: string
}

function ProfilePage() {
  useSetBreadcrumbs([
    { label: 'Home', href: '/' },
    { label: 'Profile', href: '/profile' },
  ])

  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<Profile>('/users/me'),
  })

  const fields = [
    { label: 'Email', value: data?.email },
    { label: 'Role', value: data?.role },
    { label: 'NRIC', value: data?.nric_masked || '—' },
    { label: 'Employee ID', value: data?.emp_id || '—' },
    { label: 'Designation', value: data?.designation || '—' },
    { label: 'Department', value: data?.department || '—' },
  ]

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <h1 className="text-xl font-semibold text-[var(--slate-12)]">My Profile</h1>

      {isLoading ? (
        <div className="text-sm text-[var(--slate-11)]">Loading…</div>
      ) : (
        <div className="max-w-lg rounded-xl border bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold text-[var(--slate-12)]">
            Personal Particulars
          </h2>
          <dl className="flex flex-col gap-3">
            {fields.map(({ label, value }) => (
              <div key={label} className="flex gap-4">
                <dt className="w-32 shrink-0 text-sm text-[var(--slate-11)]">{label}</dt>
                <dd className="text-sm capitalize text-[var(--slate-12)]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </main>
  )
}
