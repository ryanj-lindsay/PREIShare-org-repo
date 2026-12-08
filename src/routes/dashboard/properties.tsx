import { Link, Outlet, createFileRoute, redirect, useChildMatches } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { documentTitle } from '../../components/layout/navConfig'
import { getAuthenticatedUser } from '../../lib/auth/session'
import { PROPERTY_TYPES } from '../../lib/listings/schema'
import { formatDate } from '../../lib/format'
import { createSupabaseServerClient } from '../../lib/supabase.server'
import type { PropertyRow, PropertyStatusValue } from '../../lib/supabase.types'

/**
 * /dashboard/properties — the signed-in sponsor's properties, loaded from Postgres.
 *
 * Security: this route sits under the /dashboard session guard, and the data comes from a server
 * function that (1) re-checks the session and (2) queries through the server-only, session-aware
 * client, so Postgres row-level security (`sponsor_id = auth.uid()`) decides which rows come back.
 * The browser never receives other sponsors' rows to filter.
 */

export type PropertyListResult =
  | { ok: true; properties: PropertyRow[] }
  | { ok: false; code: 'not_authenticated' | 'server_error'; message: string }

export const listMyProperties = createServerFn({ method: 'GET' }).handler(
  async (): Promise<PropertyListResult> => {
    const user = await getAuthenticatedUser()
    if (!user) return { ok: false, code: 'not_authenticated', message: 'Please sign in again.' }

    const supabase = createSupabaseServerClient()
    const { data, error } = await supabase
      .from('properties')
      .select('*')
      .eq('sponsor_id', user.id) // required: RLS also lets signed-in users read public catalog rows (sponsor_id null)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('[properties] list failed:', error.message) // details stay in server logs
      return { ok: false, code: 'server_error', message: 'We could not load your properties right now.' }
    }
    return { ok: true, properties: data }
  },
)

export const PROPERTY_STATUSES: readonly { value: PropertyStatusValue; label: string }[] = [
  { value: 'acquiring', label: 'Acquiring' },
  { value: 'owned', label: 'Owned' },
  { value: 'renovating', label: 'Renovating' },
  { value: 'stabilized', label: 'Stabilized' },
  { value: 'sold', label: 'Sold' },
]

export const Route = createFileRoute('/dashboard/properties')({
  head: () => ({ meta: [{ title: documentTitle('/dashboard/properties') }] }),
  loader: async ({ location }) => {
    const result = await listMyProperties()
    if (!result.ok && result.code === 'not_authenticated') {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    return result
  },
  pendingComponent: () => (
    <p role="status" className="m-0 text-[var(--sea-ink-soft)]">
      Loading your properties…
    </p>
  ),
  component: PropertiesRoute,
})

function labelFor(options: readonly { value: string; label: string }[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? value
}

/** When a child page (the new-property form) is open, show it instead of the list. */
function PropertiesRoute() {
  const childMatches = useChildMatches()
  return childMatches.length > 0 ? <Outlet /> : <PropertiesList />
}

function PropertyCard({ property }: { property: PropertyRow }) {
  const address = [property.address_line1, `${property.city}, ${property.state}`, property.postal_code]
    .filter(Boolean)
    .join(' · ')
  return (
    <article className="island-shell rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="m-0 break-words text-lg font-semibold text-[var(--sea-ink)]">{property.title}</h2>
        <span className="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1 text-xs font-semibold text-[var(--sea-ink-soft)]">
          {labelFor(PROPERTY_STATUSES, property.status)}
        </span>
      </div>
      <p className="mb-0 mt-1 break-words text-sm text-[var(--sea-ink-soft)]">{address}</p>
      <dl className="mb-0 mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-[var(--sea-ink-soft)]">Type</dt>
        <dd className="m-0 text-[var(--sea-ink)]">{labelFor(PROPERTY_TYPES, property.property_type)}</dd>
        <dt className="text-[var(--sea-ink-soft)]">Units</dt>
        <dd className="m-0 text-[var(--sea-ink)]">{property.unit_count ?? '—'}</dd>
        <dt className="text-[var(--sea-ink-soft)]">Added</dt>
        <dd className="m-0 text-[var(--sea-ink)]">
          <time dateTime={property.created_at}>{formatDate(property.created_at)}</time>
        </dd>
      </dl>
    </article>
  )
}

function AddPropertyLink() {
  return (
    <Link to="/dashboard/properties/new" className="button-primary inline-flex min-h-10 items-center rounded-xl px-4 py-2 font-semibold">
      Add a property
    </Link>
  )
}

function PropertiesList() {
  const result = Route.useLoaderData()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
          Buildings and land you own or manage. Saved in the database — only you can see them.
        </p>
        <AddPropertyLink />
      </div>

      {!result.ok ? (
        <p role="alert" className="m-0 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {result.message}
        </p>
      ) : result.properties.length === 0 ? (
        <section className="island-shell rounded-2xl p-6 text-center">
          <h2 className="mb-2 mt-0 text-lg font-semibold text-[var(--sea-ink)]">No properties yet</h2>
          <p className="mb-4 mt-0 text-sm text-[var(--sea-ink-soft)]">
            Properties you add will show up here.
          </p>
          <AddPropertyLink />
        </section>
      ) : (
        <ul className="m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
          {result.properties.map((property) => (
            <li key={property.id}>
              <PropertyCard property={property} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
