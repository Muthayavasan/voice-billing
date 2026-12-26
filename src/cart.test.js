import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lines, totals, toSoldQuantity } from './billing.js'
import { cartReducer, emptyState } from './cart.js'
import { CATALOGUE, findProduct, packsOf } from './catalogue/products.js'

const say = (...phrases) => phrases.reduce((state, text) => cartReducer(state, { type: 'heard', text }), emptyState)
const cart = (state) => Object.fromEntries(state.cart.map((l) => [l.name, l.quantity]))
const types = (state) => state.reply.results.map((r) => r.type)
const holds = (name, phrases, expected) => test(name, () => {
  const state = say(...phrases)
  assert.deepEqual(cart(state), expected)
  assert.equal(state.checks.length, 0)
})

holds('adds, and merges a product said twice', ['Add one litre of milk', 'add 500 ml milk'], { Milk: 1.5 })
holds('adds three Coca-Cola bottles', ['Add three 40 rupees Coca-Cola bottles.'], { 'Coca-Cola ₹40': 3 })
holds('removes part of a line', ['add three packets of 20 rupees chips', 'Remove one packet of chips.'], { 'Lays Chips ₹20': 2 })
holds('removes a whole line', ['add three packets of 20 rupees chips and one litre milk', 'remove chips'], { Milk: 1 })
holds('verb said last', ['add two packets 15 rupees Maggi', 'one packet Maggi, remove'], { 'Maggi ₹15': 1 })
holds('changes a quantity', ['add one litre milk', 'Change milk quantity to two.'], { Milk: 2 })
holds('several commands in one breath', ['add two kg rice and three eggs then remove one egg and add 1 litre milk'], { Rice: 2, Eggs: 2, Milk: 1 })
holds('"from the bill" is not a product', ['add two 15 rupees maggi to the bill', 'remove one maggi from the bill'], { 'Maggi ₹15': 1 })
holds('a dozen eggs', ['a dozen eggs'], { Eggs: 12 })
holds('negated commands do nothing', ['add two eggs', "don't add two kg rice", "don't remove eggs"], { Eggs: 2 })
holds('Tamil', ['இரண்டு கிலோ அரிசி மற்றும் ஐந்து பாக்கெட் 15 ரூபாய் மேகி', 'மேகி இரண்டு பாக்கெட் நீக்கு'], { Rice: 2, 'Maggi ₹15': 3 })
holds('Hindi', ['दो किलो चावल और पांच पैकेट 15 रुपये वाली मैगी दो', 'मैगी हटा दो', 'आधा लीटर दूध'], { Rice: 2, Milk: 0.5 })

test('similar products are asked about, never added', () => {
  const state = say('Add two packets of biscuits')
  assert.deepEqual(state.cart, [])
  assert.deepEqual(state.checks[0].suggestions, ['Parle-G Biscuits ₹5', 'Parle-G Biscuits ₹10', 'Parle-G Biscuits ₹20', 'Good Day Biscuits ₹10', 'Good Day Biscuits ₹20', 'Good Day Biscuits ₹30'])
  assert.deepEqual(cart(cartReducer(state, { type: 'heard', text: 'Good Day 30 rupees' })), { 'Good Day Biscuits ₹30': 2 })
  const picked = cartReducer(state, { type: 'confirm', id: state.checks[0].id, values: { product_name: 'Parle-G Biscuits ₹5' } })
  assert.deepEqual([cart(picked), picked.checks], [{ 'Parle-G Biscuits ₹5': 2 }, []])
})
test('"remove biscuits" needs no question when one kind is in the cart', () =>
  assert.deepEqual(cart(say('two 20 rupees good day', 'remove biscuits')), {}))
