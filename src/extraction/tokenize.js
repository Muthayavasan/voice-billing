import {
  FILLERS, FRACTIONS, HOMOPHONES, MULTIPLIERS, NEGATIONS, NOT_PRODUCTS, NUMBER_WORDS, RUPEES, SEPARATORS, toUnit,
} from './vocabulary.js'

const AMOUNT = '\\d+(?:\\.\\d+)?'

function split(text) {
  return (
    text.normalize('NFC').toLowerCase().replace(/’/g, "'")
      .replace(/(\d),(?=\d{3}\b)/g, '$1')
      .replace(/\bparle[\s-]*g\b/g, 'parleg') // not grams
      .replace(/½/g, ' 1/2 ').replace(/¼/g, ' 1/4 ').replace(/¾/g, ' 3/4 ')
      .replace(/\bk\.\s?g\b\.?|\bk g\b/g, 'kg').replace(/\bm\.\s?l\b\.?|\bm l\b/g, 'ml')
      .replace(new RegExp(`(${AMOUNT})\\s*rs\\b\\.?`, 'g'), ' $1 rupees ')
      .replace(new RegExp(`(?:₹|\\brs\\b\\.?)\\s*(${AMOUNT})`, 'g'), ' $1 rupees ')
      // "2kg" -> "2 kg", but leave names such as "7up" whole
      .replace(/(\d)([\p{L}\p{M}]+)/gu, (all, digit, word) => (toUnit(word) ? `${digit} ${word}` : all))
      .match(/\d+\/\d+|\d+[\p{L}\p{M}][\p{L}\p{M}\d]*|\d+(?:\.\d+)?|[\p{L}\p{M}'][\p{L}\p{M}\d']*|[,.;!?।]/gu) ?? []
  )
}

const fraction = (word) => {
  if (FRACTIONS.has(word)) return FRACTIONS.get(word)
  const parts = /^(\d+)\/(\d+)$/.exec(word ?? '')
  return parts && Number(parts[2]) ? parts[1] / parts[2] : undefined
}

/** Read one number starting at words[i]. Returns { value, next } or null. */
function readNumber(words, i) {
  if (fraction(words[i]) !== undefined) {
    const next = i + 1
    return { value: fraction(words[i]), next: words[next] === 'a' && toUnit(words[next + 1]) ? next + 1 : next }
  }

  let value = null
  if (/^\d+(\.\d+)?$/.test(words[i])) value = Number(words[i++])
  const digits = value !== null

  for (; i < words.length; i++) {
    const word = words[i]
    if (MULTIPLIERS.has(word)) {
      const by = MULTIPLIERS.get(word)
      if (value !== null && (value === 0 || value >= by)) break
      value = (value ?? 1) * by
      continue
    }
    // "one hundred and fifty"
    const joiner = word === 'and' && value >= 100 && NUMBER_WORDS.has(words[i + 1])
    const n = NUMBER_WORDS.get(joiner ? words[i + 1] : word)
    if (n === undefined || (digits && value < 100)) break
    const fits =
      value === null ||
      (value > 0 && (n < 10 ? value % 10 === 0 && value % 100 !== 10 : n < 100 ? value % 100 === 0 : value % 1000 === 0))
    if (!fits) break
    value = (value ?? 0) + n
    if (joiner) i++
  }
  if (value === null) return null

  if (words[i] === 'point') {
    let decimals = ''
    let j = i + 1
    while (NUMBER_WORDS.get(words[j]) < 10 || /^\d$/.test(words[j] ?? '')) {
      decimals += NUMBER_WORDS.get(words[j]) ?? words[j]
      j++
    }
    if (decimals) return { value: Number(`${value}.${decimals}`), next: j }
  }
  // "2 1/2", "two and a half"
  if (/^\d+\/\d+$/.test(words[i] ?? '') && fraction(words[i]) < 1) return { value: value + fraction(words[i]), next: i + 1 }
  if (words[i] === 'and') {
    const j = words[i + 1] === 'a' ? i + 2 : i + 1
    if (fraction(words[j]) !== undefined) return { value: value + fraction(words[j]), next: j + 1 }
  }
  if (value === 3 && /^quarters?$/.test(words[i] ?? '')) return { value: 0.75, next: i + 1 }
  return { value, next: i }
}

/**
 * Split speech into clauses of typed tokens:
 * { type: 'number', value, unsure? } | { type: 'rupees', value, total } | { type: 'unit', value } | { type: 'word', value }
 */
export function tokenize(text) {
  const words = split(text)
  const clauses = []
  let clause = { tokens: [], text: [], negated: false }
  const endClause = () => {
    if (clause.text.length) clauses.push(clause)
    clause = { tokens: [], text: [], negated: false }
  }

  for (let i = 0; i < words.length; ) {
    const word = words[i]
    const start = i
    const beforeUnit = toUnit(words[i + 1] ?? '')
    const number =
      word === 'a' || word === 'an'
        ? beforeUnit ? { value: 1, next: i + 1 } : readNumber(words, i + 1)
        : HOMOPHONES.has(word) && beforeUnit
          ? { value: HOMOPHONES.get(word), next: i + 1, unsure: true }
          : readNumber(words, i)

    if (number) {
      i = number.next
      if (RUPEES.has(words[i])) {
        while (RUPEES.has(words[i])) i++ // "40 रुपये वाला"
        clause.tokens.push({ type: 'rupees', value: number.value, total: words[start - 1] === 'for' })
      } else if (NOT_PRODUCTS.has(words[i])) i++
      else clause.tokens.push({ type: 'number', value: number.value, unsure: number.unsure })
    } else {
      i++
      if (SEPARATORS.has(word)) {
        endClause()
        continue
      }
      if (NEGATIONS.has(word)) clause.negated = true
      else if (toUnit(word)) clause.tokens.push({ type: 'unit', value: toUnit(word) })
      else if (!FILLERS.has(word) && !RUPEES.has(word)) clause.tokens.push({ type: 'word', value: word })
    }
    clause.text.push(...words.slice(start, i))
  }
  endClause()
  return clauses.map((c) => ({ ...c, text: c.text.join(' ') }))
}
