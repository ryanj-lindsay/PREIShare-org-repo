/**
 * Semantic property search: embed the buyer's words with gte-small, then ask Postgres for the
 * closest catalog properties by cosine distance. SERVER ONLY (it calls the embedding endpoint);
 * use it from server functions or server routes such as src/routes/api/properties/search.ts.
 *
 * Contract (docs/embedding-data-model.md, docs/vector-search-learner-notes.md):
 *   - the query is embedded with the same model and size as stored rows (gte-small, 384)
 *   - SQL ranks by cosine distance ascending; `similarity` = 1 - distance, so HIGHER = MORE SIMILAR
 *     and results arrive best match first
 *   - only public catalog rows (sponsor_id NULL) are searched
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './supabase.types'
import { EMBEDDING_DIMENSIONS } from './embeddings/types'
import { generateEmbedding, MAX_EMBEDDING_INPUT_CHARS } from './embeddings/generate'

export const DEFAULT_MATCH_COUNT = 5
export const MAX_MATCH_COUNT = 20
export const MAX_QUERY_CHARS = 300

export type PropertySearchResult = Database['public']['Functions']['match_properties']['Returns'][number]

export type PropertySearchErrorCode = 'empty_query' | 'query_too_long' | 'embedding_failed' | 'search_failed'

export type PropertySearchResponse =
  | { ok: true; query: string; results: PropertySearchResult[] }
  | { ok: false; code: PropertySearchErrorCode; message: string }

export type PropertySearchOptions = {
  /** How many results (1–20, default 5). */
  matchCount?: number
  /** Drop results with similarity below this (0–1, default 0). */
  minSimilarity?: number
  /** Supabase client to call match_properties with; defaults to an anon client (RLS applies). */
  client?: SupabaseClient<Database>
}

function readEnv(name: string): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[name] : undefined
  const fromVite = (import.meta as { env?: Record<string, string | undefined> }).env?.[name]
  return (fromProcess ?? fromVite)?.trim() || undefined
}

/** A cookie-free anon client: public search needs no session, and RLS limits it to catalog rows. */
function createAnonClient(): SupabaseClient<Database> {
  const url = readEnv('VITE_SUPABASE_URL')
  const anonKey = readEnv('VITE_SUPABASE_ANON_KEY')
  if (!url || !anonKey) throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  return createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export async function searchProperties(rawQuery: string, options: PropertySearchOptions = {}): Promise<PropertySearchResponse> {
  const query = rawQuery.trim().replace(/\s+/g, ' ')
  if (!query) return { ok: false, code: 'empty_query', message: 'Describe the kind of property you are looking for.' }
  if (query.length > Math.min(MAX_QUERY_CHARS, MAX_EMBEDDING_INPUT_CHARS)) {
    return { ok: false, code: 'query_too_long', message: `Keep your search under ${MAX_QUERY_CHARS} characters.` }
  }

  const embedded = await generateEmbedding(query)
  if (!embedded.ok) {
    console.error('[property-search] embedding failed:', embedded.code, embedded.message)
    return { ok: false, code: 'embedding_failed', message: 'Search is unavailable right now. Please try again.' }
  }
  if (embedded.embedding.length !== EMBEDDING_DIMENSIONS) {
    return { ok: false, code: 'embedding_failed', message: 'Search is unavailable right now. Please try again.' }
  }

  const matchCount = Math.round(clamp(options.matchCount ?? DEFAULT_MATCH_COUNT, 1, MAX_MATCH_COUNT))
  const minSimilarity = clamp(options.minSimilarity ?? 0, 0, 1)

  let client: SupabaseClient<Database>
  try {
    client = options.client ?? createAnonClient()
  } catch (error) {
    console.error('[property-search] not configured:', error instanceof Error ? error.message : error)
    return { ok: false, code: 'search_failed', message: 'Search is unavailable right now. Please try again.' }
  }

  const { data, error } = await client.rpc('match_properties', {
    query_embedding: JSON.stringify(embedded.embedding),
    match_count: matchCount,
    min_similarity: minSimilarity,
  })
  if (error) {
    console.error('[property-search] match_properties failed:', error.code, error.message)
    return { ok: false, code: 'search_failed', message: 'Search is unavailable right now. Please try again.' }
  }

  // Already best-first from SQL; sorting again by similarity (desc) guards the contract.
  const results = [...(data ?? [])].sort((a, b) => b.similarity - a.similarity)
  return { ok: true, query, results }
}
