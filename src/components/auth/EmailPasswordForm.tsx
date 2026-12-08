import { useId, useState } from 'react'
import type { FormEvent } from 'react'

export interface EmailPasswordFormProps {
  /** Text on the submit button, for example "Sign in". */
  submitLabel: string
  /** "current-password" for sign-in, "new-password" for sign-up, so password managers behave. */
  passwordAutoComplete: 'current-password' | 'new-password'
  /** Runs the sign-in or sign-up. Resolve with an error message to show, or null on success. */
  onSubmit: (email: string, password: string) => Promise<string | null>
  /** Shown under the password field, for example the minimum length. */
  passwordHint?: string
}

/**
 * Email + password form with labeled fields, a busy state, and an alert area for errors.
 * Presentational: the page decides what submitting does.
 */
export default function EmailPasswordForm({
  submitLabel,
  passwordAutoComplete,
  onSubmit,
  passwordHint,
}: EmailPasswordFormProps) {
  const emailId = useId()
  const passwordId = useId()
  const hintId = useId()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const message = await onSubmit(email.trim(), password)
      if (message) setError(message)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const fieldClass =
    'mt-1 w-full rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-2 text-[var(--sea-ink)]'

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? (
        <p role="alert" className="m-0 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <div>
        <label htmlFor={emailId} className="text-sm font-semibold text-[var(--sea-ink)]">
          Email
        </label>
        <input
          id={emailId}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor={passwordId} className="text-sm font-semibold text-[var(--sea-ink)]">
          Password
        </label>
        <input
          id={passwordId}
          type="password"
          autoComplete={passwordAutoComplete}
          required
          minLength={passwordAutoComplete === 'new-password' ? 8 : undefined}
          aria-describedby={passwordHint ? hintId : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={fieldClass}
        />
        {passwordHint ? (
          <p id={hintId} className="mb-0 mt-1 text-xs text-[var(--sea-ink-soft)]">
            {passwordHint}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={busy}
        className="min-h-10 w-full rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {busy ? 'Please wait…' : submitLabel}
      </button>
    </form>
  )
}
