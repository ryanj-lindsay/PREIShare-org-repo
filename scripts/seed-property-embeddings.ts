/**
 * Seeds the PREIshare sample catalog: reads data/sample-properties.json, embeds each property with
 * gte-small (src/lib/embeddings/generate.ts), and upserts it into public.properties with
 * sponsor_id NULL (a public, read-only catalog row; docs/embedding-data-model.md).
 *
 * Run it from the "Seed property embeddings" GitHub Actions workflow
 * (.github/workflows/seed-property-embeddings.yml), or locally with:
 *   npx --yes tsx scripts/seed-property-embeddings.ts            (embed + write)
 *   npx --yes tsx scripts/seed-property-embeddings.ts --dry-run  (embed + check only, no writes)
 *
 * Required environment variables (names only; values live in GitHub Actions secrets / .env.local):
 *   VITE_SUPABASE_URL          project URL (also the embed function's base URL)
 *   VITE_SUPABASE_ANON_KEY     public key used to call the embed function (or set EMBEDDING_API_KEY)
 *   SUPABASE_SERVICE_ROLE_KEY  write access for catalog rows. No RLS policy lets the app write
 *                              sponsor_id NULL rows, so only this script can. NEVER put it in
 *                              Vercel, a VITE_ variable, app code, or a commit.
 *
 * Safe to re-run: rows are upserted by their fixed id, so a second run updates the same 8 rows
 * (new text, fresh embedding) instead of adding duplicates. Sponsor-owned rows are never touched.
 * Every row is embedded and checked BEFORE anything is written, so one failure writes nothing.
 */
import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../src/lib/supabase.types'
import { EMBEDDING_DIMENSIONS } from '../src/lib/embeddings/types'
import { assertEmbeddingDimension, generatePropertyEmbedding } from '../src/lib/embeddings/generate'

type PropertyInsert = Database['public']['Tables']['properties']['Insert']

type SampleProperty = {
  id: string
  title: string
  description: string
  address_line1: string
  city: string
  state: string
  postal_code: string | null
  property_type: NonNullable<PropertyInsert['property_type']>
  unit_count: number | null
  status: NonNullable<PropertyInsert['status']>
}

const DATA_FILE = new URL('../data/sample-properties.json', import.meta.url)
const dryRun = process.argv.includes('--dry-run')

function requireEnv(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) {
    console.error(`Missing environment variable ${name}. See the header of scripts/seed-property-embeddings.ts.`)
    process.exit(1)
  }
  return value
}

function checkSample(row: SampleProperty, index: number): void {
  const where = `properties[${index}] (${row.id ?? 'no id'})`
  if (!/^[0-9a-f-]{36}$/i.test(row.id ?? '')) throw new Error(`${where}: id must be a UUID.`)
  const title = row.title?.trim() ?? ''
  if (title.length < 3 || title.length > 120) throw new Error(`${where}: title must be 3-120 characters.`)
  const description = row.description?.trim() ?? ''
  if (!description) throw new Error(`${where}: description is required for catalog rows.`)
  if (description.length > 2000) throw new Error(`${where}: description is over 2,000 characters.`)
}

async function main(): Promise<void> {
  const url = requireEnv('VITE_SUPABASE_URL')
  if (!process.env.EMBEDDING_API_KEY) requireEnv('VITE_SUPABASE_ANON_KEY')
  const serviceRoleKey = dryRun ? '' : requireEnv('SUPABASE_SERVICE_ROLE_KEY')

  const file = JSON.parse(await readFile(DATA_FILE, 'utf8')) as { properties?: SampleProperty[] }
  const samples = file.properties ?? []
  if (samples.length === 0) throw new Error('data/sample-properties.json has no properties.')
  samples.forEach(checkSample)
  if (new Set(samples.map((row) => row.id)).size !== samples.length) throw new Error('Duplicate ids in sample data.')

  console.log(`Embedding ${samples.length} sample properties with gte-small (${EMBEDDING_DIMENSIONS} dims)...`)
  const rows: PropertyInsert[] = []
  for (const sample of samples) {
    const result = await generatePropertyEmbedding({ title: sample.title, description: sample.description })
    if (!result.ok) throw new Error(`Could not embed "${sample.title}": [${result.code}] ${result.message}`)
    assertEmbeddingDimension(result.embedding)
    console.log(`  ok  ${sample.title}  (${result.model}, ${result.dimensions} dims)`)
    rows.push({
      ...sample,
      title: sample.title.trim(),
      description: sample.description.trim(),
      sponsor_id: null, // public catalog row
      embedding: JSON.stringify(result.embedding), // pgvector accepts the "[0.1,0.2,...]" text form
    })
  }

  if (dryRun) {
    console.log('Dry run: every embedding was generated and checked; nothing was written.')
    return
  }

  const admin = createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await admin.from('properties').upsert(rows, { onConflict: 'id' })
  if (error) throw new Error(`Supabase upsert failed: ${error.code} ${error.message}`)

  const { count, error: countError } = await admin
    .from('properties')
    .select('id', { count: 'exact', head: true })
    .is('sponsor_id', null)
    .not('embedding', 'is', null)
  if (countError) throw new Error(`Could not verify the seed: ${countError.message}`)
  console.log(`Seeded ${rows.length} catalog properties. Catalog rows with an embedding: ${count}.`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error) // never prints keys
  process.exit(1)
})
