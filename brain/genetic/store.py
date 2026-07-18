"""MongoDB Atlas persistence for the Genetic Learning Engine (write path).

Writes each generation's rollup to the `gle_generations` collection and its
ranked elite chromosomes to `chromosomes` — the SAME collections the daemon reads
back for the frontend (`server/db.mjs` → GET /db/gle/generations), so the BRAIN
screen's GLE panel shows real Atlas data. This replaces the old Supabase path;
the directive's cloud DB is MongoDB Atlas M0 (2.8).

DORMANT-SAFE: if `pymongo` isn't installed or MONGODB_URI isn't set,
`GLEStore.enabled` is False and every method is a no-op — the engine still runs
and persists elites to the HDD via run.py. No record is ever overwritten: the
per-generation rollup is upserted on `generation` (idempotent re-runs) and elites
are appended, matching the directive's append-only intent.
"""
from __future__ import annotations

import os
from typing import List

from .chromosome import Chromosome

# Collections mirror server/db.mjs COLL so reads and writes line up exactly.
COLL_GENERATIONS = "gle_generations"
COLL_CHROMOSOMES = "chromosomes"


class GLEStore:
    def __init__(self):
        self.enabled = False
        self.client = None
        self.db = None
        uri = os.environ.get("MONGODB_URI", "").strip()
        db_name = (os.environ.get("MONGODB_DB", "jarvis") or "jarvis").strip()
        if not uri:
            print("[gle] MongoDB not configured (MONGODB_URI unset) - persisting to HDD only.")
            return
        try:
            from pymongo import MongoClient  # type: ignore
            self.client = MongoClient(uri, serverSelectionTimeoutMS=8000)
            # touch the server so a bad URI fails here (dormant-safe) not mid-run
            self.client.admin.command("ping")
            self.db = self.client[db_name]
            self.enabled = True
            self._ensure_retention()
            print(f"[gle] MongoDB persistence on · db={db_name}")
        except Exception as e:  # noqa: BLE001 — any failure → HDD-only, never fatal
            print(f"[gle] MongoDB unavailable ({e}); HDD-only.")
            self.client = None

    def _ensure_retention(self) -> None:
        """Keep the free 512MB M0 tier from ever filling (Directive 2.8 storage
        discipline). The `chromosomes` collection is the fastest-growing one, so we
        put a TTL index on it: elite rows older than GLE_CHROMO_TTL_DAYS (default
        365) auto-expire. The long-term winners also live in Obsidian JARVIS/Genetics
        and on the HDD, so this only prunes the redundant DB copy of old elites.
        Idempotent — MongoDB ignores a create_index that already exists."""
        ttl_days = int(os.environ.get("GLE_CHROMO_TTL_DAYS", "365"))
        if ttl_days <= 0:
            return  # 0/negative disables the TTL (keep forever)
        try:
            from pymongo import ASCENDING  # type: ignore
            self.db[COLL_CHROMOSOMES].create_index(
                [("created_at", ASCENDING)], expireAfterSeconds=ttl_days * 86400,
                name="chromo_ttl",
            )
        except Exception as e:  # noqa: BLE001 — never fatal
            print(f"[gle] TTL index setup skipped: {e}")

    def record_generation(self, stats: dict) -> None:
        """Upsert the per-generation rollup (unique on `generation`)."""
        if not self.enabled or self.db is None:
            return
        row = {
            "generation": stats["generation"],
            "best_fitness": stats["best_fitness"],
            "mean_fitness": stats["mean_fitness"],
            "worst_fitness": stats.get("worst_fitness"),
            "diversity": stats["diversity"],
            "mutation_pm": stats["mutation_pm"],
            "population": stats["population"],
            "alpha_origin": stats.get("alpha_origin"),
            "best_origin": stats.get("best_origin"),
            "best_genome": stats["best_genome"],
        }
        try:
            self.db[COLL_GENERATIONS].update_one(
                {"generation": stats["generation"]},
                {"$set": row},
                upsert=True,
            )
        except Exception as e:  # noqa: BLE001
            print(f"[gle] record_generation failed: {e}")

    def record_elites(self, generation: int, elites: List[Chromosome]) -> None:
        """Persist a generation's top-5% elites (directive: elites → MongoDB +
        Obsidian). rank 0 = fittest; all rows are flagged is_elite. Storing only
        elites (not all 200) keeps the collection bounded over long evolution."""
        if not self.enabled or self.db is None or not elites:
            return
        from datetime import datetime, timezone
        now = datetime.now(timezone.utc)  # native datetime → the TTL index acts on this
        rows = [{
            "generation": generation,
            "rank": i,
            "is_elite": True,
            "fitness": c.fitness,
            "win_rate": c.win_rate,
            "profit_factor": c.profit_factor,
            "max_drawdown": c.max_drawdown,
            "trades": c.trades,
            "origin": c.origin,
            "genome": c.genome,
            "created_at": now,
        } for i, c in enumerate(elites)]
        try:
            self.db[COLL_CHROMOSOMES].insert_many(rows)
        except Exception as e:  # noqa: BLE001
            print(f"[gle] record_elites failed: {e}")
