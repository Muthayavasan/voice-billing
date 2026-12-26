import { useState } from 'react'
import { amount, isWeighed, money, oneOf, price, round, stepOf } from '../billing.js'
import { CATALOGUE, CATEGORIES, findListed, findProduct, packsOf, usualPack } from '../catalogue/products.js'
import { matchProduct } from '../catalogue/matchProduct.js'
import Icon from './Icon.jsx'

const picture = ({ image }) => `/products/${image}.webp`
const COVER = { Snacks: 'Lays Chips', Beverages: 'Coca-Cola', Household: 'Surf Excel', 'Personal Care': 'Shampoo', Dairy: 'Milk', 'Fruits & Veggies': 'Tomato', Staples: 'Rice' }

function Stepper({ product, quantity, onSet }) {
  const step = stepOf(product)
  const [count, unit] = amount(quantity, product.unit).split(' ')
  return (
    <div className="stepper">
      <button type="button" aria-label={`Less ${product.name}`} onClick={() => onSet(product.name, quantity - step)}><Icon name="minus" /></button>
      <output>{count} {!product.family && <span>{unit}</span>}</output>
      <button type="button" aria-label={`More ${product.name}`} onClick={() => onSet(product.name, quantity + step)}><Icon name="plus" /></button>
    </div>
  )
}

function ProductCard({ product: row, cart, onSet }) {
  const [pack, setPack] = useState(usualPack(row.name))
  const product = pack.litres ? row : pack
  const quantity = cart.find((line) => line.name === product.name)?.quantity
  const packs = packsOf(row.name).map(findProduct)
  const choose = (next) => {
    setPack(next)
    if (next.litres && quantity) onSet(row.name, next.litres)
  }
  return (
    <li className="product">
      <img src={picture(product)} alt="" width="400" height="400" loading="lazy" />
      <h3>{row.name}</h3>
      {packs.length > 1 ? (
        <div className="prices" role="group" aria-label={`Price of ${row.name}`}>
          {packs.map((p) => <button key={p.name} type="button" aria-pressed={p.litres && quantity ? p.litres === quantity : p === pack} onClick={() => choose(p)}>{price(p.price)}</button>)}
        </div>
      ) : <p><strong>{price(product.price)}</strong> / {oneOf(product.unit)}</p>}
      {quantity
        ? <Stepper product={product} quantity={quantity} onSet={onSet} />
        : <button type="button" className="add" aria-label={`Add ${product.name}`} onClick={() => onSet(product.name, pack.litres ?? stepOf(product))}>Add <Icon name="plus" /></button>}
    </li>
  )
}


/** Choose or type the weight; the price follows before anything is added. */
function WeighCard({ product, quantity, onSet }) {
  const [weight, setWeight] = useState(String(product.step ? product.step * 1000 : 500))
  const [unit, setUnit] = useState('grams')
  const kg = Math.round(Number(weight) * (unit === 'kg' ? 1000 : 1)) / 1000 // scales read to the gram
  const add = (event) => {
    event.preventDefault()
    if (kg > 0) onSet(product.name, (quantity ?? 0) + kg)
    else event.currentTarget.querySelector('input').focus()
  }
  const choose = (grams) => {
    setWeight(String(grams))
    setUnit('grams')
  }
  return (
    <li className="weigh">
      <img src={picture(product)} alt="" width="400" height="400" loading="lazy" />
      <div>
        <h3>{product.name}</h3>
        <p><strong>{price(product.price)}</strong> / kg</p>
        {quantity > 0 && (
          <p className="in-cart">{amount(quantity, 'kg')} in cart <button type="button" aria-label={`Remove ${product.name} from the cart`} onClick={() => onSet(product.name, 0)}>Remove</button></p>
        )}
      </div>
      <form noValidate onSubmit={add}>
        <div className="weights">
          {(product.step ? [100, 250, 500] : [250, 500, 1000]).map((grams) => <button key={grams} type="button" aria-label={`${amount(grams / 1000, 'kg')} of ${product.name}`} aria-pressed={kg === grams / 1000} onClick={() => choose(grams)}>{amount(grams / 1000, 'kg')}</button>)}
        </div>
        <div className="reading">
          <input type="number" min="0" step="any" inputMode="decimal" aria-label={`Weight of ${product.name}`} placeholder="Weight" value={weight} onChange={(e) => setWeight(e.target.value)} />
          <select aria-label={`Weight unit for ${product.name}`} value={unit} onChange={(e) => setUnit(e.target.value)}><option value="grams">g</option><option value="kg">kg</option></select>
          <output aria-label="Price for this weight">{money(kg > 0 ? round(product.price * kg) : 0)}</output>
        </div>
        <button type="submit" className="add" aria-label={`Add ${product.name}`}>{kg > 0 ? `Add ${amount(kg, 'kg')}` : 'Enter the weight'} {kg > 0 && <Icon name="plus" />}</button>
      </form>
    </li>
  )
}

