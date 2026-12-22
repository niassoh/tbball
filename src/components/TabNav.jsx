import { MONO } from '../lib/format.js'
import Popover from './Popover.jsx'

// The tab bar. The views (kind 'view': a module of its own over a picked season or span,
// each marked with a small square, filled when open) lead at the left; the stat tabs
// (tables and charts) follow after a stronger rule, which also sets apart their families
// (value; offense; defense; team: the backend's order, as the Leaderboard's tabs). More
// than a line holds, the bar wraps a whole family at a time rather than hide any. On a
// phone, where that took five lines, it's one box the page's width naming the open section,
// which opens them all in their families (index.css .tab-menu).
const FAMILY_STARTS = new Set(['creation', 'defense', 'team'])
export default function TabNav({ tabs, active, onPick }) {
  const families = []
  tabs.forEach((t, i) => {
    const strong = (t.kind !== 'view' && (tabs[i - 1] || {}).kind === 'view') || FAMILY_STARTS.has(t.id)
    if (!i || strong) families.push([])
    families[families.length - 1].push({ t, strong })
  })
  const open = tabs.find(t => t.id === active)
  const square = (t, on) => t.kind === 'view' && <span aria-hidden="true" style={{ width: 7, height: 7, flex: 'none', border: '1px solid currentColor', background: on ? 'currentColor' : 'transparent' }} />
  return (
    <nav id="tabs" style={{ position: 'sticky', top: 'var(--topbar-h, 0px)', zIndex: 5, background: '#262422', borderBottom: '1px solid #544f4b', display: 'flex', flexWrap: 'wrap', gap: 0, scrollMarginTop: 'var(--topbar-h, 0px)' }}>
      {families.map(f => (
        <span key={f[0].t.id} className="tab-row">
          {f.map(({ t, strong }) => {
            const on = t.id === active
            return (
              <button key={t.id} className="tab-btn" onClick={() => onPick(t.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 14px', background: on ? '#2f2c2a' : 'transparent', border: 'none', borderLeft: `1px solid ${strong ? '#837d76' : '#3d3a37'}`, boxShadow: on ? 'inset 0 -3px 0 var(--accent)' : 'none', fontFamily: MONO, fontSize: 11, letterSpacing: '.06em', textTransform: 'uppercase', color: on ? '#ece8e3' : '#b3ada6', fontWeight: on ? 600 : 400, whiteSpace: 'nowrap', cursor: 'pointer' }}>
                {square(t, on)}
                {t.name}
              </button>
            )
          })}
        </span>
      ))}
      <div className="tab-menu">
        <Popover name={`Section: ${open.name}`} trigger={<>{square(open, true)}{open.name}</>}>
          {close => families.map(f => (
            <div key={f[0].t.id} className="tab-menu-family">
              {f.map(({ t }) => (
                <button key={t.id} type="button" aria-current={t.id === active ? 'true' : undefined} onClick={() => { onPick(t.id); close() }}>{square(t, t.id === active)}{t.name}</button>
              ))}
            </div>
          ))}
        </Popover>
      </div>
    </nav>
  )
}
