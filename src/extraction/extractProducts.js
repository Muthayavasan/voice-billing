import { defaultUnit, matchProduct } from '../catalogue/matchProduct.js'
import { findListed, findProduct, packsOf } from '../catalogue/products.js'
import { tokenize } from './tokenize.js'

/**
 * Speech text -> product entries. This module knows nothing about microphones or React;
 * an AI extractor can replace extractProducts() by returning the same shape.
 *
 * A "part" is what was literally said: { name, quantity|null, unit, rupees|null, warnings }.
 * An "entry" is a part matched to the catalogue, see toEntry().
 */

const NO_QUANTITY_MATCH = 0.8 // speech without a quantity must look this much like a product
const blank = () => ({ name: '', quantity: null, unit: '', rupees: null, warnings: [] })

/** Pair quantities with names, reading "2 kg rice" (quantityFirst) or "rice 2 kg". */
function pair(tokens, quantityFirst) {
  const parts = []
  let part = blank()
  const warn = (field, text) => part.warnings.push({ field, text })
  const next = () => {
    parts.push(part)
    part = blank()
  }
  for (const token of tokens) {
    if (token.type === 'number') {
      if (quantityFirst && part.name) next()
      if (part.quantity !== null) warn('quantity', 'More than one quantity was heard. Check the number.')
      else part.quantity = token.value
      if (token.unsure) warn('quantity', 'The number was not clear. Check it.')
    } else if (token.type === 'unit') {
      if (part.unit && part.unit !== token.value) warn('unit', 'More than one unit was heard. Check the unit.')
      else part.unit = token.value
    } else if (token.type === 'rupees') {
      if (token.total && part.quantity > 1) continue // "5 packets for 60 rupees" is not the price of one
      if (part.rupees !== null) next()
      part.rupees = token.value
    } else {
      if (!quantityFirst && (part.quantity !== null || (part.name && part.rupees !== null))) next()
      part.name = part.name ? `${part.name} ${token.value}` : token.value
    }
  }
  next()
  return parts
}

const fit = (parts) =>
  parts.reduce((sum, p) => sum + (p.name && (p.quantity !== null || p.rupees !== null) ? matchProduct(p.name).score : 0), 0)

function parseClause(tokens) {
  if (!tokens.length) return []
  const quantityFirst = pair(tokens, true)
  const nameFirst = pair(tokens, false)
  const startsWithName = tokens[0].type === 'word'
  const lead = fit(quantityFirst) - fit(nameFirst)
  if (Math.abs(lead) > 0.01) return lead > 0 ? quantityFirst : nameFirst
  if (!startsWithName) return quantityFirst
  if (nameFirst.length > 1) {
    // "rice 2 kg sugar": the quantity could belong to either product.
    for (const p of nameFirst) {
      if (p.quantity !== null) {
        p.warnings.push({ field: 'quantity', text: 'This quantity may belong to the next product. Check it.' })
      }
    }
  }
  return nameFirst
}

/** Join two halves of one entry split by a pause or comma: "rice" + "2 kg". */
function join(a, b) {
  const overlap = (a.name && b.name) || (a.unit && b.unit) || (a.quantity !== null && b.quantity !== null) || (a.rupees != null && b.rupees != null)
  if (overlap) return null
  return {
    name: a.name || b.name,
    quantity: a.quantity ?? b.quantity,
    unit: a.unit || b.unit,
    rupees: a.rupees ?? b.rupees,
    warnings: [...a.warnings, ...b.warnings],
  }
}

const titleCase = (text) => text.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase())

function toEntry(part) {
  const { product, score, suggestions } = matchProduct(part.name)
  const warnings = [...part.warnings]
  // Every price the shop has for what was said; the spoken price then picks one.
  const poured = (name) => findListed(name).unit === 'litres' && (part.unit === 'litres' || part.unit === 'ml') // "one litre milk" says it all
  let packs = (product ? [product.name] : suggestions).flatMap((name) => (poured(name) ? [name] : packsOf(name)))
  const priced = packs.some((name) => findProduct(name).family)
  let pack = null
  if (priced && part.rupees != null) {
    const same = packs.filter((name) => findProduct(name).price === part.rupees)
    if (same.length === 1 && score >= NO_QUANTITY_MATCH) pack = same[0]
    if (same.length) packs = same
    else warnings.push({ field: 'price', text: `Nothing at ₹${part.rupees}. These are the prices available.` })
  }
  if (part.name && !product && !pack) {
    warnings.unshift({
      field: 'product_name',
      text: suggestions.length ? 'Not sure which product this is.' : 'This product is not in the catalogue. Check the name.',
    })
  }
  return {
    product_name: pack ?? product?.name ?? titleCase(part.name),
    quantity: part.quantity,
    unit: part.unit || (product && part.quantity !== null ? defaultUnit(product.name) : ''),
    warnings,
    suggestions: pack || (product && !priced) ? [] : packs,
    heard: product && score < 1 ? part.name : '',
    part,
  }
}

/**
 * @param {string} text one finalized speech segment
 * @param {object} [pending] `part` of the previous entry, so a pause mid-entry can be completed
 * @returns {{ entries: object[], ignored: string[], completesPending: boolean }}
 *   When completesPending is true, entries[0] replaces the previous entry.
 */
export function extractProducts(text, pending = null) {
  const parts = pending ? [pending] : []
  const ignored = []
  for (const clause of tokenize(text)) {
    if (clause.negated) {
      ignored.push(clause.text)
      continue
    }
    for (const part of parseClause(clause.tokens)) {
      const joined = parts.length ? join(parts.at(-1), part) : null
      if (joined) parts[parts.length - 1] = joined
      else if (part.quantity === null && matchProduct(part.name).score < NO_QUANTITY_MATCH) {
        if (part.name) ignored.push(part.name)
      } else parts.push(part)
    }
  }
  const completesPending = Boolean(pending) && parts[0] !== pending
  const fresh = pending && !completesPending ? parts.slice(1) : parts
  return { entries: fresh.map(toEntry), ignored, completesPending }
}
