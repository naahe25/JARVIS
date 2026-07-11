// ── Genetic Learning Engine reads (MongoDB via the daemon) ───────────────────
// Generation history for the BRAIN screen's charts comes from the daemon's REST
// endpoint (the `gle_generations` collection). Live updates arrive over the bus
// WS (:8787): the GLE runner publishes `jarvis.gle.generation`, which
// `src/sim/liveBus.ts` fans out via the store's `onGleGeneration` listeners.
// Unconfigured DB → empty history; the BRAIN panel shows its CTA empty-state.
import { dbGet, dbReady } from './client'

export interface GleGeneration {
  _id?: string
  generation: number
  best_fitness: number | null
  mean_fitness: number | null
  worst_fitness: number | null
  diversity: number | null
  mutation_pm: number | null
  population: number | null
  best_genome: Record<string, number | boolean> | null
  created_at?: string
}

/** Generation history (oldest→newest) for the fitness/diversity charts. */
export async function fetchGenerations(limit = 200): Promise<GleGeneration[]> {
  if (!dbReady()) return []
  const data = await dbGet<GleGeneration[]>(`/gle/generations?limit=${limit}`)
  // endpoint returns newest-first; chart wants chronological
  return (data ?? []).slice().reverse()
}
