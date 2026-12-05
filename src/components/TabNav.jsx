// The tab bar, the boards' (index.css .lb-cats): one tab high, its families set off by
// hairlines, the open tab underlined in the accent on the bar's rule. The views (kind 'view':
// a module of its own over a picked season or span, each marked with a small square, filled
// when open) lead at the left as a family of their own; the stat tabs (tables and charts)
// follow in their families (value; offense; defense; team: the backend's order, as the
// Leaderboard's tabs). More than a line holds, the bar wraps a whole family at a time
// rather than hide any.
const FAMILY_STARTS = new Set(['creation', 'defense', 'team'])
export default function TabNav({ tabs, active, onPick }) {
  const families = []
  tabs.forEach((t, i) => {
    const strong = (t.kind !== 'view' && (tabs[i - 1] || {}).kind === 'view') || FAMILY_STARTS.has(t.id)
    if (!i || strong) families.push([])
    families[families.length - 1].push(t)
  })
  return (
    <nav id="tabs" className="lb-cats" style={{ position: 'sticky', top: 'var(--topbar-h, 0px)', zIndex: 5, background: '#262422', borderBottom: '1px solid #3d3a37', flexWrap: 'wrap', scrollMarginTop: 'var(--topbar-h, 0px)' }}>
      {families.map(f => (
        <span key={f[0].id} className="lb-family">
          {f.map(t => {
            const on = t.id === active
            return (
              <button key={t.id} type="button" className="lb-group lb-cat" aria-pressed={on} onClick={() => onPick(t.id)}>
                {t.kind === 'view' && <span aria-hidden="true" style={{ width: 7, height: 7, flex: 'none', border: '1px solid currentColor', background: on ? 'currentColor' : 'transparent' }} />}
                {t.name}
              </button>
            )
          })}
        </span>
      ))}
    </nav>
  )
}
