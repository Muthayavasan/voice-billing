import { money, soldAs } from './billing.js'

const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

export function billText({ shop, label, time: made, items, subtotal, discount, gst, total }) {
  const heading = [
    `*${shop.shopName}*`,
    shop.address,
    shop.phone && `Phone: ${shop.phone}`,
    shop.gstin && `GSTIN: ${shop.gstin}`,
    `Bill ${label}, ${time.format(made)}`,
  ]
  const sold = items.map((item) => `${item.name}, ${soldAs(item)}: ${money(item.amount)}`)
  const sums = [
    (discount > 0 || gst > 0) && `Subtotal: ${money(subtotal)}`,
    discount > 0 && `Offer: −${money(discount)}`,
    gst > 0 && `GST ${shop.gstRate}%${shop.gstIncluded ? ' (included)' : ''}: ${money(gst)}`,
    `*Total: ${money(total)}*`,
  ]
  return [heading, sold, sums, [shop.receiptNote]].map((part) => part.filter(Boolean).join('\n')).filter(Boolean).join('\n\n')
}

/** Link that opens WhatsApp with the text typed in. No number: WhatsApp asks for the chat. Null when the number cannot be right. */
export function whatsappLink(typed, text) {
  let number = typed.replace(/[\s().-]/g, '')
  if (/^0?[6-9]\d{9}$/.test(number)) number = `91${number.slice(-10)}` // an Indian mobile number
  else number = number.replace(/^(\+|00)/, '')
  if (number && !/^(91[6-9]\d{9}|(?!91)[1-9]\d{9,14})$/.test(number)) return null
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}
