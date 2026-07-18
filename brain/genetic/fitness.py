"""
Fitness — the directive objective and a pluggable evaluator.

Fitness = (WinRate x ProfitFactor) - MaxDrawdown

WinRate and MaxDrawdown are fractions in [0,1]; ProfitFactor is gross-profit /
gross-loss (>= 0). Higher is better.

`evaluate()` turns a genome into a FitnessReport. In production JARVIS-VALIDATOR
supplies a real backtest (MongoDB Atlas `backtest_results`); until that is wired we
ship a deterministic, seedable *surrogate* backtest so the engine can evolve
offline and be unit-tested. Swap in the real evaluator via GeneticEngine(evaluator=...).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict

import numpy as np


@dataclass
class FitnessReport:
    fitness: float
    win_rate: float
    profit_factor: float
    max_drawdown: float
    trades: int


def fitness_of(win_rate: float, profit_factor: float, max_drawdown: float) -> float:
    """The directive objective. Kept pure so it is trivially unit-testable."""
    return (float(win_rate) * float(profit_factor)) - float(max_drawdown)


def _hash_seed(genome: Dict[str, Any]) -> int:
    """Stable per-genome seed so the surrogate backtest is deterministic."""
    h = 1469598103934665603
    for name in sorted(genome):
        for ch in f"{name}={genome[name]}":
            h = ((h ^ ord(ch)) * 1099511628211) & 0xFFFFFFFFFFFFFFFF
    return h & 0x7FFFFFFF


def surrogate_backtest(genome: Dict[str, Any]) -> FitnessReport:
    """A cheap, deterministic stand-in for a real backtest.

    It rewards sane genomes — a positive EMA separation, a reasonable R:R, a stop
    that isn't absurdly tight/wide, and moderate risk — and penalizes extremes, so
    the GA has a smooth landscape to climb until the real evaluator is connected.
    """
    rng = np.random.default_rng(_hash_seed(genome))

    ema_fast = genome["ema_fast"]
    ema_slow = genome["ema_slow"]
    rr = genome["rr_target"]
    sl = genome["sl_atr_mult"]
    risk = genome["risk_pct"]
    conf = genome["entry_conf"]

    # base edge: trend separation helps; inverted/crossed EMAs hurt
    sep = np.tanh((ema_slow - ema_fast) / 120.0)          # ~[0,1] when well ordered
    rr_score = np.exp(-((rr - 2.2) ** 2) / 2.0)            # sweet spot around 2.2
    sl_score = np.exp(-((sl - 1.6) ** 2) / 1.5)            # sweet spot around 1.6 ATR
    risk_pen = np.exp(-((risk - 1.5) ** 2) / 2.0)          # 1.5% is ideal
    filters = sum(bool(genome[k]) for k in
                  ("use_fvg", "use_order_block", "use_liquidity", "use_session", "use_news_guard"))
    filter_score = 0.6 + 0.08 * filters                    # more filters ⇒ steadier

    edge = 0.5 * sep + 0.2 * rr_score + 0.2 * sl_score + 0.1 * filter_score
    edge = float(np.clip(edge, 0.02, 0.98))

    trades = int(rng.integers(120, 420))
    wins = int(rng.binomial(trades, np.clip(0.30 + 0.45 * edge * conf, 0.05, 0.95)))
    win_rate = wins / trades if trades else 0.0

    # profit factor from win_rate and R:R, with sample noise
    losses = trades - wins
    gross_profit = wins * rr
    gross_loss = max(1e-9, losses * 1.0)
    profit_factor = float(np.clip((gross_profit / gross_loss) * (0.9 + 0.2 * rng.random()), 0.0, 8.0))

    # drawdown falls with edge and with more risk-reducing filters; risk raises it
    max_drawdown = float(np.clip(
        0.45 * (1 - edge) + 0.06 * risk - 0.02 * filters + 0.05 * rng.random(),
        0.02, 0.9,
    ))

    fit = fitness_of(win_rate, profit_factor, max_drawdown)
    return FitnessReport(
        fitness=fit, win_rate=win_rate, profit_factor=profit_factor,
        max_drawdown=max_drawdown, trades=trades,
    )


def evaluate(genome: Dict[str, Any]) -> FitnessReport:
    """Default evaluator used by the engine when none is injected."""
    return surrogate_backtest(genome)
