import type { ListingRow } from '../../lib/listings/schema'
import { LISTING_STATUSES, PROPERTY_TYPES } from '../../lib/listings/schema'
import { formatDate, formatUsd } from '../../lib/format'

export interface ListingCardProps {
  /** One listing row as returned by the listings server functions. */
  listing: ListingRow
}

function labelFor(options: readonly { value: string; label: string }[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? value
}

/** One property listing: title, status, address, type, price, and when it was added. Presentational only. */
export default function ListingCard({ listing }: ListingCardProps) {
  const address = [listing.address_line1, `${listing.city}, ${listing.state}`, listing.postal_code]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className="island-shell rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="m-0 break-words text-lg font-semibold text-[var(--sea-ink)]">{listing.title}</h2>
        <span className="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1 text-xs font-semibold text-[var(--sea-ink-soft)]">
          {labelFor(LISTING_STATUSES, listing.status)}
        </span>
      </div>
      <p className="mb-0 mt-1 break-words text-sm text-[var(--sea-ink-soft)]">{address}</p>
      <dl className="mb-0 mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-[var(--sea-ink-soft)]">Asking price</dt>
        <dd className="m-0 font-semibold text-[var(--sea-ink)]">{formatUsd(listing.asking_price)}</dd>
        <dt className="text-[var(--sea-ink-soft)]">Type</dt>
        <dd className="m-0 text-[var(--sea-ink)]">{labelFor(PROPERTY_TYPES, listing.property_type)}</dd>
        <dt className="text-[var(--sea-ink-soft)]">Added</dt>
        <dd className="m-0 text-[var(--sea-ink)]">
          <time dateTime={listing.created_at}>{formatDate(listing.created_at)}</time>
        </dd>
      </dl>
      {listing.description ? (
        <p className="mb-0 mt-3 whitespace-pre-line break-words text-sm text-[var(--sea-ink)]">{listing.description}</p>
      ) : null}
    </article>
  )
}
