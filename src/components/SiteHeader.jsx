import { useEffect, useRef } from 'react'
import BrandMark from './BrandMark.jsx'
import SiteNav from './SiteNav.jsx'

// Every page's header row, one frame for all of them so moving between pages keeps it in
// place: the logo and the site's pages (`at`, the one you're on) in cells of their own, then
// the page's own controls (`children`: its filters, one line of pickers split by slashes),
// and at the right end its search and help (`end`), each part set off by a hairline
// (index.css .sh). `ref` reaches the row (the profile publishes its height).
export default function SiteHeader({ at, children, end, className = '', ref }) {
  return (
    <header ref={ref} className={`head-row sh${className ? ` ${className}` : ''}`}>
      <BrandMark />
      <SiteNav at={at} />
      {children && <div className="sh-chain">{children}</div>}
      {end && <div className="sh-end">{end}</div>}
    </header>
  )
}

// The slash between two of a header's pickers.
export const Slash = () => <span className="sh-slash" aria-hidden="true">/</span>

// A page's search, in its header's right end (`end`): a glass, the box, and the key that
// reaches it from anywhere on the page (⌘K, Ctrl K off a Mac). `ref`: the box, for a page
// to focus.
const MAC = /Mac|iPhone|iPad/.test(navigator.userAgent)
export function HeaderSearch({ value, set, name, placeholder, ref }) {
  const own = useRef(null)
  const box = ref || own
  useEffect(() => {
    const key = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box.current.focus(); box.current.select() } }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [box])
  return (
    <label className="sh-search">
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none' }}>
        <circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10.3 10.3 15 15" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <input ref={box} aria-label={name} value={value} onChange={e => set(e.target.value)} placeholder={placeholder} spellCheck={false} />
      <kbd className="sh-key">{MAC ? '⌘K' : 'Ctrl K'}</kbd>
    </label>
  )
}
