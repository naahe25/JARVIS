"""
GeneticEngine — the evolutionary loop.

One generation:
  1. evaluate every unscored chromosome  (Fitness = WinRate x ProfitFactor - MaxDrawdown)
  2. sort; carry the top ELITE_FRACTION (5%) through untouched (elitism)
  3. fill the rest by:
       - Tournament Selection (k=4) of two parents
       - Uniform Crossover (Pc=0.8)  — else clone the fitter parent
       - Adaptive Mutation           — Pm rises as the population converges
  4. return per-generation stats

The engine is deterministic given a seed, framework-agnostic (no NATS/DB imports),
and accepts an injected `evaluator(genome) -> FitnessReport` so JARVIS-VALIDATOR
can swap the surrogate backtest for a real one.
"""
from __future__ import annotations

from typing import Callable, Dict, List, Optional

import numpy as np

from . import config as cfg
from . import fitness as fit
from . import seed as seeding
from .chromosome import Chromosome, clamp_gene, gene_range

Evaluator = Callable[[Dict], fit.FitnessReport]


class GeneticEngine:
    def __init__(self, evaluator: Optional[Evaluator] = None, seed: int = cfg.RANDOM_SEED,
                 population_size: int = cfg.POPULATION):
        self.evaluator: Evaluator = evaluator or fit.evaluate
        self.rng = np.random.default_rng(seed)
        self.size = population_size
        self.generation = 0
        # Directive 2.3.4 — seed generation 0 from Vibe-Trading's 452-alpha library
        # when available; otherwise fall back to uniform-random init (dormant-safe).
        seeded = seeding.seed_population(self.rng, self.size)
        if seeded is not None:
            self.population = [
                Chromosome(genome=g, generation=0, origin="vibe_alpha") for g in seeded
            ]
        else:
            self.population = [
                Chromosome.random(self.rng, generation=0) for _ in range(self.size)
            ]
        self.seeded_from_alpha = seeded is not None
        self.best: Optional[Chromosome] = None

    # ── evaluation ────────────────────────────────────────────────────────────
    def _evaluate(self, c: Chromosome) -> None:
        r = self.evaluator(c.genome)
        c.fitness = r.fitness
        c.win_rate = r.win_rate
        c.profit_factor = r.profit_factor
        c.max_drawdown = r.max_drawdown
        c.trades = r.trades

    def evaluate_all(self) -> None:
        for c in self.population:
            if c.fitness == float("-inf"):
                self._evaluate(c)

    # ── diversity & adaptive mutation ────────────────────────────────────────
    def diversity(self) -> float:
        """Mean pairwise genotype distance over a random sample, in [0,1].
        1 = fully spread, 0 = fully converged."""
        n = len(self.population)
        if n < 2:
            return 1.0
        idx = self.rng.integers(0, n, size=(min(64, n), 2))
        dists = [self.population[i].distance(self.population[j]) for i, j in idx if i != j]
        return float(np.mean(dists)) if dists else 1.0

    def adaptive_pm(self, diversity: float) -> float:
        """Pm rises as diversity falls (population converges) to escape local
        optima — bounded to [PM_MIN, PM_MAX]. diversity=1 → PM_MIN, 0 → PM_MAX."""
        conv = 1.0 - float(np.clip(diversity, 0.0, 1.0))
        return cfg.PM_MIN + (cfg.PM_MAX - cfg.PM_MIN) * conv

    # ── operators ─────────────────────────────────────────────────────────────
    def tournament(self) -> Chromosome:
        """Tournament Selection, k=TOURNAMENT_K. Returns the fittest of k picks."""
        picks = self.rng.integers(0, len(self.population), size=cfg.TOURNAMENT_K)
        best = self.population[picks[0]]
        for p in picks[1:]:
            if self.population[p].fitness > best.fitness:
                best = self.population[p]
        return best

    def crossover(self, a: Chromosome, b: Chromosome) -> Chromosome:
        """Uniform Crossover at Pc; otherwise clone the fitter parent."""
        if self.rng.random() >= cfg.CROSSOVER_PC:
            return (a if a.fitness >= b.fitness else b).copy()
        child: Dict = {}
        for name in cfg.GENE_NAMES:
            src = a if self.rng.random() < 0.5 else b
            child[name] = src.genome[name]
        return Chromosome(genome=child, generation=self.generation + 1)

    def mutate(self, c: Chromosome, pm: float) -> None:
        """Per-gene Gaussian mutation with probability pm; step scales with each
        gene's range. Values are re-clamped into type/bounds."""
        for name in cfg.GENE_NAMES:
            if self.rng.random() < pm:
                step = self.rng.normal(0.0, cfg.MUTATION_SIGMA) * (gene_range(name) or 1.0)
                c.genome[name] = clamp_gene(name, float(c.genome[name]) + step)

    # ── one generation ────────────────────────────────────────────────────────
    def step(self) -> Dict:
        # 1. score everyone, then rank — stats below are on this evaluated pool
        self.evaluate_all()
        self.population.sort(key=lambda c: c.fitness, reverse=True)

        top = self.population[0]
        if self.best is None or top.fitness > self.best.fitness:
            self.best = top.copy()

        fits = np.array([c.fitness for c in self.population], dtype=float)
        div = self.diversity()
        pm = self.adaptive_pm(div)
        n_elite = max(1, int(round(self.size * cfg.ELITE_FRACTION)))

        # 2. elitism + 3. selection/crossover/mutation to fill the next generation
        next_gen: List[Chromosome] = [e.copy() for e in self.population[:n_elite]]
        while len(next_gen) < self.size:
            child = self.crossover(self.tournament(), self.tournament())
            self.mutate(child, pm)
            child.fitness = float("-inf")   # force re-evaluation next generation
            next_gen.append(child)

        stats = {
            "generation": self.generation,        # the generation just evaluated
            "best_fitness": float(top.fitness),
            "mean_fitness": float(np.mean(fits)),
            "worst_fitness": float(fits.min()),
            "best_win_rate": float(top.win_rate),
            "best_profit_factor": float(top.profit_factor),
            "best_max_drawdown": float(top.max_drawdown),
            "diversity": div,
            "mutation_pm": pm,
            "elites": n_elite,
            "population": self.size,
            "alpha_origin": sum(1 for c in self.population if c.origin == "vibe_alpha"),
            "best_origin": top.origin,
            "best_genome": dict(top.genome),
        }

        self.population = next_gen
        self.generation += 1
        return stats

    def run(self, generations: int) -> List[Dict]:
        """Evolve `generations` steps synchronously; return the stats stream."""
        return [self.step() for _ in range(generations)]

    def elites(self, n: Optional[int] = None) -> List[Chromosome]:
        n = n or max(1, int(round(self.size * cfg.ELITE_FRACTION)))
        ranked = sorted(self.population, key=lambda c: c.fitness, reverse=True)
        return ranked[:n]
