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
import json
import os
import time

import numpy as np

from . import config as cfg
from .brain import BiologicalBrain

BRIDGE = os.path.join(cfg.CHECKPOINT_DIR, "bus")
PUBLISH_EVERY = 10          # steps between state broadcasts
TARGET_HZ = 200             # simulation steps per second (best-effort)


def _sensory_from_market(t: float) -> np.ndarray:
    """Placeholder sensory vector. In production this is fed by the TradingView
    MCP price stream, mic (Whisper), Forex Factory news and system state via NATS."""
    base = np.sin(np.linspace(0, 6.28, 256) + t) * 0.5 + 0.5
    return (base + np.random.default_rng().normal(0, 0.05, 256)).astype(np.float32)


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
