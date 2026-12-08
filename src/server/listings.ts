import { createServerFn } from '@tanstack/react-start'
import { getAuthenticatedUser } from '../lib/auth/session'
import type { FieldErrors, ListingRow } from '../lib/listings/schema'
import { validateListingCreate, validateListingUpdate } from '../lib/listings/schema'
import { createSupabaseServerClient } from '../lib/supabase.server'

/**
 * Server functions for a sponsor's property listings. They run only on the server: the browser
 * calls them over RPC and never sees a Supabase key beyond the public anon key.
 *
 * Every function checks the session first (getAuthenticatedUser), uses the server Supabase
 * client with the sponsor's own session so row-level security applies, and reads only the
 * fields allowed by src/lib/listings/schema.ts. The owner is always the signed-in sponsor,
 * never a value from the request.
 */

/** Result of a listing operation. Errors are safe to show; database details are logged, not returned. */
export type ListingResult<T> =
  | { ok: true; data: T }
  | {
      ok: false
      code: 'not_authenticated' | 'invalid' | 'not_found' | 'server_error'
      message: string
      fieldErrors?: FieldErrors
    }

const NOT_SIGNED_IN = {
  ok: false,
  code: 'not_authenticated',
  message: 'Your session has ended. Please sign in again.',
} as const

const SAVE_FAILED = {
  ok: false,
  code: 'server_error',
  message: 'We could not save that right now. Please try again.',
} as const

/** Loader: the signed-in sponsor's listings, newest first. */
export const listMyListings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ListingResult<ListingRow[]>> => {
    const user = await getAuthenticatedUser()
    if (!user) return NOT_SIGNED_IN

    const supabase = createSupabaseServerClient()
    const { data, error } = await supabase
      .from('property_listings')
      .select('*')
      .eq('owner_id', user.id) // RLS already limits rows to the owner; this keeps the intent explicit.
      .order('created_at', { ascending: false })

    if (error) {
      console.error('[listings] list failed:', error.message)
      return { ok: false, code: 'server_error', message: 'We could not load your listings right now.' }
    }
    return { ok: true, data }
  },
)

/** Action: creates a listing owned by the signed-in sponsor. */
export const createListing = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => input)
  .handler(async ({ data: input }): Promise<ListingResult<ListingRow>> => {
    const user = await getAuthenticatedUser()
    if (!user) return NOT_SIGNED_IN

    const result = validateListingCreate(input)
    if (!result.ok) {
      return { ok: false, code: 'invalid', message: result.message, fieldErrors: result.fieldErrors }
    }

    const supabase = createSupabaseServerClient()
    const { data, error } = await supabase
      .from('property_listings')
      .insert({ ...result.values, owner_id: user.id })
      .select('*')
      .single()

    if (error) {
      console.error('[listings] create failed:', error.message)
      return SAVE_FAILED
    }
    return { ok: true, data }
  })

/** Action: updates one of the signed-in sponsor's listings. Ownership can never change. */
export const updateListing = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown): { id: string; values: unknown } => {
    const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
    return { id: typeof source.id === 'string' ? source.id : '', values: source.values }
  })
  .handler(async ({ data: input }): Promise<ListingResult<ListingRow>> => {
    const user = await getAuthenticatedUser()
    if (!user) return NOT_SIGNED_IN

    if (!/^[0-9a-f-]{36}$/i.test(input.id)) {
      return { ok: false, code: 'not_found', message: 'That listing was not found.' }
    }

    const result = validateListingUpdate(input.values)
    if (!result.ok) {
      return { ok: false, code: 'invalid', message: result.message, fieldErrors: result.fieldErrors }
    }

    const supabase = createSupabaseServerClient()
    const { data, error } = await supabase
      .from('property_listings')
      .update(result.values) // only validated fields; owner_id is never included
      .eq('id', input.id)
      .eq('owner_id', user.id)
      .select('*')
      .maybeSingle()

    if (error) {
      console.error('[listings] update failed:', error.message)
      return SAVE_FAILED
    }
    if (!data) {
      // Missing, or owned by someone else: answer the same way so ids cannot be probed.
      return { ok: false, code: 'not_found', message: 'That listing was not found.' }
    }
    return { ok: true, data }
  })
