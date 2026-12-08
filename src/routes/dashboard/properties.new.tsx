import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getAuthenticatedUser } from '../../lib/auth/session'
import { PROPERTY_TYPES } from '../../lib/listings/schema'
import { createSupabaseServerClient } from '../../lib/supabase.server'
import type { ListingPropertyType, PropertyInsert, PropertyRow, PropertyStatusValue } from '../../lib/supabase.types'
import { PROPERTY_STATUSES } from './properties'

/**
 * /dashboard/properties/new — add a property owned by the signed-in sponsor.
 *
 * The insert runs in a server function through the server-only, session-aware client
 * (src/lib/supabase.server.ts). The owner (sponsor_id) is taken from the verified session, never
 * from the form, and the INSERT policy `WITH CHECK (sponsor_id = auth.uid())` backs that up in
 * Postgres. Columns match supabase/migrations/20250321000000_sponsors_properties_rls.sql as altered by
 * 20250315000000_enable_pgvector_properties.sql (name → title).
 */

const FIELDS = ['title', 'address_line1', 'city', 'state', 'postal_code', 'property_type', 'unit_count', 'status'] as const
type Field = (typeof FIELDS)[number]
type FieldErrors = Partial<Record<Field, string>>
type PropertyValues = Omit<PropertyInsert, 'id' | 'sponsor_id' | 'description' | 'embedding' | 'created_at' | 'updated_at'>

const TYPE_VALUES = new Set<string>(PROPERTY_TYPES.map((type) => type.value))
const STATUS_VALUES = new Set<string>(PROPERTY_STATUSES.map((status) => status.value))

/** Same rules as the table's CHECK constraints, so mistakes get a readable message first. */
function validateProperty(input: unknown): { ok: true; values: PropertyValues } | { ok: false; fieldErrors: FieldErrors } {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const text = (field: Field) => (typeof source[field] === 'string' ? (source[field] as string).trim() : '')
  const fieldErrors: FieldErrors = {}

  const title = text('title')
  if (title.length < 3 || title.length > 120) fieldErrors.title = 'Name must be 3–120 characters.'
  const address = text('address_line1')
  if (!address || address.length > 200) fieldErrors.address_line1 = 'Enter the street address.'
  const city = text('city')
  if (!city || city.length > 100) fieldErrors.city = 'Enter the city.'
  const state = text('state').toUpperCase()
  if (!/^[A-Z]{2}$/.test(state)) fieldErrors.state = 'Use the two-letter state code, like UT.'
  const postal = text('postal_code')
  if (postal && !/^[0-9]{5}(-[0-9]{4})?$/.test(postal)) fieldErrors.postal_code = 'Use a 5-digit ZIP code (or ZIP+4).'
  const type = text('property_type')
  if (!TYPE_VALUES.has(type)) fieldErrors.property_type = 'Choose a property type.'
  const unitsText = text('unit_count').replace(/,/g, '')
  const units = unitsText ? Number(unitsText) : null
  if (units !== null && (!Number.isInteger(units) || units < 1 || units > 10000)) {
    fieldErrors.unit_count = 'Units must be a whole number from 1 to 10,000.'
  }
  const status = text('status') || 'owned'
  if (!STATUS_VALUES.has(status)) fieldErrors.status = 'Choose a status.'

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors }
  return {
    ok: true,
    values: {
      title,
      address_line1: address,
      city,
      state,
      postal_code: postal || null,
      property_type: type as ListingPropertyType,
      unit_count: units,
      status: status as PropertyStatusValue,
    },
  }
}

export type CreatePropertyResult =
  | { ok: true; property: PropertyRow }
  | { ok: false; code: 'not_authenticated' | 'invalid' | 'forbidden' | 'server_error'; message: string; fieldErrors?: FieldErrors }

export const createProperty = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => input)
  .handler(async ({ data: input }): Promise<CreatePropertyResult> => {
    const user = await getAuthenticatedUser()
    if (!user) return { ok: false, code: 'not_authenticated', message: 'Your session has ended. Please sign in again.' }

    const result = validateProperty(input)
    if (!result.ok) {
      return { ok: false, code: 'invalid', message: 'Please fix the highlighted fields.', fieldErrors: result.fieldErrors }
    }

    const supabase = createSupabaseServerClient()
    const { data, error } = await supabase
      .from('properties')
      .insert({ ...result.values, sponsor_id: user.id }) // owner from the session only
      .select('*')
      .single()

    if (error) {
      console.error('[properties] create failed:', error.code, error.message)
      if (error.code === '42501') {
        return { ok: false, code: 'forbidden', message: 'You are not allowed to add a property for that account.' }
      }
      if (error.code === '23514') {
        return { ok: false, code: 'invalid', message: 'One of the values is not allowed. Please check the form.' }
      }
      return { ok: false, code: 'server_error', message: 'We could not save that property. Please try again.' }
    }
    return { ok: true, property: data }
  })

