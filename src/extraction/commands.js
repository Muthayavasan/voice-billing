import { tokenize } from './tokenize.js'

const NOT = "(?<!\\b(?:don't|dont|not|never)\\s+)"
const TOTAL = /(?:\b(?:what is|what's|tell me|show(?: me)?|give me)\s+)?(?:\b(?:the|my)\s+)*\btotal\b(?:\s+(?:bill|amount|price))*|\bhow much(?: is it| is the bill| in total)?\s*[?.!]*$/gi
const BILL = new RegExp(`${NOT}\\b(?:generate|make|create|print|end|finish|close|complete)\\s+(?:(?:the|a|my|this)\\s+)?bill\\b`, 'gi')
const VERBS = new RegExp(`${NOT}\\b(?=(?:add|remove|delete|change|set|update)\\b)`, 'i')

// Tamil and Hindi put the verb last, so the whole phrase takes one meaning.
const INDIC = /[\u0900-\u097f\u0b80-\u0bff]/
const INDIC_NOT = /வேண்டாம்|मत|नहीं/
const INDIC_TOTAL = /மொத்த|எவ்வளவு|டோட்டல்|कुल|कितना|कितने|टोटल|\btotal\b/i
const INDIC_BILL = /(?:பில்|बिल|\bbill\b).*(?:போடு|போட|முடி|கொடு|generate|बना|दो|दे|कर)/i
const INDIC_REMOVE = /\S*(?:நீக்க|நீக்கு|எடுத்துடு|हटा|निकाल)\S*(?:\s+(?:दो|दें|दीजिए))?|\b(?:remove|delete)\b/gi
const INDIC_CHANGE = /\S*(?:மாத்த|மாத்து|மாற்ற|மாற்று|बदल)\S*(?:\s+(?:दो|दें|दीजिए))?|\bchange\b/gi

const clean = (text) =>
  text.replace(/\b(?:to|from|in|on)\s+(?:the\s+|my\s+)?(?:bill|cart|list)\b/gi, ' ')
    .replace(/\bquantity(?:\s+of)?\b|அளவை?|मात्रा/gi, ' ')
    .trim()

function indic(text) {
  if (INDIC_NOT.test(text)) return [{ type: 'add', text }] // reported as not added
  if (INDIC_BILL.test(text)) return [{ type: 'bill' }]
  if (INDIC_TOTAL.test(text)) return [{ type: 'total' }]
  for (const [type, words] of [['remove', INDIC_REMOVE], ['change', INDIC_CHANGE]]) {
    if (text.search(words) >= 0) return [{ type, text: clean(text.replace(words, ' ')) }]
  }
  // A closing "दो" means "give", not "two", once a quantity or price has been said.
  const rest = text.replace(/\s+(?:दे\s+)?दो\s*[।.!]*$/, '')
  const counted = tokenize(rest).some((clause) => clause.tokens.some((token) => token.type === 'number' || token.type === 'rupees'))
  return [{ type: 'add', text: clean(counted ? rest : text) }]
}

/** Spoken text -> [{ type: 'add' | 'remove' | 'change' | 'total' | 'bill', text? }] in spoken order. */
export function parseCommands(spoken) {
  const text = spoken.normalize('NFC').replace(/’/g, "'")
  if (INDIC.test(text)) return indic(text)
  const commands = []
  for (const piece of text.replace(BILL, '|bill|').replace(TOTAL, '|total|').split('|')) {
    if (piece === 'bill' || piece === 'total') {
      commands.push({ type: piece })
      continue
    }
    for (const part of piece.split(VERBS)) {
      const [, verb, rest] = /^\s*(?:(add|remove|delete|change|set|update)\b)?(.*)$/is.exec(part)
      const type = !verb || /add/i.test(verb) ? 'add' : /remove|delete/i.test(verb) ? 'remove' : 'change'
      const words = clean(rest)
      if (/[\p{L}\d]/u.test(words)) commands.push({ type, text: words })
      // "two kg rice, remove": the verb came last
      else if (type === 'remove' && commands.at(-1)?.type === 'add') commands.at(-1).type = 'remove'
    }
  }
  return commands
}
