import { toSoldQuantity } from './billing.js'
import { findListed, findProduct, nameNow, packsOf } from './catalogue/products.js'
import { parseCommands } from './extraction/commands.js'
import { extractProducts } from './extraction/extractProducts.js'
import { tokenize } from './extraction/tokenize.js'

const LOG_LENGTH = 4

/**
 * cart: [{ name, quantity }] one line per product, quantity in the product's own unit.
 * checks: spoken entries that are not certain. They never reach the cart until the shopkeeper settles them.
 * reply: what the last phrase did, for the screen and the voice response.
 * editing: the saved bill being changed, { number, label, parked }. `parked` is the cart that was open before.
 */
export const emptyState = { cart: [], checks: [], log: [], reply: null, editing: null, nextId: 1 }

const tidy = (quantity) => Math.round(quantity * 1000) / 1000

function setQuantity(cart, name, quantity) {
  const value = tidy(quantity)
  if (!(value > 0)) return cart.filter((line) => line.name !== name)
  return cart.some((line) => line.name === name)
    ? cart.map((line) => (line.name === name ? { name, quantity: value } : line))
    : [...cart, { name, quantity: value }]
}

/** "A 40 rupee Coke" is one Coke: a pack whose price is known needs no quantity. */
export function complete(entry) {
  const product = findProduct(entry.product_name)
  if (product?.litres) { // "two 30 rupees milk" is one litre
    if (entry.unit === 'litres' || entry.unit === 'ml') return { ...entry, product_name: product.family }
    const count = toSoldQuantity(product, 1, entry.unit || product.unit)
    return count ? { ...entry, product_name: product.family, quantity: tidy((entry.quantity ?? 1) * count * product.litres), unit: 'litres' } : entry
  }
  if (entry.action !== 'add' || !product?.family) return entry
  return { ...entry, quantity: entry.quantity ?? 1, unit: entry.unit || product.unit }
}

/** What still has to be settled before this entry can touch the cart. */
export function issues({ action, product_name, quantity, unit, warnings }) {
  const product = findProduct(product_name)
  const found = [...warnings]
  if (!product && !warnings.some((w) => w.field === 'product_name')) found.push({ field: 'product_name', text: 'Choose the product.' })
  if (action === 'remove' && quantity === null) return found
  if (!(quantity > 0)) found.push({ field: 'quantity', text: 'How much?' })
  if (!unit) {
    if (action === 'add') found.push({ field: 'unit', text: 'Choose the unit.' })
  } else if (product && quantity > 0 && toSoldQuantity(product, quantity, unit) === null) {
    found.push({ field: 'unit', text: `${product.name} is sold in ${product.unit}. Check the amount.` })
  }
  return found
}

/** "Which one?" also asks how many when everything offered is sold by the piece. */
export const asksCount = ({ action, unit, suggestions }) =>
  action === 'add' && suggestions.length > 0 && suggestions.map(findProduct).every((p) => p.unit !== 'kg' && p.unit !== 'litres' && (!unit || toSoldQuantity(p, 1, unit) === 1))

/** Apply a certain entry to the cart. Returns [cart, result]. */
function apply(cart, { action, product_name: name, quantity, unit }) {
  const product = findProduct(name)
  const current = cart.find((line) => line.name === name)?.quantity ?? 0
  const said = quantity === null ? current : toSoldQuantity(product, quantity, unit || product.unit)
  const result = { name, unit: product.unit, quantity: said }
  if (action === 'add') return [setQuantity(cart, name, current + said), { type: 'added', ...result }]
  if (!current) return [cart, { type: 'absent', name }]
  if (action === 'change') return [setQuantity(cart, name, said), { type: 'changed', ...result }]
  return [setQuantity(cart, name, current - said), { type: 'removed', ...result, quantity: Math.min(said, current) }]
}

/** "Which biscuits?" answered by voice: "Good Day", "20 rupees", or just "twenty". Null when it is something else. */
function answer(check, text) {
  const [clause, ...more] = tokenize(text)
  const tokens = clause && !more.length && !clause.negated ? clause.tokens : []
  const nameless = !tokens.some((token) => token.type === 'word')
  const rupees = nameless && (tokens.find((token) => token.type === 'rupees') ?? (tokens.length === 1 && tokens[0].type === 'number' ? tokens[0] : null))
  let { product_name, quantity } = check
  let left, part
  if (rupees) {
    left = check.suggestions.filter((name) => findProduct(name).price === rupees.value)
    quantity ??= tokens.find((token) => token.type === 'number' && token !== rupees)?.value ?? null // "50 rupees, two bottles"
    part = { rupees: rupees.value, quantity }
  } else {
    const { entries } = extractProducts(text)
    if (entries.length !== 1 || entries[0].quantity !== null) return null
    const said = [entries[0].product_name, ...entries[0].suggestions]
    left = check.suggestions.filter((name) => said.includes(name))
    part = { name: entries[0].part.name }
    product_name = entries[0].product_name
  }
  if (!left.length) return null
  const warnings = check.warnings.filter((w) => w.field !== 'product_name' && w.field !== 'price')
  return left.length === 1
    ? { ...check, quantity, product_name: left[0], suggestions: [], warnings, part: null }
    : { ...check, quantity, product_name, suggestions: left, warnings, part: check.part && { ...check.part, ...part } }
}

