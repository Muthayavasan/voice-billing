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

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const CHOICES = { theme: ['light', 'dark'], lang: ['en-IN', 'ta-IN', 'hi-IN', 'en-US'], engine: ['chrome', 'vosk', 'sarvam'] }

/** Damaged values fall back to the default, so they cannot keep the app from opening. */
export function loadSettings() {
  const saved = { ...DEFAULT_SETTINGS, ...read(SETTINGS) }
  for (const [key, usual] of Object.entries(DEFAULT_SETTINGS)) {
    if (typeof saved[key] !== typeof usual || (CHOICES[key] && !CHOICES[key].includes(saved[key]))) saved[key] = usual
  }
  // The shop was renamed; browsers that stored the old default follow. A name typed in Settings is kept.
  return saved.shopName === 'Sri Venkatesa Stores' ? { ...saved, shopName: DEFAULT_SETTINGS.shopName } : saved
}
export const storeSettings = (settings) => write(SETTINGS, settings)

export function loadCart() {
  const saved = read(CART)
  if (!isObject(saved)) {
    const checks = checksFromDraft(list(OLD_DRAFT))
    return { ...emptyState, checks, nextId: checks.length + 1 }
  }
  const editing = isObject(saved.editing) && isObject(saved.editing.parked) && saved.editing
  const { cart, checks } = current(saved)
  const nextId = Math.max(1, Number(saved.nextId) || 1, ...checks.map((check) => check.id + 1))
  return { ...emptyState, cart, checks, nextId, editing: editing ? { ...editing, parked: { ...editing.parked, ...current(editing.parked) } } : null }
}
const isLine = (line) => typeof line?.name === 'string' && line.quantity > 0
const isCheck = (check) => Number.isInteger(check?.id) && typeof check.product_name === 'string' && Array.isArray(check.suggestions) && Array.isArray(check.warnings)
const only = (value, isGood) => (Array.isArray(value) ? value.filter(isGood) : [])
/** Since a cart was stored, a product may have left the catalogue or been split by price. Damaged entries are left out. */
const current = ({ cart, checks }) => ({
  cart: only(cart, isLine).map((line) => ({ ...line, name: nameNow(line.name) })).filter((line) => findProduct(line.name)),
  checks: only(checks, isCheck).map((check) => ({ ...check, suggestions: check.suggestions.flatMap(packsOf).filter(findProduct) })),
})
export const storeCart = ({ cart, checks, editing, nextId }) => write(CART, { cart, checks, editing, nextId })

const isBill = (bill) => Number.isInteger(bill?.number) && Number.isFinite(bill.time) && Array.isArray(bill.items) && isObject(bill.shop)
/** Bills that can be shown. A damaged one is left out here but stays stored. */
export const loadBills = () => list(BILLS).filter(isBill)
export const loadOldLists = () => list(OLD_LISTS)

/** Saves a new bill, or replaces bill number `editing`. Throws when the browser cannot store it. */
export function saveBill(bill, { billPrefix, firstBill }, editing) {
  const stored = list(BILLS) // re-read, so a bill made in another tab is kept
  const bills = stored.filter(isBill)
  const old = bills.find((b) => b.number === editing)
  if (old) {
    const saved = { ...bill, number: old.number, label: old.label, time: old.time, edited: Date.now() }
    localStorage.setItem(BILLS, JSON.stringify(stored.map((b) => (b === old ? saved : b))))
    return saved
  }
  const number = Math.max(firstBill, ...bills.map((b) => b.number + 1))
  const saved = { ...bill, number, label: `${billPrefix}${String(number).padStart(4, '0')}`, time: Date.now() }
  localStorage.setItem(BILLS, JSON.stringify([saved, ...stored]))
  return saved
}
