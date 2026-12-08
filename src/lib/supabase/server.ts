import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getCookies, setCookie } from '@tanstack/react-start/server'
import type { Database } from './types'

/**
 * SERVER-ONLY Supabase client. Import it only from server functions, route loaders, and
 * other server code (src/lib/auth/session.ts, src/server/*) — never from React components.
 *
 * It uses the public URL and anon key plus the signed-in sponsor's session cookies, so every
 * query runs as that sponsor and row-level security applies. It deliberately does not use the
 * service-role key, which would bypass RLS (see docs/data-model/property-listings-schema.md).
 *
 * A new client is made for each request because the cookies belong to that request.
 */
export function createSupabaseServerClient(): SupabaseClient<Database> {
  const url = process.env.VITE_SUPABASE_URL ?? import.meta.env.VITE_SUPABASE_URL
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured on the server: set VITE_SUPABASE_URL and ' +
        'VITE_SUPABASE_ANON_KEY (see .env.example and docs/setup/supabase-env-checklist.md).',
    )
  }

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return Object.entries(getCookies()).map(([name, value]) => ({ name, value }))
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          setCookie(name, value, options)
        }
      },
    },
  })
}
