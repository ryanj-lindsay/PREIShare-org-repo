import { describe, expect, it, vi } from 'vitest'
import { EMBEDDING_DIMENSIONS } from './types'
import {
  assertEmbeddingDimension,
  buildEmbeddingText,
  generateEmbedding,
  generatePropertyEmbedding,
  MAX_EMBEDDING_INPUT_CHARS,
} from './generate'

const vector = (n: number) => Array.from({ length: n }, (_, i) => i / n)

function stubConfiguredEnv() {
  vi.stubEnv('EMBEDDING_API_KEY', '')
  vi.stubEnv('EMBEDDING_ENDPOINT', '')
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-test-key')
}

function stubFetchJson(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('buildEmbeddingText', () => {
  it('joins trimmed title and description with a blank line (data-model format)', () => {
    expect(buildEmbeddingText({ title: '  Lake cabin ', description: ' Dock and deck. ' })).toBe('Lake cabin\n\nDock and deck.')
  })

  it('falls back to whichever part is present', () => {
    expect(buildEmbeddingText({ title: 'Only title', description: '   ' })).toBe('Only title')
    expect(buildEmbeddingText({ title: '', description: 'Only description' })).toBe('Only description')
  })
})

describe('assertEmbeddingDimension', () => {
  it('accepts exactly EMBEDDING_DIMENSIONS finite numbers', () => {
    expect(() => assertEmbeddingDimension(vector(EMBEDDING_DIMENSIONS))).not.toThrow()
  })

  it('rejects the wrong length, non-arrays, and non-finite values', () => {
    expect(() => assertEmbeddingDimension(vector(383))).toThrow(/383 dimensions; expected 384/)
    expect(() => assertEmbeddingDimension('nope')).toThrow(/not an array/)
    expect(() => assertEmbeddingDimension([...vector(383), Number.NaN])).toThrow(/finite/)
  })
})

describe('generateEmbedding', () => {
  it('rejects empty and over-long input without calling the network', async () => {
    const fetchMock = stubFetchJson({})
    expect(await generateEmbedding('   ')).toMatchObject({ ok: false, code: 'empty_input' })
    expect(await generateEmbedding('x'.repeat(MAX_EMBEDDING_INPUT_CHARS + 1))).toMatchObject({ ok: false, code: 'input_too_long' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports a missing API key instead of throwing', async () => {
    vi.stubEnv('EMBEDDING_API_KEY', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    expect(await generateEmbedding('quiet cabin')).toMatchObject({ ok: false, code: 'missing_api_key' })
  })

  it('returns a 384-number embedding from the embed function', async () => {
    stubConfiguredEnv()
    const fetchMock = stubFetchJson({ embedding: vector(EMBEDDING_DIMENSIONS) })
    const result = await generateEmbedding('  quiet cabin  ')
    expect(result).toMatchObject({ ok: true, dimensions: 384, model: 'gte-small' })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://example.supabase.co/functions/v1/embed')
    expect(JSON.parse(String(init.body))).toEqual({ input: 'quiet cabin' })
  })

  it('flags a vector of the wrong size as dimension_mismatch', async () => {
    stubConfiguredEnv()
    stubFetchJson({ embedding: vector(1536) })
    expect(await generateEmbedding('quiet cabin')).toMatchObject({ ok: false, code: 'dimension_mismatch' })
  })

  it('maps HTTP errors and malformed bodies to provider_error', async () => {
    stubConfiguredEnv()
    stubFetchJson({ error: 'boom' }, 500)
    expect(await generateEmbedding('quiet cabin')).toMatchObject({ ok: false, code: 'provider_error' })
    stubFetchJson({ embedding: 'not numbers' })
    expect(await generateEmbedding('quiet cabin')).toMatchObject({ ok: false, code: 'provider_error' })
  })
})

describe('generatePropertyEmbedding', () => {
  it('requires a description before embedding a catalog property', async () => {
    expect(await generatePropertyEmbedding({ title: 'Lake cabin', description: ' ' })).toMatchObject({
      ok: false,
      code: 'empty_input',
    })
  })
})
