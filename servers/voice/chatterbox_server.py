"""
Chatterbox voice engine (:5002) — the custom cloned JARVIS voice.

POST /say  {"text": "Boss, signal confirmed"}  -> synthesizes with the cloned
voice and plays it. Subscribes to jarvis.voice.say on NATS so any profile can
speak. Train the clone from a 10–30s sample of a calm, authoritative male voice
placed at  voice_sample.wav  (see README).

Graceful degrade: if chatterbox-tts isn't installed yet, it falls back to the
Windows SAPI voice so the system still speaks while you set up the clone.
"""
import asyncio
import os
import threading

from fastapi import FastAPI
from pydantic import BaseModel
import uvicorn

app = FastAPI(title="JARVIS Chatterbox")
SAMPLE = os.environ.get("VOICE_SAMPLE", os.path.join(os.path.dirname(__file__), "voice_sample.wav"))
RATE = float(os.environ.get("VOICE_RATE", "0.95"))

_model = None
_backend = "sapi"


def _load():
    global _model, _backend
    try:
        from chatterbox.tts import ChatterboxTTS  # type: ignore
        _model = ChatterboxTTS.from_pretrained(device="cpu")
        _backend = "chatterbox"
        print(f"[chatterbox] cloned-voice model loaded · sample={SAMPLE}")
    except Exception as e:  # noqa: BLE001
        print(f"[chatterbox] chatterbox-tts unavailable ({e}); using Windows SAPI fallback")
        _backend = "sapi"


def _speak_sapi(text: str):
    try:
        import win32com.client  # type: ignore
        win32com.client.Dispatch("SAPI.SpVoice").Speak(text)
    except Exception:
        # last-resort: PowerShell SAPI
        safe = text.replace("'", "''")
        os.system(f'powershell -NoProfile -Command "Add-Type -AssemblyName System.Speech; '
                  f"(New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak('{safe}')\"")


def speak(text: str):
    if _backend == "chatterbox" and _model is not None:
        try:
            import soundfile as sf  # type: ignore
            import sounddevice as sd  # type: ignore
            wav = _model.generate(text, audio_prompt_path=SAMPLE if os.path.exists(SAMPLE) else None)
            sd.play(wav, _model.sr); sd.wait()
            return
        except Exception as e:  # noqa: BLE001
            print(f"[chatterbox] synth failed ({e}); SAPI fallback")
    _speak_sapi(text)


class Say(BaseModel):
    text: str


@app.on_event("startup")
def _startup():
    threading.Thread(target=_load, daemon=True).start()
    threading.Thread(target=_nats_loop, daemon=True).start()


@app.get("/health")
def health():
    return {"ok": True, "service": "chatterbox", "backend": _backend, "sample_present": os.path.exists(SAMPLE)}


@app.post("/say")
def say(body: Say):
    threading.Thread(target=speak, args=(body.text,), daemon=True).start()
    return {"ok": True, "spoken": body.text, "backend": _backend}


def _nats_loop():
    async def run():
        try:
            import nats  # type: ignore
            nc = await nats.connect(os.environ.get("NATS_URL", "nats://localhost:4222"))
            print("[chatterbox] NATS connected · listening jarvis.voice.say")

            async def handler(msg):
                import json
                try:
                    speak(json.loads(msg.data.decode()).get("text", ""))
                except Exception:
                    pass

            await nc.subscribe("jarvis.voice.say", cb=handler)
            while True:
                await asyncio.sleep(3600)
        except Exception as e:  # noqa: BLE001
            print(f"[chatterbox] NATS unavailable ({e}); HTTP /say still active")

    asyncio.new_event_loop().run_until_complete(run())


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("CHATTERBOX_PORT", "5002")))
