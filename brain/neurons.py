"""Leaky Integrate-and-Fire population with four dendritic compartments.

Each neuron integrates four compartment currents:
  apical_distal    — top-down context   (x2.5 amplified)
  apical_proximal  — prediction signals  (x2.5 amplified)
  basal            — feedforward sensory
  perisomatic      — inhibitory control  (subtractive)
BCM metaplasticity keeps a per-neuron sliding threshold (theta) that follows the
squared firing rate, raising the LTP/LTD crossover as a neuron becomes more active.
"""
import numpy as np
from . import config as cfg


class Population:
    def __init__(self, name: str, n: int, rng: np.random.Generator):
        self.name = name
        self.n = n
        self.rng = rng
        # 80/20 excitatory/inhibitory mask
        self.exc = rng.random(n) < cfg.EXC_FRACTION
        self.sign = np.where(self.exc, 1.0, -1.0).astype(np.float32)

        self.v = np.zeros(n, dtype=np.float32)                 # membrane potential
        self.refrac = np.zeros(n, dtype=np.int32)              # refractory counters
        self.spikes = np.zeros(n, dtype=np.float32)            # last-step spikes (0/1)

        # incoming current per compartment (filled by synapse groups each step)
        self.comp = {c: np.zeros(n, dtype=np.float32) for c in cfg.COMPARTMENTS}

        # firing-rate trackers
        self.rate = np.full(n, cfg.SYNAPTIC_SCALING_TARGET, dtype=np.float32)
        self.theta = np.full(n, 0.05, dtype=np.float32)        # BCM sliding threshold

        # STDP eligibility traces
        self.trace_pre = np.zeros(n, dtype=np.float32)
        self.trace_post = np.zeros(n, dtype=np.float32)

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
