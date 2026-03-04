interface Props {
  label: string
  value: number
}

export function StatCard({ label, value }: Props) {
  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="text-2xl font-semibold text-[var(--slate-12)]">{value}</div>
      <div className="mt-1 text-sm text-[var(--slate-11)]">{label}</div>
    </div>
  )
}
