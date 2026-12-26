import { useEffect, useRef, useState } from 'react'
import { amount as withUnit, isWeighed, lines, money, oneOf, price, stepOf, toSoldQuantity, unitsFor } from '../billing.js'
import { asksCount, complete, issues } from '../cart.js'
import { CATALOGUE, findListed, findProduct, packsOf, usualPack } from '../catalogue/products.js'
import { UNITS } from '../extraction/vocabulary.js'
import Icon from './Icon.jsx'
import { LANGUAGES, Toggle } from './Settings.jsx'

/** A product with several prices is told apart by price, so its unit is left out. */
const amount = (quantity, unit, name) => (findProduct(name)?.family ? `× ${quantity}` : withUnit(quantity, unit))

/** Every price of a product, the current one marked. */
function Prices({ of, on, onPick }) {
  return (
    <div className="prices" role="group" aria-label={`Price of ${of}`}>
      {packsOf(of).map(findProduct).map((pack) => (
        <button key={pack.name} type="button" aria-pressed={on(pack)} onClick={() => onPick(pack)}>{price(pack.price)}</button>
      ))}
    </div>
  )
}

const EXAMPLES = {
  ta: 'இரண்டு 40 ரூபாய் கோக், ஒரு லிட்டர் பால்',
  hi: 'दो 40 रुपये वाली कोक और एक लीटर दूध',
  en: 'Add two 40 rupees Coke and one litre of milk',
}
const MATCHING_MS = 500 // the match itself is instant; hold the step long enough to be read
const RESULT_MS = 5000
// Open where there is room for it; on phones and short laptops the bill comes first.
const ROOMY = matchMedia('(min-width: 58rem) and (min-height: 56rem)').matches
const BARBS = Array.from({ length: 48 }, (_, i) => 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7))) // uneven, like a feather

/** idle | listening | processing | matching | confirm | done, following the latest phrase. */
function usePhase({ status, busy, interim }, reply, checks) {
  const [shown, setShown] = useState({ id: reply?.id, step: 'over' })
  useEffect(() => {
    if (!reply) return
    setShown({ id: reply.id, step: 'matching' })
    const timers = [
      setTimeout(() => setShown({ id: reply.id, step: 'result' }), MATCHING_MS),
      setTimeout(() => setShown({ id: reply.id, step: 'over' }), RESULT_MS),
    ]
    return () => timers.forEach(clearTimeout)
  }, [reply])

  if (reply && shown.id === reply.id && shown.step === 'matching') return 'matching'
  if (checks.length) return 'confirm'
  if (reply?.results.length && shown.id === reply.id && shown.step === 'result') return 'done'
  if (busy || status === 'stopping') return 'processing'
  if (status === 'listening' || interim) return 'listening'
  return status === 'starting' ? 'starting' : 'idle'
}

const TITLES = {
  idle: 'Hold to talk',
  starting: 'Starting the microphone…',
  listening: 'Listening…',
  processing: 'Understanding…',
  matching: 'Finding products…',
  confirm: 'Please confirm',
  done: 'Done',
}

const TAP_MS = 400 // a shorter press is a tap
const TAIL_MS = 300 // people let go during their last word

/** Held down, the microphone listens until it is let go. Tapped, it listens until the next tap. */
function useMicButton({ active, start, stop, held, onHeld }) {
  const pressedAt = useRef(0) // 0 unless this press is what started the listening
  const tail = useRef(0)
  return {
    onPointerDown: (event) => {
      if (event.button !== 0) return
      const talkingOn = tail.current !== 0 // pressed again before the last hold had ended
      clearTimeout(tail.current)
      tail.current = 0
      pressedAt.current = active && !talkingOn ? 0 : event.timeStamp
      if (!pressedAt.current) return
      event.currentTarget.setPointerCapture(event.pointerId) // so letting go elsewhere counts too
      onHeld(true)
      if (!active) start()
    },
    onLostPointerCapture: (event) => {
      if (!held) return
      onHeld(false)
      if (event.timeStamp - pressedAt.current < TAP_MS) return
      tail.current = setTimeout(() => { tail.current = 0; stop() }, TAIL_MS)
    },
    onClick: (event) => {
      const fromKeyboard = event.detail === 0
      if (pressedAt.current && !fromKeyboard) return // already handled above
      if (active) stop()
      else start()
    },
    onContextMenu: (event) => event.preventDefault(), // a long press on a phone
  }
}

