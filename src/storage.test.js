import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

let stored = {}
globalThis.localStorage = { getItem: (key) => stored[key] ?? null, setItem: (key, value) => { stored[key] = value } }
const { DEFAULT_SETTINGS, loadBills, loadCart, loadSettings, saveBill, storeCart } = await import('./storage.js')
const put = (key, value) => { stored[`voice-entry:${key}`] = typeof value === 'string' ? value : JSON.stringify(value) }
beforeEach(() => { stored = {} })

test('a damaged cart opens empty, and good lines in it are kept', () => {
  for (const bad of ['not json', '[]', '7', '{}', '{"cart":[]}', '{"cart":{},"checks":5}', '{"cart":[null,{}],"checks":[null,{"id":1}],"editing":{"number":1}}']) {
    put('cart', bad)
    assert.deepEqual([loadCart().cart, loadCart().checks, loadCart().editing], [[], [], null], bad)
  }
  put('cart', { cart: [null, { name: 'Milk', quantity: 2 }], checks: null })
  assert.deepEqual(loadCart().cart, [{ name: 'Milk', quantity: 2 }])
})

test('a good cart comes back as it was', () => {
  const check = { id: 4, action: 'add', product_name: 'Jaggery', quantity: 2, unit: 'kg', warnings: [], suggestions: [], heard: '', part: null }
  const state = { cart: [{ name: 'Milk', quantity: 1.5 }], checks: [check], nextId: 9, editing: { number: 3, label: 'B-0003', parked: { cart: [{ name: 'Rice', quantity: 1 }], checks: [] } } }
  storeCart(state)
  const { cart, checks, nextId, editing } = loadCart()
  assert.deepEqual({ cart, checks, nextId, editing }, state)
})

test('damaged settings fall back one by one', () => {
  put('settings', { lang: null, theme: 'pink', gstRate: '5', shopName: 'My Shop', gstIncluded: false })
  assert.deepEqual(loadSettings(), { ...DEFAULT_SETTINGS, shopName: 'My Shop', gstIncluded: false })
})

test('a damaged bill is not shown, not lost, and does not upset the numbering', () => {
  const bill = { items: [], shop: {}, total: 5 }
  put('bills', [null, { number: 'x' }, { ...bill, number: 7, label: 'B-0007', time: 1 }])
  assert.deepEqual(loadBills().map((b) => b.number), [7])
  assert.equal(saveBill(bill, DEFAULT_SETTINGS).label, 'B-0008')
  assert.deepEqual(loadBills().map((b) => b.number), [8, 7])
  assert.equal(JSON.parse(stored['voice-entry:bills']).length, 4)
})
