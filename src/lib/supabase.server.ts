import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getCookies, setCookie } from '@tanstack/react-start/server'
import type { Database } from './supabase.types'

/**
 * SERVER-ONLY Supabase access. Import this file only from server code: server functions, route
 * loaders/beforeLoad via server functions, src/lib/auth/session.ts, src/server/*. Never import
 * it from React components (it reads request cookies with TanStack Start's server helpers).
 *
 * createSupabaseServerClient() is the default — and today the only — way the app reads or
 * writes sponsor data. It uses the public URL and anon/publishable key plus the signed-in
 * sponsor's session cookies, so every query runs as that sponsor and row-level security applies.
 *
 * There is intentionally no service-role client. SUPABASE_SERVICE_ROLE_KEY bypasses RLS
 * (docs/env-var-checklist.md); if a future admin task truly needs it, add a separate,
 * clearly named server-only helper here, read it from process.env only, and never use it for
 * sponsor dashboard data.
 *
 * A new client is made for each request because the cookies belong to that request.
 */
export function createSupabaseServerClient(): SupabaseClient<Database> {
  const url = process.env.VITE_SUPABASE_URL ?? import.meta.env.VITE_SUPABASE_URL
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured on the server: set VITE_SUPABASE_URL and ' +
        'VITE_SUPABASE_ANON_KEY (see .env.example and docs/env-var-checklist.md).',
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
