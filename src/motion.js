import { flushSync } from 'react-dom'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
let latest

/** Animates between two states of the page. `kind` is on <html data-change> meanwhile, for the styles to tell them apart. */
export function transition(update, kind) {
  if (!document.startViewTransition || calm() || document.hidden) return update()
  const root = document.documentElement
  root.dataset.change = kind
  const now = latest = document.startViewTransition(() => flushSync(update))
  now.ready.catch(() => {}) // skipped by a newer one; the update itself is still made
  now.finished.finally(() => { if (latest === now) delete root.dataset.change })
}

/** Throws a product's picture from its card into the cart. */
export function flyToCart(card) {
  navigator.vibrate?.(10)
  const picture = card?.querySelector('img')
  const goal = [...document.querySelectorAll('.cart-tab, .bill-bar')].find((el) => {
    const { width, top, bottom } = el.getBoundingClientRect()
    return width && top < innerHeight && bottom > 0
  })
  if (!picture || !goal || calm()) return
  const from = picture.getBoundingClientRect()
  const to = goal.getBoundingClientRect()
  const x = to.x + to.width / 2 - from.x - from.width / 2
  const y = to.y + to.height / 2 - from.y - from.height / 2
  const copy = picture.cloneNode()
  copy.className = 'flying'
  Object.assign(copy.style, { left: `${from.x}px`, top: `${from.y}px`, width: `${from.width}px`, height: `${from.height}px` })
  document.body.append(copy)
  copy.animate([
    { transform: 'none' },
    { transform: `translate(${x * 0.45}px, ${Math.min(0, y) - 50}px) scale(0.6) rotate(8deg)`, offset: 0.5 },
    { transform: `translate(${x}px, ${y}px) scale(0.1) rotate(20deg)`, opacity: 0.6 },
  ], { duration: 520, easing: 'ease-in-out' }).finished.finally(() => copy.remove())
}
