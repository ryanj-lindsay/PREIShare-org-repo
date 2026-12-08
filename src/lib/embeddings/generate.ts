/**
 * Generates gte-small embeddings for PREIshare property search. SERVER / SCRIPT ONLY: call it from
 * server functions, server routes, or scripts/seed-property-embeddings.ts, never from React
 * components (the request carries an API key, and the endpoint is not meant for browsers).
 *
 * Provider: the Supabase Edge Function `embed` (supabase/functions/embed/index.ts), which runs
 * Supabase's built-in gte-small model and returns { embedding: number[] } with 384 numbers.
 * See docs/embedding-data-model.md for the dimension and the embedded-text format.
 *
 * Configuration comes only from environment variables; nothing is hard-coded:
 *   EMBEDDING_API_KEY   key sent to the endpoint. Falls back to VITE_SUPABASE_ANON_KEY, the public
 *                       anon/publishable key the `embed` function accepts.
 *   EMBEDDING_ENDPOINT  optional; defaults to `${VITE_SUPABASE_URL}/functions/v1/embed`
 *   EMBEDDING_MODEL     optional label; defaults to 'gte-small'. The function always runs gte-small,
 *                       so changing this does not change the model; it only records which one ran.
 */
import {
  DEFAULT_EMBEDDING_MODEL,
  EMBEDDING_DIMENSIONS,
  type EmbeddingResult,
  type PropertyEmbeddingInput,
} from './types'

/** Longest text the `embed` function accepts (matches the description column limit). */
export const MAX_EMBEDDING_INPUT_CHARS = 2000

const REQUEST_TIMEOUT_MS = 20_000

/** Reads a variable from process.env (Node, Vercel, scripts) or Vite's import.meta.env (dev server). */
function readEnv(name: string): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[name] : undefined
  const fromVite = (import.meta as { env?: Record<string, string | undefined> }).env?.[name]
  const value = (fromProcess ?? fromVite)?.trim()
  return value ? value : undefined
}

/**
 * The exact text embedded for a property: trimmed title, a blank line, trimmed description.
 * Pure, so seeding and any later re-embed always produce the same string for the same row.
 */
export function buildEmbeddingText(input: PropertyEmbeddingInput): string {
  const title = input.title.trim()
  const description = input.description.trim()
  if (!title) return description
  if (!description) return title
  return `${title}\n\n${description}`
}

/**
 * Throws unless `vector` is an array of EMBEDDING_DIMENSIONS finite numbers. Use it for manual
 * checks (seed script, debugging) before a vector is stored or sent to match_properties.
 */
export function assertEmbeddingDimension(vector: unknown, expected: number = EMBEDDING_DIMENSIONS): asserts vector is number[] {
  if (!Array.isArray(vector)) throw new Error('Embedding is not an array.')
  if (vector.length !== expected) {
    throw new Error(`Embedding has ${vector.length} dimensions; expected ${expected}.`)
  }
  if (!vector.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    throw new Error('Embedding contains a value that is not a finite number.')
  }
}

/** Embeds any text (a property's embedding text, or a buyer's search query) with gte-small. */
export async function generateEmbedding(text: string): Promise<EmbeddingResult> {
  const input = text.trim()
  if (!input) return { ok: false, code: 'empty_input', message: 'There is no text to embed.' }
  if (input.length > MAX_EMBEDDING_INPUT_CHARS) {
    return {
      ok: false,
      code: 'input_too_long',
      message: `Text is ${input.length} characters; the limit is ${MAX_EMBEDDING_INPUT_CHARS}.`,
    }
  }

  const apiKey = readEnv('EMBEDDING_API_KEY') ?? readEnv('VITE_SUPABASE_ANON_KEY')
  if (!apiKey) {
    return {
      ok: false,
      code: 'missing_api_key',
      message: 'Set EMBEDDING_API_KEY or VITE_SUPABASE_ANON_KEY (see docs/env-var-checklist.md).',
    }
  }
  const supabaseUrl = readEnv('VITE_SUPABASE_URL')
  const endpoint = readEnv('EMBEDDING_ENDPOINT') ?? (supabaseUrl ? `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/embed` : undefined)
  if (!endpoint) {
    return { ok: false, code: 'missing_endpoint', message: 'Set EMBEDDING_ENDPOINT or VITE_SUPABASE_URL.' }
  }
  const model = readEnv('EMBEDDING_MODEL') ?? DEFAULT_EMBEDDING_MODEL

  let payload: unknown
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: apiKey, Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ input }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) {
      return { ok: false, code: 'provider_error', message: `Embedding endpoint returned HTTP ${response.status}.` }
    }
    payload = await response.json()
  } catch (error) {
    const reason = error instanceof Error ? error.name : 'unknown error'
    return { ok: false, code: 'provider_error', message: `Embedding request failed (${reason}).` }
  }

  const embedding = (payload as { embedding?: unknown } | null)?.embedding
  if (!Array.isArray(embedding) || !embedding.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    return { ok: false, code: 'provider_error', message: 'Embedding endpoint did not return a list of numbers.' }
  }
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    return {
      ok: false,
      code: 'dimension_mismatch',
      message: `Got ${embedding.length} dimensions; expected ${EMBEDDING_DIMENSIONS}. Do not store or compare this vector.`,
    }
  }
  return { ok: true, embedding, model, dimensions: embedding.length }
}

/** Embeds one property using the data-model text format (title, blank line, description). */
export async function generatePropertyEmbedding(input: PropertyEmbeddingInput): Promise<EmbeddingResult> {
  if (!input.description.trim()) {
    return { ok: false, code: 'empty_input', message: 'A catalog property needs a description before it can be embedded.' }
  }
  return generateEmbedding(buildEmbeddingText(input))
}
