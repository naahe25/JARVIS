"""Four-channel neuromodulation: Dopamine (reward), Acetylcholine (attention),
Norepinephrine (arousal), Serotonin (mood). Levels decay toward baseline and are
transiently driven by reward, prediction error, novelty and system stress."""
import numpy as np
from . import config as cfg


class Neuromodulators:
    def __init__(self):
        self.levels = dict(cfg.NEUROMOD_BASE)
        self.history = {k: [] for k in self.levels}

    def step(self, reward: float, prediction_error: float, novelty: float, stress: float):
        b, tau = cfg.NEUROMOD_BASE, cfg.NEUROMOD_TAU
        drive = {
            # dopamine tracks reward prediction (RPE-like): reward minus expectation
            "dopamine": reward * 1.2 + prediction_error * 0.3,
            # acetylcholine tracks attention demand / novelty
            "acetylcholine": novelty * 0.9 + prediction_error * 0.2,
            # norepinephrine tracks arousal / stress
            "norepinephrine": stress * 1.0 + novelty * 0.4,
            # serotonin is mood: rises with sustained reward, falls under stress
            "serotonin": reward * 0.3 - stress * 0.6,
        }
        for k in self.levels:
            target = b[k] + drive[k]
            self.levels[k] += (target - self.levels[k]) * (cfg.DT / tau)
            self.levels[k] = float(np.clip(self.levels[k], 0.0, 1.0))
            h = self.history[k]
            h.append(self.levels[k])
            if len(h) > 500:
                h.pop(0)
        return self.levels

    def plasticity_gain(self) -> float:
        """Dopamine gates LTP, acetylcholine sharpens it."""
        return 0.5 + self.levels["dopamine"] + 0.5 * self.levels["acetylcholine"]

    def snapshot(self):
        return {k: round(v, 4) for k, v in self.levels.items()}
