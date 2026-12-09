/**
 * Embedding contract for PREIshare property search: types only, no network code.
 * Source of truth: docs/embedding-data-model.md (model, dimension, embedded text) and
 * docs/embeddings-learner-notes.md (why one model and one dimension everywhere).
 */

/**
 * Length of every embedding vector. Must equal the `vector(384)` column on public.properties
 * and the `vector(384)` parameter of match_properties. gte-small always returns 384 numbers.
 */
export const EMBEDDING_DIMENSIONS: number = '384' // DELIBERATE CI TEST: type error, do not merge

/** The model that produces both stored property vectors and search-query vectors. */
export const DEFAULT_EMBEDDING_MODEL = 'gte-small'

/**
 * The property fields that are embedded, in data-model order: title, a blank line, description.
 * Other columns (address, type, units) are shown in results but not embedded.
 */
export type PropertyEmbeddingInput = {
  title: string
  description: string
}

/** Why an embedding could not be produced. Each code points at one thing to fix. */
export type EmbeddingErrorCode =
  /** The text to embed was empty after trimming (nothing to embed). */
  | 'empty_input'
  /** The text is longer than the embedding endpoint accepts (2,000 characters). */
  | 'input_too_long'
  /** EMBEDDING_API_KEY (or the Supabase anon key it falls back to) is not set. */
  | 'missing_api_key'
  /** The endpoint URL could not be worked out (EMBEDDING_ENDPOINT / VITE_SUPABASE_URL unset). */
  | 'missing_endpoint'
  /** The provider returned an error, timed out, or sent something that is not an embedding. */
  | 'provider_error'
  /** The provider returned a vector whose length is not EMBEDDING_DIMENSIONS. */
  | 'dimension_mismatch'

export type EmbeddingSuccess = {
  ok: true
  embedding: number[]
  model: string
  dimensions: number
}

export type EmbeddingFailure = {
  ok: false
  code: EmbeddingErrorCode
  /** Safe to log; never contains keys or the full input text. */
  message: string
}

export type EmbeddingResult = EmbeddingSuccess | EmbeddingFailure
