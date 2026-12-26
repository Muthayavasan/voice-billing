import { useEffect, useReducer, useRef, useState } from 'react'
import { lines, money, totals } from './billing.js'
import { cartReducer } from './cart.js'
import Bills, { Receipt } from './components/Bills.jsx'
import { Sidebar, TopBar, PAGES } from './components/Frame.jsx'
import Icon from './components/Icon.jsx'
import Settings from './components/Settings.jsx'
import { Categories, Home, SearchResults } from './components/Store.jsx'
import VoicePanel from './components/VoicePanel.jsx'
import { flyToCart, transition } from './motion.js'
import { replyText, useSpeaker } from './speech/speak.js'
import { recordedEngines, useRecordedRecognition } from './speech/useRecordedRecognition.js'
import { useSpeechRecognition } from './speech/useSpeechRecognition.js'
import { loadBills, loadCart, loadOldLists, loadSettings, saveBill, storeCart, storeSettings } from './storage.js'

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const update = () => transition(() => setHash(location.hash), 'page')
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  const [page, detail = ''] = hash.slice(1).split('/')
  return [PAGES.some(([id]) => id === page) ? page : 'home', decodeURIComponent(detail)]
}

export default function App() {
  const [state, dispatch] = useReducer(cartReducer, null, loadCart)
  const [settings, setSettings] = useState(loadSettings)
  const [bills, setBills] = useState(loadBills)
  const [oldLists] = useState(loadOldLists)
  const [openBill, setOpenBill] = useState(null)
  const [backend, setBackend] = useState({ sarvam: false, vosk: [] })
  const [message, setMessage] = useState(null) // { kind: 'success' | 'error', text, undo? }
  const [query, setQuery] = useState('')
  const [page, detail] = useHash()
  const [held, setHeld] = useState(false) // the microphone button is being held down
  const waveRef = useRef(null)
  const [panelVisible, setPanelVisible] = useState(true)
  const answered = useRef(state.reply)

  const speaker = useSpeaker(settings.lang)
  const listener = {
    lang: settings.lang,
    paused: speaker.speaking,
    onFinal: (text) => {
      setMessage(null)
      dispatch({ type: 'heard', text })
    },
    onError: (text) => setMessage({ kind: 'error', text }),
    onLevel: (level) => waveRef.current?.style.setProperty('--level', Math.min(1, level * 9).toFixed(2)),
  }
  const chrome = useSpeechRecognition(listener)
  const recorder = settings.engine === 'vosk' ? 'vosk' : 'sarvam'
  const recorded = useRecordedRecognition({ ...listener, engine: recorder })
  // Chrome needs no setup, so it is used whenever the chosen engine is not ready or lacks the language.
  const can = { sarvam: backend.sarvam, vosk: backend.vosk.includes(settings.lang) }
  const wanted = can[settings.engine] ? settings.engine : 'chrome'
  // Finish on the engine that is running before switching.
  const engine = chrome.status !== 'idle' ? 'chrome' : recorded.status !== 'idle' ? recorder : wanted
  const speech = engine === 'chrome' ? chrome : recorded

  const items = lines(state.cart)
  const sums = totals(items, settings)

  const change = (patch) => {
    if (patch.assistant === false || patch.engine || (patch.lang && engine === 'vosk')) speech.stop() // Vosk may lack the new language
    if (patch.assistant === false || patch.voiceResponse === false) speaker.hush()
    setSettings((current) => ({ ...current, ...patch }))
  }

  const endBill = () => {
    if (state.checks.length) {
      setMessage({ kind: 'error', text: 'Settle or skip the items to check, then end the bill.' })
      return null
    }
    if (!items.length) {
      setMessage({ kind: 'error', text: 'The cart is empty, so there is nothing to bill.' })
      return null
    }
    const { shopName, address, phone, gstin, gstRate, gstIncluded, receiptNote } = settings
    let bill
    try {
      bill = saveBill({ items, ...sums, shop: { shopName, address, phone, gstin, gstRate, gstIncluded, receiptNote } }, settings, state.editing?.number)
    } catch {
      setMessage({ kind: 'error', text: 'Bill not saved. This browser is blocking storage or is out of space. The cart is unchanged.' })
      return null
    }
    speech.stop()
    setBills(loadBills())
    setMessage(null)
    dispatch({ type: 'leave' })
    setOpenBill(bill)
    return bill
  }

  useEffect(() => { recordedEngines().then(setBackend) }, [])
  useEffect(() => storeCart(state), [state])
  useEffect(() => {
    storeSettings(settings)
    document.documentElement.dataset.theme = settings.theme
    document.title = settings.shopName || 'Voice billing'
  }, [settings])
  useEffect(() => { scrollTo(0, 0) }, [page, detail])

  // On phones the bottom bar stands in for the billing panel while that is off screen.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setPanelVisible(entry.isIntersecting), { rootMargin: '0px 0px -30% 0px' })
    observer.observe(document.getElementById('billing'))
    return () => observer.disconnect()
  }, [])

  // Carry out what the latest phrase asked for beyond the cart, and answer aloud.
  useEffect(() => {
    const { reply } = state
    if (!reply || answered.current === reply) return
    answered.current = reply
    const bill = reply.results.some((r) => r.type === 'bill') ? endBill() : null
    // Not while the button is held, as that would cut the speaker off. After it, the microphone may already be off.
    const spoken = state.log.at(-1)?.id === reply.id
    if (settings.voiceResponse && !held && (spoken || speech.status !== 'idle')) speaker.speak(replyText(reply.results, settings.lang, bill?.total ?? sums.total, bill))
  })

  const set = (name, quantity) => {
    setMessage(null)
    if (quantity > (state.cart.find((line) => line.name === name)?.quantity ?? 0)) flyToCart(document.activeElement.closest('.product, .weigh'))
    dispatch({ type: 'set', name, quantity })
  }
  const clear = () => {
    const { cart, checks } = state
    dispatch({ type: 'clear' })
    setMessage({
      kind: 'success',
      text: 'Cart cleared.',
      undo: () => {
        dispatch({ type: 'restore', snapshot: { cart, checks } })
        setMessage(null)
      },
    })
  }
  const switchTheme = ({ currentTarget }) => {
    const { x, y, width, height } = currentTarget.getBoundingClientRect()
    document.documentElement.style.setProperty('--from', `${x + width / 2}px ${y + height / 2}px`)
    transition(() => change({ theme: settings.theme === 'dark' ? 'light' : 'dark' }), 'theme')
  }
  const showBilling = () => {
    setQuery('')
    location.hash = 'home'
    setTimeout(() => document.getElementById('billing').scrollIntoView(), 50)
  }
  const editBill = (bill) => {
    const next = cartReducer(state, { type: 'edit', bill })
    const { total } = totals(lines(next.cart), settings)
    const gone = bill.items.length - next.cart.length
    dispatch({ type: 'edit', bill })
    // Bills keep the prices of their day; an edited one is made again with today's.
    setMessage(total === bill.total ? null : {
      kind: 'error',
      text: `${gone ? `${gone === 1 ? '1 item is' : `${gone} items are`} no longer sold and left out. ` : ''}Today's prices and settings apply: this bill was ${money(bill.total)} and is now ${money(total)}.`,
    })
    if (!panelVisible) showBilling()
  }
  const leaveEdit = () => {
    const { number } = state.editing
    setMessage(null)
    dispatch({ type: 'leave' })
    setOpenBill(bills.find((bill) => bill.number === number) ?? null)
  }
  const listening = speech.status === 'listening' || speech.status === 'starting'

  return (
    <div className="app" data-page={query.trim() ? 'search' : page} onClick={(e) => { if (e.target.closest('a')) setQuery('') }}>
      <a className="skip" href="#billing" onClick={(e) => { e.preventDefault(); document.querySelector('#billing button').focus() }}>Skip to billing</a>
      <Sidebar page={page} shopName={settings.shopName} address={settings.address} />
      <TopBar query={query} onQuery={setQuery} theme={settings.theme} onTheme={switchTheme} owner={settings.owner} />
      <main>
        {query.trim() ? <SearchResults query={query} cart={state.cart} onSet={set} />
          : page === 'categories' ? <Categories chosen={detail} cart={state.cart} onSet={set} />
          : page === 'bills' ? <Bills bills={bills} oldLists={oldLists} onOpen={setOpenBill} />
          : page === 'settings' ? <Settings settings={settings} onChange={change} can={can} canSpeak={speaker.canSpeak} />
          : <Home settings={settings} state={state} bills={bills} onSet={set} />}
      </main>
      <VoicePanel
        speech={{ ...speech, start: () => { setMessage(null); speaker.hush(); speech.start() } }} held={held} onHeld={setHeld} speaker={speaker} state={state} dispatch={dispatch} onSet={set} onClear={clear}
        sums={sums} settings={settings} onSettings={change} engine={engine} waveRef={waveRef}
        message={message} onDismiss={() => setMessage(null)} onEndBill={endBill} onLeaveEdit={leaveEdit}
      />
      <button type="button" className="bill-bar" data-hidden={panelVisible} onClick={showBilling}>
        <Icon name={listening ? 'mic' : 'cart'} />
        <span>{listening ? 'Listening' : items.length ? `${items.length} in cart` : 'Voice billing'}</span>
        <b>{money(sums.total)}</b>
      </button>
      <Receipt key={openBill?.number} bill={openBill} onClose={() => setOpenBill(null)} onEdit={editBill} />
    </div>
  )
}
