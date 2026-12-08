import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { FieldErrors, ListingField } from '../../lib/listings/schema'
import { LISTING_STATUSES, PROPERTY_TYPES, validateListingCreate } from '../../lib/listings/schema'

export interface ListingFormProps {
  /** Text on the submit button. */
  submitLabel: string
  /**
   * Saves the listing (the page passes the createListing server function). Resolve with null
   * on success, or with a message and field errors to show.
   */
  onSubmit: (values: Record<ListingField, string>) => Promise<{ message: string; fieldErrors?: FieldErrors } | null>
  /** Optional extra controls next to the submit button, such as a Cancel link. */
  secondaryAction?: ReactNode
}

const EMPTY: Record<ListingField, string> = {
  title: '',
  address_line1: '',
  city: '',
  state: '',
  postal_code: '',
  property_type: '',
  asking_price: '',
  status: 'draft',
  description: '',
}

/**
 * The create-listing form. Every input has a visible label; field errors appear under their
 * field and a summary appears in an alert. It checks the input with the shared schema before
 * submitting, and the server checks it again.
 */
export default function ListingForm({ submitLabel, onSubmit, secondaryAction }: ListingFormProps) {
  const formId = useId()
  const [values, setValues] = useState<Record<ListingField, string>>(EMPTY)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const id = (field: ListingField) => `${formId}-${field}`
  const errorId = (field: ListingField) => `${formId}-${field}-error`

  function update(field: ListingField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)

    const check = validateListingCreate(values)
    if (!check.ok) {
      setFieldErrors(check.fieldErrors)
      setMessage(check.message)
      return
    }

    setFieldErrors({})
    setBusy(true)
    try {
      const failure = await onSubmit(values)
      if (failure) {
        setMessage(failure.message)
        setFieldErrors(failure.fieldErrors ?? {})
      }
    } catch {
      setMessage('We could not save that right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const inputClass =
    'mt-1 w-full rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-2 text-[var(--sea-ink)]'

  function Field({ field, label, children, hint }: { field: ListingField; label: string; children: ReactNode; hint?: string }) {
    return (
      <div>
        <label htmlFor={id(field)} className="text-sm font-semibold text-[var(--sea-ink)]">
          {label}
        </label>
        {children}
        {hint && !fieldErrors[field] ? <p className="mb-0 mt-1 text-xs text-[var(--sea-ink-soft)]">{hint}</p> : null}
        {fieldErrors[field] ? (
          <p id={errorId(field)} className="mb-0 mt-1 text-sm text-red-700">
            {fieldErrors[field]}
          </p>
        ) : null}
      </div>
    )
  }

  const describe = (field: ListingField) => ({
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? errorId(field) : undefined,
  })

  return (
    <form onSubmit={handleSubmit} noValidate className="island-shell space-y-4 rounded-2xl p-5 sm:p-6">
      {message ? (
        <p role="alert" className="m-0 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {message}
        </p>
      ) : null}

      {Field({
        field: 'title',
        label: 'Listing title',
        children: (
          <input id={id('title')} required value={values.title} onChange={(e) => update('title', e.target.value)} className={inputClass} {...describe('title')} />
        ),
      })}

      {Field({
        field: 'address_line1',
        label: 'Street address',
        children: (
          <input id={id('address_line1')} required autoComplete="street-address" value={values.address_line1} onChange={(e) => update('address_line1', e.target.value)} className={inputClass} {...describe('address_line1')} />
        ),
      })}

      <div className="grid gap-4 sm:grid-cols-3">
        {Field({
          field: 'city',
          label: 'City',
          children: (
            <input id={id('city')} required autoComplete="address-level2" value={values.city} onChange={(e) => update('city', e.target.value)} className={inputClass} {...describe('city')} />
          ),
        })}
        {Field({
          field: 'state',
          label: 'State',
          hint: 'Two letters, like UT',
          children: (
            <input id={id('state')} required maxLength={2} autoComplete="address-level1" value={values.state} onChange={(e) => update('state', e.target.value)} className={inputClass} {...describe('state')} />
          ),
        })}
        {Field({
          field: 'postal_code',
          label: 'ZIP code (optional)',
          children: (
            <input id={id('postal_code')} inputMode="numeric" autoComplete="postal-code" value={values.postal_code} onChange={(e) => update('postal_code', e.target.value)} className={inputClass} {...describe('postal_code')} />
          ),
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {Field({
          field: 'property_type',
          label: 'Property type',
          children: (
            <select id={id('property_type')} required value={values.property_type} onChange={(e) => update('property_type', e.target.value)} className={inputClass} {...describe('property_type')}>
              <option value="">Choose…</option>
              {PROPERTY_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          ),
        })}
        {Field({
          field: 'asking_price',
          label: 'Asking price (USD)',
          hint: 'Whole dollars, like 350000',
          children: (
            <input id={id('asking_price')} required inputMode="numeric" value={values.asking_price} onChange={(e) => update('asking_price', e.target.value)} className={inputClass} {...describe('asking_price')} />
          ),
        })}
        {Field({
          field: 'status',
          label: 'Status',
          children: (
            <select id={id('status')} value={values.status} onChange={(e) => update('status', e.target.value)} className={inputClass} {...describe('status')}>
              {LISTING_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          ),
        })}
      </div>

      {Field({
        field: 'description',
        label: 'Description (optional)',
        children: (
          <textarea id={id('description')} rows={4} maxLength={2000} value={values.description} onChange={(e) => update('description', e.target.value)} className={inputClass} {...describe('description')} />
        ),
      })}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="min-h-10 rounded-xl button-primary px-4 py-2 font-semibold disabled:opacity-60">
          {busy ? 'Saving…' : submitLabel}
        </button>
        {secondaryAction}
      </div>
    </form>
  )
}
