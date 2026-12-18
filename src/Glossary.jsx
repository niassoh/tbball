import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchGlossary, headCrop } from './api.js'
import { MONO, fmt } from './lib/format.js'
import { define } from './lib/glossary.js'
import { initials } from './lib/teams.js'
import BrandMark from './components/BrandMark.jsx'
import SiteNav from './components/SiteNav.jsx'

// The Glossary: every stat in Ben's categories with what it means (his sheet's note, else
// the site's own, lib/glossary.js). A stat opens onto who's best at it (thinking-bball
// lib/glossary.js, off the Leaderboard's own season documents): the five best runs of 3, 5 or 7 seasons,
// face first, and this season's league average, the line into its top 10% and the best
// season on record. The categories down the left follow the
// reading; the search narrows every category to the stats whose name or note has it.
const INK = '#ece8e3'
const SOFT = '#c9c3bc'
const DIM = '#b3ada6'
const FAINT = '#948d86'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const BLUE = '#597ec1'
const SANS = 'Montserrat, sans-serif'
const PORTRAIT_BG = 'radial-gradient(circle at 50% 38%, #1e1d1e 0%, #18181a 55%, #131314 100%)'
const label = { fontFamily: MONO, fontSize: 11, letterSpacing: '.1em', color: DIM, textTransform: 'uppercase' }
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const seasonText = s => s.replace('-', '–')
const runText = r => `${r.from.slice(0, 4)}–${r.to.slice(5)}`