/** Counted and weighed products never share a grid: they are bought in different ways. */
function Shelf({ title, icon, products, cart, onSet, more }) {
  if (!products.length) return null
  return (
    <section className="shelf">
      <header><h2>{icon && <Icon name={icon} />}{title}</h2>{more && <a href={more}>View all</a>}</header>
      {[[ProductCard, 'products', products.filter((p) => !isWeighed(p))], [WeighCard, 'products weighed', products.filter(isWeighed)]].map(([Card, className, group]) => group.length > 0 && (
        <ul key={className} className={className}>
          {group.map((p) => <Card key={p.name} product={p} cart={cart} quantity={cart.find((l) => l.name === p.name)?.quantity} onSet={onSet} />)}
        </ul>
      ))}
    </section>
  )
}

const known = (names) => names.map(findListed).filter(Boolean)

/** Most often billed products, by the number of bills they appear on. */
function bestSellers(bills) {
  const count = new Map()
  for (const { items } of bills) for (const { name } of items) count.set(name, (count.get(name) ?? 0) + 1)
  return known([...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name]) => name))
}

export function Home({ settings, state, bills, onSet }) {
  const shelf = { cart: state.cart, onSet }
  return (
    <>
      <section className="hero">
        <img src="/hero.webp" alt="" />
        <div>
          <h1><span>Welcome to</span> {settings.shopName}</h1>
          <p>Good Things. Close to You.</p>
        </div>
      </section>
      <nav className="shortcuts" aria-label="Categories">
        {CATEGORIES.map((name) => (
          <a key={name} href={`#categories/${encodeURIComponent(name)}`}><img src={picture(findListed(COVER[name]))} alt="" />{name}</a>
        ))}
        <a href="#categories"><span className="dots" aria-hidden="true"><i /><i /><i /></span>More</a>
      </nav>
      <Shelf title="Packed Items" icon="packet" products={CATALOGUE.filter((p) => p.popular && !isWeighed(p))} more="#categories/packed" {...shelf} />
      <Shelf title="Sold by Weight" icon="scale" products={CATALOGUE.filter((p) => p.popular && isWeighed(p))} more="#categories/weight" {...shelf} />
      <section className="local"><Icon name="shop" /><h2>Support Local</h2><p>Shop. Grow Together.</p></section>
      <Shelf title="Best Sellers" products={bestSellers(bills)} {...shelf} />
      <Shelf title="Recently Purchased" products={known((bills[0]?.items ?? []).map((i) => i.name)).slice(0, 5)} {...shelf} />
    </>
  )
}

const KINDS = { packed: ['Packed Items', (p) => !isWeighed(p)], weight: ['Sold by Weight', isWeighed] }

export function Categories({ chosen, cart, onSet }) {
  const [, inKind] = KINDS[chosen] ?? [, () => true]
  const shown = CATEGORIES.includes(chosen) ? [chosen] : CATEGORIES
  return (
    <>
      <h1>Categories</h1>
      <nav className="chips" aria-label="Filter by category">
        <a href="#categories" aria-current={shown.length > 1 && !KINDS[chosen] ? 'true' : undefined}>All</a>
        {Object.entries(KINDS).map(([id, [name]]) => <a key={id} href={`#categories/${id}`} aria-current={id === chosen ? 'true' : undefined}>{name}</a>)}
        {CATEGORIES.map((name) => <a key={name} href={`#categories/${encodeURIComponent(name)}`} aria-current={name === chosen ? 'true' : undefined}>{name}</a>)}
      </nav>
      {shown.map((name) => <Shelf key={name} title={name} products={CATALOGUE.filter((p) => p.category === name && inKind(p))} cart={cart} onSet={onSet} />)}
    </>
  )
}

export function SearchResults({ query, cart, onSet }) {
  const text = query.trim().toLowerCase()
  const direct = CATALOGUE.filter((p) => [p.name, p.category, ...p.aliases].some((name) => name.toLowerCase().includes(text)))
  const { product, suggestions } = matchProduct(query)
  const found = direct.length ? direct : product ? [product] : known(suggestions)
  return found.length
    ? <Shelf title={`Results for “${query.trim()}”`} products={found} cart={cart} onSet={onSet} />
    : <p className="empty">Nothing here is called “{query.trim()}”. Try another name.</p>
}
