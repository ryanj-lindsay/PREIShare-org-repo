// Supabase Edge Function `embed`: turns text into a 384-number gte-small embedding.
// Deployed from the Supabase dashboard (Edge Functions → Deploy a new function → Via editor).
// "Verify JWT" is OFF because the project's publishable key (sb_publishable_…) is not a JWT.
// The function needs no secrets: Supabase.ai runs gte-small inside the function itself.
// Abuse limits: POST only, JSON body { input: string }, 1–2,000 characters.
// Called only from server code (src/lib/embeddings/generate.ts) and the seed workflow.

// deno-lint-ignore no-explicit-any
const session = new (globalThis as any).Supabase.ai.Session('gte-small')

const MAX_CHARS = 2000

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)

  let input: unknown
  try {
    input = (await req.json())?.input
  } catch {
    return json({ error: 'Body must be JSON: { "input": "text" }.' }, 400)
  }
  if (typeof input !== 'string' || !input.trim()) return json({ error: 'input must be non-empty text.' }, 400)
  if (input.length > MAX_CHARS) return json({ error: `input is limited to ${MAX_CHARS} characters.` }, 413)

  const embedding = await session.run(input.trim(), { mean_pool: true, normalize: true })
  return json({ embedding: Array.from(embedding as number[]), model: 'gte-small', dimensions: (embedding as number[]).length })
})
