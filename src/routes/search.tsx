import { createFileRoute } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'

/**
 * /search: a simple semantic property search page. The browser only sends the query to
 * /api/properties/search and shows what comes back: titles, snippets, and the server's similarity
 * score, in the server's order. It never computes, invents, or re-ranks scores itself.
 */

type SearchResult = {
  id: string
  title: string
  description: string | null
  city: string
  state: string
  property_type: string
  unit_count: number | null
  status: string
  similarity: number
}

type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading'; query: string }
  | { kind: 'error'; message: string }
  | { kind: 'done'; query: string; results: SearchResult[] }

const EXAMPLES = [
  'quiet cabin near water with good rental upside',
  'family home with a big yard near good schools',
  'place to escape the city and fish on weekends',
]

const MAX_QUERY_CHARS = 300
const SNIPPET_CHARS = 180

export const Route = createFileRoute('/search')({
  head: () => ({ meta: [{ title: 'Search properties · PREIshare' }] }),
  component: SearchPage,
})

function snippet(text: string | null): string {
  if (!text) return ''
  return text.length > SNIPPET_CHARS ? `${text.slice(0, SNIPPET_CHARS).trimEnd()}…` : text
}

function label(value: string): string {
  return value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

function SearchPage() {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<SearchState>({ kind: 'idle' })

  async function runSearch(text: string) {
    const trimmed = text.trim()
    if (!trimmed) {
      setState({ kind: 'error', message: 'Describe the kind of property you are looking for.' })
      return
    }
    setState({ kind: 'loading', query: trimmed })
    try {
      const response = await fetch('/api/properties/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, limit: 5 }),
      })
      const body = (await response.json().catch(() => null)) as
        | { ok: true; query: string; results: SearchResult[] }
        | { ok: false; message: string }
        | null
      if (!body) {
        setState({ kind: 'error', message: 'Search is unavailable right now. Please try again.' })
      } else if (body.ok) {
        setState({ kind: 'done', query: body.query, results: body.results })
      } else {
        setState({ kind: 'error', message: body.message })
      }
    } catch {
      setState({ kind: 'error', message: 'Could not reach the server. Check your connection and try again.' })
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void runSearch(query)
  }

  const busy = state.kind === 'loading'

  return (
    <main className="page-wrap px-4 py-10">
      <section className="island-shell rounded-2xl p-6 sm:p-8">
        <p className="island-kicker mb-2">Semantic search</p>
        <h1 className="display-title mb-3 text-3xl font-bold text-[var(--sea-ink)] sm:text-4xl">
          Describe the property you want.
        </h1>
        <p className="m-0 max-w-2xl text-base leading-7 text-[var(--sea-ink-soft)]">
          Search the PREIshare sample catalog by meaning, not exact words. Try how you would say it to a friend.
        </p>

        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row" noValidate>
          <label htmlFor="property-query" className="sr-only">
            What are you looking for?
          </label>
          <input
            id="property-query"
            type="search"
            value={query}
            maxLength={MAX_QUERY_CHARS}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. quiet cabin near water with good rental upside"
            className="min-h-10 flex-1 rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-[var(--sea-ink)]"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-10 rounded-xl button-primary px-5 py-2 font-semibold disabled:opacity-60"
          >
            {busy ? 'Searching…' : 'Search'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <span className="text-[var(--sea-ink-soft)]">Examples:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              disabled={busy}
              onClick={() => {
                setQuery(example)
                void runSearch(example)
              }}
              className="rounded-full border border-[var(--line)] px-3 py-0.5 text-[var(--sea-ink)] disabled:opacity-60"
            >
              {example}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6" aria-live="polite" aria-busy={busy}>
        {state.kind === 'loading' ? (
          <p className="text-[var(--sea-ink-soft)]">Searching for “{state.query}”…</p>
        ) : null}

        {state.kind === 'error' ? (
          <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-red-800">
            {state.message}
          </p>
        ) : null}

        {state.kind === 'done' && state.results.length === 0 ? (
          <p className="text-[var(--sea-ink-soft)]">
            No properties matched “{state.query}”. Try describing it differently.
          </p>
        ) : null}

        {state.kind === 'done' && state.results.length > 0 ? (
          <>
            <p className="mb-3 text-sm text-[var(--sea-ink-soft)]">
              Top {state.results.length} for “{state.query}”, best match first. Score = similarity from the server (higher is
              closer in meaning, max 1.000).
            </p>
            <ol className="m-0 flex list-none flex-col gap-3 p-0">
              {state.results.map((result, index) => (
                <li key={result.id} className="island-shell rounded-2xl p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="m-0 text-lg font-semibold text-[var(--sea-ink)]">
                      {index + 1}. {result.title}
                    </h2>
                    <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 font-mono text-sm text-[var(--sea-ink)]">
                      score {result.similarity.toFixed(3)}
                    </span>
                  </div>
                  <p className="mt-1 mb-2 text-sm text-[var(--sea-ink-soft)]">
                    {result.city}, {result.state} · {label(result.property_type)}
                    {result.unit_count ? ` · ${result.unit_count} unit${result.unit_count === 1 ? '' : 's'}` : ''}
                  </p>
                  <p className="m-0 leading-7 text-[var(--sea-ink)]">{snippet(result.description)}</p>
                </li>
              ))}
            </ol>
          </>
        ) : null}
      </section>
    </main>
  )
}
