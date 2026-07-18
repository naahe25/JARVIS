"""Leaky Integrate-and-Fire population with four dendritic compartments.

Each neuron integrates four compartment currents:
  apical_distal    — top-down context   (x2.5 amplified)
  apical_proximal  — prediction signals  (x2.5 amplified)
  basal            — feedforward sensory
  perisomatic      — inhibitory control  (subtractive)
BCM metaplasticity keeps a per-neuron sliding threshold (theta) that follows the
squared firing rate, raising the LTP/LTD crossover as a neuron becomes more active.
"""
import os
import numpy as np
from . import config as cfg


def _zeros(n, dtype, tag=None, fill=None):
    """Allocate a per-neuron array. When cfg.USE_MEMMAP is set (big-brain mode,
    Directive 1.4), back it with an HDD memory-map so a 100k+-neuron network fits
    on the 16GB box instead of exhausting RAM; otherwise a plain in-RAM array.
    Never fatal: if the memmap can't be created we transparently fall back to RAM."""
    if getattr(cfg, "USE_MEMMAP", False) and tag is not None:
        try:
            mm_dir = os.path.join(cfg.CHECKPOINT_DIR, "memmap")
            os.makedirs(mm_dir, exist_ok=True)
            path = os.path.join(mm_dir, f"{tag}.dat")
            arr = np.memmap(path, dtype=dtype, mode="w+", shape=(n,))
            arr[:] = 0 if fill is None else fill
            return arr
        except Exception:  # noqa: BLE001 — any failure → RAM, never break the brain
            pass
    if fill is not None:
        return np.full(n, fill, dtype=dtype)
    return np.zeros(n, dtype=dtype)


class Population:
    def __init__(self, name: str, n: int, rng: np.random.Generator):
        self.name = name
        self.n = n
        self.rng = rng
        # 80/20 excitatory/inhibitory mask
        self.exc = rng.random(n) < cfg.EXC_FRACTION
        self.sign = np.where(self.exc, 1.0, -1.0).astype(np.float32)

        self.v = _zeros(n, np.float32, f"{name}_v")            # membrane potential
        self.refrac = _zeros(n, np.int32, f"{name}_refrac")    # refractory counters
        self.spikes = _zeros(n, np.float32, f"{name}_spikes")  # last-step spikes (0/1)

        # incoming current per compartment (filled by synapse groups each step)
        self.comp = {c: _zeros(n, np.float32, f"{name}_comp_{c}") for c in cfg.COMPARTMENTS}

        # firing-rate trackers
        self.rate = _zeros(n, np.float32, f"{name}_rate", fill=cfg.SYNAPTIC_SCALING_TARGET)
        self.theta = _zeros(n, np.float32, f"{name}_theta", fill=0.05)  # BCM sliding threshold

        # STDP eligibility traces
        self.trace_pre = _zeros(n, np.float32, f"{name}_trace_pre")
        self.trace_post = _zeros(n, np.float32, f"{name}_trace_post")

    def reset_input(self):
        for c in self.comp.values():
            c.fill(0.0)

    def integrate(self):
        # apical compartments amplified; perisomatic is inhibitory (subtractive)
        drive = (
            cfg.APICAL_AMPLIFY * self.comp["apical_distal"]
            + cfg.APICAL_AMPLIFY * self.comp["apical_proximal"]
            + self.comp["basal"]
            - self.comp["perisomatic"]
        )
        # leaky integration
        self.v += (cfg.DT / cfg.TAU_MEM) * (-(self.v - cfg.V_REST) + drive)
        active = self.refrac <= 0
        self.spikes = ((self.v >= cfg.V_THRESH) & active).astype(np.float32)
        fired = self.spikes > 0
        self.v[fired] = cfg.V_RESET
        self.refrac[fired] = cfg.REFRACTORY
        self.refrac[~active] -= 1

        # update traces & rates
        self.trace_pre += -self.trace_pre / cfg.STDP_TAU_PRE + self.spikes
        self.trace_post += -self.trace_post / cfg.STDP_TAU_POST + self.spikes
        self.rate += 0.001 * (self.spikes - self.rate)
        # BCM: theta chases the squared rate
        self.theta += (cfg.DT / cfg.BCM_TAU_THETA) * (self.rate ** 2 - self.theta)
        return self.spikes

    def firing_rate(self) -> float:
        return float(self.spikes.mean())

    def inject(self, compartment: str, current: np.ndarray):
        self.comp[compartment] += current
