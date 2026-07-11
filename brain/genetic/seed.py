"""
GLE population seeding from Vibe-Trading's 452-alpha library (Directive 2.3.4).

The initial 200-chromosome population is no longer random: it is seeded from the
professionally-validated alpha factors in Qlib158, Alpha101, GTJA191 and
FF5/Carhart, so generation 0 starts from a strong point instead of blind search.

DORMANT-SAFE: if the factor library isn't available yet (Vibe-Trading not
installed, or `factor_analysis` never run) this returns None and the engine falls
back to its existing uniform-random init — nothing breaks.

Factor source (first hit wins):
  1. $GLE_FACTORS_FILE                       — explicit path to a factors JSON
  2. <HDD>/gle/vibe_factors.json            — written by the vibe-mcp bridge
The file is a list of {"name","family",...} produced by Vibe-Trading's
factor_analysis tool. Each factor is mapped deterministically to a genome so the
seeding is reproducible (no RNG divergence across restarts).
"""
from __future__ import annotations

import hashlib
import json
import os
from typing import Any, Dict, List, Optional

import numpy as np

from . import config as cfg
from .chromosome import clamp_gene, random_genome

# Alpha families → which PineScript logic toggles they light up. Purely a prior;
# evolution is free to flip these within a few generations.
_FAMILY_TOGGLES = {
    "alpha101":   {"use_fvg": True, "use_order_block": True},
    "gtja191":    {"use_liquidity": True, "use_order_block": True},
    "qlib158":    {"use_session": True, "use_news_guard": True},
    "ff5":        {"use_news_guard": True},
    "carhart":    {"use_session": True},
}


def _factors_path() -> Optional[str]:
    explicit = os.environ.get("GLE_FACTORS_FILE", "").strip()
    if explicit and os.path.exists(explicit):
        return explicit
    default = os.path.join(cfg.STATE_DIR, "vibe_factors.json")
    return default if os.path.exists(default) else None


def load_factors() -> List[Dict[str, Any]]:
    """Return the alpha-factor list, or [] if the library isn't available yet."""
    path = _factors_path()
    if not path:
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        # accept either a bare list or {"factors":[...]}
        factors = data.get("factors", data) if isinstance(data, dict) else data
        return [f for f in factors if isinstance(f, dict) and f.get("name")]
    except Exception as e:  # noqa: BLE001
        print(f"[gle] factor library unreadable ({e}); random seeding")
        return []


def _stable_unit(name: str, salt: str) -> float:
    """Deterministic [0,1) from a factor name + gene salt (reproducible seeding)."""
    h = hashlib.sha256(f"{name}:{salt}".encode()).digest()
    return int.from_bytes(h[:8], "big") / float(1 << 64)


def _genome_from_factor(factor: Dict[str, Any]) -> Dict[str, Any]:
    """Map one alpha factor deterministically onto a full, in-bounds genome."""
    name = str(factor.get("name"))
    family = str(factor.get("family", "")).lower()
    genome: Dict[str, Any] = {}
    for gene, kind, lo, hi in cfg.GENOME_SPEC:
        u = _stable_unit(name, gene)
        genome[gene] = clamp_gene(gene, lo + u * (hi - lo))
    # apply the family's logic-toggle prior
    for fam, toggles in _FAMILY_TOGGLES.items():
        if fam in family:
            for g, on in toggles.items():
                if g in genome:
                    genome[g] = on
    return genome


def seed_population(rng: np.random.Generator, size: int) -> Optional[List[Dict[str, Any]]]:
    """Build `size` seed genomes from the alpha library, or None if unavailable.

    Factors are cycled if there are fewer than `size`; any remaining slots (and
    the case of an empty library) fall back to random genomes so the population is
    always full and diverse.
    """
    factors = load_factors()
    if not factors:
        return None
    genomes: List[Dict[str, Any]] = []
    for i in range(size):
        if i < len(factors):
            genomes.append(_genome_from_factor(factors[i]))
        else:
            # keep diversity high once the library is exhausted
            genomes.append(random_genome(rng))
    n_seeded = min(len(factors), size)
    print(f"[gle] seeded {n_seeded}/{size} chromosomes from {len(factors)} "
          f"Vibe-Trading alpha factors")
    return genomes
