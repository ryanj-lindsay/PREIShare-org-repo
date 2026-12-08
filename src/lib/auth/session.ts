import { createServerFn, createServerOnlyFn } from '@tanstack/react-start'
import { createSupabaseServerClient } from '../supabase/server'

/** The signed-in sponsor, as much of them as the app needs. Safe to send to the browser. */
export interface SessionUser {
  id: string
  email: string | null
}

function supabaseIsConfigured(): boolean {
  const url = process.env.VITE_SUPABASE_URL ?? import.meta.env.VITE_SUPABASE_URL
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY
  return Boolean(url && anonKey)
}

/**
 * Server-only: the sponsor making this request, or null when nobody is signed in.
 *
 * Uses the server Supabase client (src/lib/supabase/server.ts) and `auth.getUser()`, which asks
 * Supabase to verify the session token instead of trusting the cookie's contents, so the
 * browser cannot fake being logged in. Other server code (src/server/listings.ts) calls this
 * before touching data. Returns null, rather than crashing, if Supabase env values are missing.
 */
export const getAuthenticatedUser = createServerOnlyFn(async (): Promise<SessionUser | null> => {
  if (!supabaseIsConfigured()) {
    console.warn('[auth] Supabase env values are missing; treating the request as signed out.')
    return null
  }
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null
  return { id: data.user.id, email: data.user.email ?? null }
})

/** Server function: the current sponsor or null. Route guards (dashboard `beforeLoad`) call this. */
export const getSessionUser = createServerFn({ method: 'GET' }).handler(() => getAuthenticatedUser())

/** Server function: ends the sponsor's session and clears the Supabase session cookies. */
export const signOut = createServerFn({ method: 'POST' }).handler(async () => {
  if (!supabaseIsConfigured()) return { ok: true as const }
  const supabase = createSupabaseServerClient()
  await supabase.auth.signOut()
  return { ok: true as const }
})
