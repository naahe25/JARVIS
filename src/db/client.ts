// ── Supabase client (self-hosted) ────────────────────────────────────────────
// Single shared client for the whole frontend. It is intentionally DORMANT until
// the operator provides keys: if VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are
// absent, `supabase` is null and `dbReady` is false — callers fall back to the
// simulation engine, so the UI never breaks before the DB is stood up.
//
// Keys come from `.env.local` (see .env.local.example). After `supabase start`,
// copy the printed API URL + anon key there and restart Vite.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

/** True once real keys are present — gate every real-data read on this. */
export const dbReady: boolean = Boolean(url && anon)

/** The shared client, or null while unconfigured (sim-only mode). */
export const supabase: SupabaseClient | null = dbReady
  ? createClient(url!, anon!, {
      auth: { persistSession: false },        // no user auth yet; anon read/realtime only
      realtime: { params: { eventsPerSecond: 8 } },
    })
  : null

if (!dbReady && import.meta.env.DEV) {
  // one-time hint in dev so it's obvious why panels show simulated data
  console.info('[db] Supabase not configured — running on the simulation engine. ' +
    'Add VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY to .env.local to go live.')
}
