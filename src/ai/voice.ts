// ── Browser-native voice I/O ─────────────────────────────────────────────────
// Wake-word listening ("JARVIS …") + a real microphone hardware/level check,
// using the Web Speech API and Web Audio — no Python server required. When a
// Whisper backend (servers/voice/whisper_server.py :5003) is later wired, this
// module is the single seam to swap.

export type MicStatus = 'unknown' | 'ok' | 'denied' | 'nomic' | 'silent' | 'unsupported'

// SpeechRecognition is prefixed in Chromium/Edge.
const SR: any =
  typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : undefined

export const speechSupported = (): boolean => !!SR

/**
 * Confirm a microphone is connected AND actually receiving sound. Opens the
 * device, samples RMS for ~600ms, and returns a precise status so the UI can show
 * a clear error instead of silently failing.
 */
export async function checkMic(): Promise<{ status: MicStatus; level: number; error?: string }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { status: 'unsupported', level: 0, error: 'This browser cannot access the microphone.' }
  }
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (e: any) {
    const name = e?.name || ''
    if (name === 'NotAllowedError' || name === 'SecurityError') return { status: 'denied', level: 0, error: 'Microphone permission denied.' }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return { status: 'nomic', level: 0, error: 'No microphone detected.' }
    return { status: 'nomic', level: 0, error: e?.message || 'Microphone unavailable.' }
  }

  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    const src = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 512
    src.connect(analyser)
    const buf = new Uint8Array(analyser.fftSize)

    let peak = 0
    const t0 = performance.now()
    await new Promise<void>((resolve) => {
      const tick = () => {
        analyser.getByteTimeDomainData(buf)
        let sum = 0
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128
          sum += v * v
        }
        peak = Math.max(peak, Math.sqrt(sum / buf.length))
        if (performance.now() - t0 < 600) requestAnimationFrame(tick)
        else resolve()
      }
      tick()
    })

    ctx.close()
    stream.getTracks().forEach((t) => t.stop())
    // very small floor to distinguish a live-but-silent mic from a dead one
    return { status: peak > 0.008 ? 'ok' : 'silent', level: peak }
  } catch (e: any) {
    stream.getTracks().forEach((t) => t.stop())
    return { status: 'nomic', level: 0, error: e?.message || 'Audio pipeline failed.' }
  }
}

export interface VoiceHandlers {
  onLevel?: (rms: number) => void       // 0..1 live mic level (for the waveform)
  onWake?: () => void                    // wake word heard
  onCommand?: (text: string) => void     // command captured after the wake word
  onError?: (msg: string) => void
  onListeningChange?: (listening: boolean) => void
}

export interface VoiceSession {
  stop: () => void
}

const WAKE = 'jarvis'

/**
 * Start continuous wake-word listening. Returns a session (or null if unsupported).
 * A live analyser drives `onLevel`; recognized speech containing "jarvis" triggers
 * `onWake`, and any words after it are delivered to `onCommand`.
 */
export async function startVoice(handlers: VoiceHandlers): Promise<VoiceSession | null> {
  if (!SR) {
    handlers.onError?.('Speech recognition is not supported in this browser. Use the text bar, or wire the Whisper server.')
    return null
  }

  // mic level meter (best-effort; recognition still runs without it)
  let raf = 0
  let audioCtx: any = null
  let micStream: MediaStream | null = null
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext
    audioCtx = new Ctx()
    const src = audioCtx.createMediaStreamSource(micStream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 512
    src.connect(analyser)
    const buf = new Uint8Array(analyser.fftSize)
    const loop = () => {
      analyser.getByteTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128
        sum += v * v
      }
      handlers.onLevel?.(Math.min(1, Math.sqrt(sum / buf.length) * 3))
      raf = requestAnimationFrame(loop)
    }
    loop()
  } catch (e: any) {
    handlers.onError?.(e?.name === 'NotAllowedError' ? 'Microphone permission denied.' : 'Microphone unavailable.')
    return null
  }

  const rec = new SR()
  rec.continuous = true
  rec.interimResults = false
  rec.lang = 'en-US'
  let active = true

  rec.onresult = (ev: any) => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const transcript = String(ev.results[i][0].transcript || '').trim()
      const lower = transcript.toLowerCase()
      const at = lower.indexOf(WAKE)
      if (at < 0) continue
      handlers.onWake?.()
      const after = transcript.slice(at + WAKE.length).replace(/^[\s,.:;-]+/, '').trim()
      if (after.length > 1) handlers.onCommand?.(after)
    }
  }
  rec.onerror = (ev: any) => {
    if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') handlers.onError?.(`Voice: ${ev.error}`)
  }
  rec.onend = () => {
    // Chromium auto-stops periodically; restart while the session is active.
    if (active) {
      try { rec.start() } catch { /* already starting */ }
    } else {
      handlers.onListeningChange?.(false)
    }
  }

  try { rec.start() } catch { /* ignore */ }
  handlers.onListeningChange?.(true)

  return {
    stop() {
      active = false
      try { rec.stop() } catch { /* ignore */ }
      if (raf) cancelAnimationFrame(raf)
      try { audioCtx?.close() } catch { /* ignore */ }
      micStream?.getTracks().forEach((t) => t.stop())
      handlers.onListeningChange?.(false)
    },
  }
}
