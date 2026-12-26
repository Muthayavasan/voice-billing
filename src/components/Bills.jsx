import { useEffect, useRef, useState } from 'react'
import { money, soldAs } from '../billing.js'
import { billText, whatsappLink } from '../whatsapp.js'
import Icon from './Icon.jsx'
import SavedLists from './SavedLists.jsx'

const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

/** The number is used for this one message and is not saved. */
function WhatsApp({ bill }) {
  const [number, setNumber] = useState('')
  const [wrong, setWrong] = useState(false)
  const send = (event) => {
    event.preventDefault()
    const link = whatsappLink(number, billText(bill))
    setWrong(!link)
    if (link) window.open(link, '_blank', 'noopener')
    else event.currentTarget.querySelector('input').focus()
  }
  return (
    <form className="whatsapp" noValidate onSubmit={send}>
      <label htmlFor="whatsapp-number">Send on WhatsApp</label>
      <input id="whatsapp-number" type="tel" autoComplete="off" placeholder="Customer's number" value={number} aria-invalid={wrong || undefined} aria-describedby="whatsapp-hint" onChange={(e) => { setNumber(e.target.value); setWrong(false) }} />
      <button type="submit"><Icon name="chat" />Send</button>
      <p id="whatsapp-hint" role={wrong ? 'alert' : undefined}>{wrong ? 'Check the number: a mobile number has 10 digits.' : 'Leave it empty to choose the chat in WhatsApp.'}</p>
    </form>
  )
}

/** A finished bill, exactly as it was made: later price or shop changes do not alter it. */
export function Receipt({ bill, onClose, onEdit }) {
  const dialog = useRef(null)
  useEffect(() => {
    if (bill) dialog.current.showModal()
  }, [bill])
  if (!bill) return null
  const { shop } = bill
  return (
    <dialog ref={dialog} className="receipt" aria-labelledby="receipt-title" onClose={onClose}>
      <button type="button" className="back" onClick={() => dialog.current.close()}><Icon name="back" />Back</button>
      <header>
        <h2 id="receipt-title">{shop.shopName}</h2>
        {shop.address && <p>{shop.address}</p>}
        {shop.phone && <p>Phone: {shop.phone}</p>}
        {shop.gstin && <p>GSTIN: {shop.gstin}</p>}
      </header>
      <p className="bill-id"><span>Bill {bill.label}{bill.edited && ' (edited)'}</span><time>{time.format(bill.time)}</time></p>
      <table>
        <thead><tr><th scope="col">Item</th><th scope="col">Price</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          {bill.items.map((item) => <tr key={item.name}><td>{item.name}<span>{soldAs(item)}</span></td><td>{money(item.price)}</td><td>{money(item.amount)}</td></tr>)}
        </tbody>
      </table>
      <dl>
        <div><dt>Subtotal</dt><dd>{money(bill.subtotal)}</dd></div>
        {/* Only on bills made while the app had offers. */}
        {bill.discount > 0 && <div><dt>Offer</dt><dd>−{money(bill.discount)}</dd></div>}
        {bill.gst > 0 && <div><dt>GST {shop.gstRate}%{shop.gstIncluded && ' (included)'}</dt><dd>{money(bill.gst)}</dd></div>}
        <div className="grand"><dt>Total</dt><dd>{money(bill.total)}</dd></div>
      </dl>
      {shop.receiptNote && <p className="thanks">{shop.receiptNote}</p>}
      <WhatsApp bill={bill} />
      <div className="receipt-actions">
        <button type="button" onClick={() => window.print()}>Print</button>
        <button type="button" onClick={() => { dialog.current.close(); onEdit(bill) }}>Edit</button>
        <button type="button" className="primary" autoFocus onClick={() => dialog.current.close()}>Done</button>
      </div>
    </dialog>
  )
}

export default function Bills({ bills, oldLists, onOpen }) {
  return (
    <>
      <h1>My Bills</h1>
      {bills.length ? (
        <ul className="bills">
          {bills.map((bill) => (
            <li key={bill.number}>
              <button type="button" onClick={() => onOpen(bill)}>
                <strong>{bill.label}{bill.edited && ' (edited)'}</strong>
                <span>{time.format(bill.time)}</span>
                <span>{bill.items.length} {bill.items.length === 1 ? 'item' : 'items'}</span>
                <b>{money(bill.total)}</b>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="empty">No bills yet. Finished bills appear here. <a href="#home">Start a bill</a></p>}
      <SavedLists lists={oldLists} />
    </>
  )
}
