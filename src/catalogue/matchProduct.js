import { CATALOGUE, findListed } from './products.js'

const ACCEPT = 0.85 // at or above: use the catalogue name
const SUGGEST = 0.6 // at or above: offer it as a suggestion
const CLEAR_LEAD = 0.05 // a fuzzy winner must beat the runner-up by this much

const singular = (word) =>
  word.length > 4 && word.endsWith('oes') ? word.slice(0, -2)
  : word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1)
  : word

const words = (text) =>
  text.normalize('NFC').toLowerCase().replace(/['’]/g, '')
    .split(/[^\p{L}\p{M}\d]+/u).filter(Boolean).map(singular)

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

const similarity = (a, b) => 1 - editDistance(a, b) / Math.max(a.length, b.length, 1)

function score(spoken, target) {
  const whole = similarity(spoken.join(''), target.join(''))
  // Word overlap catches missing or extra words: "sunflower" for "Sunflower Oil".
  const shared = spoken.reduce((sum, word) => {
    const best = Math.max(...target.map((t) => similarity(word, t)))
    return sum + (best >= 0.7 ? best : 0)
  }, 0)
  return Math.max(whole, Math.min(1, (2 * shared) / (spoken.length + target.length)))
}

const INDEX = CATALOGUE.map((product) => ({
  product,
  names: [product.name, ...product.aliases].map(words),
}))

/** @returns {{ product: object|null, score: number, suggestions: string[] }} product is null when unsure */
export function matchProduct(name) {
  const spoken = words(name)
  if (!spoken.length) return { product: null, score: 0, suggestions: [] }
  const ranked = INDEX
    .map(({ product, names }) => ({ product, score: Math.max(...names.map((n) => score(spoken, n))) }))
    .filter((m) => m.score >= SUGGEST)
    .sort((a, b) => b.score - a.score)
  const [best, second] = ranked
  if (!best) return { product: null, score: 0, suggestions: [] }
  // Two products can share an alias ("biscuits"), so even an exact match needs to be the only one.
  const sure = (best.score === 1 && second?.score !== 1) || (best.score >= ACCEPT && best.score - (second?.score ?? 0) >= CLEAR_LEAD)
  return {
    product: sure ? best.product : null,
    score: best.score,
    suggestions: sure ? [] : ranked.slice(0, 3).map((m) => m.product.name),
  }
}

/** Unit to assume when none was spoken; empty when it has to be asked. */
export const defaultUnit = (name) => {
  const unit = findListed(name)?.unit ?? ''
  return unit === 'kg' || unit === 'litres' ? '' : unit
}
