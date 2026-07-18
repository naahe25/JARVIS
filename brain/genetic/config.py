"""
Genetic Learning Engine — hyperparameters and gene space.

Every constant here matches the JARVIS production directive (Layer 1b). Numeric
knobs are overridable via environment variables so SETTINGS → "Genetic Learning
Limits" can drive them without a code change.
"""
import os


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


# ── evolutionary constants (directive) ──────────────────────────────────────
POPULATION = _int("GLE_POPULATION", 200)          # 200 chromosomes
TOURNAMENT_K = _int("GLE_TOURNAMENT_K", 4)         # Tournament Selection, k=4
CROSSOVER_PC = _float("GLE_CROSSOVER_PC", 0.80)    # Uniform Crossover, Pc=0.8
ELITE_FRACTION = _float("GLE_ELITE_FRACTION", 0.05)  # top 5% survive untouched

# Adaptive mutation. Pm is bounded to [PM_MIN, PM_MAX] and rises as the
# population converges (diversity falls) so evolution can escape local optima —
# the standard fix for premature convergence. See engine.adaptive_pm().
PM_MIN = _float("GLE_PM_MIN", 0.01)
PM_MAX = _float("GLE_PM_MAX", 0.35)
# per-gene mutation step, as a fraction of each gene's range (Gaussian sigma)
MUTATION_SIGMA = _float("GLE_MUTATION_SIGMA", 0.12)

MAX_GENERATIONS = _int("GLE_MAX_GENERATIONS", 0)   # 0 = evolve indefinitely
RANDOM_SEED = _int("GLE_SEED", 42)

# ── scheduling / resource caps (Directive 2.3.4) ────────────────────────────
# "one full generation every 30 minutes … at low process priority capped at 2 of
# the 6 physical cores." Keeps evolution a true background layer that never
# starves the live brain / trading loops on the same box. Override for dev/CI.
GEN_INTERVAL_SEC = _float("GLE_GEN_INTERVAL_SEC", 1800.0)  # 30 min between generations
CORE_CAP = _int("GLE_CORE_CAP", 2)                          # 2 of 6 physical cores

# ── persistence ─────────────────────────────────────────────────────────────
# Elites are written here (secondary HDD), then mirrored to MongoDB Atlas + Obsidian.
_HDD = os.environ.get("JARVIS_HDD") or os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "BrainState")
STATE_DIR = os.path.join(_HDD, "gle")
CHECKPOINT_EVERY = _int("GLE_CHECKPOINT_EVERY", 5)  # generations between saves
PUBLISH_SUBJECT = "jarvis.gle.generation"           # NATS: per-generation stats
ELITE_SUBJECT = "jarvis.gle.elite"                  # NATS: new best chromosome

NATS_URL = os.environ.get("NATS_URL", "nats://localhost:4222")

# ── gene space ──────────────────────────────────────────────────────────────
# Each gene: (name, kind, low, high). kind in {"float", "int", "bool"}.
# Genes span the three optimization targets in the directive: strategy
# hyper-parameters, PineScript source-block toggles, and SNN pathway deltas.
GENOME_SPEC = [
    # — strategy hyper-parameters —
    ("risk_pct",        "float", 0.5,  3.0),    # % account risked per trade
    ("rr_target",       "float", 1.2,  4.0),    # reward-to-risk target
    ("sl_atr_mult",     "float", 0.8,  3.5),    # stop distance in ATR multiples
    ("ema_fast",        "int",   5,    50),
    ("ema_slow",        "int",   40,   250),
    ("rsi_len",         "int",   5,    30),
    ("rsi_entry",       "float", 15.0, 45.0),   # oversold entry threshold
    ("entry_conf",      "float", 0.50, 0.95),   # min confidence to fire
    ("max_open",        "int",   1,    5),

    # — PineScript source-block toggles (optional logic on/off) —
    ("use_fvg",         "bool",  0,    1),       # fair-value-gap filter
    ("use_order_block", "bool",  0,    1),
    ("use_liquidity",   "bool",  0,    1),
    ("use_session",     "bool",  0,    1),       # trade only in session
    ("use_news_guard",  "bool",  0,    1),

    # — SNN synaptic-pathway weight deltas (nudges fed back to R-STDP) —
    ("w_sensory_feature",   "float", -0.15, 0.15),
    ("w_feature_concept",   "float", -0.15, 0.15),
    ("w_concept_assoc",     "float", -0.15, 0.15),
    ("w_assoc_predictive",  "float", -0.15, 0.15),
    ("w_workmem_assoc",     "float", -0.15, 0.15),
]

GENE_NAMES = [g[0] for g in GENOME_SPEC]
