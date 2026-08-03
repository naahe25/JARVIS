"""JARVIS ⇄ Agent Zero bridge — the 11th profile, JARVIS-ZERO.

Agent Zero is NOT a separate product bolted on; this adapter makes it a first-class
JARVIS subsystem that speaks the same NATS bus as the other ten Hermes profiles and
participates in the brain's closed self-improvement loop (Directive 2.3.7 v3).

    Hermes GLM-5.2 = the PLANNER (decides what to do)
    Agent Zero     = the HANDS   (executes long-horizon, multi-step work)
    Biological SNN = the LEARNER (every outcome returns as reward -> R-STDP)

Wire-up (same contract as every other profile):
    subscribes -> jarvis.zero.task      {task, id?}          # give Agent Zero work
    publishes  -> jarvis.output         {kind, text}         # live progress to the OUTPUT panel
    publishes  -> jarvis.zero.result    {id, ok, result}     # structured outcome
    publishes  -> jarvis.brain.reward   {reward, source}     # +0.6 success / -0.6 failure -> GAP 1

FAIL-CLOSED: refuses to run unless AGENT_ZERO_ENABLED=1. An autonomous agent with
shell access is real blast radius, so it stays OFF by default exactly like
LIVE_BROKER_TRADING and SELF_UPDATE_ENABLED.

    AGENT_ZERO_ENABLED=1 python server/agent-zero/jarvis_bridge.py
"""
from __future__ import annotations

import asyncio
import json
import os
import sys
import traceback
from pathlib import Path

# Agent Zero expects to be imported from its own root (it uses top-level `python/...`).
_AZ_ROOT = Path(__file__).resolve().parent
if str(_AZ_ROOT) not in sys.path:
    sys.path.insert(0, str(_AZ_ROOT))

NATS_URL = os.environ.get("NATS_URL", "nats://localhost:4222")
ENABLED = os.environ.get("AGENT_ZERO_ENABLED") == "1"
# Reward magnitude fed to the SNN per completed task. Smaller than a closed trade
# (+/-1.0) because agent work is a weaker signal than realised P&L.
REWARD_OK = float(os.environ.get("AGENT_ZERO_REWARD", "0.6"))

# Bus-bridge fallback dir, identical to brain/run.py + the GLE, so JARVIS-ZERO still
# works when nats-server isn't installed yet (operator blocker section D).
_HDD = os.environ.get("JARVIS_HDD") or str(_AZ_ROOT.parent.parent / "data" / "BrainState")
BRIDGE = os.path.join(_HDD, "bus")


class ZeroBridge:
    def __init__(self):
        self.nc = None
        self.context = None

    # -- bus plumbing (mirrors brain/run.py so behaviour is consistent) --
    async def connect(self):
        try:
            import nats  # type: ignore
            self.nc = await nats.connect(NATS_URL)
            print(f"[zero] NATS connected - {NATS_URL}")
        except Exception as e:  # noqa: BLE001
            print(f"[zero] NATS unavailable ({e}); file-bridge mode -> {BRIDGE}")
            os.makedirs(BRIDGE, exist_ok=True)

    async def publish(self, subject: str, payload: dict):
        data = json.dumps(payload, default=str).encode()
        if self.nc is not None:
            await self.nc.publish(subject, data)
        else:
            os.makedirs(BRIDGE, exist_ok=True)
            with open(os.path.join(BRIDGE, subject.replace(".", "_") + ".json"), "w",
                      encoding="utf-8") as f:
                f.write(data.decode())

    async def out(self, text: str):
        """Stream progress into the same OUTPUT panel the ten profiles use."""
        await self.publish("jarvis.output", {"kind": "agent", "text": f"JARVIS-ZERO - {text}"})

    # -- Agent Zero lifecycle --
    def _ensure_context(self):
        """Lazily build one persistent AgentContext (keeps memory across tasks)."""
        if self.context is not None:
            return self.context
        import initialize  # Agent Zero's own bootstrap
        from agent import AgentContext

        config = initialize.initialize_agent()
        self.context = AgentContext(config=config, name="JARVIS-ZERO")
        return self.context

    async def run_task(self, task: str, task_id: str = ""):
        """Execute one task through Agent Zero, then feed the outcome to the brain."""
        from agent import UserMessage

        await self.out(f"task accepted - {task[:80]}")
        ok, result = False, ""
        try:
            ctx = self._ensure_context()
            # JARVIS context so Agent Zero knows whose system it is operating inside.
            ctx.communicate(UserMessage(
                message=task,
                system_message=[
                    "You are JARVIS-ZERO, the autonomous execution subsystem of J.A.R.V.I.S., "
                    "operating for MD Naahe Uddin Laskar (address him as Boss). "
                    "Hermes GLM-5.2 plans; you execute. Report concrete results, not intentions.",
                ],
            ))
            result = await ctx.task if ctx.task else ""  # type: ignore[misc]
            ok = True
        except Exception as e:  # noqa: BLE001 - never kill the bridge on one bad task
            result = f"{type(e).__name__}: {e}"
            traceback.print_exc()

        await self.out(f"task {'complete' if ok else 'FAILED'} - {str(result)[:120]}")
        await self.publish("jarvis.zero.result", {"id": task_id, "ok": ok, "result": str(result)})
        # GAP 1 - agent work becomes reward the SNN actually learns from.
        await self.publish("jarvis.brain.reward",
                           {"reward": REWARD_OK if ok else -REWARD_OK, "source": "agent_zero_task"})
        return ok, result

    async def loop(self):
        await self.connect()
        await self.out("online - autonomous executor ready (Hermes plans, Zero executes)")

        if self.nc is not None:
            async def on_task(msg):
                try:
                    p = json.loads(msg.data)
                    await self.run_task(p.get("task", ""), p.get("id", ""))
                except Exception:  # noqa: BLE001
                    traceback.print_exc()
            await self.nc.subscribe("jarvis.zero.task", cb=on_task)
            while True:
                await asyncio.sleep(3600)
        else:
            # file-bridge polling: drop {"task": "..."} into <HDD>/bus/jarvis_zero_task.json
            inbox = os.path.join(BRIDGE, "jarvis_zero_task.json")
            while True:
                if os.path.exists(inbox):
                    try:
                        with open(inbox, "r", encoding="utf-8") as f:
                            p = json.load(f)
                        os.remove(inbox)
                        await self.run_task(p.get("task", ""), p.get("id", ""))
                    except Exception:  # noqa: BLE001
                        traceback.print_exc()
                await asyncio.sleep(2)


def main():
    if not ENABLED:
        print("[zero] DISABLED - set AGENT_ZERO_ENABLED=1 to arm JARVIS-ZERO "
              "(autonomous agent with shell access; OFF by default on purpose).")
        return
    try:
        asyncio.run(ZeroBridge().loop())
    except KeyboardInterrupt:
        print("\n[zero] halted by operator")


if __name__ == "__main__":
    main()
