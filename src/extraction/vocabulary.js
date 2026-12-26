const set = (text) => new Set(text.normalize('NFC').split(/\s+/).filter(Boolean))

export const UNITS = ['kg', 'grams', 'litres', 'ml', 'packets', 'pieces', 'boxes', 'bottles', 'bags', 'dozen']

const UNIT_WORDS = {
  kg: 'kg kgs kilo kilos kilogram kilograms',
  grams: 'g gm gms gram grams',
  litres: 'l lt ltr ltrs litre litres liter liters',
  ml: 'ml mls millilitre millilitres milliliter milliliters',
  packets: 'packet packets pack packs pkt pkts',
  pieces: 'piece pieces pc pcs nos',
  boxes: 'box boxes',
  bottles: 'bottle bottles',
  bags: 'bag bags',
  dozen: 'dozen dozens',
}
const UNIT_LOOKUP = new Map(
  Object.entries(UNIT_WORDS).flatMap(([unit, list]) => list.split(' ').map((w) => [w, unit])),
)
// Tamil and Hindi units take suffixes (கிலோவும், கிராமும்), so match on the stem.
const STEM_UNITS = [
  ['கிலோ', 'kg'], ['கிராம', 'grams'], ['லிட்டர', 'litres'],
  ['மில்லி', 'ml'], ['மிலி', 'ml'], ['எம்எல', 'ml'],
  ['பாக்கெட', 'packets'], ['பாக்கெட்', 'packets'], ['பீஸ', 'pieces'], ['துண்டு', 'pieces'],
  ['பெட்டி', 'boxes'], ['பாக்ஸ', 'boxes'], ['பாட்டில', 'bottles'], ['டஜன', 'dozen'],
  ['किलो', 'kg'], ['ग्राम', 'grams'], ['लीटर', 'litres'], ['लिटर', 'litres'], ['मिली', 'ml'], ['पैकेट', 'packets'],
  ['पीस', 'pieces'], ['डिब्ब', 'boxes'], ['बोतल', 'bottles'], ['दर्जन', 'dozen'],
].map(([stem, unit]) => [stem.normalize('NFC'), unit])

export const toUnit = (word) =>
  UNIT_LOOKUP.get(word) ?? STEM_UNITS.find(([stem]) => word.startsWith(stem))?.[1]

const NUMBERS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, couple: 2,
  ஒன்று: 1, ஒன்னு: 1, ஒரு: 1, இரண்டு: 2, ரெண்டு: 2, மூன்று: 3, மூணு: 3, நான்கு: 4, நாலு: 4,
  ஐந்து: 5, அஞ்சு: 5, ஆறு: 6, ஏழு: 7, எட்டு: 8, ஒன்பது: 9, பத்து: 10, பதினொன்று: 11, பன்னிரண்டு: 12,
  பதிமூன்று: 13, பதினான்கு: 14, பதினைந்து: 15, பதினாறு: 16, பதினேழு: 17, பதினெட்டு: 18, பத்தொன்பது: 19,
  இருபது: 20, இருபத்தைந்து: 25, முப்பது: 30, நாற்பது: 40, ஐம்பது: 50, அறுபது: 60, எழுபது: 70,
  எண்பது: 80, தொண்ணூறு: 90, இருநூறு: 200, முந்நூறு: 300, முன்னூறு: 300, நானூறு: 400, ஐநூறு: 500,
  ஐந்நூறு: 500, அறுநூறு: 600, எழுநூறு: 700, எழுநூற்று: 700, எண்ணூறு: 800, தொள்ளாயிரம்: 900,
  ஒன்றரை: 1.5, இரண்டரை: 2.5, ரெண்டரை: 2.5, மூன்றரை: 3.5,
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, छे: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  ग्यारह: 11, बारह: 12, पंद्रह: 15, बीस: 20, पच्चीस: 25, तीस: 30, चालीस: 40, पचास: 50, डेढ़: 1.5, ढाई: 2.5,
}
export const NUMBER_WORDS = new Map(Object.entries(NUMBERS).map(([w, n]) => [w.normalize('NFC'), n]))
export const MULTIPLIERS = new Map(
  Object.entries({ hundred: 100, thousand: 1000, நூறு: 100, நூற்று: 100, ஆயிரம்: 1000, सौ: 100, हज़ार: 1000, हजार: 1000 })
    .map(([w, n]) => [w.normalize('NFC'), n]),
)
export const FRACTIONS = new Map(
  Object.entries({ half: 0.5, quarter: 0.25, அரை: 0.5, கால்: 0.25, முக்கால்: 0.75, आधा: 0.5, आधी: 0.5 })
    .map(([w, n]) => [w.normalize('NFC'), n]),
)
// Heard in place of a number. Only read as one right before a unit, and always flagged.
export const HOMOPHONES = new Map([['to', 2], ['too', 2], ['for', 4]])

export const SEPARATORS = set(', . ; ! ? and then also plus next மற்றும் அப்புறம் பிறகு । और फिर')
export const NEGATIONS = set("don't dont not cancel remove delete வேண்டாம்")
// "wait one minute", "for 20 rupees": the number before these is not a product quantity.
/** After a number, these make it a price: "40 rupees", "40 वाला". */
export const RUPEES = set('rupee rupees rs wala wali ரூபாய் ரூபா रुपये रुपए रुपया रूपये रूपए वाला वाली वाले')
export const NOT_PRODUCTS = set(
  'minute minutes second seconds hour hours day days time times people customer customers நிமிடம் मिनट',
)
export const FILLERS = set(`
  a an the of some few me us i we you my our your it is are this that these those there here
  give get take put bring pack add want wants need needs like would will can could should have has
  please ok okay yes no so um uh hmm er hello hi thanks thank now more another item items list
  in on to too for with from at just only worth each let lets let's i'd i'll sir madam anna brother boss
  எனக்கு கொடு கொடுங்க கொடுங்கள் வேண்டும் வேணும் தாங்க தாருங்கள் போடுங்க சேர்க்கவும் சரி
  मुझे चाहिए दे दें देना दीजिए डालो डाल जोड़ो जोड़ का की के को में से भी और कर करो`)
FILLERS.delete('pack') // a unit
