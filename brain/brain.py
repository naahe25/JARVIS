"""The Biological Adaptive Brain — assembles the 15 regions and their pathways,
runs the closed sensorimotor loop, and exposes state for the NATS bus / dashboard.

Per step: propagate spikes → integrate membranes → compute prediction error,
novelty and reward → update neuromodulators → apply all learning rules → fire
global-workspace ignition → extract sparse concepts. Checkpoints to the HDD.
"""
import os
import time
import numpy as np

from . import config as cfg
from .neurons import Population
from .synapses import SynapseGroup
from .neuromod import Neuromodulators

CONCEPT_LABELS = [
    "liquidity-sweep", "fair-value-gap", "order-block", "trend-continuation",
    "london-session", "bullish-divergence", "supply-zone", "demand-zone",
    "break-of-structure", "news-caution", "risk-on-regime", "mean-reversion",
    "volume-node", "operator-routine", "obsidian-link", "stop-hunt",
    "range-compression", "momentum-burst", "dxy-inverse", "session-open",
]


class BiologicalBrain:
    def __init__(self, seed: int = 42):
        self.rng = np.random.default_rng(seed)
        self.step_count = 0
        self.memory_formations = 0
        self.pruning_events = 0

        sizes = cfg.scaled_sizes()
        self.regions = {name: Population(name, n, self.rng) for name, n in sizes.items()}

        self.groups = []
        for pre, post, comp in cfg.PATHWAYS:
            is_motor = (post == "motor_cortex" or pre == "motor_cortex")
            self.groups.append(SynapseGroup(self.regions[pre], self.regions[post],
                                            comp, self.rng, is_motor=is_motor))

        self.nm = Neuromodulators()
        self._predicted_rate = 0.1
        self._pred_err = 0.3
        self.total_neurons = sum(sizes.values())

    # ── external drive ──
    def inject_sensory(self, vec: np.ndarray):
        """Drive the sensory cortex basal compartment with an external vector
        (TradingView price feed, mic, system state, Forex Factory news)."""
        sc = self.regions["sensory_cortex"]
        v = np.resize(np.asarray(vec, dtype=np.float32), sc.n)
        sc.inject("basal", v)

    def inject_system_state(self, cpu_temp: float, mem_pressure: float, disk: float):
        """Brainstem monitors machine health; high load raises arousal/stress."""
        bs = self.regions["brainstem"]
        stress = np.clip((cpu_temp / 90 + mem_pressure + disk) / 3, 0, 1)
        bs.inject("basal", np.full(bs.n, stress, dtype=np.float32))
        return float(stress)

    # ── one simulation step ──
    def step(self, reward: float = 0.0, sensory: np.ndarray | None = None,
             system_stress: float = 0.0):
        for pop in self.regions.values():
            pop.reset_input()
        if sensory is not None:
            self.inject_sensory(sensory)

        # feedforward + feedback delivery
        for g in self.groups:
            g.propagate()

        # integrate all populations
        for pop in self.regions.values():
            pop.integrate()

        # ── prediction error: predictive layer vs actual sensory ──
        sensory_rate = self.regions["sensory_cortex"].firing_rate()
        self._pred_err = abs(sensory_rate - self._predicted_rate)
        self._predicted_rate = 0.9 * self._predicted_rate + 0.1 * self.regions["predictive_layer"].firing_rate()

        # novelty: low concept-layer activation ⇒ unfamiliar pattern
        concept_rate = self.regions["concept_layer"].firing_rate()
        novelty = float(np.clip(1.0 - concept_rate * 5.0, 0, 1))
        stress = float(np.clip(system_stress + self.regions["acc"].firing_rate() * 2, 0, 1))

        # ── neuromodulation ──
        levels = self.nm.step(reward, self._pred_err, novelty, stress)
        plasticity = cfg.phase_for(self.step_count)[1]
        nm_gain = self.nm.plasticity_gain()

        # ── learning: all six rules across every pathway ──
        for g in self.groups:
            g.learn(plasticity, nm_gain, levels["dopamine"])

        # ── global workspace ignition: broadcast when activity exceeds threshold ──
        gw = self.regions["global_workspace"]
        ignition = gw.firing_rate() > 0.15
        if ignition:
            boost = np.full(self.regions["association_cortex"].n, 0.3, dtype=np.float32)
            self.regions["association_cortex"].inject("apical_distal", boost)

        # ── concept formation: winner-take-all sparse coding ──
        concepts = self._extract_concepts()
        if novelty > 0.7 and self._pred_err > 0.3:
            self.memory_formations += 1

        # ── developmental pruning during adolescence ──
        phase_name = cfg.phase_for(self.step_count)[0]
        if phase_name == "ADOLESCENT" and self.step_count % 500 == 0:
            for g in self.groups:
                self.pruning_events += g.prune()

        self.step_count += 1
        if self.step_count % cfg.CHECKPOINT_EVERY == 0:
            self.checkpoint()

        return self.state(levels, concepts, ignition)

    def _extract_concepts(self, k: int = 20):
        cl = self.regions["concept_layer"]
        # winner-take-all: strongest recent membrane potentials
        act = cl.v + cl.rate
        top = np.argsort(act)[-k:][::-1]
        strengths = act[top]
        mx = float(strengths.max()) or 1.0
        return [
            {"label": CONCEPT_LABELS[int(i) % len(CONCEPT_LABELS)],
             "neuron": int(i), "strength": round(float(s) / mx, 3)}
            for i, s in zip(top, strengths)
        ]

    def cognitive_action_needed(self) -> bool:
        """Fires when an unrecognized pattern yields sustained high prediction
        error — the trigger to escalate to the Hermes LLM layer."""
        return self._pred_err > 0.45 and self.regions["concept_layer"].firing_rate() < 0.02

    # ── state export for the bus / dashboard ──
    def state(self, levels, concepts, ignition):
        name, plast = cfg.phase_for(self.step_count)
        return {
            "step": self.step_count,
            "phase": name,
            "plasticity": plast,
            "neuromodulators": self.nm.snapshot(),
            "prediction_error": round(self._pred_err, 4),
            "region_rates": {r: round(p.firing_rate(), 4) for r, p in self.regions.items()},
            "concepts": concepts,
            "memory_formations": self.memory_formations,
            "pruning_events": self.pruning_events,
            "global_workspace_ignition": bool(ignition),
            "total_neurons": self.total_neurons,
            "synapses": sum(g.synapse_count() for g in self.groups),
        }

    # ── checkpointing to the HDD ──
    def checkpoint(self):
        os.makedirs(cfg.CHECKPOINT_DIR, exist_ok=True)
        path = os.path.join(cfg.CHECKPOINT_DIR, f"checkpoint_{self.step_count}.npz")
        data = {"step": self.step_count, "mem": self.memory_formations, "prune": self.pruning_events}
        for i, g in enumerate(self.groups):
            data[f"w_{i}"] = g.w
            data[f"a_{i}"] = g.active
        np.savez_compressed(path, **data)
        # keep only the 5 most recent checkpoints
        cps = sorted(f for f in os.listdir(cfg.CHECKPOINT_DIR) if f.startswith("checkpoint_"))
        for old in cps[:-5]:
            try:
                os.remove(os.path.join(cfg.CHECKPOINT_DIR, old))
            except OSError:
                pass
        return path

    def load_latest(self):
        if not os.path.isdir(cfg.CHECKPOINT_DIR):
            return False
        cps = sorted(f for f in os.listdir(cfg.CHECKPOINT_DIR) if f.startswith("checkpoint_"))
        if not cps:
            return False
        d = np.load(os.path.join(cfg.CHECKPOINT_DIR, cps[-1]))
        self.step_count = int(d["step"])
        self.memory_formations = int(d["mem"])
        self.pruning_events = int(d["prune"])
        for i, g in enumerate(self.groups):
            if f"w_{i}" in d and d[f"w_{i}"].shape == g.w.shape:
                g.w = d[f"w_{i}"]
                g.active = d[f"a_{i}"]
        return True
