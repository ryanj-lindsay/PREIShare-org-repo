import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types'

/**
 * Browser Supabase client — safe to import from React components.
 *
 * It only ever reads the two PUBLIC values (the VITE_ prefix is what Vite ships to the
 * browser): the project URL and the anon / publishable key. Row-level security decides what
 * that key can do. Never add the service-role key here; see docs/setup/supabase-env-checklist.md.
 *
 * Signing in through this client stores the session in cookies, which the server client in
 * ./server.ts reads to know who the sponsor is.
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
        '(see .env.example and docs/setup/supabase-env-checklist.md).',
    )
  }

  browserClient = createBrowserClient<Database>(url, anonKey)
  return browserClient
}
