// aliases: other spoken names, brand shorthand, common mis-hearings and Tamil names.
// price: SAMPLE prices in rupees for one `unit`. Replace them with the shop's own before billing customers.
// prices: every price a packed product is stocked at. Leave it out when there is only one; `price` must be one of them.
//   Products sold by the litre need no list: 500 ml, 1 and 2 litres are offered at their price (250 ml, 500 ml and 1 litre
//   when the step is 0.25).
//   Said without its price, such a product is asked about and all its prices are shown.
// unit: how it is sold. Products sold by the kg get a weighing card, everything else is counted.
//    For kg and litres a missing spoken unit is always asked for.
// step: what one press of + adds, when that is not 1 (or 250 g for products sold by the kg).
//   A kg product with a step is sold in grams: its card offers 100, 250 and 500 g and starts at the step.
/** One row per product, as the shelves show it. */
export const CATALOGUE = [
  { name: 'Rice', category: 'Staples', price: 60, unit: 'kg', image: 'rice', popular: true,
    aliases: ['அரிசி', 'arisi', 'chawal', 'चावल'] },
  { name: 'Basmati Rice', category: 'Staples', price: 140, unit: 'kg', image: 'basmati',
    aliases: ['basmati', 'பாஸ்மதி அரிசி', 'बासमती चावल', 'बासमती'] },
  { name: 'Aashirvaad Atta', category: 'Staples', price: 62, unit: 'kg', image: 'atta',
    aliases: ['ashirvad atta', 'ashirwad atta', 'ashirvaad aata', 'ஆசீர்வாத் ஆட்டா', 'आशीर्वाद आटा'] },
  { name: 'Wheat Flour', category: 'Staples', price: 48, unit: 'kg', image: 'wheat',
    aliases: ['atta', 'aata', 'கோதுமை மாவு', 'आटा', 'गेहूं का आटा'] },
  { name: 'Maida', category: 'Staples', price: 45, unit: 'kg', image: 'maida',
    aliases: ['மைதா', 'मैदा'] },
  { name: 'Rava', category: 'Staples', price: 50, unit: 'kg', image: 'rava',
    aliases: ['sooji', 'suji', 'ரவை', 'सूजी', 'रवा'] },
  { name: 'Toor Dal', category: 'Staples', price: 160, unit: 'kg', image: 'toor',
    aliases: ['tur dal', 'thoor dal', 'துவரம் பருப்பு', 'तूर दाल', 'अरहर दाल'] },
  { name: 'Moong Dal', category: 'Staples', price: 130, unit: 'kg', image: 'moong',
    aliases: ['mung dal', 'பாசி பருப்பு', 'मूंग दाल'] },
  { name: 'Urad Dal', category: 'Staples', price: 140, unit: 'kg', image: 'urad',
    aliases: ['உளுந்து', 'உளுத்தம் பருப்பு', 'उड़द दाल'] },
  { name: 'Sugar', category: 'Staples', price: 45, unit: 'kg', image: 'sugar',
    aliases: ['சர்க்கரை', 'சீனி', 'चीनी', 'शक्कर'] },
  { name: 'Salt', category: 'Staples', price: 25, unit: 'kg', image: 'salt',
    aliases: ['உப்பு', 'नमक'] },
  { name: 'Turmeric Powder', category: 'Staples', price: 280, unit: 'kg', step: 0.1, image: 'turmeric',
    aliases: ['haldi', 'மஞ்சள் தூள்', 'हल्दी', 'हल्दी पाउडर'] },
  { name: 'Chilli Powder', category: 'Staples', price: 360, unit: 'kg', step: 0.1, image: 'chilli',
    aliases: ['chili powder', 'chilly powder', 'மிளகாய் தூள்', 'मिर्च पाउडर', 'लाल मिर्च'] },
  { name: 'Sunflower Oil', category: 'Staples', price: 150, unit: 'litres', image: 'sunflower',
    aliases: ['சூரியகாந்தி எண்ணெய்', 'சன்ஃபிளவர் ஆயில்', 'सूरजमुखी तेल'] },
  { name: 'Coconut Oil', category: 'Staples', price: 240, unit: 'litres', image: 'coconut',
    aliases: ['தேங்காய் எண்ணெய்', 'नारियल तेल'] },
  { name: 'Groundnut Oil', category: 'Staples', price: 190, unit: 'litres', image: 'groundnut',
    aliases: ['peanut oil', 'கடலை எண்ணெய்', 'मूंगफली तेल'] },
  { name: 'Ghee', category: 'Dairy', price: 640, unit: 'litres', step: 0.25, image: 'ghee',
    aliases: ['நெய்', 'घी'] },
  { name: 'Milk', category: 'Dairy', price: 60, unit: 'litres', image: 'milk', popular: true,
    aliases: ['பால்', 'दूध'] },
  { name: 'Curd', category: 'Dairy', price: 80, unit: 'litres', image: 'curd',
    aliases: ['தயிர்', 'dahi', 'दही'] },
  { name: 'Butter', category: 'Dairy', price: 58, prices: [30, 58, 110], unit: 'packets', image: 'butter',
    aliases: ['வெண்ணெய்', 'मक्खन'] },
  { name: 'Paneer', category: 'Dairy', price: 400, unit: 'kg', image: 'paneer',
    aliases: ['பன்னீர்', 'पनीर'] },
  { name: 'Eggs', category: 'Dairy', price: 7, unit: 'pieces', image: 'eggs',
    aliases: ['முட்டை', 'अंडा', 'अंडे'] },
  { name: 'Bread', category: 'Snacks', price: 45, prices: [25, 45, 60], unit: 'packets', image: 'bread',
    aliases: ['பிரெட்', 'ब्रेड'] },
  { name: 'Apple', category: 'Fruits & Veggies', price: 180, unit: 'kg', image: 'apple', popular: true,
    aliases: ['ஆப்பிள்', 'सेब'] },
  { name: 'Pomegranate', category: 'Fruits & Veggies', price: 220, unit: 'kg', image: 'pomegranate', popular: true,
    aliases: ['மாதுளை', 'மாதுளம்பழம்', 'अनार'] },
  { name: 'Grapes', category: 'Fruits & Veggies', price: 120, unit: 'kg', step: 0.25, image: 'grapes', popular: true,
    aliases: ['திராட்சை', 'अंगूर'] },
  { name: 'Onion', category: 'Fruits & Veggies', price: 40, unit: 'kg', image: 'onion', popular: true,
    aliases: ['வெங்காயம்', 'प्याज', 'प्याज़'] },
  { name: 'Tomato', category: 'Fruits & Veggies', price: 35, unit: 'kg', image: 'tomato', popular: true,
    aliases: ['தக்காளி', 'टमाटर'] },
  { name: 'Potato', category: 'Fruits & Veggies', price: 30, unit: 'kg', image: 'potato', popular: true,
    aliases: ['உருளைக்கிழங்கு', 'आलू'] },
  { name: 'Maggi', category: 'Snacks', price: 15, prices: [15, 30, 60], unit: 'packets', image: 'maggi', popular: true,
    aliases: ['maggi noodles', 'maggie', 'maggy', 'magi', 'magee', 'மேகி', 'மேகி நூடுல்ஸ்', 'noodles', 'मैगी'] },
  { name: 'Parle-G Biscuits', category: 'Snacks', price: 10, prices: [5, 10, 20], unit: 'packets', image: 'parleg', popular: true,
    aliases: ['parle g', 'parle ji', 'parle g biscuit', 'biscuits', 'பிஸ்கட்', 'पारले जी', 'बिस्कुट', 'बिस्किट'] },
  { name: 'Good Day Biscuits', category: 'Snacks', price: 20, prices: [10, 20, 30], unit: 'packets', image: 'goodday',
    aliases: ['good day', 'biscuits', 'பிஸ்கட்', 'गुड डे', 'बिस्कुट', 'बिस्किट'] },
  { name: 'Lays Chips', category: 'Snacks', price: 20, prices: [10, 20, 50], unit: 'packets', image: 'lays', popular: true,
    aliases: ['lays', 'லேஸ்', 'chips', 'potato chips', 'சிப்ஸ்', 'लेज़', 'चिप्स'] },
  { name: 'Tea Powder', category: 'Beverages', price: 480, unit: 'kg', step: 0.1, image: 'tea',
    aliases: ['tea', 'டீ தூள்', 'தேயிலை', 'चाय', 'चाय पत्ती'] },
  { name: 'Coffee Powder', category: 'Beverages', price: 600, unit: 'kg', step: 0.1, image: 'coffee',
    aliases: ['coffee', 'காபி தூள்', 'காபி', 'कॉफी'] },
  { name: 'Water', category: 'Beverages', price: 20, prices: [10, 20, 30], unit: 'bottles', image: 'water',
    aliases: ['mineral water', 'தண்ணீர்', 'पानी'] },
  { name: 'Coca-Cola', category: 'Beverages', price: 40, prices: [40, 50, 60], unit: 'bottles', image: 'coke', popular: true,
    aliases: ['coke', 'கோக்', 'cold drink', 'कोका कोला', 'कोक'] },
  { name: 'Soap', category: 'Personal Care', price: 35, prices: [10, 35, 60], unit: 'pieces', image: 'soap',
    aliases: ['bathing soap', 'சோப்பு', 'சோப்', 'साबुन'] },
  { name: 'Shampoo', category: 'Personal Care', price: 120, prices: [60, 120, 240], unit: 'bottles', image: 'shampoo',
    aliases: ['ஷாம்பு', 'शैम्पू'] },
  { name: 'Toothpaste', category: 'Personal Care', price: 55, prices: [20, 55, 100], unit: 'pieces', image: 'toothpaste',
    aliases: ['tooth paste', 'டூத்பேஸ்ட்', 'பற்பசை', 'टूथपेस्ट'] },
  { name: 'Colgate Toothpaste', category: 'Personal Care', price: 65, prices: [20, 65, 110], unit: 'pieces', image: 'colgate',
    aliases: ['colgate', 'கோல்கேட்', 'कोलगेट'] },
  { name: 'Toothbrush', category: 'Personal Care', price: 30, prices: [20, 30, 50], unit: 'pieces', image: 'toothbrush',
    aliases: ['tooth brush', 'टूथब्रश'] },
  { name: 'Surf Excel', category: 'Household', price: 140, prices: [20, 70, 140], unit: 'packets', image: 'surf',
    aliases: ['surf', 'சர்ஃப் எக்செல்', 'washing powder', 'detergent', 'सर्फ एक्सेल', 'सर्फ'] },
  { name: 'Matchbox', category: 'Household', price: 2, prices: [1, 2, 5], unit: 'pieces', image: 'matchbox',
    aliases: ['match box', 'தீப்பெட்டி', 'माचिस'] },
]

