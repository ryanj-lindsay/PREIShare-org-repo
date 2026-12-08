import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import ListingForm from '../../../components/listings/ListingForm'
import type { ListingField } from '../../../lib/listings/schema'
import { createListing } from '../../../server/listings'

// Under the protected /dashboard layout. Saving goes through the createListing server function,
// which validates again and sets the owner from the session.
export const Route = createFileRoute('/dashboard/listings/new')({
  head: () => ({ meta: [{ title: 'New property listing · PREIshare' }] }),
  component: NewListingPage,
})

function NewListingPage() {
  const router = useRouter()

  async function save(values: Record<ListingField, string>) {
    const result = await createListing({ data: values })
    if (result.ok) {
      await router.invalidate()
      await router.navigate({ to: '/dashboard/listings' })
      return null
    }
    if (result.code === 'not_authenticated') {
      await router.navigate({ to: '/auth/login', search: { redirect: '/dashboard/listings/new' } })
      return null
    }
    return { message: result.message, fieldErrors: result.fieldErrors }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
        Add a property you are offering. You can list it as a draft and change the status later.
      </p>
      <ListingForm
        submitLabel="Save listing"
        onSubmit={save}
        secondaryAction={
          <Link to="/dashboard/listings" className="text-sm font-semibold">
            Cancel
          </Link>
        }
      />
    </div>
  )
}
