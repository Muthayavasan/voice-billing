const MIN_LEVEL = 0.01 // quieter than this is never speech
const ABOVE_NOISE = 3 // speech must be this many times louder than the room
const MIN_SPEECH_MS = 150 // shorter sounds are clicks
const PAUSE_MS = 900 // silence that ends a phrase
const MAX_PHRASE_MS = 25_000 // Sarvam accepts up to 30 seconds
const IDLE_MS = 8_000 // drop recordings that hold only silence

/** Decides from microphone loudness when a phrase is complete. */
export function createPhraseDetector() {
  let noise = 0.005
  let started, last, lastVoice, voicedMs
  const reset = () => {
    started = last = lastVoice = undefined
    voicedMs = 0
  }
  reset()

  return {
    /** True once the current recording contains speech. */
    get hasSpeech() {
      return voicedMs >= MIN_SPEECH_MS
    },
    /** @returns {'send' | 'discard' | null} what to do with the recording so far */
    push(level, now) {
      started ??= now
      const elapsed = now - (last ?? now)
      last = now
      if (level > Math.max(MIN_LEVEL, noise * ABOVE_NOISE)) {
        voicedMs += elapsed
        lastVoice = now
      }
      // Drop to a quieter room quickly, rise slowly so that speech is not learned as noise.
      noise += (level - noise) * (level < noise ? 0.3 : 0.002)

      const quietMs = now - (lastVoice ?? started)
      let action = null
      if (this.hasSpeech) {
        if (quietMs >= PAUSE_MS || now - started >= MAX_PHRASE_MS) action = 'send'
      } else {
        if (quietMs >= PAUSE_MS) voicedMs = 0
        if (quietMs >= PAUSE_MS && now - started >= IDLE_MS) action = 'discard'
      }
      if (action) reset()
      return action
    },
  }
}
