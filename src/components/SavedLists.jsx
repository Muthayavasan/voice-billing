const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

export default function SavedLists({ lists }) {
  if (!lists.length) return null
  return (
    <section className="saved">
      <h2>Lists saved before billing</h2>
      {lists.map(({ id, items }) => (
        <details key={id}>
          <summary>
            {time.format(id)} <span>{items.length} {items.length === 1 ? 'product' : 'products'}</span>
          </summary>
          <ul>
            {items.map((item, i) => (
              <li key={i}><span>{item.product_name}</span> <span>{item.quantity} {item.unit}</span></li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  )
}
