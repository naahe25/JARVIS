// ── Real voice I/O: the JARVIS Python voice servers ─────────────────────────
// Until now the UI only ever used the browser's Web Speech API, so the running
// Chatterbox (:5002, cloned voice) and Whisper (:5003, STT) servers were never
// actually reached — JARVIS could neither hear nor answer in his own voice.
// This module is that missing link.
//
// Both go through Vite proxies (/tts, /stt) because the FastAPI voice servers
// ship no CORS middleware; a direct cross-origin call from :3000 is blocked.

const TTS = '/tts'
const STT = '/stt'

/** Short timeout wrapper — a hung voice server must never freeze the UI. */
async function withTimeout(input: RequestInfo, init: RequestInit, ms: number) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), ms)
  try {
    return await fetch(input, { ...init, signal: ctl.signal })
  } finally {
    clearTimeout(t)
  }
}

export interface VoiceHealth {
  tts: boolean
  /** 'chatterbox' = the cloned voice; 'sapi' = generic Windows fallback. */
  ttsBackend: string | null
  stt: boolean
  sttModel: string | null
  wakeWord: string
}

export async function voiceHealth(): Promise<VoiceHealth> {
  const out: VoiceHealth = { tts: false, ttsBackend: null, stt: false, sttModel: null, wakeWord: 'jarvis' }
  await Promise.all([
    withTimeout(`${TTS}/health`, {}, 2500)
      .then((r) => r.json())
      .then((j) => { out.tts = !!j?.ok; out.ttsBackend = j?.backend ?? null })
      .catch(() => {}),
    withTimeout(`${STT}/health`, {}, 2500)
      .then((r) => r.json())
      .then((j) => { out.stt = !!j?.loaded; out.sttModel = j?.model ?? null; if (j?.wake_word) out.wakeWord = j.wake_word })
      .catch(() => {}),
  ])
  return out
}

/**
 * Speak through Chatterbox in Boss's cloned voice.
 * Returns false if the server is unreachable so the caller can fall back to
 * browser TTS rather than going silent.
 */
export async function speakServer(text: string): Promise<boolean> {
  if (!text.trim()) return false
  try {
    const r = await withTimeout(`${TTS}/say`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    }, 8000)
    if (!r.ok) return false
    const j = await r.json()
    return !!j?.ok
  } catch {
    return false
  }
}

/** Send recorded audio to Whisper. Returns the transcript ('' if it failed). */
export async function transcribe(blob: Blob): Promise<string> {
  try {
    const fd = new FormData()
    // Name it .webm so faster-whisper's ffmpeg demuxer picks the right decoder.
    fd.append('file', blob, 'utterance.webm')
    const r = await withTimeout(`${STT}/transcribe`, { method: 'POST', body: fd }, 30000)
    if (!r.ok) return ''
    const j = await r.json()
    return (j?.text || '').trim()
  } catch {
    return ''
  }
}

export interface RecorderHandles {
  /** Live 0..1 RMS, for the waveform. */
  onLevel?: (rms: number) => void
  /** Fired with the transcript once an utterance completes. */
  onTranscript: (text: string) => void
  onError?: (msg: string) => void
  onStateChange?: (listening: boolean) => void
}

export interface MicSession {
  stop: () => void
}

/**
 * Continuous listening: records from the mic and cuts an utterance on silence,
 * then ships it to Whisper. Endpointing is done here rather than server-side
 * because the server has no idea when the operator stopped talking.
 */
export async function listenLoop(h: RecorderHandles): Promise<MicSession> {
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
  } catch (e: any) {
    h.onError?.(
      e?.name === 'NotAllowedError'
        ? 'Microphone permission denied. Allow mic access, then enable voice again.'
        : e?.name === 'NotFoundError'
          ? 'No microphone detected.'
          : e?.message || 'Microphone unavailable.',
    )
    return { stop: () => {} }
  }

  const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext
  const ctx: AudioContext = new Ctx()
  const src = ctx.createMediaStreamSource(stream)
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 512
  src.connect(analyser)
  const buf = new Uint8Array(analyser.fftSize)

  // Prefer a codec the server can actually decode; let the browser pick if
  // none of these are supported rather than hard-failing.
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
    .find((m) => (window as any).MediaRecorder?.isTypeSupported?.(m)) || ''

  let rec: MediaRecorder | null = null
  let chunks: Blob[] = []
  let stopped = false
  let raf = 0

  // Endpointing thresholds. SILENCE_MS is deliberately generous — cutting a
  // speaker off mid-sentence is far worse than a slightly late transcript.
  const SPEAK_RMS = 0.022
  const SILENCE_MS = 900
  const MIN_UTTERANCE_MS = 350
  const MAX_UTTERANCE_MS = 15000

  let speaking = false
  let lastLoud = 0
  let startedAt = 0

  const flush = () => {
    if (!rec || rec.state === 'inactive') return
    rec.stop()
  }

  const beginRecorder = () => {
    chunks = []
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
    rec.onstop = async () => {
      const dur = performance.now() - startedAt
      const blob = new Blob(chunks, { type: mime || 'audio/webm' })
      chunks = []
      // Drop pops and door slams rather than sending them to Whisper.
      if (dur >= MIN_UTTERANCE_MS && blob.size > 1200) {
        const text = await transcribe(blob)
        if (text) h.onTranscript(text)
      }
      if (!stopped) beginRecorder()
    }
    rec.start()
    startedAt = performance.now()
    speaking = false
  }

  const tick = () => {
    if (stopped) return
    analyser.getByteTimeDomainData(buf)
    let sum = 0
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128
      sum += v * v
    }
    const rms = Math.sqrt(sum / buf.length)
    h.onLevel?.(rms)

    const now = performance.now()
    if (rms > SPEAK_RMS) {
      speaking = true
      lastLoud = now
    }
    // Cut the utterance once the operator has gone quiet, or if they have been
    // talking long enough that we should ship what we have.
    if (speaking && now - lastLoud > SILENCE_MS) flush()
    else if (now - startedAt > MAX_UTTERANCE_MS) flush()

    raf = requestAnimationFrame(tick)
  }

  beginRecorder()
  h.onStateChange?.(true)
  tick()

  return {
    stop: () => {
      stopped = true
      cancelAnimationFrame(raf)
      try { if (rec && rec.state !== 'inactive') rec.stop() } catch { /* already stopped */ }
      stream.getTracks().forEach((t) => t.stop())
      ctx.close().catch(() => {})
      h.onStateChange?.(false)
    },
  }
}