export function resultText(result) {
  const what = result.unit && (findProduct(result.name).family ? `${result.quantity} ${result.name}` : `${withUnit(result.quantity, result.unit)} ${result.name}`)
  switch (result.type) {
    case 'added': return `Added ${what}, ${money(findProduct(result.name).price * result.quantity)}`
    case 'removed': return `Removed ${what}`
    case 'changed': return `Changed to ${what}`
    case 'absent': return `${result.name} is not in the cart`
    case 'check': return result.name ? `“${result.name}” needs a check` : 'An item needs a check'
    case 'total': return 'Total is shown below'
    default: return 'End bill'
  }
}

const VERB = { add: 'Add', remove: 'Remove', change: 'Change' }

/** Digits that change drop in, like the wheels of an old till. Counted from the right, so the paise stay still. */
const Rolling = ({ text }) => [...text].map((digit, i) => <span key={`${text.length - i}${digit}`}>{digit}</span>)

function Check({ check, dispatch }) {
  const [form, setForm] = useState({ product_name: findProduct(check.product_name) && !check.suggestions.length ? check.product_name : '', quantity: check.quantity ?? '', unit: check.unit })
  const [other, setOther] = useState(false) // none of the suggestions was right
  const product = findProduct(form.product_name)
  const units = product ? unitsFor(product) : UNITS
  const values = { ...form, quantity: form.quantity === '' ? null : Number(form.quantity) }
  const left = issues(complete({ ...check, ...values, warnings: [] }))
  // The prices stand in for the unit, unless the unit still matters: "a dozen", "750 ml".
  const byPrice = product?.family && (!form.unit || toSoldQuantity(product, 1, form.unit) === 1)
  const confirm = (extra) => dispatch({ type: 'confirm', id: check.id, values: { ...values, ...extra } })
  const counted = asksCount(check)
  const count = counted ? check.quantity ?? 1 : values.quantity
  const setCount = (quantity) => {
    setForm({ ...form, quantity })
    dispatch({ type: 'count', id: check.id, quantity })
  }
  const pick = (name) => {
    const picked = { product_name: name, quantity: count }
    if (issues(complete({ ...check, ...values, ...picked, warnings: [] })).length) setForm({ ...form, product_name: name })
    else confirm(picked)
  }
  const submit = (event) => {
    event.preventDefault()
    if (left.length) event.currentTarget.querySelector('[aria-invalid]')?.focus()
    else confirm()
  }
  const said = check.heard || check.product_name
  const choosing = check.suggestions.length > 0 && !other && !product
  const families = Object.entries(Object.groupBy(check.suggestions.map(findProduct), (p) => p.family ?? p.name))
  // One reason per field: what was heard first, then what is still missing.
  const reasons = [...check.warnings, ...left].filter((issue, i, all) => all.findIndex((other) => other.field === issue.field) === i)
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }), 'aria-invalid': left.some((i) => i.field === name) || undefined })

  return (
    <li className="to-check">
      <h3>
        {choosing ? `Which ${findListed(said) ? said : said.toLowerCase()}?` : said ? `Heard “${said}”` : 'Something is missing'}
        {check.quantity > 0 && check.unit && !(choosing && counted) && <span>{amount(check.quantity, check.unit, check.unit !== 'dozen' && check.suggestions[0])}</span>}
      </h3>
      {choosing ? (
        <div className="picks">
          {check.warnings.filter((w) => w.field === 'price').map((w) => <p key={w.text}>{w.text}</p>)}
          {counted && (
            <div className="line-tools how-many" role="group" aria-label="How many">
              <span>How many?</span>
              <button type="button" aria-label="One less" disabled={count <= 1} onClick={() => setCount(count - 1)}><Icon name="minus" /></button>
              <input inputMode="numeric" aria-label="Quantity" value={count || ''} onChange={(e) => setCount(Number(e.target.value.replace(/\D/g, '').slice(0, 4)))} />
              <button type="button" aria-label="One more" onClick={() => setCount(count + 1)}><Icon name="plus" /></button>
            </div>
          )}
          {families.map(([family, packs]) => packs.length === 1 ? (
            <button key={family} type="button" className="pick" onClick={() => pick(packs[0].name)}>
              <img src={`/products/${packs[0].image}.webp`} alt="" /><span>{family}</span><b>{price(packs[0].price)}</b>
            </button>
          ) : (
            <div key={family} className="pick-price" role="group" aria-label={family}>
              <img src={`/products/${packs[0].image}.webp`} alt="" /><strong>{family}</strong>
              <div>{packs.map((pack) => <button key={pack.name} type="button" aria-label={pack.name} onClick={() => pick(pack.name)}>{price(pack.price)}</button>)}</div>
            </div>
          ))}
          <div className="other">
            <button type="button" onClick={() => setOther(true)}>Another product</button>
            <button type="button" onClick={() => dispatch({ type: 'dismiss', id: check.id })}>Skip</button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={submit}>
          <p>{reasons.map((issue) => issue.text).join(' ')}</p>
          <select aria-label="Product" {...field('product_name')} value={product?.family ?? form.product_name} onChange={(e) => {
            const row = findListed(e.target.value)
            const loose = row.unit === 'litres' && ['litres', 'ml'].includes(form.unit)
            setForm({ ...form, product_name: loose ? row.name : usualPack(row.name).name })
          }}>
            <option value="" disabled>Choose product</option>
            {CATALOGUE.map(({ name }) => <option key={name}>{name}</option>)}
          </select>
          <input type="number" min="0" step="any" inputMode="decimal" aria-label="Quantity" placeholder="Quantity" {...field('quantity')} />
          {byPrice ? <Prices of={product.family} on={(pack) => pack === product} onPick={(pack) => setForm({ ...form, product_name: pack.name })} /> : <select aria-label="Unit" {...field('unit')}>
            <option value="" disabled>Unit</option>
            {form.unit && !units.includes(form.unit) && <option>{form.unit}</option>}
            {units.map((unit) => <option key={unit}>{unit}</option>)}
          </select>}
          <button type="submit" className="primary">{VERB[check.action]}</button>
          <button type="button" onClick={() => dispatch({ type: 'dismiss', id: check.id })}>Skip</button>
        </form>
      )}
    </li>
  )
}