export const CATEGORIES = ['Snacks', 'Beverages', 'Household', 'Personal Care', 'Dairy', 'Fruits & Veggies', 'Staples']

/** What can be billed. A product stocked at several prices is one item per price: "Coca-Cola ₹40", "Coca-Cola ₹50". */
export const PRODUCTS = CATALOGUE.flatMap((row) =>
  row.prices ? row.prices.map((price) => ({ ...row, name: `${row.name} ₹${price}`, price, prices: undefined, family: row.name })) : [row])

// "Milk ₹30" is shorthand for 500 ml of Milk. It is offered and spoken, and reaches the cart as Milk in litres.
const POURS = CATALOGUE.filter((row) => row.unit === 'litres').flatMap((row) =>
  (row.step === 0.25 ? [0.25, 0.5, 1] : [0.5, 1, 2]).map((litres) => {
    const price = row.price * litres
    return { ...row, name: `${row.name} ₹${price}`, price, unit: 'packets', family: row.name, litres }
  }))

const PACKS = [...PRODUCTS, ...POURS].filter((product) => product.family)
const SOLD = new Map([...PRODUCTS, ...POURS].map((product) => [product.name, product]))
const LISTED = new Map(CATALOGUE.map((row) => [row.name, row]))
/** An item that can be billed, or an amount in rupees of one sold by the litre. */
export const findProduct = (name) => SOLD.get(name)
/** A catalogue row, or one item of it. */
export const findListed = (name) => LISTED.get(name) ?? SOLD.get(name)
/** Names of the items behind a name: every price of "Coca-Cola", or the name itself. */
export function packsOf(name) {
  const packs = PACKS.filter((pack) => pack.family === name)
  return packs.length ? packs.map((pack) => pack.name) : [name]
}
/** The item a name stands for until another price is chosen. */
export const usualPack = (name) => findProduct(`${name} ₹${findListed(name).price}`) ?? findProduct(name)
/** Name of a stored line today: a product since split by price keeps the price it had. */
export const nameNow = (name) => (findListed(name)?.prices ? `${name} ₹${findListed(name).price}` : name)
