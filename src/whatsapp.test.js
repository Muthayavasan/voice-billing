import assert from 'node:assert/strict'
import test from 'node:test'
import { billText, whatsappLink } from './whatsapp.js'

test('numbers as people type them', () => {
  for (const typed of ['9876543210', '98765 43210', '09876543210', '+91 98765-43210', '919876543210']) assert.equal(whatsappLink(typed, 'a'), 'https://wa.me/919876543210?text=a', typed)
  assert.equal(whatsappLink('+971 50 123 4567', 'a'), 'https://wa.me/971501234567?text=a')
  assert.equal(whatsappLink(' ', '₹1 & 2'), 'https://wa.me/?text=%E2%82%B91%20%26%202')
  for (const typed of ['98765', '1234567890123456', '+91 12345', 'nine', '1234567']) assert.equal(whatsappLink(typed, 'a'), null, typed)
})

test('the message carries every line and the total', () => {
  const bill = { shop: { shopName: 'Shop', address: '', receiptNote: 'Thanks', gstRate: 5, gstIncluded: false }, label: 'B-0001', time: 0, subtotal: 125, gst: 6.25, total: 131.25,
    items: [{ name: 'Coca-Cola ₹40', quantity: 2, unit: 'bottles', amount: 80 }, { name: 'Apple', quantity: 0.25, unit: 'kg', amount: 45 }] }
  const text = billText(bill)
  assert.match(text, /^\*Shop\*\nBill B-0001, .+\n\nCoca-Cola ₹40, × 2: ₹80\.00\nApple, 250 g: ₹45\.00\n\nSubtotal: ₹125\.00\nGST 5%: ₹6\.25\n\*Total: ₹131\.25\*\n\nThanks$/)
})
