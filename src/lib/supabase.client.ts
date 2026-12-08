import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './supabase.types'

/**
 * Browser Supabase client — safe to import from React components.
 *
 * It only ever reads the two PUBLIC values (the VITE_ prefix is what Vite ships to the
 * browser): the project URL and the anon / publishable key. Row-level security decides what
 * that key can do. Never add the service-role key here (docs/env-var-checklist.md).
 *
 * Use it for browser-side Supabase Auth only (the sign-in and sign-up forms). Signing in stores
 * the session in cookies, which the server client in ./supabase.server.ts reads to know who the
 * sponsor is. Dashboard data is never loaded through this client.
 */

let browserClient: SupabaseClient<Database> | undefined

/** The single browser client for the page, created on first use. */
export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  if (browserClient) return browserClient

  const url = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY ' +
        '(see .env.example and docs/env-var-checklist.md).',
    )
  }

  browserClient = createBrowserClient<Database>(url, anonKey)
  return browserClient
}
