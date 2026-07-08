"""Supabase persistence for the Genetic Learning Engine (write path).

Mirrors the frontend read layer (src/db/gle.ts). Writes each generation's rollup
to `gle_generations` and its ranked chromosomes to `chromosomes`. Uses the
server-side SERVICE key (backend writes bypass RLS).

DORMANT-SAFE: if the `supabase` package isn't installed or SUPABASE_URL /
SUPABASE_SERVICE_KEY aren't set, GLEStore.enabled is False and every method is a
no-op — the engine still runs and persists elites to the HDD via run.py.
"""
from __future__ import annotations

import os
from typing import List

from .chromosome import Chromosome


class GLEStore:
    def __init__(self):
        self.enabled = False
        self.client = None
        url = os.environ.get("SUPABASE_URL", "").strip()
        key = (os.environ.get("SUPABASE_SERVICE_KEY")
               or os.environ.get("SUPABASE_ANON_KEY", "")).strip()
        if not (url and key):
            print("[gle] Supabase not configured — persisting to HDD only.")
            return
        try:
            from supabase import create_client  # type: ignore
            self.client = create_client(url, key)
            self.enabled = True
            print(f"[gle] Supabase persistence on · {url}")
        except Exception as e:  # noqa: BLE001
            print(f"[gle] Supabase client unavailable ({e}); HDD-only.")

    def record_generation(self, stats: dict) -> None:
        """Upsert the per-generation rollup (unique on `generation`)."""
        if not self.enabled or self.client is None:
            return
        row = {
            "generation": stats["generation"],
            "best_fitness": stats["best_fitness"],
            "mean_fitness": stats["mean_fitness"],
            "worst_fitness": stats.get("worst_fitness"),
            "diversity": stats["diversity"],
            "mutation_pm": stats["mutation_pm"],
            "population": stats["population"],
            "best_genome": stats["best_genome"],
        }
        try:
            self.client.table("gle_generations").upsert(
                row, on_conflict="generation").execute()
        except Exception as e:  # noqa: BLE001
            print(f"[gle] record_generation failed: {e}")

    def record_elites(self, generation: int, elites: List[Chromosome]) -> None:
        """Persist a generation's top-5% elites (directive: elites → Supabase +
        Obsidian). rank 0 = fittest; all rows are flagged is_elite. Storing only
        elites (not all 200) keeps the table bounded over long evolution."""
        if not self.enabled or self.client is None or not elites:
            return
        rows = [{
            "generation": generation,
            "rank": i,
            "is_elite": True,
            "fitness": c.fitness,
            "win_rate": c.win_rate,
            "profit_factor": c.profit_factor,
            "max_drawdown": c.max_drawdown,
            "trades": c.trades,
            "genome": c.genome,
        } for i, c in enumerate(elites)]
        try:
            self.client.table("chromosomes").insert(rows).execute()
        except Exception as e:  # noqa: BLE001
            print(f"[gle] record_elites failed: {e}")