test('unknown products, missing units and wrong units wait for a check', () => {
  for (const text of ['two kg jaggery', 'two rice', 'two packets of rice', 'half a packet of 15 rupees maggi', 'to kg rice']) {
    const state = say(text)
    assert.deepEqual([state.cart.length, state.checks.length], [0, 1], text)
  }
})
test('a pause in the middle of an entry', () => assert.deepEqual(cart(say('add rice', 'two kg')), { Rice: 2 }))
test('total and bill are commands, not products', () => {
  for (const [text, expected] of [
    ['What is the total amount?', ['total']], ['how much', ['total']], ['Generate the bill.', ['bill']],
    ['add two eggs and generate the bill', ['added', 'bill']], ["don't generate the bill", []],
    ['மொத்தம் எவ்வளவு', ['total']], ['பில் போடு', ['bill']], ['कुल कितना हुआ', ['total']], ['बिल बना दो', ['bill']],
  ]) assert.deepEqual(types(say(text)), expected, text)
})
test('removing something that is not there says so', () => assert.deepEqual(types(say('remove milk')), ['absent']))
holds('weighed fruit', ['add 500 grams apple and one and a half kg pomegranates', 'add 235 grams apples', 'அரை கிலோ மாதுளை', 'आधा किलो सेब'], { Apple: 1.235, Pomegranate: 2 })
holds('grapes in grams', ['250 grams grapes', 'திராட்சை 250 கிராம்', 'सौ ग्राम अंगूर'], { Grapes: 0.6 })
test('a weight sets the price, to the paisa', () => assert.equal(lines([{ name: 'Apple', quantity: 1.235 }])[0].amount, 222.3))
test('unit conversion', () => {
  assert.equal(toSoldQuantity(findProduct('Rice'), 250, 'grams'), 0.25)
  assert.equal(toSoldQuantity(findProduct('Milk'), 1, 'kg'), null)
})
test('totals with GST on top, and GST inside the price', () => {
  const items = lines([{ name: 'Milk', quantity: 1.5 }, { name: 'Maggi ₹15', quantity: 2 }]) // 90 + 30
  assert.deepEqual(totals(items, { gstRate: 5, gstIncluded: false }), { subtotal: 120, gst: 6, total: 126 })
  assert.deepEqual(totals(items, { gstRate: 5, gstIncluded: true }), { subtotal: 120, gst: 5.71, total: 120 })
})

const COKES = ['Coca-Cola ₹40', 'Coca-Cola ₹50', 'Coca-Cola ₹60']
for (const text of ['add a 40 rupees coke', '₹40 coke', 'coke 40 rs', 'Coke, 40 rupees', 'forty rupees coke', '40 ரூபாய் கோக்', '40 रुपये वाली कोक दो', '40 वाला कोक'])
  holds(`a spoken price adds that pack: ${text}`, [text], { 'Coca-Cola ₹40': 1 })
holds('packs at different prices are separate lines', ['two 40 rupees coke and one 60 rupees coke', '20 rupees lays 10 rupees good day', 'remove one 40 rupees coke'],
  { 'Coca-Cola ₹40': 1, 'Coca-Cola ₹60': 1, 'Lays Chips ₹20': 1, 'Good Day Biscuits ₹10': 1 })
test('no price, or one the shop does not have, shows every price', () => {
  for (const text of ['add coke', 'two bottles of coke', 'add 45 rupees coke', 'add cold drink']) {
    const state = say(text)
    assert.deepEqual([state.cart, state.checks[0].suggestions], [[], COKES], text)
  }
})
test('the price question is answered by voice; a bare number is a price, not a count', () => {
  for (const said of ['50 rupees', 'fifty', 'the 50 rupees one', 'coke 50 rupees']) assert.deepEqual(cart(say('add two coke', said)), { 'Coca-Cola ₹50': 2 }, said)
  assert.deepEqual(cart(say('add coke', 'fifty')), { 'Coca-Cola ₹50': 1 })
  assert.deepEqual(cart(say('add coke', 'two bottles', 'fifty')), { 'Coca-Cola ₹50': 2 })
  assert.deepEqual(cart(say('add coke', '50 rupees two bottles')), { 'Coca-Cola ₹50': 2 })
  const kind = say('two packets of biscuits', 'Good Day')
  assert.deepEqual([kind.checks.length, kind.checks[0].suggestions.length], [1, 3])
  assert.deepEqual(cart(cartReducer(kind, { type: 'heard', text: 'ten' })), { 'Good Day Biscuits ₹10': 2 })
})
test('a shared price narrows the choice', () =>
  assert.deepEqual(say('20 rupees biscuits').checks[0].suggestions, ['Parle-G Biscuits ₹20', 'Good Day Biscuits ₹20']))
test('changing the price of a cart line keeps the quantity, and merges into a line already at that price', () => {
  const state = say('two 40 rupees coke and one egg and one 60 rupees coke')
  const at50 = cartReducer(state, { type: 'reprice', from: 'Coca-Cola ₹40', to: 'Coca-Cola ₹50' })
  assert.deepEqual(at50.cart.map((l) => [l.name, l.quantity]), [['Coca-Cola ₹50', 2], ['Eggs', 1], ['Coca-Cola ₹60', 1]])
  assert.deepEqual(cart(cartReducer(at50, { type: 'reprice', from: 'Coca-Cola ₹50', to: 'Coca-Cola ₹60' })), { 'Coca-Cola ₹60': 3, Eggs: 1 })
  assert.equal(cartReducer(state, { type: 'reprice', from: 'Coca-Cola ₹40', to: 'Coca-Cola ₹40' }), state)
})
test('one tap on a price is enough', () => {
  const state = say('add coke')
  assert.deepEqual(cart(cartReducer(state, { type: 'confirm', id: state.checks[0].id, values: { product_name: 'Coca-Cola ₹60' } })), { 'Coca-Cola ₹60': 1 })
})
test('removing asks only about the prices in the cart', () => {
  const both = ['one 40 rupees coke and one 60 rupees coke', 'remove coke']
  assert.deepEqual(say(...both).checks[0].suggestions, ['Coca-Cola ₹40', 'Coca-Cola ₹60'])
  assert.deepEqual(types(say('remove coke')), ['absent'])
  assert.deepEqual(cart(say('one 50 rupees coke', 'remove 45 rupees coke')), { 'Coca-Cola ₹50': 1 })
})
test('"5 packets for 60 rupees" may be a total, so it asks', () => assert.equal(say('5 packets maggi for 60 rupees').checks[0].suggestions.length, 3))
test('a rupee amount never becomes a weight', () => assert.equal(say('50 rupees tomato').cart.length, 0))
test('every default price is one of the prices', () => {
  for (const row of CATALOGUE) if (row.prices) assert.ok(row.prices.includes(row.price), row.name)
})

