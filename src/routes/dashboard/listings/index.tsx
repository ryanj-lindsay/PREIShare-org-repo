import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import ListingCard from '../../../components/listings/ListingCard'
import { documentTitle } from '../../../components/layout/navConfig'
import { listMyListings } from '../../../server/listings'

// Lives under the protected /dashboard layout, so only signed-in sponsors reach it.
// The loader runs the listMyListings server function: rows come from Postgres, scoped to the
// sponsor by their session and row-level security.
export const Route = createFileRoute('/dashboard/listings/')({
  head: () => ({ meta: [{ title: documentTitle('/dashboard/listings') }] }),
  loader: async ({ location }) => {
    const result = await listMyListings()
    if (!result.ok && result.code === 'not_authenticated') {
      throw redirect({ to: '/auth/login', search: { redirect: location.href } })
    }
    return result
  },
  pendingComponent: ListingsLoading,
  component: ListingsPage,
})

function ListingsLoading() {
  return (
    <p role="status" className="m-0 text-[var(--sea-ink-soft)]">
      Loading your listings…
    </p>
  )
}

function NewListingLink() {
  return (
    <Link
      to="/dashboard/listings/new"
      className="inline-flex min-h-10 items-center rounded-xl button-primary px-4 py-2 font-semibold"
    >
      Add a listing
    </Link>
  )
}

function ListingsPage() {
  const result = Route.useLoaderData()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
          Properties you have listed on PREIshare. Saved in the database — only you can see them.
        </p>
        <NewListingLink />
      </div>

      {!result.ok ? (
        <p role="alert" className="m-0 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {result.message}
        </p>
      ) : result.data.length === 0 ? (
        <section className="island-shell rounded-2xl p-6 text-center">
          <h2 className="mb-2 mt-0 text-lg font-semibold text-[var(--sea-ink)]">No properties yet</h2>
          <p className="mb-4 mt-0 text-sm text-[var(--sea-ink-soft)]">
            Add your first property and it will show up here.
          </p>
          <NewListingLink />
        </section>
      ) : (
        <ul className="m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
          {result.data.map((listing) => (
            <li key={listing.id}>
              <ListingCard listing={listing} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
