import { useCallback, useEffect, useRef, useState } from 'react'

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition
// Chrome on Android repeats earlier words as new final results in continuous mode,
// so take one phrase per session there and rely on the automatic restart.
const CONTINUOUS = !/Android/i.test(navigator.userAgent)
const RESTART_MS = 250
const MAX_FAILURES = 5

const FATAL_ERRORS = {
  'not-allowed':
    'The microphone is blocked. Allow it from the icon beside the web address, then press the microphone again. The page must be opened on localhost or https.',
  'service-not-allowed': 'This browser has speech recognition turned off. Open the page in Google Chrome.',
  'audio-capture': 'No microphone was found. Connect one, then press the microphone again.',
  'language-not-supported': 'This browser cannot recognise the chosen language. Pick another language.',
}

/**
 * Continuous dictation that restarts itself until stop() is called.
 * onFinal(text) runs exactly once per finalized phrase; interim text is display-only.
 */
export function useSpeechRecognition({ lang, paused, onFinal, onError }) {
  const [status, setStatus] = useState('idle') // idle | starting | listening | stopping
  const [interim, setInterim] = useState('')
  const [silent, setSilent] = useState(false) // Chrome gave up waiting for speech
  const wanted = useRef(false)
  const recognition = useRef(null)
  const timer = useRef(0)
  const failures = useRef(0)
  const latest = useRef({ lang, paused, onFinal, onError })

  useEffect(() => {
    latest.current = { lang, paused, onFinal, onError }
  })

  const run = useCallback(() => {
    if (latest.current.paused) {
      timer.current = setTimeout(run, RESTART_MS)
      return
    }
    const rec = new Recognition()
    const finished = new Set() // result indexes already delivered in this session
    let unfinished = ''
    recognition.current = rec
    rec.lang = latest.current.lang
    rec.continuous = CONTINUOUS
    rec.interimResults = true

    const fail = (message) => {
      wanted.current = false
      latest.current.onError(message)
    }

    rec.onstart = () => setStatus(wanted.current ? 'listening' : 'stopping')

    rec.onresult = (event) => {
      failures.current = 0
      setSilent(false)
      unfinished = ''
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0].transcript.trim()
        if (!result.isFinal) unfinished = `${unfinished} ${text}`.trim()
        else if (!finished.has(i)) {
          finished.add(i)
          if (text) latest.current.onFinal(text)
        }
      }
      setInterim(unfinished)
    }

    rec.onerror = ({ error }) => {
      if (FATAL_ERRORS[error]) fail(FATAL_ERRORS[error])
      else if (error === 'no-speech') setSilent(true)
      else failures.current++ // network, aborted
    }

    rec.onend = () => {
      if (recognition.current !== rec) return
      recognition.current = null
      setInterim('')
      if (unfinished) latest.current.onError(`These words were cut off and not added: "${unfinished}". Say them again.`)
      if (wanted.current && failures.current >= MAX_FAILURES) {
        fail('Speech recognition keeps disconnecting. Check the internet connection, then press the microphone again.')
      }
      if (!wanted.current) return setStatus('idle')
      setStatus('starting')
      timer.current = setTimeout(run, RESTART_MS * (1 + failures.current))
    }

    try {
      rec.start()
    } catch {
      recognition.current = null
      fail('The microphone could not start. Press it again.')
      setStatus('idle')
    }
  }, [])

  const start = useCallback(() => {
    if (!Recognition || wanted.current) return
    wanted.current = true
    failures.current = 0
    setSilent(false)
    setStatus('starting')
    if (!recognition.current) run() // otherwise the last session is still ending, and its onend starts the next
  }, [run])

  const stop = useCallback(() => {
    wanted.current = false
    clearTimeout(timer.current)
    if (!recognition.current) return setStatus('idle')
    setStatus('stopping') // the last phrase may still arrive before onend
    recognition.current.stop()
  }, [])

  // A new language applies from the next session, so end this one and let it restart.
  useEffect(() => {
    if (wanted.current) recognition.current?.stop()
  }, [lang])

  // Stop hearing while the app talks, so it never bills its own voice. run() waits until it is done.
  useEffect(() => {
    if (paused && wanted.current) recognition.current?.stop()
  }, [paused])

  useEffect(
    () => () => {
      wanted.current = false
      clearTimeout(timer.current)
      const rec = recognition.current
      recognition.current = null
      setStatus('idle') // hot reload re-runs effects but keeps state
      if (!rec) return
      rec.onstart = null
      rec.abort()
    },
    [],
  )

  return { supported: Boolean(Recognition), status, interim, silent, start, stop }
}
