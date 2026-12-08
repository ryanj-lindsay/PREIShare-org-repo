import { useState } from 'react'
import { Link, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { createClientOnlyFn } from '@tanstack/react-start'
import EmailPasswordForm from '../../components/auth/EmailPasswordForm'
import { getSessionUser } from '../../lib/auth/session'
import { getSupabaseBrowserClient } from '../../lib/supabase.client'

// Browser-only: signs up through the public browser client. createClientOnlyFn keeps this (and the
// .client.ts import) out of the server bundle.
const signUpWithPassword = createClientOnlyFn((email: string, password: string, redirectTo: string) =>
  getSupabaseBrowserClient().auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } }),
)

export const Route = createFileRoute('/auth/signup')({
  beforeLoad: async () => {
    if (await getSessionUser()) throw redirect({ to: '/dashboard' })
  },
  head: () => ({ meta: [{ title: 'Create a sponsor account · PREIshare' }] }),
  component: SignupPage,
})

function SignupPage() {
  const router = useRouter()
  const [checkEmailFor, setCheckEmailFor] = useState<string | null>(null)

  async function signUp(email: string, password: string): Promise<string | null> {
    if (!email || !password) return 'Enter an email and a password.'
    if (password.length < 8) return 'Use a password of at least 8 characters.'

    // Browser client: public URL + anon key only.
    const { data, error } = await signUpWithPassword(email, password, `${window.location.origin}/auth/login`)
    if (error) return error.message

    if (data.session) {
      // Email confirmation is off in Supabase: the sponsor is signed in right away.
      await router.invalidate()
      await router.navigate({ to: '/dashboard' })
    } else {
      // Email confirmation is on: Supabase sent a link; they sign in after confirming.
      setCheckEmailFor(email)
    }
    return null
  }

  return (
    <main className="page-wrap px-4 py-12">
      <section className="island-shell mx-auto max-w-md rounded-2xl p-6 sm:p-8">
        <p className="island-kicker mb-2">PREIshare sponsors</p>
        <h1 className="mb-6 mt-0 text-3xl font-bold text-[var(--sea-ink)]">Create your account</h1>
        {checkEmailFor ? (
          <p role="status" className="m-0 text-[var(--sea-ink)]">
            Check <strong>{checkEmailFor}</strong> for a confirmation link, then{' '}
            <Link to="/auth/login">sign in</Link>.
          </p>
        ) : (
          <EmailPasswordForm
            submitLabel="Create account"
            passwordAutoComplete="new-password"
            passwordHint="At least 8 characters."
            onSubmit={signUp}
          />
        )}
        <p className="mb-0 mt-6 text-sm text-[var(--sea-ink-soft)]">
          Already have an account? <Link to="/auth/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}
