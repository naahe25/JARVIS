"""Runs the Genetic Learning Engine and streams generations onto the NATS bus.

  python -m brain.genetic.run            # evolve until stopped (or GLE_MAX_GENERATIONS)

Publishes:
  jarvis.gle.generation   — per-generation stats (best/mean fitness, diversity, Pm, best genome)
  jarvis.gle.elite        — whenever a new all-time-best chromosome appears

Persists the top 5% (elitism) to <HDD>/gle/ every GLE_CHECKPOINT_EVERY generations.
Mirroring to MongoDB Atlas (`gle_generations` + `chromosomes`) happens via GLEStore
when MONGODB_URI is set; Obsidian JARVIS/Genetics mirroring is a thin add-on.

Degrades gracefully: if `nats-py` / a broker isn't available it writes the same
JSON to <HDD>/gle/bus/<subject>.json so the dashboard can poll it — identical to
the biological brain runner.
"""
from __future__ import annotations

import asyncio
import json
import os
import sys
import time

# Windows consoles default to cp1252, which cannot encode the ·/∈/→/∞ characters
# used in this module's status prints — force UTF-8 so a mere log line can never
# kill the GLE runner (same fix already applied to test_gle.py).
try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:  # noqa: BLE001 — non-reconfigurable stream; safe to ignore
    pass

from . import config as cfg  # noqa: E402

# Directive 2.3.4 — cap the GLE to CORE_CAP (2) of the 6 physical cores. BLAS
# thread caps MUST be set before numpy is imported (the engine imports numpy), so
# this runs before `from .engine import ...` below.
_CORES = str(max(1, cfg.CORE_CAP))
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS",
           "NUMEXPR_NUM_THREADS", "VECLIB_MAXIMUM_THREADS"):
    os.environ.setdefault(_v, _CORES)

from .engine import GeneticEngine   # noqa: E402  (after thread caps above)
from .store import GLEStore          # noqa: E402

BRIDGE = os.path.join(cfg.STATE_DIR, "bus")


def _apply_process_limits() -> str:
    """Low process priority + CORE_CAP-core affinity (Directive 2.3.4).

    Best-effort and never fatal: uses psutil when present (cross-platform, incl.
    Windows IDLE_PRIORITY_CLASS), else falls back to os.nice on POSIX. BLAS thread
    caps above already bound CPU use even when neither is available.
    """
    try:
        import psutil  # type: ignore
        p = psutil.Process()
        try:
            p.nice(psutil.IDLE_PRIORITY_CLASS if os.name == "nt" else 10)
        except Exception:  # noqa: BLE001
            pass
        try:
            n = max(1, min(cfg.CORE_CAP, os.cpu_count() or cfg.CORE_CAP))
            p.cpu_affinity(list(range(n)))
        except Exception:  # noqa: BLE001 — affinity unsupported on some platforms
            pass
        return f"psutil · {cfg.CORE_CAP} cores · idle priority"
    except Exception:  # noqa: BLE001 — psutil not installed
        try:
            if hasattr(os, "nice"):
                os.nice(10)
                return "os.nice(10) · thread-capped (install psutil for core affinity)"
        except Exception:  # noqa: BLE001
            pass
    return f"thread-capped to {cfg.CORE_CAP} (install psutil for priority + affinity)"


class GLERunner:
    def __init__(self):
        os.makedirs(cfg.STATE_DIR, exist_ok=True)
        self.engine = GeneticEngine()
        self.store = GLEStore()          # MongoDB Atlas write path (dormant if unconfigured)
        self.nc = None
        self.best_fitness = float("-inf")
        limits = _apply_process_limits()
        print(f"[gle] population={cfg.POPULATION} · k={cfg.TOURNAMENT_K} · "
              f"Pc={cfg.CROSSOVER_PC} · elite={cfg.ELITE_FRACTION:.0%} · "
              f"Pm∈[{cfg.PM_MIN},{cfg.PM_MAX}]")
        print(f"[gle] schedule: 1 generation / {cfg.GEN_INTERVAL_SEC/60:.0f} min · "
              f"resource caps: {limits}")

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
            self.store.record_generation(stats)   # MongoDB rollup (no-op if unconfigured)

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

            # Directive 2.3.4 — one full generation every 30 minutes. Evolution is
            # a background layer; the long inter-generation sleep (plus the core cap
            # + idle priority set at startup) guarantees it never starves the live
            # trading / brain loops on the same box. Override GLE_GEN_INTERVAL_SEC
            # for dev/CI (e.g. 0.25) to iterate fast.
            dt = time.perf_counter() - t0
            await asyncio.sleep(max(0.0, cfg.GEN_INTERVAL_SEC - dt))


if __name__ == "__main__":
    try:
        asyncio.run(GLERunner().loop())
    except KeyboardInterrupt:
        print("\n[gle] halted by operator")
