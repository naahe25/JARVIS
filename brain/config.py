"""
J.A.R.V.I.S. Biological Adaptive Brain — architecture & hyperparameters.

The canonical target is 1,156,800 neurons across 15 regions with ~1.5B synapses.
That full scale needs far more than 16GB to run at interactive speed, so the
network is defined *proportionally* and a single SCALE factor (env JARVIS_BRAIN_SCALE,
default 0.02 ≈ 23k neurons) lets you dial the live simulation up toward the target
as hardware allows. The architecture — regions, compartments, learning rules,
developmental phases — is identical at every scale.
"""
import os

# ── canonical target (recorded; drives proportions) ────────────────────────
TARGET_NEURONS = 1_156_800
TARGET_SYNAPSES = 1_500_000_000
SYNAPSE_PATHWAY_GROUPS = 64

# fraction of the network is dialled by SCALE; architecture is scale-invariant.
# JARVIS_BRAIN_SCALE accepts three forms (Directive 1.4 memmap scale):
#   • a plain fraction of the target, e.g. "0.02"  → 0.02 × 1,156,800 ≈ 23k neurons
#   • an absolute neuron count, e.g. "115.6K" / "115600" / "1.15M" → that many neurons
#   • either of the above with a "_MEMMAP" suffix, e.g. "115.6K_MEMMAP", which additionally
#     backs the large per-neuron arrays with HDD memory-maps instead of RAM, so a big brain
#     fits on the 16GB box (checkpoints already live on the HDD — brain/brain.py).
def _parse_brain_scale(raw: str):
    """Return (scale_fraction, use_memmap). Never raises — falls back to 0.02."""
    s = (raw or "").strip()
    use_memmap = False
    if s.upper().endswith("_MEMMAP"):
        use_memmap = True
        s = s[: -len("_MEMMAP")]
    s = s.strip().rstrip("_")
    if not s:
        return 0.02, use_memmap
    try:
        mult = 1.0
        low = s.lower()
        if low.endswith("k"):
            mult, s = 1_000.0, s[:-1]
        elif low.endswith("m"):
            mult, s = 1_000_000.0, s[:-1]
        val = float(s) * mult
        # A value > 1 is an absolute neuron count; ≤ 1 is a direct fraction of target.
        frac = (val / TARGET_NEURONS) if val > 1.0 else val
        return max(0.0, frac), use_memmap
    except (ValueError, TypeError):
        return 0.02, use_memmap


SCALE, USE_MEMMAP = _parse_brain_scale(os.environ.get("JARVIS_BRAIN_SCALE", "0.02"))

EXC_FRACTION = 0.80          # 80% excitatory / 20% inhibitory
APICAL_AMPLIFY = 2.5         # apical dendrite amplification

# LIF membrane parameters
DT = 1.0                     # ms per step
TAU_MEM = 20.0               # membrane time constant (ms)
V_REST = 0.0
V_THRESH = 1.0
V_RESET = 0.0
REFRACTORY = 5               # steps

# dendritic compartments (per neuron): 4 named channels
COMPARTMENTS = ("apical_distal", "apical_proximal", "basal", "perisomatic")

# ── the 15 regions and their share of the population ───────────────────────
# (fractions sum to 1.0; Association Cortex is the largest at ~0.43 → ~500k @ target)
REGIONS = {
    "brainstem":          0.010,
    "reflex_arc":         0.005,
    "sensory_cortex":     0.090,
    "motor_cortex":       0.070,
    "cerebellum":         0.060,
    "association_cortex": 0.432,   # ~500,000 @ target
    "predictive_layer":   0.045,
    "working_memory":     0.030,
    "feature_layer":      0.060,
    "concept_layer":      0.050,
    "meta_controller":    0.0026,  # ~3,000 @ target
    "pattern_separator":  0.040,
    "global_workspace":   0.030,
    "acc":                0.0104,
    "frontoinsular":      0.010,
}

# directed pathways (pre -> post) forming the closed cortical loop
PATHWAYS = [
    ("sensory_cortex", "feature_layer", "basal"),
    ("feature_layer", "concept_layer", "basal"),
    ("concept_layer", "association_cortex", "basal"),
    ("association_cortex", "predictive_layer", "apical_proximal"),
    ("predictive_layer", "sensory_cortex", "apical_proximal"),   # prediction feedback
    ("association_cortex", "working_memory", "basal"),
    ("working_memory", "association_cortex", "apical_distal"),    # top-down context
    ("pattern_separator", "concept_layer", "basal"),
    ("sensory_cortex", "pattern_separator", "basal"),
    ("meta_controller", "association_cortex", "apical_distal"),   # attention gate
    ("global_workspace", "association_cortex", "apical_distal"),  # ignition broadcast
    ("association_cortex", "global_workspace", "basal"),
    ("acc", "meta_controller", "basal"),                          # conflict -> control
    ("predictive_layer", "acc", "basal"),                        # prediction error -> ACC
    ("frontoinsular", "acc", "basal"),
    ("association_cortex", "motor_cortex", "basal"),
    ("motor_cortex", "cerebellum", "basal"),
    ("cerebellum", "motor_cortex", "apical_proximal"),
    ("brainstem", "reflex_arc", "basal"),
]

# ── developmental phases (step thresholds, plasticity multiplier) ──────────
PHASES = [
    ("INFANT",     0,          60_000,     1.00),
    ("TODDLER",    60_000,     360_000,    0.70),
    ("JUVENILE",   360_000,    2_160_000,  0.48),
    ("ADOLESCENT", 2_160_000,  4_000_000,  1.50),   # pruning burst
    ("MATURE",     4_000_000,  10**12,     0.30),
]

# ── learning-rule hyperparameters ──────────────────────────────────────────
STDP_A_PLUS = 0.010
STDP_A_MINUS = 0.012
STDP_TAU_PRE = 20.0
STDP_TAU_POST = 20.0
ELIGIBILITY_TAU = 200.0        # temporal credit assignment
BCM_TAU_THETA = 1000.0         # sliding metaplastic threshold
SYNAPTIC_SCALING_TARGET = 0.10 # homeostatic target firing rate
SYNAPTIC_SCALING_RATE = 1e-4
RSTDP_LR = 0.02                # reward-modulated motor learning
W_MAX = 1.0
W_MIN = 0.0
PRUNE_FRACTION = 0.05          # adolescent: remove up to 5% weakest
PRUNE_THRESHOLD = 0.02

# neuromodulator baselines & decay (Dopamine, Acetylcholine, Norepinephrine, Serotonin)
NEUROMOD_BASE = {"dopamine": 0.4, "acetylcholine": 0.4, "norepinephrine": 0.35, "serotonin": 0.5}
NEUROMOD_TAU = 50.0

CHECKPOINT_EVERY = 1_000       # steps
# Self-locating default: <project>/data/BrainState (brain/ → project root). Keeps
# all brain state inside the one portable folder; override with JARVIS_HDD.
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHECKPOINT_DIR = os.environ.get("JARVIS_HDD") or os.path.join(_PROJECT_ROOT, "data", "BrainState")

NATS_URL = os.environ.get("NATS_URL", "nats://localhost:4222")


def scaled_sizes():
    """Return per-region neuron counts at the current SCALE (min 64/region)."""
    return {r: max(64, int(TARGET_NEURONS * frac * SCALE)) for r, frac in REGIONS.items()}


def phase_for(step: int):
    for name, lo, hi, plast in PHASES:
        if lo <= step < hi:
            return name, plast
    return PHASES[-1][0], PHASES[-1][3]