function CartLine({ line, onSet, onReprice }) {
  const product = findProduct(line.name)
  const step = stepOf(product)
  const [draft, setDraft] = useState(null) // typed text, until the field is left
  const commit = () => {
    if (draft !== null && Number(draft) > 0) onSet(line.name, product.unit === 'kg' || product.unit === 'litres' ? Number(draft) : Math.round(Number(draft)))
    setDraft(null)
  }
  return (
    <li>
      <img src={`/products/${product.image}.webp`} alt="" />
      <div>
        <strong>{product.family ?? line.name}</strong>
        {!product.family && <span>{price(line.price)} / {oneOf(line.unit)}</span>}
      </div>
      <b>{money(line.amount)}</b>
      {product.family && <Prices of={product.family} on={(pack) => pack === product} onPick={(pack) => onReprice(line.name, pack.name)} />}
      {product.unit === 'litres' && <Prices of={line.name} on={(pack) => pack.litres === line.quantity} onPick={(pack) => onSet(line.name, pack.litres)} />}
      <div className="line-tools">
        <button type="button" aria-label={`Less ${line.name}`} onClick={() => onSet(line.name, line.quantity - step)}><Icon name="minus" /></button>
        <input
          type="number" min="0" step="any" inputMode="decimal" aria-label={`Quantity of ${line.name}${product.family ? '' : ` in ${line.unit}`}`}
          value={draft ?? line.quantity} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
        <button type="button" aria-label={`More ${line.name}`} onClick={() => onSet(line.name, line.quantity + step)}><Icon name="plus" /></button>
        <span>{!product.family && line.unit}</span>
        <button type="button" className="remove" aria-label={`Remove ${line.name}`} onClick={() => onSet(line.name, 0)}>Remove</button>
      </div>
    </li>
  )
}

