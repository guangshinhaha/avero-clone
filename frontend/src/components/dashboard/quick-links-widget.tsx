import { Link } from '@tanstack/react-router'
import { ClipboardCheck, CalendarOff, Building2, CalendarDays } from 'lucide-react'

const links = [
  { label: 'Mark Attendance', href: '/attendance', icon: ClipboardCheck },
  { label: 'Submit Leave', href: '/leave', icon: CalendarOff },
  { label: 'Book Venue', href: '/bookings', icon: Building2 },
  { label: 'View Timetable', href: '/timetable', icon: CalendarDays },
]

export function QuickLinksWidget() {
  return (
    <div className="rounded-xl border bg-white p-5">
      <h2 className="mb-3 text-sm font-semibold text-[var(--slate-12)]">Quick Links</h2>
      <div className="flex flex-col gap-1">
        {links.map((l) => (
          <Link
            key={l.href}
            to={l.href}
            className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-[var(--slate-11)] transition-colors hover:bg-[var(--slate-3)] hover:text-[var(--slate-12)]"
          >
            <l.icon className="size-4 text-[var(--twblue-9)]" />
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
