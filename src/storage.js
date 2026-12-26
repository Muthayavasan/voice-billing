import { checksFromDraft, emptyState } from './cart.js'
import { findProduct, nameNow, packsOf } from './catalogue/products.js'

const CART = 'voice-entry:cart'
const BILLS = 'voice-entry:bills'
const SETTINGS = 'voice-entry:settings'
// Written by the previous version of the app. Only read, so nothing saved there is lost.
const OLD_DRAFT = 'voice-entry:draft'
const OLD_LISTS = 'voice-entry:saved'

export const DEFAULT_SETTINGS = {
  theme: 'light',
  shopName: 'Krishna Ji Store',
  owner: 'Muthu',
  address: '',
  phone: '',
  gstin: '',
  gstRate: 0,
  gstIncluded: true,
  billPrefix: 'B-',
  firstBill: 1,
  receiptNote: 'Thank you. Come again!',
  assistant: true,
  voiceResponse: true,
  lang: 'en-IN',
  engine: 'sarvam',
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
const list = (key) => {
  const value = read(key)
  return Array.isArray(value) ? value : []
}
/** For state that is also on screen: failing to store it only matters after a refresh. */
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* storage is blocked or full */ }
}

export function loadSettings() {
  const saved = { ...DEFAULT_SETTINGS, ...read(SETTINGS) }
  // The shop was renamed; browsers that stored the old default follow. A name typed in Settings is kept.
  return saved.shopName === 'Sri Venkatesa Stores' ? { ...saved, shopName: DEFAULT_SETTINGS.shopName } : saved
}
export const storeSettings = (settings) => write(SETTINGS, settings)

export function loadCart() {
  const saved = read(CART)
  if (!saved) {
    const checks = checksFromDraft(list(OLD_DRAFT))
    return { ...emptyState, checks, nextId: checks.length + 1 }
  }
  const { editing } = saved
  return { ...emptyState, ...saved, ...current(saved), editing: editing ? { ...editing, parked: { ...editing.parked, ...current(editing.parked) } } : null }
}
/** Since a cart was stored, a product may have left the catalogue or been split by price. */
const current = ({ cart, checks }) => ({
  cart: cart.map((line) => ({ ...line, name: nameNow(line.name) })).filter((line) => findProduct(line.name)),
  checks: checks.map((check) => ({ ...check, suggestions: check.suggestions.flatMap(packsOf).filter(findProduct) })),
})
export const storeCart = ({ cart, checks, editing, nextId }) => write(CART, { cart, checks, editing, nextId })

export const loadBills = () => list(BILLS)
export const loadOldLists = () => list(OLD_LISTS)

/** Saves a new bill, or replaces bill number `editing`. Throws when the browser cannot store it. */
export function saveBill(bill, { billPrefix, firstBill }, editing) {
  const bills = loadBills() // re-read, so a bill made in another tab is kept
  const old = bills.find((b) => b.number === editing)
  if (old) {
    const saved = { ...bill, number: old.number, label: old.label, time: old.time, edited: Date.now() }
    localStorage.setItem(BILLS, JSON.stringify(bills.map((b) => (b === old ? saved : b))))
    return saved
  }
  const number = Math.max(firstBill, ...bills.map((b) => b.number + 1))
  const saved = { ...bill, number, label: `${billPrefix}${String(number).padStart(4, '0')}`, time: Date.now() }
  localStorage.setItem(BILLS, JSON.stringify([saved, ...bills]))
  return saved
}
