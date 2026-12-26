import { findProduct } from './catalogue/products.js'

const COUNTED = ['packets', 'pieces', 'bottles']

/** Units a product can be billed in. */
export const unitsFor = ({ unit }) =>
  unit === 'kg' ? ['kg', 'grams'] : unit === 'litres' ? ['litres', 'ml'] : [unit, 'dozen']

/** Spoken amount -> amount in the unit the price is for, or null when they do not fit ("two packets of rice"). */
export function toSoldQuantity(product, quantity, unit) {
  if (!(quantity > 0)) return null
  if (COUNTED.includes(product.unit)) {
    const count = unit === 'dozen' ? quantity * 12 : COUNTED.includes(unit) ? quantity : null
    return Number.isInteger(count) ? count : null
  }
  if (unit === product.unit) return quantity
  const small = product.unit === 'kg' ? 'grams' : 'ml'
  return unit === small ? quantity / 1000 : null
}

const SINGULAR = { packets: 'packet', pieces: 'piece', bottles: 'bottle', litres: 'litre' }
export const oneOf = (unit) => SINGULAR[unit] ?? unit
export function amount(quantity, unit) {
  if (quantity < 1 && unit === 'kg') return `${Math.round(quantity * 1000)} g`
  if (quantity < 1 && unit === 'litres') return `${Math.round(quantity * 1000)} ml`
  return `${quantity} ${quantity === 1 ? oneOf(unit) : unit}`
}

/** On a bill the price tells packs apart, so they are only counted. */
export const soldAs = ({ quantity, unit }) => (unit === 'kg' || unit === 'litres' ? amount(quantity, unit) : `× ${quantity}`)

/** Sold by weight: the price depends on what the scale shows. */
export const isWeighed = ({ unit }) => unit === 'kg'
export const stepOf = (product) => product.step ?? (isWeighed(product) ? 0.25 : 1)

export const round = (rupees) => Math.round((rupees + Number.EPSILON) * 100) / 100
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const inrWhole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
export const money = (rupees) => inr.format(rupees)
export const price = (rupees) => (Number.isInteger(rupees) ? inrWhole : inr).format(rupees)

export const lines = (cart) =>
  cart.map(({ name, quantity }) => {
    const { unit, price: unitPrice } = findProduct(name)
    return { name, quantity, unit, price: unitPrice, amount: round(unitPrice * quantity) }
  })

// shortcut: one GST rate for the whole bill, add a rate per product when the shop sells across GST slabs.
export function totals(items, { gstRate, gstIncluded }) {
  const subtotal = round(items.reduce((sum, item) => sum + item.amount, 0))
  const gst = round(gstIncluded ? subtotal - subtotal / (1 + gstRate / 100) : (subtotal * gstRate) / 100)
  return { subtotal, gst, total: gstIncluded ? subtotal : round(subtotal + gst) }
}
