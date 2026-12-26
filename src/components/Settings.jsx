import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

export const LANGUAGES = [['en-IN', 'English'], ['ta-IN', 'தமிழ் (Tamil)'], ['hi-IN', 'हिन्दी (Hindi)'], ['en-US', 'English (US)']]

export function Toggle({ icon, label, on, disabled, onChange }) {
  return (
    <label className="toggle">
      {icon && <Icon name={icon} />}{label}
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

const PERMISSION = {
  granted: 'Allowed',
  denied: 'Blocked. Allow it from the icon beside the web address.',
  prompt: 'Chrome will ask when you first press the microphone.',
}

function useMicPermission() {
  const [state, setState] = useState(null)
  useEffect(() => {
    let status
    const update = () => setState(status.state)
    navigator.permissions?.query({ name: 'microphone' }).then((result) => {
      status = result
      update()
      status.addEventListener('change', update)
    }).catch(() => {}) // not every browser can report this
    return () => status?.removeEventListener('change', update)
  }, [])
  return PERMISSION[state] ?? 'This browser does not report it.'
}

export default function Settings({ settings, onChange, can, canSpeak }) {
  const permission = useMicPermission()
  const text = (name, label, props) => (
    <label>{label}<input type="text" value={settings[name]} onChange={(e) => onChange({ [name]: e.target.value })} {...props} /></label>
  )
  const number = (name, label, min, max) => (
    <label>{label}
      <input type="number" min={min} max={max} value={settings[name]} onChange={(e) => onChange({ [name]: Math.min(max, Math.max(min, Number(e.target.value) || min)) })} />
    </label>
  )
  return (
    <div className="settings">
      <h1>Settings</h1>
      <p>Changes are saved in this browser as you make them.</p>

      <section>
        <h2>Voice Assistant</h2>
        <Toggle label="Voice Assistant" on={settings.assistant} onChange={(assistant) => onChange({ assistant })} />
        <Toggle label="Voice Response" on={settings.voiceResponse && canSpeak} disabled={!canSpeak} onChange={(voiceResponse) => onChange({ voiceResponse })} />
        {!canSpeak && <p>This device has no voice for the chosen language, so replies are shown on screen only.</p>}
        <label>Language
          <select value={settings.lang} onChange={(e) => onChange({ lang: e.target.value })}>{LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
        </label>
        <label>Speech recognition
          <select value={can[settings.engine] ? settings.engine : 'chrome'} onChange={(e) => onChange({ engine: e.target.value })}>
            <option value="chrome">Chrome (free, needs internet)</option>
            <option value="vosk" disabled={!can.vosk}>Vosk (free, works offline){settings.lang === 'ta-IN' && ': no Tamil'}</option>
            <option value="sarvam" disabled={!can.sarvam}>Sarvam (paid)</option>
          </select>
        </label>
        <dl><dt>Microphone</dt><dd>{permission}</dd></dl>
      </section>

      <section>
        <h2>Shop details</h2>
        {text('shopName', 'Shop name')}
        {text('owner', 'Your name')}
        {text('address', 'Address')}
        {text('phone', 'Phone', { type: 'tel' })}
      </section>

      <section>
        <h2>Billing</h2>
        <dl><dt>Currency</dt><dd>Indian rupee (₹)</dd></dl>
        {number('gstRate', 'GST rate (%)', 0, 40)}
        <label>Prices
          <select value={settings.gstIncluded ? 'in' : 'out'} onChange={(e) => onChange({ gstIncluded: e.target.value === 'in' })}>
            <option value="in">Include GST</option>
            <option value="out">Add GST on top</option>
          </select>
        </label>
        {text('gstin', 'GSTIN')}
        {text('billPrefix', 'Bill number starts with')}
        {number('firstBill', 'First bill number', 1, 999999)}
        {text('receiptNote', 'Message on the receipt')}
        <p>One GST rate applies to the whole bill.</p>
      </section>
      <p className="credits"><a href="/credits.html" target="_blank" rel="noreferrer">Photo credits</a></p>
    </div>
  )
}
