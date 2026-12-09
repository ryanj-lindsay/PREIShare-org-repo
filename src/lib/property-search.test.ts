import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './supabase.types'
import { MAX_QUERY_CHARS, searchProperties } from './property-search'

const embedding = Array.from({ length: 384 }, () => 0.01)

function fakeClient(rows: Array<{ id: string; title: string; similarity: number }>) {
  const rpc = vi.fn(async () => ({ data: rows, error: null }))
  return { client: { rpc } as unknown as SupabaseClient<Database>, rpc }
}

describe('searchProperties', () => {
  it('rejects an empty query before embedding anything', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(await searchProperties('   ')).toMatchObject({ ok: false, code: 'empty_query' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects queries over the length limit', async () => {
    expect(await searchProperties('a'.repeat(MAX_QUERY_CHARS + 1))).toMatchObject({ ok: false, code: 'query_too_long' })
  })

  it('embeds the query, calls match_properties, and returns results best-first', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-test-key')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ embedding }))))
    const { client, rpc } = fakeClient([
      { id: 'b', title: 'Office', similarity: 0.75 },
      { id: 'a', title: 'Lake cabin', similarity: 0.87 },
    ])

    const result = await searchProperties('  quiet   cabin ', { client, matchCount: 99 })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.query).toBe('quiet cabin')
    expect(result.results.map((r) => r.id)).toEqual(['a', 'b'])
    expect(rpc).toHaveBeenCalledWith('match_properties', {
      query_embedding: JSON.stringify(embedding),
      match_count: 20, // clamped to the maximum
      min_similarity: 0,
    })
  })

  it('reports embedding failures as embedding_failed, not as empty results', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-test-key')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { client, rpc } = fakeClient([])
    expect(await searchProperties('quiet cabin', { client })).toMatchObject({ ok: false, code: 'embedding_failed' })
    expect(rpc).not.toHaveBeenCalled()
  })
})
