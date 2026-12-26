import { CATALOGUE } from '../catalogue/products.js'
import { FRACTIONS, MULTIPLIERS, NUMBER_WORDS, RUPEES } from '../extraction/vocabulary.js'

// The verbs, units and small words of commands.js and vocabulary.js, in full: Vosk hears nothing outside this list.
const SPOKEN = {
  en: `add remove delete change set update quantity what is the total amount how much generate make bill of and more please
    kilo kilos kilogram kilograms gram grams liter liters litre litres milliliters packet packets piece pieces bottle bottles dozen g`,
  hi: `जोड़ो डालो हटाओ हटा निकालो निकाल बदलो बदल मात्रा कुल कितना टोटल बिल बनाओ बना दो दे और चाहिए का की के को
    किलो ग्राम लीटर मिली पैकेट पीस बोतल दर्जन`,
}
const SCRIPT = { en: /^[a-z]+$/, hi: /^[\u0900-\u097f]+$/ }

/** Every word Vosk should listen for: the products and how people order them. */
export function voskWords(language) {
  const lang = language.slice(0, 2)
  const names = CATALOGUE.flatMap(({ name, aliases }) => [name, ...aliases])
  const all = [SPOKEN[lang], ...names, ...NUMBER_WORDS.keys(), ...MULTIPLIERS.keys(), ...FRACTIONS.keys(), ...RUPEES]
  // Easily heard in place of another word ("peanut" for paneer), and each has another way to say it.
  const confusing = new Set(['maggi', 'maggy', 'magi', 'magee', 'fourty', 'couple', 'peanut', 'ji'])
  return [...new Set(all.join(' ').normalize('NFC').toLowerCase().split(/[\s-]+/))].filter((word) => SCRIPT[lang].test(word) && !confusing.has(word))
}
