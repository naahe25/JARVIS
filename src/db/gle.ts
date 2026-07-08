// ── Genetic Learning Engine data layer ───────────────────────────────────────
// Real reads + realtime for the BRAIN screen's generation charts. Mirrors the
// `gle_generations` rollup the GLE runner writes (brain/genetic/run.py). Returns
// empty when the DB is unconfigured so the BRAIN screen falls back to sim.
import { supabase, dbReady } from './client'

export interface GleGeneration {
  id: string
  generation: number
  best_fitness: number | null
  mean_fitness: number | null
  worst_fitness: number | null
  diversity: number | null
  mutation_pm: number | null
  population: number | null
  best_genome: Record<string, number | boolean> | null
  created_at: string
}

/** Generation history (oldest→newest) for the fitness/diversity charts. */
export async function fetchGenerations(limit = 200): Promise<GleGeneration[]> {
  if (!dbReady || !supabase) return []
  const { data, error } = await supabase
    .from('gle_generations')
    .select('*')
    .order('generation', { ascending: false })
    .limit(limit)
  if (error) { console.warn('[db] fetchGenerations', error.message); return [] }
  // return chronological for charting
  return ((data as GleGeneration[]) ?? []).slice().reverse()
}

/** Live-subscribe to new generations. Returns an unsubscribe fn (no-op if no DB). */
export function subscribeGenerations(onRow: (row: GleGeneration) => void): () => void {
  if (!dbReady || !supabase) return () => {}
  const channel = supabase
    .channel('gle_generations')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'gle_generations' },
      (payload) => { if (payload.new) onRow(payload.new as GleGeneration) },
    )
    .subscribe()
  return () => { void supabase.removeChannel(channel) }
}
