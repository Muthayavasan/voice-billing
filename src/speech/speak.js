import { useCallback, useEffect, useRef, useState } from 'react'
import { amount, price } from '../billing.js'

const synth = window.speechSynthesis
const ECHO_MS = 400 // let the room go quiet before listening again
const MAX_MS = 12_000 // Chrome sometimes never reports the end of an utterance

const PHRASES = {
  en: {
    added: (r) => `Added ${r}.`, removed: (r) => `Removed ${r}.`, changed: (r) => `Changed to ${r}.`,
    absent: (n) => `${n} is not in the cart.`, which: (n) => `Which one? ${n.join(', or ')}?`, howMany: ' And how many?', check: 'Please check the item on the screen.',
    total: (t) => `The total is ${t}.`, bill: (t) => `Bill ready. ${t}.`, noBill: 'The bill is not ready. Please check the screen.',
  },
  ta: {
    added: (r) => `${r} சேர்த்தாச்சு.`, removed: (r) => `${r} நீக்கியாச்சு.`, changed: (r) => `${r} என மாற்றியாச்சு.`,
    absent: (n) => `${n} பட்டியலில் இல்லை.`, which: (n) => `எது? ${n.join(', அல்லது ')}?`, howMany: ' எத்தனை வேண்டும்?', check: 'திரையில் சரிபார்க்கவும்.',
    total: (t) => `மொத்தம் ${t}.`, bill: (t) => `பில் தயார். ${t}.`, noBill: 'பில் தயாராகவில்லை. திரையில் பார்க்கவும்.',
  },
  hi: {
    added: (r) => `${r} जोड़ दिया.`, removed: (r) => `${r} हटा दिया.`, changed: (r) => `${r} कर दिया.`,
    absent: (n) => `${n} सूची में नहीं है.`, which: (n) => `कौन सा? ${n.join(', या ')}?`, howMany: ' और कितने?', check: 'कृपया स्क्रीन पर जाँच करें.',
    total: (t) => `कुल ${t}.`, bill: (t) => `बिल तैयार है. ${t}.`, noBill: 'बिल तैयार नहीं है. कृपया स्क्रीन देखें.',
  },
}

/** Words for the result of a phrase. `bill` is the finished bill, or null when it could not be made. */
export function replyText(results, lang, total, bill) {
  const say = PHRASES[lang.slice(0, 2)]
  return results.map((r) => {
    if (r.type === 'total') return say.total(price(total))
    if (r.type === 'bill') return bill ? say.bill(price(bill.total)) : say.noBill
    if (r.type === 'check') return r.suggestions.length && r.suggestions.length <= 4 ? say.which(r.suggestions) + (r.howMany ? say.howMany : '') : say.check
    if (r.type === 'absent') return say.absent(r.name)
    return say[r.type](`${amount(r.quantity, r.unit)} ${r.name}`)
  }).join(' ')
}

const findVoice = (lang) => {
  const voices = synth?.getVoices() ?? []
  const code = (voice) => voice.lang.replace('_', '-')
  return voices.find((v) => code(v) === lang) ?? voices.find((v) => code(v).startsWith(lang.slice(0, 2)))
}

/** @returns {{ speaking: boolean, canSpeak: boolean, speak: (text: string) => void, hush: () => void }} */
export function useSpeaker(lang) {
  const [speaking, setSpeaking] = useState(false)
  const [voice, setVoice] = useState(() => findVoice(lang))
  const timer = useRef(0)

  useEffect(() => {
    const update = () => setVoice(findVoice(lang))
    update()
    synth?.addEventListener('voiceschanged', update)
    return () => synth?.removeEventListener('voiceschanged', update)
  }, [lang])

  const endIn = useCallback((ms) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setSpeaking(false), ms)
  }, [])

  const hush = useCallback(() => {
    synth?.cancel()
    endIn(0)
  }, [endIn])

  const speak = useCallback((text) => {
    if (!voice || !text) return
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.onend = () => endIn(ECHO_MS)
    utterance.onerror = ({ error }) => {
      if (error !== 'interrupted' && error !== 'canceled') endIn(0) // those mean a newer reply has started
    }
    setSpeaking(true)
    endIn(MAX_MS)
    synth.speak(utterance)
  }, [voice, endIn])

  useEffect(() => () => {
    synth?.cancel()
    clearTimeout(timer.current)
  }, [])

  return { speaking, canSpeak: Boolean(voice), speak, hush }
}
