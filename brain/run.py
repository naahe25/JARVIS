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
        # ── closed self-improvement loop state (Directive 2.3 v3) ──
        self.reward = 0.0            # GAP 1: driven by jarvis.brain.reward (real outcomes)
        self.cognitive_vec = None    # GAP 2: Hermes answer → one-shot sensory injection
        self.cognitive_log = []      # recent query/answer pairs (published in state)
        self._last_query_step = -10_000   # rate-limit cognitive escalation
        self.applied_elite_gen = -1  # GAP 4: last GLE generation applied to live weights

    async def connect(self):
        try:
            import nats  # type: ignore
            self.nc = await nats.connect(cfg.NATS_URL)
            print(f"[brain] NATS connected · {cfg.NATS_URL}")
            # GAP 1 — real trade/task outcomes drive R-STDP instead of a decaying 0.
            async def on_reward(msg):
                try:
                    r = float(json.loads(msg.data).get("reward", 0.0))
                    self.reward = max(-1.0, min(1.0, r))
                    print(f"[brain] reward received · {self.reward:+.2f} (R-STDP)")
                except Exception:  # noqa: BLE001
                    pass
            # GAP 2 — the LLM's answer to a cognitive query returns as sensation.
            async def on_answer(msg):
                try:
                    p = json.loads(msg.data)
                    self.cognitive_vec = _text_to_vec(str(p.get("answer", "")))
                    self.cognitive_log = (self.cognitive_log + [
                        {"step": p.get("step"), "answer": str(p.get("answer", ""))[:160]}])[-10:]
                    print(f"[brain] cognitive answer received · injecting as sensory input")
                except Exception:  # noqa: BLE001
                    pass
            # GAP 4 — evolution's elite weight genes are applied to the live network.
            async def on_elite(msg):
                try:
                    self._apply_elite(json.loads(msg.data))
                except Exception:  # noqa: BLE001
                    pass
            await self.nc.subscribe("jarvis.brain.reward", cb=on_reward)
            await self.nc.subscribe("jarvis.cognitive.answer", cb=on_answer)
            await self.nc.subscribe("jarvis.gle.elite", cb=on_elite)
        except Exception as e:  # noqa: BLE001
            print(f"[brain] NATS unavailable ({e}); writing state to {BRIDGE}")
            os.makedirs(BRIDGE, exist_ok=True)

    def _poll_bridge_inbox(self):
        """NATS-down fallback for the same three inbound channels: the daemon's
        file-bridge writes <subject>.json into BRIDGE; consume-and-delete."""
        for subject, handler in (
            ("jarvis_brain_reward", lambda p: setattr(self, "reward", max(-1.0, min(1.0, float(p.get("reward", 0.0)))))),
            ("jarvis_cognitive_answer", lambda p: setattr(self, "cognitive_vec", _text_to_vec(str(p.get("answer", ""))))),
            ("jarvis_gle_elite", self._apply_elite),
        ):
            path = os.path.join(BRIDGE, subject + ".json")
            try:
                if os.path.exists(path):
                    with open(path, "r", encoding="utf-8") as f:
                        handler(json.load(f))
                    os.remove(path)
            except Exception:  # noqa: BLE001
                pass

    # GAP 4 — map the elite's w_* genes onto the matching live pathways.
    # Genes are bounded deltas in [-0.15, 0.15] (brain/genetic/config.py); we nudge
    # the pathway's weight matrix additively then re-clip, so evolution steers the
    # network without ever blowing past the biological weight bounds.
    _GENE_PATHWAYS = {
        "w_sensory_feature":  ("sensory_cortex", "feature_layer"),
        "w_feature_concept":  ("feature_layer", "concept_layer"),
        "w_concept_assoc":    ("concept_layer", "association_cortex"),
        "w_assoc_predictive": ("association_cortex", "predictive_layer"),
        "w_workmem_assoc":    ("working_memory", "association_cortex"),
    }

    def _apply_elite(self, payload: dict):
        genome = payload.get("genome") or payload.get("best_genome") or {}
        gen = int(payload.get("generation", -1))
        if not genome or gen <= self.applied_elite_gen:
            return
        applied = 0
        for gene, (pre, post) in self._GENE_PATHWAYS.items():
            if gene not in genome:
                continue
            delta = float(genome[gene])
            for g in self.brain.groups:
                if g.pre.name == pre and g.post.name == post:
                    g.w += np.float32(delta)
                    np.clip(g.w, cfg.W_MIN, cfg.W_MAX, out=g.w)
                    applied += 1
        if applied:
            self.applied_elite_gen = gen
            print(f"[brain] GLE elite gen {gen} applied · {applied} pathway(s) nudged")

    async def publish(self, subject: str, payload: dict):
        data = json.dumps(payload).encode()
        if self.nc is not None:
            await self.nc.publish(subject, data)
        else:
            with open(os.path.join(BRIDGE, subject.replace(".", "_") + ".json"), "w") as f:
                f.write(payload_to_json(payload))

    async def loop(self):
        await self.connect()
        period = 1.0 / TARGET_HZ
        concept_streak = {}   # GAP 3: label → consecutive-appearance count
        while True:
            t0 = time.perf_counter()
            if self.nc is None and self.brain.step_count % 50 == 0:
                self._poll_bridge_inbox()

            sensory = _sensory_from_market(self.brain.step_count * 0.001)
            # GAP 2 — a received LLM answer is blended in as a one-shot sensation.
            if self.cognitive_vec is not None:
                sensory = np.clip(sensory * 0.6 + self.cognitive_vec * 0.4, 0.0, 1.0).astype(np.float32)
                self.cognitive_vec = None

            state = self.brain.step(reward=self.reward, sensory=sensory)
            self.reward *= 0.95  # decay toward neutral until the next real outcome

            # GAP 2 — escalate unrecognized patterns to the LLM layer (rate-limited).
            if self.brain.cognitive_action_needed() and state["step"] - self._last_query_step > 2_000:
                self._last_query_step = state["step"]
                await self.publish("jarvis.cognitive.query", {
                    "step": state["step"], "prediction_error": state["prediction_error"],
                    "concepts": [c["label"] for c in state["concepts"][:5]],
                    "reason": "unrecognized pattern · sustained prediction error",
                })

            # GAP 3 — one-way concept export journal (operator separation ruling):
            # a concept that stays in the top-5 for CONCEPT_PERSIST consecutive
            # publishes is exported for the daemon to journal into Obsidian.
            # Fire-and-forget; the brain never reads anything back.
            if state["step"] % PUBLISH_EVERY == 0:
                top = {c["label"] for c in state["concepts"][:5] if c["strength"] > 0.5}
                for label in list(concept_streak):
                    if label not in top:
                        del concept_streak[label]
                for label in top:
                    concept_streak[label] = concept_streak.get(label, 0) + 1
                    if concept_streak[label] == CONCEPT_PERSIST:
                        await self.publish("jarvis.brain.concept", {
                            "label": label, "step": state["step"],
                            "prediction_error": state["prediction_error"],
                        })

                state["applied_elite_gen"] = self.applied_elite_gen
                state["last_reward"] = round(self.reward, 4)
                state["cognitive_log"] = self.cognitive_log
                await self.publish("jarvis.brain.state", state)

            dt = time.perf_counter() - t0
            if dt < period:
                await asyncio.sleep(period - dt)

    def inject_trade_outcome(self, won: bool):
        """R-STDP hook: a closed trade injects reward into the motor pathways."""
        return 1.0 if won else -1.0


# GAP 2 — deterministic text→256-d sensory vector (same sha256-bucket scheme as
# the vibe/pc overlays, so an LLM answer becomes stable, learnable sensation).
def _text_to_vec(text: str) -> np.ndarray:
    vec = np.zeros(256, dtype=np.float32)
    for token in text.lower().split():
        h = hashlib.sha256(token.encode()).digest()
        idx = int.from_bytes(h[:4], "big") % 256
        vec[idx] = min(1.0, float(vec[idx]) + 0.34)
    return vec


CONCEPT_PERSIST = 12   # consecutive top-5 publishes (~120 steps) before export


def payload_to_json(payload: dict) -> str:
    return json.dumps(payload, default=float)


if __name__ == "__main__":
    try:
        asyncio.run(BrainRunner().loop())
    except KeyboardInterrupt:
        print("\n[brain] halted by operator")
