import { Link, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { createClientOnlyFn } from '@tanstack/react-start'
import EmailPasswordForm from '../components/auth/EmailPasswordForm'
import { getSessionUser } from '../lib/auth/session'
import { getSupabaseBrowserClient } from '../lib/supabase.client'

interface LoginSearch {
  /** Dashboard page to return to after signing in, set by the dashboard guard. */
  redirect?: string
}

/** Only follow redirects back into the dashboard, never to another site. */
function safeDashboardPath(value: unknown): string | undefined {
  return typeof value === 'string' && value.startsWith('/dashboard') ? value : undefined
}

// Browser-only: signs in through the public browser client. createClientOnlyFn keeps this (and the
// .client.ts import) out of the server bundle.
const signInWithPassword = createClientOnlyFn((email: string, password: string) =>
  getSupabaseBrowserClient().auth.signInWithPassword({ email, password }),
)

/**
 * What to tell the sponsor when sign-in fails. A wrong email and a wrong password get the same
 * message, so the form never reveals whether an account exists. Supabase's own error text is not
 * shown, so wording stays consistent even if Supabase changes it.
 */
function signInErrorMessage(code: string | undefined): string {
  switch (code) {
    case 'invalid_credentials':
      return 'Incorrect email or password.'
    case 'email_not_confirmed':
      return 'Please confirm your email address using the link we sent, then sign in.'
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many sign-in attempts. Please wait a minute and try again.'
    default:
      return 'We could not sign you in. Please try again.'
  }
}

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    redirect: safeDashboardPath(search.redirect),
  }),
  beforeLoad: async () => {
    // Already signed in: skip the form.
    if (await getSessionUser()) throw redirect({ to: '/dashboard' })
  },
  head: () => ({ meta: [{ title: 'Sponsor sign in · PREIshare' }] }),
  component: LoginPage,
})

function LoginPage() {
  const router = useRouter()
  const { redirect: returnTo } = Route.useSearch()

  async function signIn(email: string, password: string): Promise<string | null> {
    if (!email || !password) return 'Enter your email and password.'
    // Browser client: public URL + anon key only. Supabase stores the session in cookies.
    const { error } = await signInWithPassword(email, password)
    if (error) return signInErrorMessage(error.code)
    await router.invalidate()
    await router.navigate({ to: returnTo ?? '/dashboard' })
    return null
  }

  return (
    <main className="page-wrap px-4 py-12">
      <section className="island-shell mx-auto max-w-md rounded-2xl p-6 sm:p-8">
        <p className="island-kicker mb-2">PREIshare sponsors</p>
        <h1 className="mb-6 mt-0 text-3xl font-bold text-[var(--sea-ink)]">Sign in</h1>
        <EmailPasswordForm submitLabel="Sign in" passwordAutoComplete="current-password" onSubmit={signIn} />
        <p className="mb-0 mt-6 text-sm text-[var(--sea-ink-soft)]">
          New sponsor? <Link to="/auth/signup">Create an account</Link>
        </p>
      </section>
    </main>
  )
}