/** "Remove biscuits" is clear when only one kind of biscuit is in the cart. */
function narrow(entry, cart) {
  if (entry.action === 'add') return entry
  if (findProduct(entry.product_name)) return { ...entry, suggestions: [] } // "remove milk" needs no price
  const inCart = entry.suggestions.filter((name) => cart.some((line) => line.name === name))
  if (inCart.length > 1) return { ...entry, suggestions: inCart }
  if (!inCart.length) return entry
  return { ...entry, product_name: inCart[0], suggestions: [], warnings: entry.warnings.filter((w) => w.field !== 'product_name') }
}

function hear(state, text) {
  let { cart, checks, nextId } = state
  const results = []
  const ignored = []
  const settle = (raw, id) => {
    const entry = complete(narrow(raw, cart))
    if (entry.action !== 'add' && findListed(entry.product_name)?.prices && !entry.suggestions.some((name) => cart.some((line) => line.name === name))) {
      results.push({ type: 'absent', name: entry.product_name })
    } else if (issues(entry).length) {
      checks = [...checks, { ...entry, id: id ?? nextId++ }]
      results.push({ type: 'check', name: entry.product_name, suggestions: entry.suggestions, howMany: asksCount(entry) && entry.quantity === null })
    } else {
      const [next, result] = apply(cart, entry)
      cart = next
      results.push(result)
    }
  }

  parseCommands(text).forEach((command, i) => {
    if (!command.text) return results.push({ type: command.type })
    const last = i === 0 && command.type === 'add' ? checks.at(-1) : null

    const answered = last?.suggestions.length ? answer(last, command.text) : null
    if (answered) {
      checks = checks.slice(0, -1)
      return settle(answered, last.id)
    }

    // A pause in the middle of an entry: "rice" ... "two kg"
    const pending = last?.action === 'add' && last.part && (!last.product_name || !(last.quantity > 0) || !last.unit) ? last.part : null
    const { entries, ignored: skipped, completesPending } = extractProducts(command.text, pending)
    if (completesPending) checks = checks.slice(0, -1)
    ignored.push(...skipped)
    for (const entry of entries) settle({ ...entry, action: command.type })
  })

  const id = nextId++
  return { ...state, cart, checks, nextId, reply: { id, results }, log: [...state.log, { id, text, results, ignored }].slice(-LOG_LENGTH) }
}

export function cartReducer(state, action) {
  switch (action.type) {
    case 'heard':
      return hear(state, action.text)
    case 'set':
      return { ...state, cart: setQuantity(state.cart, action.name, action.quantity) }
    case 'reprice': { // the same product at another of its prices: { from, to }
      const moved = state.cart.find((line) => line.name === action.from)
      const there = state.cart.find((line) => line.name === action.to)
      if (!moved || action.from === action.to) return state
      const merged = { name: action.to, quantity: moved.quantity + (there?.quantity ?? 0) }
      return { ...state, cart: state.cart.filter((line) => line !== there).map((line) => (line === moved ? merged : line)) }
    }
    case 'confirm': { // the shopkeeper settled a check: { id, product_name, quantity, unit }
      const check = state.checks.find((c) => c.id === action.id)
      const entry = complete({ ...check, ...action.values, warnings: [], suggestions: [], part: null })
      const checks = state.checks.filter((c) => c.id !== action.id)
      if (issues(entry).length) return { ...state, checks: state.checks.map((c) => (c.id === action.id ? entry : c)) }
      const [cart, result] = apply(state.cart, entry)
      return { ...state, cart, checks, nextId: state.nextId + 1, reply: { id: state.nextId, results: [result] } }
    }
    case 'count': // how many, set while the price is still being asked, so an answer by voice keeps it
      return { ...state, checks: state.checks.map((c) => (c.id === action.id ? { ...c, quantity: action.quantity } : c)) }
    case 'dismiss':
      return { ...state, checks: state.checks.filter((c) => c.id !== action.id) }
    case 'clear':
      return { ...emptyState, editing: state.editing, nextId: state.nextId }
    case 'edit': { // put a saved bill back in the cart
      const { number, label, items } = action.bill
      const { cart, checks } = state
      return {
        ...emptyState,
        cart: items.map((item) => ({ name: nameNow(item.name), quantity: item.quantity })).filter((line) => findProduct(line.name)),
        editing: { number, label, parked: state.editing?.parked ?? { cart, checks } },
        nextId: state.nextId,
      }
    }
    case 'leave': // the bill is made, or its editing is given up: go on with the cart that was open before
      return { ...emptyState, ...state.editing?.parked, nextId: state.nextId }
    case 'restore':
      return { ...state, ...action.snapshot }
    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}

/** Rows typed or spoken in the previous version of the app, as checks to settle. */
export const checksFromDraft = (rows) =>
  rows.filter((row) => row.product_name).map((row, i) => ({
    id: i + 1, action: 'add', heard: '', part: null, product_name: row.product_name, quantity: row.quantity, unit: row.unit, warnings: [], suggestions: findProduct(row.product_name) ? [] : [...new Set([row.product_name, ...(row.suggestions ?? [])].flatMap(packsOf))].filter(findProduct),
  }))

