import assert from 'node:assert/strict'
import test from 'node:test'
import { voskWords } from './voskWords.js'

test('Vosk listens for the products and the way they are ordered, in one script', () => {
  const english = voskWords('en-IN')
  for (const word of ['rice', 'coke', 'maggie', 'g', 'two', 'hundred', 'half', 'rupees', 'kilo', 'remove', 'bill']) assert.ok(english.includes(word), word)
  assert.ok(english.every((word) => /^[a-z]+$/.test(word)))
  assert.equal(new Set(english).size, english.length)
  const hindi = voskWords('hi-IN')
  for (const word of ['चावल', 'दो', 'सौ', 'आधा', 'रुपये', 'किलो', 'हटाओ', 'बिल']) assert.ok(hindi.includes(word), word)
})
