import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractProducts } from './extractProducts.js'

const read = (text) =>
  extractProducts(text).entries.map((e) => [e.product_name, e.quantity, e.unit, e.warnings.length ? 'check' : 'ok'])
const clean = (text, ...expected) =>
  test(text, () => assert.deepEqual(read(text), expected.map((e) => [...e, 'ok'])))

// Inputs from the specification
clean('Two kg Aashirvaad atta, five packets of Maggi and three litres sunflower oil.',
  ['Aashirvaad Atta', 2, 'kg'], ['Maggi', 5, 'packets'], ['Sunflower Oil', 3, 'litres'])
clean('Two kg rice and five packets Maggi.', ['Rice', 2, 'kg'], ['Maggi', 5, 'packets'])
clean('One litre milk, three soaps and two toothpaste.',
  ['Milk', 1, 'litres'], ['Soap', 3, 'pieces'], ['Toothpaste', 2, 'pieces'])
clean('Five hundred grams sugar and two kg onion.', ['Sugar', 500, 'grams'], ['Onion', 2, 'kg'])
clean('Give me four bottles of water.', ['Water', 4, 'bottles'])
clean('Three packets of Aashirvaad atta.', ['Aashirvaad Atta', 3, 'packets'])
clean('2 kg rice 5 packet Maggi 3 litre sunflower oil 500 gram sugar 2 soaps',
  ['Rice', 2, 'kg'], ['Maggi', 5, 'packets'], ['Sunflower Oil', 3, 'litres'], ['Sugar', 500, 'grams'], ['Soap', 2, 'pieces'])

// Word order, numbers and spelling
clean('rice 2 kg Maggi 5 packets', ['Rice', 2, 'kg'], ['Maggi', 5, 'packets'])
clean('Rice, 2 kg. Maggi, 5 packets.', ['Rice', 2, 'kg'], ['Maggi', 5, 'packets'])
clean('four water bottles and 3 milk packets', ['Water', 4, 'bottles'], ['Milk', 3, 'packets'])
clean('two and a half kg sugar and half a litre milk', ['Sugar', 2.5, 'kg'], ['Milk', 0.5, 'litres'])
clean('one point five litres milk, 1 1/2 kg onions', ['Milk', 1.5, 'litres'], ['Onion', 1.5, 'kg'])
clean('one hundred and fifty grams tea, twenty five eggs', ['Tea Powder', 150, 'grams'], ['Eggs', 25, 'pieces'])
clean('2kg potatoes, 750ml coke, a dozen eggs', ['Potato', 2, 'kg'], ['Coca-Cola', 750, 'ml'], ['Eggs', 1, 'dozen'])
clean('five packets magee', ['Maggi', 5, 'packets'])
clean('2 kg ashirwaad atta', ['Aashirvaad Atta', 2, 'kg'])
clean('hello friend 2 kg rice', ['Rice', 2, 'kg'])
clean('Maggi 5 packets for 60 rupees, wait one minute', ['Maggi', 5, 'packets'])

// Tamil
clean('இரண்டு கிலோ அரிசி மற்றும் ஐந்து பாக்கெட் மேகி', ['Rice', 2, 'kg'], ['Maggi', 5, 'packets'])
clean('அரிசி இரண்டு கிலோ சர்க்கரை ஐநூறு கிராம்', ['Rice', 2, 'kg'], ['Sugar', 500, 'grams'])
clean('எனக்கு ஒரு லிட்டர் பால் வேண்டும்', ['Milk', 1, 'litres'])

// Uncertain speech is flagged or left out, never guessed
test('unrelated talk adds nothing', () => {
  const r = extractProducts('hello how are you today, the weather is nice')
  assert.deepEqual(r.entries, [])
  assert.ok(r.ignored.length)
})
test('negated request adds nothing', () => assert.deepEqual(read("don't add two kg rice"), []))
test('unknown product is flagged and keeps the spoken name', () =>
  assert.deepEqual(read('two kg jaggery'), [['Jaggery', 2, 'kg', 'check']]))
test('a near miss offers suggestions instead of choosing', () => {
  const [e] = extractProducts('two litres sunflower').entries
  assert.equal(e.product_name, 'Sunflower')
  assert.ok(e.suggestions.includes('Sunflower Oil'))
})
test('missing quantity stays empty', () => assert.equal(extractProducts('rice').entries[0].quantity, null))
test('missing unit of a loose product stays empty', () => assert.equal(extractProducts('two rice').entries[0].unit, ''))
test('misheard number, two quantities and unclear order are flagged', () => {
  assert.deepEqual(read('to kg rice'), [['Rice', 2, 'kg', 'check']])
  assert.equal(read('two packets 500 grams sugar')[0][3], 'check')
  assert.equal(read('rice 2 kg sugar')[0][3], 'check')
})

test('an entry split by a pause is completed by the next segment', () => {
  const first = extractProducts('one litre milk two kg')
  assert.equal(first.entries.length, 2)
  const second = extractProducts('rice and three soaps', first.entries[1].part)
  assert.equal(second.completesPending, true)
  assert.deepEqual(second.entries.map((e) => [e.product_name, e.quantity, e.unit]), [['Rice', 2, 'kg'], ['Soap', 3, 'pieces']])
})
test('a complete previous entry is left alone', () => {
  const [rice] = extractProducts('two kg rice').entries
  const r = extractProducts('two kg rice', rice.part)
  assert.equal(r.completesPending, false)
  assert.equal(r.entries.length, 1)
})