// The chart's head crop, round.
function Face({ p, size, ring = EDGE }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, flex: 'none', borderRadius: '50%', background: p.headshot ? `${headCrop(p)}, ${PORTRAIT_BG}` : PORTRAIT_BG, boxShadow: `0 0 0 1.5px ${ring}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 9, color: DIM }}>
      {p.headshot ? null : initials(p.name)}
    </span>
  )
}

// One row of equal cells, rules between them, best first; the run's length a quiet pick in
// the heading (the Leaderboard's 3, 5 and 7), the cells stepping in anew as it changes.
function Runs({ runs, stat, peaks }) {
  const [n, setN] = useState(peaks[0])
  const rows = runs[n]
  return (
    <div>
      <div style={{ ...label, marginBottom: 12, display: 'flex', alignItems: 'baseline' }}>
        <span style={{ marginRight: 6 }}>Top</span>
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <select aria-label="Run length" value={n} onChange={e => setN(Number(e.target.value))} className="lb-select"
            style={{ appearance: 'none', padding: '0 13px 1px 2px', border: 0, borderBottom: `1px solid ${EDGE}`, background: 'transparent', color: INK, font: 'inherit', fontWeight: 700, letterSpacing: 'inherit', cursor: 'pointer' }}>
            {peaks.map(k => <option key={k} value={k} style={{ background: '#262422' }}>{k}</option>)}
          </select>
          <span aria-hidden="true" style={{ position: 'absolute', right: 1, top: 1, fontSize: 8, color: DIM, pointerEvents: 'none' }}>▾</span>
        </span>
        -year runs
      </div>
      <ol key={n} style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map((r, i) => (
          <li key={r.slug} className="gl-run" style={{ '--i': i, padding: i ? '0 14px' : '0 14px 0 0', borderLeft: i ? `1px solid ${RULE}` : 0 }}>
            <Link to={`/player/${r.slug}`} title={r.name} style={{ display: 'block', color: INK }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <Face p={r} size={68} ring={i ? EDGE : BLUE} />
                <span style={{ ...label, fontSize: 10, color: FAINT }}>{String(i + 1).padStart(2, '0')}</span>
              </div>
              <div style={{ marginTop: 10, fontFamily: MONO, fontSize: 15, fontWeight: 700, color: i ? INK : BLUE }}>{fmt(stat, r.v)}</div>
              <div style={{ marginTop: 3, fontFamily: SANS, fontSize: 12, fontWeight: 700, lineHeight: 1.3 }}>{r.name}</div>
              <div style={{ marginTop: 3, ...label, fontSize: 10, color: FAINT }}>{runText(r)}</div>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Stat({ name, s, doc, open, toggle }) {
  const note = s.desc || define(name)
  const value = { fontFamily: MONO, fontSize: 13, fontWeight: 600, color: INK }
  // The + stats are scaled so 100 is an average rotation player: their league average and
  // top 10% say nothing the scale doesn't.
  const scaled = name.endsWith('+')
  const more = s.runs && s.runs[doc.peaks[0]].length > 0
  return (
    <article style={{ borderTop: `1px solid ${RULE}`, background: open ? '#2a2826' : 'transparent' }}>
      <div style={{ padding: '18px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h3 style={{ margin: 0, fontFamily: MONO, fontSize: 15, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: INK }}>{name}</h3>
          {more && (
            <button type="button" onClick={toggle} aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} who's best at ${name}`}
              style={{ marginLeft: 'auto', width: 24, height: 24, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: `1px solid ${open ? INK : EDGE}`, background: 'transparent', color: open ? INK : DIM, cursor: 'pointer', fontFamily: MONO, fontSize: 13, lineHeight: 1 }}>
              {open ? '−' : '+'}
            </button>
          )}
        </div>
        {note
          ? <p style={{ margin: '8px 0 0', maxWidth: 640, fontFamily: SANS, fontSize: 15, lineHeight: 1.55, color: SOFT }}>{note}</p>
          : <p style={{ margin: '8px 0 0', fontFamily: SANS, fontSize: 14, fontStyle: 'italic', color: FAINT }}>No description.</p>}
        {open && (
          <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 18px', ...label }}>
            {!scaled && s.avg !== null && <span>League avg <span style={value}>{fmt(s, s.avg)}</span></span>}
            {!scaled && s.top10 !== null && <span>Top 10% <span style={{ ...value, color: BLUE }}>{fmt(s, s.top10)}</span></span>}
            {s.record && (
              <Link to={`/player/${s.record.slug}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: DIM }}>
                Record <Face p={s.record} size={20} />
                <span style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, letterSpacing: 0, textTransform: 'none', color: INK }}>{s.record.name}</span>
                <span style={value}>{fmt(s, s.record.v)}</span> · {seasonText(s.record.season)}
              </Link>
            )}
          </div>
        )}
      </div>
      {open && more && (
        <div style={{ borderTop: `1px solid ${RULE}`, padding: '20px 16px 24px' }}>
          <Runs runs={s.runs} stat={s} peaks={doc.peaks} />
        </div>
      )}
    </article>
  )
}

export default function Glossary() {
  const [doc, setDoc] = useState(null)
  const [failed, setFailed] = useState(false)
  const [find, setFind] = useState('')
  const [open, setOpen] = useState(() => new Set())
  const [active, setActive] = useState(null)
  const sections = useRef({})
  useEffect(() => {
    fetchGlossary().then(setDoc, () => setFailed(true))
  }, [])
  const groups = useMemo(() => {
    if (!doc) return []
    const q = fold(find.trim())
    return doc.groups.map(g => ({ ...g, shown: g.stats.filter(l => !q || fold(l).includes(q) || fold(doc.stats[l].desc || define(l) || '').includes(q)) }))
  }, [doc, find])
  // The category whose section is under the top third of the window is lit on the left.
  useEffect(() => {
    if (!doc) return
    const io = new IntersectionObserver(es => {
      const e = es.filter(x => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (e) setActive(e.target.dataset.id)
    }, { rootMargin: '-25% 0px -65% 0px' })
    for (const el of Object.values(sections.current)) if (el) io.observe(el)
    return () => io.disconnect()
  }, [doc, groups])
  const toggle = l => setOpen(o => {
    const next = new Set(o)
    if (next.has(l)) next.delete(l)
    else next.add(l)
    return next
  })
  const jump = id => sections.current[id].scrollIntoView({ behavior: 'smooth', block: 'start' })
  const lit = active || (groups.find(g => g.shown.length) || {}).id
  return (
    <main style={{ maxWidth: 1600, margin: '0 auto', padding: '0 32px' }}>
      <header className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)', borderBottom: `1px solid ${RULE}` }}>
        <BrandMark />
        <SiteNav at="glossary" />
      </header>
      <div style={{ maxWidth: 1080, margin: '0 auto', padding: '44px 0 120px' }}>
        <h1 style={{ margin: 0, fontFamily: SANS, fontSize: 44, fontWeight: 800, letterSpacing: '-.02em', color: INK }}>Glossary</h1>
        <label style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 10, maxWidth: 520, height: 40, padding: '0 12px', border: `1px solid ${EDGE}` }}>
          <span aria-hidden="true" style={{ ...label, color: FAINT }}>Find</span>
          <input className="lb-find" value={find} onChange={e => setFind(e.target.value)} aria-label="Search stats" placeholder="a stat, or what it measures" spellCheck={false}
            style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: INK, fontFamily: MONO, fontSize: 14, caretColor: 'var(--accent)' }} />
        </label>
        {failed && <p style={{ ...label, marginTop: 40 }}>The glossary didn’t load. Try again in a moment.</p>}
        {doc && (
          <div className="gl-body" style={{ marginTop: 40, display: 'grid', gridTemplateColumns: '190px minmax(0, 1fr)', gap: 48, alignItems: 'start' }}>
            <nav className="gl-nav" aria-label="Categories" style={{ position: 'sticky', top: 'calc(var(--head-h) + 24px)', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {groups.map(g => (
                <button key={g.id} type="button" onClick={() => jump(g.id)} disabled={!g.shown.length} aria-current={g.id === lit ? 'true' : undefined}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', border: 0, background: 'transparent', textAlign: 'left', cursor: g.shown.length ? 'pointer' : 'default', fontFamily: MONO, fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', color: !g.shown.length ? '#6a645e' : g.id === lit ? INK : DIM, fontWeight: g.id === lit ? 700 : 400 }}>
                  <span aria-hidden="true" style={{ width: 6, height: 6, flex: 'none', background: g.id === lit ? INK : 'transparent', border: `1px solid ${g.id === lit ? INK : 'transparent'}` }} />
                  {g.name}
                  <span style={{ marginLeft: 'auto', color: FAINT, fontWeight: 400 }}>{g.shown.length}</span>
                </button>
              ))}
            </nav>
            <div>
              {groups.every(g => !g.shown.length) && <p style={{ ...label, margin: 0 }}>No stat matches “{find}”</p>}
              {groups.filter(g => g.shown.length).map(g => (
                <section key={g.id} ref={el => { sections.current[g.id] = el }} data-id={g.id} style={{ marginBottom: 48, scrollMarginTop: 'calc(var(--head-h) + 20px)' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
                    <h2 style={{ margin: 0, fontFamily: SANS, fontSize: 26, fontWeight: 800, letterSpacing: '-.01em', color: INK }}>{g.name}</h2>
                    <Link to={`/leaderboard?group=${g.id}`} style={{ marginLeft: 'auto', ...label, color: SOFT }}>View on leaderboard →</Link>
                  </div>
                  <div style={{ borderBottom: `1px solid ${RULE}` }}>
                    {g.shown.map(l => <Stat key={l} name={l} s={doc.stats[l]} doc={doc} open={open.has(l)} toggle={() => toggle(l)} />)}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
