"""
J.A.R.V.I.S. Genetic Learning Engine (GLE) — Layer 1b.

A parallel, asynchronous evolutionary layer that runs on the secondary drive and
optimizes three things offline over long cycles:

  1. strategy hyper-parameters (risk, R:R target, indicator lengths, thresholds),
  2. PineScript source blocks (which optional logic blocks are enabled),
  3. SNN synaptic-pathway weight deltas (small nudges fed back to the biological
     brain's R-STDP pathways).

Population = 200 chromosomes. Each generation: Tournament Selection (k=4),
Uniform Crossover (Pc=0.8), Adaptive Mutation (Pm rises as the population
converges). Fitness = (WinRate x ProfitFactor) - MaxDrawdown. The top 5% (elitism)
are pushed back to Supabase (`chromosomes` table) and Obsidian.

JARVIS-VALIDATOR owns fitness tracking with the GLE; the BRAIN screen renders
generation charts and SETTINGS exposes the genetic-learning limits.
"""
from .chromosome import Chromosome, GENOME_SPEC, random_genome
from .engine import GeneticEngine
from .fitness import fitness_of, FitnessReport

__all__ = [
    "Chromosome",
    "GENOME_SPEC",
    "random_genome",
    "GeneticEngine",
    "fitness_of",
    "FitnessReport",
]
