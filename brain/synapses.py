"""Sparse synapse pathway group between two populations, targeting one dendritic
compartment. Implements all six learning rules operating every step:

  1. STDP                — pre/post trace product (LTP on post-spike, LTD on pre-spike)
  2. Eligibility traces  — decaying accumulation of STDP for temporal credit
  3. BCM metaplasticity  — per-neuron sliding threshold gates LTP vs LTD
  4. Neuromodulation     — dopamine/ACh scale the plastic update
  5. Synaptic scaling    — homeostatic multiplicative normalisation to target rate
  6. R-STDP              — reward-modulated update on motor pathways (dopamine * eligibility)
"""
import numpy as np
from . import config as cfg


class SynapseGroup:
    def __init__(self, pre, post, compartment: str, rng: np.random.Generator,
                 fan_in: int = 32, is_motor: bool = False):
        self.pre = pre
        self.post = post
        self.compartment = compartment
        self.is_motor = is_motor
        self.rng = rng
        self.K = min(fan_in, pre.n)

        # each post neuron samples K presynaptic partners
        self.pre_idx = rng.integers(0, pre.n, size=(post.n, self.K)).astype(np.int32)
        self.w = rng.uniform(0.05, 0.35, size=(post.n, self.K)).astype(np.float32)
        self.elig = np.zeros((post.n, self.K), dtype=np.float32)
        self.active = np.ones((post.n, self.K), dtype=bool)   # pruning mask

    # ── forward: deliver presynaptic spikes into the target compartment ──
    def propagate(self):
        pre_sp = self.pre.spikes[self.pre_idx]                 # (n_post, K)
        pre_sign = self.pre.sign[self.pre_idx]
        current = np.sum(self.w * self.active * pre_sign * pre_sp, axis=1)
        self.post.inject(self.compartment, current.astype(np.float32))

    # ── plasticity: all rules, gated by phase & neuromodulators ──
    def learn(self, plasticity: float, nm_gain: float, dopamine: float):
        pre_tr = self.pre.trace_pre[self.pre_idx]              # (n_post, K)
        pre_sp = self.pre.spikes[self.pre_idx]
        post_sp = self.post.spikes[:, None]                    # (n_post, 1)
        post_tr = self.post.trace_post[:, None]

        # STDP: potentiate on post spike (weighted by pre trace), depress on pre spike
        ltp = cfg.STDP_A_PLUS * pre_tr * post_sp
        ltd = cfg.STDP_A_MINUS * pre_sp * post_tr
        # BCM gating: LTP only strong when post rate exceeds sliding threshold theta
        bcm = np.clip((self.post.rate - self.post.theta)[:, None] + 0.5, 0.1, 2.0)
        stdp = ltp * bcm - ltd

        # eligibility trace: decaying accumulation of the STDP signal
        self.elig += -self.elig / cfg.ELIGIBILITY_TAU + stdp

        if self.is_motor:
            # R-STDP: weight change follows dopamine * eligibility (reward-modulated)
            dw = cfg.RSTDP_LR * (dopamine - cfg.NEUROMOD_BASE["dopamine"]) * self.elig
        else:
            dw = plasticity * nm_gain * stdp

        self.w += dw.astype(np.float32) * self.active
        np.clip(self.w, cfg.W_MIN, cfg.W_MAX, out=self.w)

        # synaptic scaling: homeostatic push of post drive toward target rate
        scale = 1.0 + cfg.SYNAPTIC_SCALING_RATE * (cfg.SYNAPTIC_SCALING_TARGET - self.post.rate)[:, None]
        self.w *= scale
        np.clip(self.w, cfg.W_MIN, cfg.W_MAX, out=self.w)

    # ── adolescent pruning: remove weakest connections ──
    def prune(self) -> int:
        weak = (self.w < cfg.PRUNE_THRESHOLD) & self.active
        # cap at PRUNE_FRACTION of currently-active synapses
        budget = int(cfg.PRUNE_FRACTION * self.active.sum())
        idx = np.argwhere(weak)
        if len(idx) > budget:
            idx = idx[self.rng.choice(len(idx), budget, replace=False)]
        self.active[idx[:, 0], idx[:, 1]] = False
        return len(idx)

    def synapse_count(self) -> int:
        return int(self.active.sum())
