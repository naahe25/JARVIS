"""Runs the Genetic Learning Engine and streams generations onto the NATS bus.

  python -m brain.genetic.run            # evolve until stopped (or GLE_MAX_GENERATIONS)

Publishes:
  jarvis.gle.generation   — per-generation stats (best/mean fitness, diversity, Pm, best genome)
  jarvis.gle.elite        — whenever a new all-time-best chromosome appears

Persists the top 5% (elitism) to <HDD>/gle/ every GLE_CHECKPOINT_EVERY generations.
Mirroring to Supabase (`chromosomes`) + Obsidian is a thin add-on once keys exist.

Degrades gracefully: if `nats-py` / a broker isn't available it writes the same
JSON to <HDD>/gle/bus/<subject>.json so the dashboard can poll it — identical to
the biological brain runner.
"""
from __future__ import annotations

import asyncio
import json
import os
import time

from . import config as cfg
from .engine import GeneticEngine
from .store import GLEStore

BRIDGE = os.path.join(cfg.STATE_DIR, "bus")


class GLERunner:
    def __init__(self):
        os.makedirs(cfg.STATE_DIR, exist_ok=True)
        self.engine = GeneticEngine()
        self.store = GLEStore()          # Supabase write path (dormant if unconfigured)
        self.nc = None
        self.best_fitness = float("-inf")
        print(f"[gle] population={cfg.POPULATION} · k={cfg.TOURNAMENT_K} · "
              f"Pc={cfg.CROSSOVER_PC} · elite={cfg.ELITE_FRACTION:.0%} · "
              f"Pm∈[{cfg.PM_MIN},{cfg.PM_MAX}]")

    async def connect(self):
        try:
            import nats  # type: ignore
            self.nc = await nats.connect(cfg.NATS_URL)
            print(f"[gle] NATS connected · {cfg.NATS_URL}")
        except Exception as e:  # noqa: BLE001
            print(f"[gle] NATS unavailable ({e}); writing state to {BRIDGE}")
            os.makedirs(BRIDGE, exist_ok=True)

    async def publish(self, subject: str, payload: dict):
        data = json.dumps(payload, default=float)
        if self.nc is not None:
            await self.nc.publish(subject, data.encode())
        else:
            os.makedirs(BRIDGE, exist_ok=True)
            with open(os.path.join(BRIDGE, subject.replace(".", "_") + ".json"), "w") as f:
                f.write(data)

    def save_elites(self):
        elites = [c.to_row() for c in self.engine.elites()]
        path = os.path.join(cfg.STATE_DIR, f"gen_{self.engine.generation:06d}.json")
        with open(path, "w") as f:
            json.dump({"generation": self.engine.generation, "elites": elites}, f, default=float)

    async def loop(self):
        await self.connect()
        max_gen = cfg.MAX_GENERATIONS or float("inf")
        while self.engine.generation < max_gen:
            t0 = time.perf_counter()
            stats = self.engine.step()
            await self.publish(cfg.PUBLISH_SUBJECT, stats)
            self.store.record_generation(stats)   # Supabase rollup (no-op if unconfigured)

            if stats["best_fitness"] > self.best_fitness:
                self.best_fitness = stats["best_fitness"]
                await self.publish(cfg.ELITE_SUBJECT, {
                    "generation": stats["generation"],
                    "fitness": stats["best_fitness"],
                    "win_rate": stats["best_win_rate"],
                    "profit_factor": stats["best_profit_factor"],
                    "max_drawdown": stats["best_max_drawdown"],
                    "genome": stats["best_genome"],
                })

            if stats["generation"] % cfg.CHECKPOINT_EVERY == 0:
                self.save_elites()
                self.store.record_elites(stats["generation"], self.engine.elites())

            print(f"[gle] gen {stats['generation']:>4} · best {stats['best_fitness']:+.3f} "
                  f"· mean {stats['mean_fitness']:+.3f} · div {stats['diversity']:.3f} "
                  f"· Pm {stats['mutation_pm']:.3f}")

            # evolution is a background layer — keep it light so it never starves
            # the live trading/brain loops on the same box.
            dt = time.perf_counter() - t0
            await asyncio.sleep(max(0.0, 0.25 - dt))


if __name__ == "__main__":
    try:
        asyncio.run(GLERunner().loop())
    except KeyboardInterrupt:
        print("\n[gle] halted by operator")