for (const [text, litres] of [['30 rupees milk', 0.5], ['two 30 rupees milk', 1], ['two packets of 60 rupees milk', 2], ['one litre milk', 1], ['750 ml milk', 0.75], ['one litre 60 rupees milk', 1], ['30 ரூபாய் பால்', 0.5]])
  holds(`milk by price or by litre: ${text}`, [text], { Milk: litres })
test('milk without a price or an amount shows its prices', () => {
  const MILK = ['Milk ₹30', 'Milk ₹60', 'Milk ₹120']
  for (const text of ['add milk', 'two packets of milk', '45 rupees milk']) assert.deepEqual([say(text).cart, say(text).checks[0].suggestions], [[], MILK], text)
  for (const [said, litres] of [['sixty', 1], ['30 rupees', 0.5], ['two litres', 2]]) assert.deepEqual(cart(say('add milk', said)), { Milk: litres }, said)
  const state = say('two packets of milk')
  assert.deepEqual(cart(cartReducer(state, { type: 'confirm', id: state.checks[0].id, values: { product_name: 'Milk ₹30', quantity: 2, unit: 'packets' } })), { Milk: 1 })
})
test('removing milk by name or by price', () => {
  assert.deepEqual(cart(say('two litres milk', 'remove 60 rupees milk')), { Milk: 1 })
  assert.deepEqual(cart(say('two litres milk', 'remove milk')), {})
})
test('every price of every packed product bills exactly that price', () => {
  for (const row of CATALOGUE.filter((r) => r.unit !== 'kg')) for (const name of packsOf(row.name)) {
    const { price } = findProduct(name)
    const state = say(`${price} rupees ${row.name}`)
    const sold = state.cart.length ? state : say(`one ${row.name}`) // eggs have one price, so none is listened for
    assert.equal(totals(lines(sold.cart), { gstRate: 0, gstIncluded: true }).total, price, name)
  }
})
holds('the G of Parle-G is not grams', ['two packets of 10 rupees Parle-G', 'one 5 rupees parle g biscuits'], { 'Parle-G Biscuits ₹10': 2, 'Parle-G Biscuits ₹5': 1 })

test('editing a bill sets the open cart aside and gives it back', () => {
  const open = say('one litre milk', 'add coke')
  const bill = { number: 7, label: 'B-0007', items: [{ name: 'Coca-Cola', quantity: 2 }, { name: 'Apple', quantity: 0.5 }, { name: 'No longer sold', quantity: 1 }] }
  const editing = cartReducer(open, { type: 'edit', bill })
  assert.deepEqual([cart(editing), editing.checks, editing.editing.label], [{ 'Coca-Cola ₹40': 2, Apple: 0.5 }, [], 'B-0007'])
  const cleared = cartReducer(editing, { type: 'clear' })
  assert.equal(cleared.editing.number, 7)
  const another = cartReducer(cleared, { type: 'edit', bill: { ...bill, number: 8 } })
  const back = cartReducer(another, { type: 'leave' })
  assert.deepEqual([cart(back), back.checks, back.editing], [{ Milk: 1 }, open.checks, null])
  assert.deepEqual(cartReducer(say('one litre milk'), { type: 'leave' }).cart, [])
})

test('how many can be set while the price is asked, and a spoken price keeps it', () => {
  const asked = say('add coke')
  assert.equal(asked.reply.results[0].howMany, true)
  const three = cartReducer(asked, { type: 'count', id: asked.checks[0].id, quantity: 3 })
  assert.deepEqual(cart(cartReducer(three, { type: 'heard', text: 'fifty' })), { 'Coca-Cola ₹50': 3 })
  assert.equal(say('add two coke').reply.results[0].howMany, false)
  assert.equal(say('add a dozen biscuits').reply.results[0].howMany, false)
})
