"""Continuously runs the biological brain and streams state onto the NATS bus.

  python -m brain.run

Publishes:
  jarvis.brain.state      — full state every N steps (neuromods, phase, rates, concepts)
  jarvis.cognitive.query  — when the cognitive-action channel fires (unrecognized
                            pattern + sustained prediction error) → Hermes answers,
                            and the response is injected back as sensory input.

Degrades gracefully: if `nats-py` or a broker isn't available, it writes the same
state JSON to  <HDD>/bus/brain_state.json  so the rest of the system can poll it.
"""
import asyncio
import hashlib
import json
import os
import time

import numpy as np

from . import config as cfg
from .brain import BiologicalBrain

BRIDGE = os.path.join(cfg.CHECKPOINT_DIR, "bus")
PUBLISH_EVERY = 10          # steps between state broadcasts
TARGET_HZ = 200             # simulation steps per second (best-effort)

# Directive 2.3.2 — the Sensory Cortex ingests Vibe-Trading factor_analysis /
# pattern_recognition output as a structured sensory stream alongside price. The
# vibe-mcp bridge caches factors here; the brain folds them into the sensory
# vector so the 452-factor library becomes learnable input (dormant-safe: the
# file simply won't exist until Vibe is live).
VIBE_FACTORS_FILE = os.path.join(cfg.CHECKPOINT_DIR, "gle", "vibe_factors.json")
_vibe_cache = {"mtime": 0.0, "vec": None}

# Directive 1.7 — the continuously-updating PC knowledge-graph scan (server/pc/scan.mjs)
# writes a 256-d overlay here so the Sensory Cortex ingests the operator's evolving
# PC context as a LIVE structured stream, not a one-time snapshot (dormant-safe: the
# file won't exist until the scanner has run once).
PC_GRAPH_FILE = os.path.join(cfg.CHECKPOINT_DIR, "gle", "pc_graph.json")
_pc_cache = {"mtime": 0.0, "vec": None}


def _pc_graph_overlay():
    """A 256-d overlay from the latest PC-scan (server/pc/scan.mjs), or None."""
    try:
        mtime = os.path.getmtime(PC_GRAPH_FILE)
    except OSError:
        return None
    if _pc_cache["vec"] is not None and mtime == _pc_cache["mtime"]:
        return _pc_cache["vec"]
    try:
        with open(PC_GRAPH_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        raw = data.get("vec") if isinstance(data, dict) else None
        if not raw or len(raw) != 256:
            return None
        vec = np.asarray(raw, dtype=np.float32)
        _pc_cache.update(mtime=mtime, vec=vec)
        return vec
    except Exception:  # noqa: BLE001
        return None


def _vibe_sensory_overlay():
    """A stable 256-d overlay derived from the current alpha-factor set, or None."""
    try:
        mtime = os.path.getmtime(VIBE_FACTORS_FILE)
    except OSError:
        return None
    if _vibe_cache["vec"] is not None and mtime == _vibe_cache["mtime"]:
        return _vibe_cache["vec"]
    try:
        with open(VIBE_FACTORS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        factors = data.get("factors", data) if isinstance(data, dict) else data
        vec = np.zeros(256, dtype=np.float32)
        for fac in factors:
            name = fac.get("name") if isinstance(fac, dict) else str(fac)
            if not name:
                continue
            # deterministic bucket + strength per factor → sparse structured input
            h = hashlib.sha256(name.encode()).digest()
            idx = int.from_bytes(h[:4], "big") % 256
            vec[idx] = min(1.0, float(vec[idx]) + 0.5)
        _vibe_cache.update(mtime=mtime, vec=vec)
        return vec
    except Exception:  # noqa: BLE001
        return None


def _sensory_from_market(t: float) -> np.ndarray:
    """Sensory vector for one step. Base is the market oscillation placeholder
    (fed by the TradingView MCP price stream in production); when Vibe-Trading is
    live its factor/pattern overlay is blended in so the SNN learns to recognize
    the alpha library as sensory input."""
    base = np.sin(np.linspace(0, 6.28, 256) + t) * 0.5 + 0.5
    base = (base + np.random.default_rng().normal(0, 0.05, 256)).astype(np.float32)
    overlay = _vibe_sensory_overlay()
    if overlay is not None:
        base = np.clip(base * 0.7 + overlay * 0.3, 0.0, 1.0).astype(np.float32)
    # Directive 1.7 — fold the live PC knowledge-graph overlay in as a structured
    # sensory stream (weighted lighter so market + factors stay dominant).
    pc = _pc_graph_overlay()
    if pc is not None:
        base = np.clip(base * 0.85 + pc * 0.15, 0.0, 1.0).astype(np.float32)
    return base


class BrainRunner:
    def __init__(self):
        self.brain = BiologicalBrain()
        loaded = self.brain.load_latest()
        print(f"[brain] {'resumed' if loaded else 'fresh'} · {self.brain.total_neurons:,} neurons "
              f"(SCALE={cfg.SCALE}) · target {cfg.TARGET_NEURONS:,}")
        self.nc = None

    async def connect(self):
        try:
            import nats  # type: ignore
            self.nc = await nats.connect(cfg.NATS_URL)
            print(f"[brain] NATS connected · {cfg.NATS_URL}")
        except Exception as e:  # noqa: BLE001
            print(f"[brain] NATS unavailable ({e}); writing state to {BRIDGE}")
            os.makedirs(BRIDGE, exist_ok=True)

    async def publish(self, subject: str, payload: dict):
        data = json.dumps(payload).encode()
        if self.nc is not None:
            await self.nc.publish(subject, data)
        else:
            with open(os.path.join(BRIDGE, subject.replace(".", "_") + ".json"), "w") as f:
                f.write(payload_to_json(payload))

    async def loop(self):
        await self.connect()
        reward = 0.0
        period = 1.0 / TARGET_HZ
        while True:
            t0 = time.perf_counter()
            sensory = _sensory_from_market(self.brain.step_count * 0.001)
            state = self.brain.step(reward=reward, sensory=sensory)
            reward *= 0.95  # reward decays; trade outcomes inject fresh reward via NATS

            if self.brain.cognitive_action_needed():
                await self.publish("jarvis.cognitive.query", {
                    "step": state["step"], "prediction_error": state["prediction_error"],
                    "reason": "unrecognized pattern · sustained prediction error",
                })

            if state["step"] % PUBLISH_EVERY == 0:
                await self.publish("jarvis.brain.state", state)

            dt = time.perf_counter() - t0
            if dt < period:
                await asyncio.sleep(period - dt)

    def inject_trade_outcome(self, won: bool):
        """R-STDP hook: a closed trade injects reward into the motor pathways."""
        return 1.0 if won else -1.0


def payload_to_json(payload: dict) -> str:
    return json.dumps(payload, default=float)


if __name__ == "__main__":
    try:
        asyncio.run(BrainRunner().loop())
    except KeyboardInterrupt:
        print("\n[brain] halted by operator")
