"""Self-contained smoke test for the Genetic Learning Engine.

  python -m brain.genetic.test_gle       # prints a short report, exits non-zero on failure

Covers the directive's contract: the fitness formula, gene bounds/types, elitism
(best fitness is monotonic non-decreasing), Tournament/Crossover/Mutation wiring,
and adaptive mutation (Pm rises as diversity falls). No pytest dependency.
"""
from __future__ import annotations

import sys

# Windows consoles default to cp1252 and crash on the report's Unicode (·, →).
# Force UTF-8 so the test is portable and never dies on an encoding error.
try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:  # noqa: BLE001
    pass

from . import config as cfg
from .chromosome import Chromosome, clamp_gene, random_genome
from .engine import GeneticEngine
from .fitness import fitness_of, surrogate_backtest
import numpy as np


def _check(cond: bool, label: str):
    if not cond:
        raise AssertionError(f"FAIL: {label}")
    print(f"  ok · {label}")


def main() -> int:
    # 1. fitness formula: (WinRate x ProfitFactor) - MaxDrawdown
    _check(abs(fitness_of(0.6, 2.0, 0.3) - 0.9) < 1e-9, "fitness formula")

    # 2. genes stay typed and in-bounds after clamping extreme inputs
    rng = np.random.default_rng(0)
    g = random_genome(rng)
    _check(set(g) == set(cfg.GENE_NAMES), "genome has every gene")
    _check(isinstance(clamp_gene("ema_fast", 9999), int), "int gene stays int")
    _check(clamp_gene("ema_fast", 9999) <= 50, "int gene clamped to high bound")
    _check(isinstance(clamp_gene("use_fvg", 0.7), bool), "bool gene stays bool")
    _check(0.0 <= surrogate_backtest(g).win_rate <= 1.0, "surrogate win_rate in [0,1]")

    # 3. evolve and assert the contract
    e = GeneticEngine(seed=7)
    stats = e.run(40)
    bests = [s["best_fitness"] for s in stats]
    _check(len(e.population) == cfg.POPULATION, "population size preserved")
    _check(all(bests[i + 1] >= bests[i] - 1e-9 for i in range(len(bests) - 1)),
           "elitism: best fitness never decreases")
    _check(bests[-1] >= bests[0], "evolution improves (or holds) best fitness")
    _check(all(cfg.PM_MIN - 1e-9 <= s["mutation_pm"] <= cfg.PM_MAX + 1e-9 for s in stats),
           "adaptive Pm stays in [PM_MIN, PM_MAX]")

    # 4. adaptive mutation responds to diversity monotonically
    lo = e.adaptive_pm(1.0)   # fully diverse → minimal mutation
    hi = e.adaptive_pm(0.0)   # fully converged → maximal mutation
    _check(abs(lo - cfg.PM_MIN) < 1e-9 and abs(hi - cfg.PM_MAX) < 1e-9,
           "Pm maps diversity 1→PM_MIN, 0→PM_MAX")

    print(f"\nGLE OK · gen0 best {bests[0]:+.3f} → gen{len(bests)-1} best {bests[-1]:+.3f} "
          f"· final diversity {stats[-1]['diversity']:.3f} · Pm {stats[-1]['mutation_pm']:.3f}")
    return 0


if __name__ == "__main__":
    import sys
    sys.exit(main())
