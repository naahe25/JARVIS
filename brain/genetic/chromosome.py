"""
Chromosome — one candidate genome plus its evaluated fitness.

A genome is a plain dict {gene_name: value} constrained to GENOME_SPEC. Genes are
typed (float / int / bool) and bounded; every operator (init, crossover, mutation)
routes through the helpers here so a chromosome can never drift out of range.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict

import numpy as np

from . import config as cfg

# gene metadata keyed by name → (kind, low, high)
_SPEC: Dict[str, tuple] = {name: (kind, lo, hi) for name, kind, lo, hi in cfg.GENOME_SPEC}


def clamp_gene(name: str, value: float) -> Any:
    """Coerce `value` into the gene's kind and bounds."""
    kind, lo, hi = _SPEC[name]
    v = float(np.clip(value, lo, hi))
    if kind == "int":
        return int(round(v))
    if kind == "bool":
        return bool(round(v))
    return v


def gene_range(name: str) -> float:
    _, lo, hi = _SPEC[name]
    return float(hi - lo)


def random_genome(rng: np.random.Generator) -> Dict[str, Any]:
    """A fresh genome sampled uniformly across the whole gene space."""
    genome: Dict[str, Any] = {}
    for name, kind, lo, hi in cfg.GENOME_SPEC:
        if kind == "bool":
            genome[name] = bool(rng.integers(0, 2))
        elif kind == "int":
            genome[name] = int(rng.integers(int(lo), int(hi) + 1))
        else:
            genome[name] = float(rng.uniform(lo, hi))
    return genome


@dataclass
class Chromosome:
    genome: Dict[str, Any]
    fitness: float = float("-inf")
    win_rate: float = 0.0
    profit_factor: float = 0.0
    max_drawdown: float = 0.0
    trades: int = 0
    generation: int = 0
    id: str = ""
    origin: str = "random"   # "random" | "vibe_alpha" — provenance (Directive 3.11)
    _rng_tag: int = field(default=0, repr=False)

    # ── genetic operators ────────────────────────────────────────────────────
    @staticmethod
    def random(rng: np.random.Generator, generation: int = 0) -> "Chromosome":
        return Chromosome(genome=random_genome(rng), generation=generation)

    def copy(self) -> "Chromosome":
        return Chromosome(
            genome=dict(self.genome),
            fitness=self.fitness,
            win_rate=self.win_rate,
            profit_factor=self.profit_factor,
            max_drawdown=self.max_drawdown,
            trades=self.trades,
            generation=self.generation,
            origin=self.origin,
        )

    def distance(self, other: "Chromosome") -> float:
        """Normalized genotype distance in [0,1], averaged over genes. Used to
        measure population diversity for adaptive mutation."""
        total = 0.0
        for name in cfg.GENE_NAMES:
            rng = gene_range(name) or 1.0
            total += abs(float(self.genome[name]) - float(other.genome[name])) / rng
        return total / len(cfg.GENE_NAMES)

    def to_row(self) -> Dict[str, Any]:
        """Flat record for the MongoDB `chromosomes` collection / the dashboard."""
        return {
            "id": self.id or None,
            "generation": self.generation,
            "fitness": self.fitness,
            "win_rate": self.win_rate,
            "profit_factor": self.profit_factor,
            "max_drawdown": self.max_drawdown,
            "trades": self.trades,
            "origin": self.origin,
            "genome": self.genome,
        }
