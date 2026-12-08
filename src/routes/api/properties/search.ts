import { createFileRoute } from '@tanstack/react-router'
import { MAX_MATCH_COUNT, searchProperties, type PropertySearchResponse } from '#/lib/property-search'

/**
 * POST /api/properties/search   body: { "query": "quiet cabin near water", "limit"?: 1-20 }
 * GET  /api/properties/search?q=quiet+cabin+near+water&limit=5
 *
 * A thin server route over src/lib/property-search.ts (embedding + match_properties). It adds no
 * ranking of its own: results come back exactly as the helper returns them, best match first,
 * each with the server's `similarity` (1 - cosine distance; higher = more similar).
 *
 * Responses
 *   200 { ok: true, query, count, results: [{ id, title, description, city, state, property_type,
 *         unit_count, status, similarity }] }      (results may be empty: no catalog matches)
 *   400 { ok: false, code: 'empty_query' | 'query_too_long' | 'invalid_body', message }
 *   502 { ok: false, code: 'embedding_failed', message }
 *   500 { ok: false, code: 'search_failed', message }
 * Messages are safe to show; details stay in server logs.
 */

function noStore(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function parseLimit(value: unknown): number | undefined {
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 1), MAX_MATCH_COUNT) : undefined
}

async function respond(query: unknown, limit: unknown): Promise<Response> {
  if (typeof query !== 'string') {
    return noStore({ ok: false, code: 'empty_query', message: 'Describe the kind of property you are looking for.' }, 400)
  }
  const result: PropertySearchResponse = await searchProperties(query, { matchCount: parseLimit(limit) })
  if (result.ok) return noStore({ ok: true, query: result.query, count: result.results.length, results: result.results }, 200)

  const status = result.code === 'embedding_failed' ? 502 : result.code === 'search_failed' ? 500 : 400
  return noStore(result, status)
}

export const Route = createFileRoute('/api/properties/search')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams
        return respond(params.get('q') ?? '', params.get('limit') ?? undefined)
      },
      POST: async ({ request }) => {
        let body: unknown
        try {
          body = await request.json()
        } catch {
          return noStore({ ok: false, code: 'invalid_body', message: 'Send JSON like { "query": "quiet cabin near water" }.' }, 400)
        }
        const { query, limit } = (body && typeof body === 'object' ? body : {}) as { query?: unknown; limit?: unknown }
        return respond(query ?? '', limit)
      },
    },
  },
})
