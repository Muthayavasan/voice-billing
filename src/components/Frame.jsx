import Icon from './Icon.jsx'

export const PAGES = [['home', 'Home', 'home'], ['categories', 'Categories', 'grid'], ['bills', 'My Bills', 'bill'], ['settings', 'Settings', 'gear']]

const Street = () => (
  <svg className="street" viewBox="0 0 200 90" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M0 80h200M8 80V52h44v28M4 52l8-14h36l8 14M22 80V64h12v16M68 80V40h64v40M62 40l10-18h56l10 18zM62 40a6.5 6.5 0 0 0 12.7 0 6.5 6.5 0 0 0 12.7 0 6.5 6.5 0 0 0 12.7 0 6.5 6.5 0 0 0 12.7 0 6.5 6.5 0 0 0 12.7 0 6.5 6.5 0 0 0 12.5 0M92 80V56h16v24M75 56h10v10H75zM115 56h10v10h-10zM148 80V52h44v28M144 52l8-14h36l8 14M164 80V64h12v16" />
    <path d="M30 38V22M30 26c-8 0-9-10-2-12 2-7 12-5 11 2 6 3 2 11-9 10M170 38V26M170 28c-7 0-8-9-1-11 3-6 11-3 10 3 5 3 1 9-9 8" />
  </svg>
)

export function Sidebar({ page, shopName, address }) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#home">
        <Icon name="shop" />
        <strong>{shopName}</strong>
        <span>{address || 'Your nearby store'}</span>
      </a>
      <nav aria-label="Main">
        {PAGES.map(([id, label, icon]) => (
          <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}><Icon name={icon} />{label}</a>
        ))}
      </nav>
      <div className="neighbourhood">
        <Street />
        <p>Your local store, smarter.</p>
      </div>
    </aside>
  )
}

export function TopBar({ query, onQuery, theme, onTheme, owner }) {
  const closeMenu = (event) => event.currentTarget.closest('details').removeAttribute('open')
  return (
    <header className="topbar">
      <label className="search">
        <Icon name="search" />
        <input type="search" placeholder="Search products" aria-label="Search products" value={query} onChange={(e) => onQuery(e.target.value)} />
      </label>
      <button type="button" className="round" aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} onClick={onTheme}>
        <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
      </button>
      <details
        className="profile"
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.removeAttribute('open') }}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.currentTarget.removeAttribute('open')
          e.currentTarget.firstElementChild.focus()
        }}
      >
        <summary><span className="avatar" aria-hidden="true">{(owner.trim()[0] ?? 'S').toUpperCase()}</span><span className="owner">{owner || 'Shopkeeper'}</span><Icon name="down" /></summary>
        <div className="menu">
          <a href="#settings" onClick={closeMenu}>Shop details</a>
          <a href="#bills" onClick={closeMenu}>My Bills</a>
        </div>
      </details>
    </header>
  )
}