export default function VoicePanel({ speech, held, onHeld, speaker, state, dispatch, onSet, onClear, sums, settings, onSettings, engine, waveRef, message, onDismiss, onEndBill, onLeaveEdit }) {
  const [tab, setTab] = useState('voice')
  const [quickOpen, setQuickOpen] = useState(ROOMY)
  const { supported, status, interim, hearing, silent, micName, start, stop } = speech
  const { cart, checks, log, reply, editing } = state
  useEffect(() => { if (editing) setTab('cart') }, [editing?.number])
  const phase = usePhase(speech, reply, checks)
  const active = status === 'starting' || status === 'listening'
  const micButton = useMicButton({ active, start, stop, held, onHeld })
  const latest = log.at(-1)
  const items = lines(cart)
  const lang = settings.lang.slice(0, 2)
  const title = speaker.speaking ? 'Speaking…' : phase === 'listening' && held ? 'Listening… let go when done' : phase === 'listening' && (interim || hearing) ? 'Hearing you…' : TITLES[phase]

  const cartBody = items.length
    ? [['Packed Items', items.filter((l) => !isWeighed(l))], ['Sold by Weight', items.filter(isWeighed)]].map(([title, group]) => group.length > 0 && (
      <section key={title}>
        <h3 className="cart-group">{title}</h3>
        <ul className="cart-lines">{/* keyed by place, so a line keeps focus when its price is changed */}{group.map((line, i) => <CartLine key={i} line={line} onSet={onSet} onReprice={(from, to) => dispatch({ type: 'reprice', from, to })} />)}</ul>
      </section>
    ))
    : <p className="empty">The cart is empty. Speak, or press Add on a product.</p>
  const checkList = checks.length > 0 && <ul className="checks">{checks.map((check) => <Check key={check.id} check={check} dispatch={dispatch} />)}</ul>

  return (
    <aside className="billing" id="billing" aria-label="Billing">
      <div className="panel">
        <div className="tabs">
          <button type="button" aria-pressed={tab === 'voice'} onClick={() => setTab('voice')}><Icon name="mic" />Voice Billing</button>
          <button type="button" className="cart-tab" aria-pressed={tab === 'cart'} onClick={() => setTab('cart')}><Icon name="cart" />Cart{cart.length > 0 && ` (${cart.length})`}</button>
        </div>

        {editing && (
          <div className="editing">
            <button type="button" className="back" onClick={onLeaveEdit}><Icon name="back" />Back</button>
            <p><strong>Editing bill {editing.label}</strong>Back keeps the bill as it was.</p>
          </div>
        )}
        {message && (
          <div className={`message ${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
            <p>{message.text}</p>
            {message.undo && <button type="button" onClick={message.undo}>Undo</button>}
            <button type="button" aria-label="Dismiss message" onClick={onDismiss}><Icon name="close" /></button>
          </div>
        )}

        {tab === 'cart' ? (
          <div className="scroll">
            {checkList}
            {cartBody}
            {cart.length > 0 && <button type="button" className="quiet" onClick={onClear}>Clear cart</button>}
          </div>
        ) : (
          <div className="scroll">
            {!settings.assistant ? (
              <p className="empty">Voice billing is off. Turn on Voice Assistant below to speak your items.</p>
            ) : !supported ? (
              <p className="empty" role="alert">This browser cannot recognise speech. Open the page in Google Chrome, or add products by hand.</p>
            ) : (
              <div className="voice" data-phase={speaker.speaking ? 'speaking' : phase} data-compact={checks.length > 0}>
                <div className="feather" ref={waveRef} data-live={engine !== 'chrome'}>
                  <div aria-hidden="true">{BARBS.map((reach, i) => <i key={i} style={{ '--i': i, '--reach': reach }} />)}</div>
                  <button type="button" className="mic" data-held={held} aria-label={active ? 'Stop listening' : 'Start listening'} {...micButton}>
                    <Icon name={active && !held ? 'stop' : 'mic'} />
                  </button>
                </div>
                <p className="state" role="status">{title}</p>
                <div className="words" aria-live="polite">
                  {interim ? <p className="said">{interim}</p>
                    : latest && (active || phase === 'done' || phase === 'matching' || phase === 'confirm') ? (
                      <>
                        <p className="said" lang={settings.lang}>“{latest.text}”</p>
                        {phase !== 'matching' && latest.results.filter((r) => r.type !== 'check' || !checks.length).map((r, i) => <p key={i} className={`result ${r.type}`}>{r.unit && <img src={`/products/${findProduct(r.name).image}.webp`} alt="" />}{resultText(r)}</p>)}
                        {phase !== 'matching' && latest.ignored.length > 0 && <p className="result">Not added: {latest.ignored.join(', ')}</p>}
                      </>
                    ) : <p className="said" lang={settings.lang}>Say “{EXAMPLES[lang]}”</p>}
                </div>
                {active && silent && <p className="silent" role="status">No speech heard. Check that the right microphone is chosen and is not muted.{micName && ` Now using: ${micName}.`}</p>}
              </div>
            )}
            {checkList}
            {items.length > 0 && (
              <button type="button" className="summary" onClick={() => setTab('cart')}>
                <span className="summary-title">In the cart<b>{items.length > 3 ? `See all ${items.length}` : 'Edit'}</b></span>
                {/* keyed by quantity, so a line that just changed lights up again */}
                {items.slice(-3).reverse().map((l) => <span key={`${l.name} ${l.quantity}`}>{l.name}<i>{amount(l.quantity, l.unit, l.name)}</i><b>{money(l.amount)}</b></span>)}
              </button>
            )}
            <details className="quick" open={quickOpen} onToggle={(e) => setQuickOpen(e.currentTarget.open)}>
              <summary><Icon name="gear" />Settings<Icon name="down" /></summary>
              <Toggle icon="mic" label="Voice Assistant" on={settings.assistant} onChange={(assistant) => onSettings({ assistant })} />
              <label><Icon name="globe" />Language
                <select value={settings.lang} onChange={(e) => onSettings({ lang: e.target.value })}>{LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
              </label>
              <Toggle icon="speaker" label="Voice Response" on={settings.voiceResponse && speaker.canSpeak} disabled={!speaker.canSpeak} onChange={(voiceResponse) => onSettings({ voiceResponse })} />
              {engine === 'chrome' && settings.engine !== 'chrome' && <p>{settings.engine === 'vosk' && lang === 'ta' ? 'Vosk has no Tamil, so Chrome is used.' : 'Using Chrome recognition.'}</p>}
              <a href="#settings">All settings</a>
            </details>
          </div>
        )}
      </div>

      <div className="total">
        {sums.gst > 0 && (
          <dl>
            <div><dt>Subtotal</dt><dd>{money(sums.subtotal)}</dd></div>
            <div><dt>GST {settings.gstRate}%{settings.gstIncluded && ' (included)'}</dt><dd>{money(sums.gst)}</dd></div>
          </dl>
        )}
        <p><span>Total Amount</span><output><Rolling text={money(sums.total)} /></output></p>
        {checks.length > 0 && <p className="hold">{checks.length === 1 ? '1 item' : `${checks.length} items`} to confirm before billing</p>}
        <button type="button" className="primary" data-ready={cart.length > 0 && !checks.length} onClick={onEndBill}><Icon name="bill" />{editing ? 'Update Bill' : 'End Bill'}</button>
      </div>
    </aside>
  )
}
