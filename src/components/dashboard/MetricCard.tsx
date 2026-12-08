export interface MetricCardProps {
  /** What the figure is, for example "Current value". */
  label: string
  /** The figure, already formatted for people, for example "$203,000". */
  value: string
  /** Optional short context under the figure, for example "Latest quarterly estimate". */
  hint?: string
}

/**
 * One labeled investor figure on the dashboard. Presentational only: it shows what it is given
 * and never fetches data. Example (mock values):
 * <MetricCard label="Current value" value="$203,000" hint="Latest quarterly estimate" />
 */
export default function MetricCard({ label, value, hint }: MetricCardProps) {
  return (
    <article className="island-shell rounded-2xl p-5">
      <h2 className="m-0 text-sm font-semibold text-[var(--sea-ink-soft)]">{label}</h2>
      <p className="mb-0 mt-2 break-words text-2xl font-bold text-[var(--sea-ink)]">{value}</p>
      {hint ? <p className="mb-0 mt-1 text-xs text-[var(--sea-ink-soft)]">{hint}</p> : null}
    </article>
  )
}
