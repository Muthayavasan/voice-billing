import { useCallback, useEffect, useRef, useState } from 'react'
import { PRODUCTS } from '../catalogue/products.js'
import { createPhraseDetector } from './phraseDetector.js'
import { voskWords } from './voskWords.js'

const CHECK_MS = 50
const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)

const MIC_ERRORS = {
  NotAllowedError: 'The microphone is blocked. Allow it from the icon beside the web address, then press the microphone again.',
  NotFoundError: 'No microphone was found. Connect one, then press the microphone again.',
  NotReadableError: 'Another program is using the microphone. Close it, then press the microphone again.',
}

/** What the backend, if it is running, can use: { sarvam: has a key, vosk: languages with a model }. */
export async function recordedEngines() {
  try {
    const { sarvam, vosk } = await (await fetch('/api/health')).json()
    return { sarvam: sarvam === true, vosk: vosk ?? [] }
  } catch {
    return { sarvam: false, vosk: [] }
  }
}

/** Vosk reads plain 16 kHz samples; the browser records compressed sound. */
async function toPcm(blob) {
  const samples = (await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer())).getChannelData(0)
  return new Blob([Int16Array.from(samples, (x) => Math.max(-1, Math.min(1, x)) * 32767)])
}

async function transcribe(engine, blob, language) {
  const body = new FormData()
  body.append('language', language)
  if (engine === 'vosk') {
    body.append('audio', await toPcm(blob), 'speech')
    for (const word of voskWords(language)) body.append('words', word)
  } else {
    body.append('audio', blob, 'speech')
    // Bias recognition towards the shop's products; the backend sends the first 50.
    for (const { name } of PRODUCTS) body.append('keyterms', name)
  }
  let response
  try {
    response = await fetch(engine === 'vosk' ? '/api/vosk' : '/api/transcribe', { method: 'POST', headers: { 'X-Voice-Entry': '1' }, body })
  } catch {
    throw new Error('The app server could not be reached.')
  }
  const reply = await response.json().catch(() => ({}))
  if (response.ok) return reply.text
  const error = new Error(typeof reply.detail === 'string' ? reply.detail : 'The app server is not responding.')
  error.fatal = response.status === 401 || response.status === 402
  throw error
}

/**
 * Same interface as useSpeechRecognition, but records phrases and has the backend transcribe them
 * with `engine`: 'sarvam' or 'vosk'.
 * While `paused` (the app is talking) recordings are dropped, so it never bills its own voice.
 * Phrases are delivered to onFinal in the order they were spoken. There is no interim text.
 */
export function useRecordedRecognition({ engine, lang, paused, onFinal, onError, onLevel }) {
  const [status, setStatus] = useState('idle')
  const [pending, setPending] = useState(0)
  const [hearing, setHearing] = useState(false)
  const [silent, setSilent] = useState(false)
  const [micName, setMicName] = useState('')
  const wanted = useRef(false)
  const session = useRef(null)
  const queue = useRef(Promise.resolve())
  const latest = useRef({ engine, lang, paused, onFinal, onError, onLevel })

  useEffect(() => {
    latest.current = { engine, lang, paused, onFinal, onError, onLevel }
  })

  const close = useCallback((keepSpeech) => {
    const s = session.current
    session.current = null
    if (!s) return
    clearInterval(s.timer)
    s.finish(keepSpeech && s.detector.hasSpeech)
    s.stream.getTracks().forEach((track) => track.stop())
    s.audio.close()
  }, [])

  const stop = useCallback(async () => {
    if (!wanted.current) return
    wanted.current = false
    setHearing(false)
    setStatus('stopping')
    close(true)
    await queue.current
    if (!wanted.current) setStatus('idle') // unless started again meanwhile
  }, [close])

  /** Reserve this phrase's place in the queue now, so results stay in spoken order. */
  const deliver = useCallback((recording) => {
    const { engine: by, lang: language } = latest.current
    const result = recording.then((blob) => transcribe(by, blob, language))
    result.catch(() => {}) // handled below, once earlier phrases are done
    setPending((n) => n + 1)
    queue.current = queue.current.then(async () => {
      try {
        const text = await result
        if (text) latest.current.onFinal(text)
      } catch (error) {
        latest.current.onError(`${error.message} Your last words were not added.`)
        if (error.fatal) stop()
      } finally {
        setPending((n) => n - 1)
      }
    })
  }, [stop])

  const open = useCallback(async () => {
    let stream
    try {
      // Chrome's sound clean-up swallows short words that Vosk needs ("two").
      stream = await navigator.mediaDevices.getUserMedia({ audio: latest.current.engine !== 'vosk' || { noiseSuppression: false, echoCancellation: false } })
    } catch (error) {
      wanted.current = false
      setStatus('idle')
      latest.current.onError(MIC_ERRORS[error.name] ?? 'The microphone could not start. Press it again.')
      return
    }
    // Stopped, or started twice, while the permission prompt was open.
    if (!wanted.current || session.current) return stream.getTracks().forEach((track) => track.stop())

    const audio = new AudioContext()
    const analyser = audio.createAnalyser()
    audio.createMediaStreamSource(stream).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    let detector = createPhraseDetector()

    const record = () => {
      const recorder = new MediaRecorder(stream)
      const chunks = []
      const stopped = new Promise((resolve) => {
        recorder.ondataavailable = (event) => chunks.push(event.data)
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }))
      })
      recorder.start()
      return (send) => {
        if (send) deliver(stopped)
        if (recorder.state !== 'inactive') recorder.stop()
      }
    }

    const s = { stream, audio, get detector() { return detector }, finish: record() }
    let wasPaused = false
    s.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples)
      const level = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length)
      if (latest.current.paused) {
        wasPaused = true
        return setHearing(false)
      }
      if (wasPaused) {
        wasPaused = false
        detector = createPhraseDetector()
        s.finish(false)
        s.finish = record()
      }
      latest.current.onLevel?.(level)
      const action = detector.push(level, performance.now())
      setHearing(detector.hasSpeech)
      if (detector.hasSpeech) setSilent(false)
      if (!action) return
      if (action === 'discard') setSilent(true)
      const finish = s.finish
      s.finish = record() // start the next recording first, so no words fall between
      finish(action === 'send')
    }, CHECK_MS)
    session.current = s

    const [track] = stream.getAudioTracks()
    setMicName(track.label)
    // The microphone was unplugged or a headset disconnected: carry on with whichever is left.
    track.onended = () => {
      if (session.current !== s) return
      close(true)
      setStatus('starting')
      open()
    }
    setStatus('listening')
  }, [close, deliver])

  const start = useCallback(() => {
    if (!supported || wanted.current || session.current) return
    wanted.current = true
    setSilent(false)
    setStatus('starting')
    open()
  }, [open])

  useEffect(
    () => () => {
      wanted.current = false
      close(false)
      setStatus('idle') // hot reload re-runs effects but keeps state
    },
    [close],
  )

  return { supported, status, interim: '', hearing, busy: pending > 0, silent, micName, start, stop }
}
