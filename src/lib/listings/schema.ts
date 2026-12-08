import type { ListingInsert, ListingPropertyType, ListingRow, ListingStatusValue } from '../supabase/types'

/**
 * Validation for property listing input, shared by the server functions (src/server/listings.ts)
 * and the listing form. Rules match docs/data-model/property-listings-schema.md and the CHECK
 * constraints in supabase/migrations/20250321000000_property_listings.sql, so bad input is
 * rejected with a readable message before it reaches Postgres.
 *
 * Only the fields below are ever read from input. id, owner_id, and timestamps are not
 * accepted: the database and the signed-in session supply them.
 */

export type { ListingRow }

export const PROPERTY_TYPES: readonly { value: ListingPropertyType; label: string }[] = [
  { value: 'single_family', label: 'Single-family home' },
  { value: 'multi_family', label: 'Multi-family' },
  { value: 'condo', label: 'Condo' },
  { value: 'townhouse', label: 'Townhouse' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'mixed_use', label: 'Mixed use' },
  { value: 'land', label: 'Land' },
]

export const LISTING_STATUSES: readonly { value: ListingStatusValue; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'in_review', label: 'In review' },
  { value: 'active', label: 'Active' },
  { value: 'under_contract', label: 'Under contract' },
  { value: 'closed', label: 'Closed' },
  { value: 'withdrawn', label: 'Withdrawn' },
]

/** The listing fields a sponsor can fill in. */
export const LISTING_FIELDS = [
  'title',
  'address_line1',
  'city',
  'state',
  'postal_code',
  'property_type',
  'asking_price',
  'status',
  'description',
] as const
export type ListingField = (typeof LISTING_FIELDS)[number]

/** Validated values for a new listing, ready to insert (owner_id comes from the session). */
export type ListingCreateValues = Omit<ListingInsert, 'id' | 'owner_id' | 'created_at' | 'updated_at'> & {
  status: ListingStatusValue
  postal_code: string | null
  description: string | null
}

/** Validated values for an update: any subset of the sponsor-editable fields. */
export type ListingUpdateValues = Partial<ListingCreateValues>

export type FieldErrors = Partial<Record<ListingField, string>>

export type ValidationResult<T> =
  | { ok: true; values: T }
  | { ok: false; message: string; fieldErrors: FieldErrors }

const PROPERTY_TYPE_VALUES = new Set<string>(PROPERTY_TYPES.map((type) => type.value))
const STATUS_VALUES = new Set<string>(LISTING_STATUSES.map((status) => status.value))

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : ''
}

/** Checks one field. Returns [normalized value, error message or undefined]. */
function checkField(field: ListingField, raw: unknown): [unknown, string | undefined] {
  const text = asText(raw)
  switch (field) {
    case 'title':
      return [text, text.length < 3 || text.length > 120 ? 'Title must be 3–120 characters.' : undefined]
    case 'address_line1':
      return [text, text.length < 1 || text.length > 200 ? 'Enter the street address.' : undefined]
    case 'city':
      return [text, text.length < 1 || text.length > 100 ? 'Enter the city.' : undefined]
    case 'state': {
      const code = text.toUpperCase()
      return [code, /^[A-Z]{2}$/.test(code) ? undefined : 'Use the two-letter state code, like UT.']
    }
    case 'postal_code':
      if (!text) return [null, undefined]
      return [text, /^[0-9]{5}(-[0-9]{4})?$/.test(text) ? undefined : 'Use a 5-digit ZIP code (or ZIP+4).']
    case 'property_type':
      return [text, PROPERTY_TYPE_VALUES.has(text) ? undefined : 'Choose a property type.']
    case 'asking_price': {
      const digits = text.replace(/[$,\s]/g, '')
      const amount = /^[0-9]+$/.test(digits) ? Number(digits) : Number.NaN
      const valid = Number.isSafeInteger(amount) && amount > 0
      return [amount, valid ? undefined : 'Enter the asking price in whole dollars, greater than 0.']
    }
    case 'status':
      if (!text) return ['draft', undefined]
      return [text, STATUS_VALUES.has(text) ? undefined : 'Choose a status.']
    case 'description':
      if (!text) return [null, undefined]
      return [text, text.length > 2000 ? 'Keep the description under 2,000 characters.' : undefined]
  }
}

function readInput(input: unknown): Record<string, unknown> {
  if (input instanceof FormData) return Object.fromEntries(input.entries())
  if (input && typeof input === 'object') return input as Record<string, unknown>
  return {}
}

/** Validates a full new listing. Every required field must be present and valid. */
export function validateListingCreate(input: unknown): ValidationResult<ListingCreateValues> {
  const source = readInput(input)
  const values: Record<string, unknown> = {}
  const fieldErrors: FieldErrors = {}
  for (const field of LISTING_FIELDS) {
    const [value, error] = checkField(field, source[field])
    if (error) fieldErrors[field] = error
    else values[field] = value
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, message: 'Please fix the highlighted fields.', fieldErrors }
  }
  return { ok: true, values: values as ListingCreateValues }
}

/** Validates the fields present in an update; fields that are not sent are left unchanged. */
export function validateListingUpdate(input: unknown): ValidationResult<ListingUpdateValues> {
  const source = readInput(input)
  const values: Record<string, unknown> = {}
  const fieldErrors: FieldErrors = {}
  for (const field of LISTING_FIELDS) {
    if (!(field in source)) continue
    const [value, error] = checkField(field, source[field])
    if (error) fieldErrors[field] = error
    else values[field] = value
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, message: 'Please fix the highlighted fields.', fieldErrors }
  }
  if (Object.keys(values).length === 0) {
    return { ok: false, message: 'Nothing to update.', fieldErrors: {} }
  }
  return { ok: true, values: values as ListingUpdateValues }
}