export const Route = createFileRoute('/dashboard/properties/new')({
  head: () => ({ meta: [{ title: 'Add a property · PREIshare' }] }),
  component: NewPropertyPage,
})

const EMPTY: Record<Field, string> = {
  title: '',
  address_line1: '',
  city: '',
  state: '',
  postal_code: '',
  property_type: '',
  unit_count: '',
  status: 'owned',
}

function NewPropertyPage() {
  const router = useRouter()
  const formId = useId()
  const [values, setValues] = useState<Record<Field, string>>(EMPTY)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const id = (field: Field) => `${formId}-${field}`
  const errorId = (field: Field) => `${formId}-${field}-error`
  const update = (field: Field, value: string) => setValues((current) => ({ ...current, [field]: value }))
  const describe = (field: Field) => ({
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? errorId(field) : undefined,
  })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    const check = validateProperty(values)
    if (!check.ok) {
      setFieldErrors(check.fieldErrors)
      setMessage('Please fix the highlighted fields.')
      return
    }
    setFieldErrors({})
    setBusy(true)
    try {
      const result = await createProperty({ data: values })
      if (result.ok) {
        await router.invalidate()
        await router.navigate({ to: '/dashboard/properties' })
        return
      }
      if (result.code === 'not_authenticated') {
        await router.navigate({ to: '/login', search: { redirect: '/dashboard/properties/new' } })
        return
      }
      setMessage(result.message) // stay on the form; nothing was saved
      setFieldErrors(result.fieldErrors ?? {})
    } catch {
      setMessage('We could not save that property. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const inputClass =
    'mt-1 w-full rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-2 text-[var(--sea-ink)]'

  function field(name: Field, label: string, control: ReactNode, hint?: string) {
    return (
      <div>
        <label htmlFor={id(name)} className="text-sm font-semibold text-[var(--sea-ink)]">
          {label}
        </label>
        {control}
        {hint && !fieldErrors[name] ? <p className="mb-0 mt-1 text-xs text-[var(--sea-ink-soft)]">{hint}</p> : null}
        {fieldErrors[name] ? (
          <p id={errorId(name)} className="mb-0 mt-1 text-sm text-red-700">
            {fieldErrors[name]}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="max-w-3xl space-y-4">
      <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
        Add a building or parcel you own or manage. It is saved to your account only.
      </p>
      <form onSubmit={handleSubmit} noValidate className="island-shell space-y-4 rounded-2xl p-5 sm:p-6">
        {message ? (
          <p role="alert" className="m-0 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
            {message}
          </p>
        ) : null}

        {field('title', 'Property name', <input id={id('title')} value={values.title} onChange={(e) => update('title', e.target.value)} className={inputClass} {...describe('title')} />)}
        {field('address_line1', 'Street address', <input id={id('address_line1')} autoComplete="street-address" value={values.address_line1} onChange={(e) => update('address_line1', e.target.value)} className={inputClass} {...describe('address_line1')} />)}

        <div className="grid gap-4 sm:grid-cols-3">
          {field('city', 'City', <input id={id('city')} autoComplete="address-level2" value={values.city} onChange={(e) => update('city', e.target.value)} className={inputClass} {...describe('city')} />)}
          {field('state', 'State', <input id={id('state')} maxLength={2} autoComplete="address-level1" value={values.state} onChange={(e) => update('state', e.target.value)} className={inputClass} {...describe('state')} />, 'Two letters, like UT')}
          {field('postal_code', 'ZIP code (optional)', <input id={id('postal_code')} inputMode="numeric" autoComplete="postal-code" value={values.postal_code} onChange={(e) => update('postal_code', e.target.value)} className={inputClass} {...describe('postal_code')} />)}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {field(
            'property_type',
            'Property type',
            <select id={id('property_type')} value={values.property_type} onChange={(e) => update('property_type', e.target.value)} className={inputClass} {...describe('property_type')}>
              <option value="">Choose…</option>
              {PROPERTY_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>,
          )}
          {field('unit_count', 'Units (optional)', <input id={id('unit_count')} inputMode="numeric" value={values.unit_count} onChange={(e) => update('unit_count', e.target.value)} className={inputClass} {...describe('unit_count')} />)}
          {field(
            'status',
            'Status',
            <select id={id('status')} value={values.status} onChange={(e) => update('status', e.target.value)} className={inputClass} {...describe('status')}>
              {PROPERTY_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>,
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="button-primary min-h-10 rounded-xl px-4 py-2 font-semibold disabled:opacity-60">
            {busy ? 'Saving…' : 'Save property'}
          </button>
          <Link to="/dashboard/properties" className="text-sm font-semibold">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
