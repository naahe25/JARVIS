"""
Whisper STT engine (:5003) — wake word "JARVIS", every command routed to CORE.

POST /transcribe (multipart wav)  -> {"text": ...}
POST /listen                      -> capture from the mic once and transcribe
The recognized command is published to jarvis.core.command on NATS so the Hermes
orchestrator acts on it (analyze / halt / go to <screen> / PC commands).

Uses faster-whisper on CPU (model size from WHISPER_MODEL: tiny|base|small|medium).
"""
import asyncio
import io
import os
import threading

from fastapi import FastAPI, UploadFile, File
import uvicorn

app = FastAPI(title="JARVIS Whisper")
MODEL_SIZE = os.environ.get("WHISPER_MODEL", "base")
WAKE = os.environ.get("WAKE_WORD", "jarvis").lower()

_model = None
_nc = None


def _load():
    global _model
    try:
        from faster_whisper import WhisperModel  # type: ignore
        _model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
        print(f"[whisper] model '{MODEL_SIZE}' loaded (CPU int8)")
    except Exception as e:  # noqa: BLE001
        print(f"[whisper] faster-whisper unavailable ({e}); install to enable STT")


def transcribe_bytes(data: bytes) -> str:
    if _model is None:
        return ""
    segments, _ = _model.transcribe(io.BytesIO(data), beam_size=1)
    return " ".join(s.text for s in segments).strip()


async def _publish_command(text: str):
    global _nc
    if not text:
        return
    low = text.lower()
    # strip the wake word, then forward the command
    if WAKE in low:
        cmd = low.split(WAKE, 1)[1].strip() or text
    else:
        cmd = text
    try:
        import json
        if _nc is None:
            import nats  # type: ignore
            _nc = await nats.connect(os.environ.get("NATS_URL", "nats://localhost:4222"))
        await _nc.publish("jarvis.core.command", json.dumps({"text": cmd, "source": "whisper"}).encode())
        print(f"[whisper] → jarvis.core.command: {cmd}")
    except Exception as e:  # noqa: BLE001
        print(f"[whisper] NATS publish failed ({e})")


@app.on_event("startup")
def _startup():
    threading.Thread(target=_load, daemon=True).start()


@app.get("/health")
def health():
    return {"ok": True, "service": "whisper", "model": MODEL_SIZE, "loaded": _model is not None, "wake_word": WAKE}


@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    text = transcribe_bytes(await file.read())
    await _publish_command(text)
    return {"ok": True, "text": text}


@app.post("/listen")
async def listen(seconds: int = 4):
    """Capture from the default mic once and transcribe (needs sounddevice)."""
    try:
        import numpy as np  # type: ignore
        import sounddevice as sd  # type: ignore
        import soundfile as sf  # type: ignore
        sr = 16000
        rec = sd.rec(int(seconds * sr), samplerate=sr, channels=1, dtype="float32")
        sd.wait()
        buf = io.BytesIO()
        sf.write(buf, rec, sr, format="WAV")
        buf.seek(0)
        text = transcribe_bytes(buf.read())
        await _publish_command(text)
        return {"ok": True, "text": text}
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "error": str(e)}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("WHISPER_PORT", "5003")))
