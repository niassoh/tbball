import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchGlossary, fetchPlayers, headCrop } from './api.js'
import { MONO, fmt } from './lib/format.js'
import NoFace from './components/NoFace.jsx'
import BrandMark from './components/BrandMark.jsx'
import SiteNav from './components/SiteNav.jsx'
import Carryover from './components/Carryover.jsx'

// The Glossary, from Ben's stats glossary (lib/glossaryDoc.json, made from his doc by
// scripts/glossary-doc.mjs): each category's stats, each by its name and his one-line
// definition, and the Stability section. His LIFT essay is its own page (Lift, at /lift,
// beside this one under ABOUT). A stat opens onto his "How to use it", unlabeled, and,
// for Leaderboard stats, who's best at them (thinking-bball lib/glossary.js, off the
// Leaderboard's own season documents): the five best runs of 3, 5 or 7 seasons, face first,
// and this season's league average, the line into its top 10% and the best season on
// record. His other notes and examples, and each stat's stability strip, stay in the doc.
// A player his text names wears his face. The sections down the left follow the reading,
// the lit one listing its entries; the search narrows to the stats whose name or text has it.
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
const prose = { margin: '0 0 12px', fontFamily: SANS, fontSize: 15, lineHeight: 1.6, color: SOFT }
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const seasonText = s => s.replace('-', '–')
const runText = r => `${r.from.slice(0, 4)}–${r.to.slice(5)}`
const flat = n => (typeof n === 'string' ? n : n[0] === 'player' ? n[2] : n.slice(1).map(flat).join(''))
const blockText = b => (b[0] === 'ul' ? b[1].map(li => li.map(flat).join('')).join(' ')
  : b[0] === 'table' ? [b[1], ...b[2]].flat().map(c => c.map(flat).join('')).join(' ')
    : b[0] === 'strip' ? '' : b.slice(1).map(flat).join(''))
// The strips' scale, as on Ben's: .1 to 1.
const stripX = v => `${((v - 0.1) / 0.9) * 100}%`
// An entry's one-line definition, and his "How to use it", if it has one, without its label.
const defOf = e => e.blocks[0].slice(1)
const howTo = e => e.blocks.find(b => b[0] === 'ul')?.[1].find(li => Array.isArray(li[0]) && li[0][0] === 'b' && flat(li[0]).trim() === 'How to use it:')?.slice(1)

// Players by slug (the players index), for the faces in the text.
const Players = createContext(null)

// The chart's head crop, round.
function Face({ p, size, ring = EDGE }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, flex: 'none', borderRadius: '50%', overflow: 'hidden', background: p.headshot ? `${headCrop(p)}, ${PORTRAIT_BG}` : PORTRAIT_BG, boxShadow: `0 0 0 1.5px ${ring}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 9, color: DIM }}>
      {p.headshot ? null : <NoFace team={p.team} />}
    </span>
  )
}

// A player Ben names: his face before the name, both a link to his profile, opening on the
// season the text means (scripts/glossary-doc.mjs dates each mention).
function Named({ slug, text, season }) {
  const p = useContext(Players)?.get(slug)
  return (
    <Link to={`/player/${slug}`} state={season && { season }} className="gl-named" style={{ color: INK, whiteSpace: 'nowrap' }}>
      <span aria-hidden="true" style={{ display: 'inline-block', width: 18, height: 18, marginRight: 5, verticalAlign: -4, borderRadius: '50%', background: p?.headshot ? `${headCrop(p)}, ${PORTRAIT_BG}` : PORTRAIT_BG, boxShadow: `0 0 0 1px ${EDGE}` }} />
      {text}
    </Link>
  )
}

function Rich({ n }) {
  if (typeof n === 'string') return n
  if (n[0] === 'player') return <Named slug={n[1]} text={n[2]} season={n[3]} />
  const kids = n.slice(1).map((k, i) => <Rich key={i} n={k} />)
  return n[0] === 'b' ? <strong style={{ fontWeight: 700, color: INK }}>{kids}</strong> : <em>{kids}</em>
}
const rich = items => items.map((k, i) => <Rich key={i} n={k} />)

// Year-to-year stability, Ben's strip: every stat in the glossary a gray dot (drawn once, as
// the track's background), the line he marks, and these stats in blue, under his images'
// caption.
function Strip({ title, rows, stability }) {
  const track = useMemo(() => {
    const dots = stability.all.map(v => `<circle cx='${stripX(v)}' cy='8' r='2.6' fill='${FAINT}' fill-opacity='.4'/>`).join('')
    const mark = stripX(stability.mark)
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='16'><line x1='0' x2='100%' y1='8' y2='8' stroke='${RULE}' stroke-width='1.5'/>${dots}<line x1='${mark}' x2='${mark}' y1='0' y2='16' stroke='${DIM}' stroke-width='1.5'/></svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  }, [stability])
  return (
    <figure style={{ margin: '14px 0 4px' }}>
      {title && <figcaption style={{ ...label, fontSize: 10, color: INK, marginBottom: 8 }}>{title}</figcaption>}
      <div className="gl-strip" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 210px) minmax(0, 1fr) 34px', alignItems: 'center', gap: '6px 14px' }}>
        {rows.map(([name, v]) => [
          <span key={`${name}n`} style={{ fontFamily: SANS, fontSize: 12, lineHeight: 1.3, color: DIM }}>{name}</span>,
          <span key={`${name}t`} style={{ position: 'relative', height: 16, background: track }}>
            <span style={{ position: 'absolute', left: stripX(v), top: 3, width: 10, height: 10, marginLeft: -5, borderRadius: '50%', background: BLUE, boxShadow: '0 0 0 2px #232120' }} />
          </span>,
          <span key={`${name}v`} style={{ fontFamily: MONO, fontSize: 12, fontWeight: 700, color: BLUE, textAlign: 'right' }}>{v.toFixed(2).replace(/^0/, '')}</span>
        ])}
      </div>
      <figcaption style={{ ...label, fontSize: 9.5, letterSpacing: '.06em', textTransform: 'none', color: FAINT, marginTop: 8 }}>Year-to-year stability · gray dots: every stat in this glossary · line: average (.81)</figcaption>
    </figure>
  )
}

function Table({ head, rows }) {
  const cell = { padding: '7px 0 7px 18px', borderBottom: `1px solid ${RULE}`, textAlign: 'right', verticalAlign: 'bottom' }
  return (
    <div style={{ overflowX: 'auto', margin: '4px 0 20px' }}>
      <table style={{ width: '100%', maxWidth: 600, borderCollapse: 'collapse', fontFamily: MONO, fontSize: 13, color: SOFT }}>
        <thead>
          <tr>{head.map((c, i) => <th key={i} style={{ ...cell, ...label, fontSize: 10, fontWeight: 400, color: FAINT, borderBottom: `1px solid ${EDGE}`, ...(i ? null : { textAlign: 'left', paddingLeft: 0 }) }}>{rich(c)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, j) => (
            <tr key={j}>{r.map((c, i) => <td key={i} style={{ ...cell, ...(i ? null : { textAlign: 'left', paddingLeft: 0, fontFamily: SANS, color: INK, whiteSpace: 'nowrap' }) }}>{rich(c)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// A run of Ben's blocks. His headings read as an article's subheads, but one over a table
// (Overall, Offense, Defense) is the table's caption.
function Blocks({ blocks, stability }) {
  return blocks.map((b, i) => {
    const [kind, ...rest] = b
    if (kind === 'p') return <p key={i} style={prose}>{rich(rest)}</p>
    if (kind === 'h4' && blocks[i + 1]?.[0] === 'table') return <h4 key={i} style={{ ...label, fontSize: 12, color: INK, margin: '28px 0 10px' }}>{rich(rest)}</h4>
    if (kind === 'h4') return <h4 key={i} style={{ margin: '40px 0 12px', fontFamily: SANS, fontSize: 20, fontWeight: 700, letterSpacing: '-.01em', color: INK }}>{rich(rest)}</h4>
    if (kind === 'h5') return <h5 key={i} style={{ margin: '22px 0 8px', fontFamily: SANS, fontSize: 14, fontWeight: 600, color: DIM }}>{rich(rest)}</h5>
    if (kind === 'table') return <Table key={i} head={rest[0]} rows={rest[1]} />
    if (kind === 'strip') return <Strip key={i} {...rest[0]} stability={stability} />
    return (
      <ul key={i} style={{ margin: '0 0 14px', padding: 0, listStyle: 'none' }}>
        {rest[0].map((li, j) => (
          <li key={j} style={{ ...prose, margin: '0 0 8px', paddingLeft: 18, position: 'relative' }}>
            <span aria-hidden="true" style={{ position: 'absolute', left: 2, top: 9, width: 5, height: 5, background: FAINT }} />
            {rich(li)}
          </li>
        ))}
      </ul>
    )
  })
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
      <ol key={n} className="gl-runs" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map((r, i) => (
          <li key={r.slug} className="gl-run" style={{ '--i': i, padding: i ? '0 14px' : '0 14px 0 0', borderLeft: i ? `1px solid ${RULE}` : 0 }}>
            <Link to={`/player/${r.slug}`} state={{ season: r.from }} title={r.name} style={{ display: 'block', color: INK }}>
              <div className="gl-run-face" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <Face p={r} size={68} ring={i ? EDGE : BLUE} />
                <span style={{ ...label, fontSize: 10, color: FAINT }}>{String(i + 1).padStart(2, '0')}</span>
              </div>
              <div className="gl-run-v" style={{ marginTop: 10, fontFamily: MONO, fontSize: 15, fontWeight: 700, color: i ? INK : BLUE }}>{fmt(stat, r.v)}</div>
              <div style={{ marginTop: 3, fontFamily: SANS, fontSize: 12, fontWeight: 700, lineHeight: 1.3 }}>{r.name}</div>
              <div style={{ marginTop: 3, ...label, fontSize: 10, color: FAINT }}>{runText(r)}</div>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

// Who's best at an entry's stats, one at a time when it has several.
function Best({ labels, data }) {
  const [pick, setPick] = useState(labels[0])
  const s = data.stats[pick]
  const value = { fontFamily: MONO, fontSize: 13, fontWeight: 600, color: INK }
  // The + stats are scaled so 100 is an average rotation player: their league average and
  // top 10% say nothing the scale doesn't.
  const scaled = pick.endsWith('+')
  return (
    <div style={{ borderTop: `1px solid ${RULE}`, padding: '16px 16px 24px', background: '#2a2826' }}>
      {labels.length > 1 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', marginBottom: 12, marginLeft: -10 }}>
          {labels.map(l => <button key={l} type="button" className="lb-cat" aria-pressed={l === pick} onClick={() => setPick(l)} style={{ textTransform: 'none', fontSize: 11 }}>{l}</button>)}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 18px', ...label }}>
        {!scaled && s.avg !== null && <span>League avg <span style={value}>{fmt(s, s.avg)}</span></span>}
        {!scaled && s.top10 !== null && <span>Top 10% <span style={{ ...value, color: BLUE }}>{fmt(s, s.top10)}</span></span>}
        {s.record && (
          <Link to={`/player/${s.record.slug}`} state={{ season: s.record.season }} className="gl-record" style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', color: DIM }}>
            Record <Face p={s.record} size={20} />
            <span style={{ fontFamily: SANS, fontSize: 13, fontWeight: 700, letterSpacing: 0, textTransform: 'none', color: INK }}>{s.record.name}</span>
            <span style={value}>{fmt(s, s.record.v)}</span><span><span className="gl-dot">· </span>{seasonText(s.record.season)}</span>
          </Link>
        )}
      </div>
      {s.runs && s.runs[data.peaks[0]].length > 0 && <div style={{ marginTop: 20 }}><Runs key={pick} runs={s.runs} stat={s} peaks={data.peaks} /></div>}
    </div>
  )
}

function Toggle({ open, onClick, name }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} more on ${name}`}
      style={{ marginLeft: 'auto', width: 24, height: 24, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: `1px solid ${open ? INK : EDGE}`, background: 'transparent', color: open ? INK : DIM, cursor: 'pointer', fontFamily: MONO, fontSize: 13, lineHeight: 1 }}>
      {open ? '−' : '+'}
    </button>
  )
}

function Entry({ e, labels, data, open, toggle }) {
  const use = howTo(e)
  return (
    <article id={e.id} style={{ borderTop: `1px solid ${RULE}`, scrollMarginTop: 'calc(var(--head-h) + 20px)' }}>
      <div style={{ padding: '18px 16px', background: open ? '#2a2826' : 'transparent' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <h3 style={{ margin: 0, fontFamily: MONO, fontSize: 15, fontWeight: 700, letterSpacing: '.02em', color: INK }}>{e.name}</h3>
          {(use || labels.length > 0) && <Toggle open={open} onClick={toggle} name={e.name} />}
        </div>
        <p style={{ ...prose, margin: 0, maxWidth: 720 }}>{rich(defOf(e))}</p>
        {open && use && (
          <p style={{ ...prose, position: 'relative', margin: '10px 0 0', paddingLeft: 24, maxWidth: 696 }}>
            <span aria-hidden="true" style={{ position: 'absolute', left: 5, top: -6, width: 11, height: 18, borderLeft: `1px solid ${FAINT}`, borderBottom: `1px solid ${FAINT}` }} />
            {rich(use)}
          </p>
        )}
      </div>
      {open && labels.length > 0 && <Best labels={labels} data={data} />}
    </article>
  )
}

const LIFT = 'lift-how-it-works'

// Ben's doc with the board's stats, and the players index for the faces.
function useDoc() {
  const [doc, setDoc] = useState(null)
  const [failed, setFailed] = useState(false)
  const [players, setPlayers] = useState(null)
  useEffect(() => {
    Promise.all([import('./lib/glossaryDoc.json'), fetchGlossary()]).then(([text, data]) => setDoc({ ...text.default, data }), () => setFailed(true))
    fetchPlayers().then(list => setPlayers(new Map((list || []).map(p => [p.slug, p]))), () => {})
  }, [])
  return { doc, failed, players }
}

function Head({ at }) {
  return (
    <header className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)', borderBottom: `1px solid ${RULE}` }}>
      <BrandMark />
      <SiteNav at={at} />
    </header>
  )
}

// The lede opens by spelling LIFT out: the name bold, and in the words, the letter each gives it.
const SPELLED = 'LIFT (Lineup Impact from Fit+Talent)'
function Spelled() {
  const b = { fontWeight: 700 }
  return <><b style={b}>LIFT</b> (<b style={b}>L</b>ineup <b style={b}>I</b>mpact from <b style={b}>F</b>it+<b style={b}>T</b>alent)</>
}
const lede = nodes => (typeof nodes[0] === 'string' && nodes[0].startsWith(SPELLED)
  ? <><Spelled />{rich([nodes[0].slice(SPELLED.length), ...nodes.slice(1)])}</>
  : rich(nodes))

const h1 = { margin: 0, fontFamily: SANS, fontSize: 44, fontWeight: 800, letterSpacing: '-.02em', color: INK }

// Ben's LIFT essay, as an article (his heading's "how it works" dropped, his opening
// paragraph its lede, his stability strip the carryover chart), its + opening onto who's
// best at the four LIFTs.
export function Lift() {
  const { doc, failed, players } = useDoc()
  const [open, setOpen] = useState(false)
  const s = doc?.sections.find(x => x.id === LIFT)
  const labels = s ? s.stats.filter(l => doc.data.stats[l]) : []
  // His stability strip gives way to the carryover chart, which works the numbers out.
  const strip = s ? s.blocks.findIndex(b => b[0] === 'strip') : -1
  const cut = strip < 0 ? s?.blocks.length : strip
  return (
    <main className="page-main" style={{ maxWidth: 1600, margin: '0 auto', padding: '0 var(--page-pad)' }}>
      <Head at="lift" />
      <article style={{ maxWidth: 720, margin: '0 auto', padding: '44px 0 120px' }}>
        {failed && <p style={label}>LIFT didn’t load. Try again in a moment.</p>}
        {s && (
          <Players.Provider value={players}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
              <h1 style={h1}>LIFT</h1>
              {labels.length > 0 && <Toggle open={open} onClick={() => setOpen(o => !o)} name="LIFT" />}
            </div>
            {open && <div style={{ marginBottom: 28 }}><Best labels={labels} data={doc.data} /></div>}
            <p style={{ ...prose, margin: '0 0 20px', fontSize: 18, lineHeight: 1.55, color: INK }}>{lede(s.blocks[0].slice(1))}</p>
            <Blocks blocks={s.blocks.slice(1, cut)} stability={doc.stability} />
            <Carryover players={players} />
            <Blocks blocks={s.blocks.slice(cut + 1)} stability={doc.stability} />
          </Players.Provider>
        )}
      </article>
    </main>
  )
}

export default function Glossary() {
  const { doc, failed, players } = useDoc()
  const [find, setFind] = useState('')
  const [open, setOpen] = useState(() => new Set())
  const [active, setActive] = useState(null)
  const sections = useRef({})
  // Each section with the entries the search leaves; the long sections stay while their text has it.
  const shown = useMemo(() => {
    if (!doc) return []
    const q = fold(find.trim())
    const has = (name, blocks) => !q || fold(name).includes(q) || fold(blocks.map(blockText).join(' ')).includes(q)
    return doc.sections.filter(s => s.id !== LIFT).map(s => ({ ...s, hits: s.entries.filter(e => has(e.name, [['p', ...defOf(e), ' ', ...(howTo(e) || [])]])), whole: !s.entries.length && has(s.name, s.blocks) }))
  }, [doc, find])
  const visible = shown.filter(s => s.whole || s.hits.length)
  // The section whose top is under the top third of the window is lit on the left.
  useEffect(() => {
    if (!doc) return
    const io = new IntersectionObserver(es => {
      const e = es.filter(x => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (e) setActive(e.target.dataset.id)
    }, { rootMargin: '-25% 0px -65% 0px' })
    for (const el of Object.values(sections.current)) if (el) io.observe(el)
    return () => io.disconnect()
  }, [doc, shown])
  const toggle = id => setOpen(o => {
    const next = new Set(o)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const jump = id => document.getElementById(id).scrollIntoView({ behavior: 'smooth', block: 'start' })
  const lit = visible.some(s => s.id === active) ? active : visible[0]?.id
  const statsOf = ids => (ids || []).filter(l => doc.data.stats[l])
  return (
    <main className="page-main" style={{ maxWidth: 1600, margin: '0 auto', padding: '0 var(--page-pad)' }}>
      <Head at="glossary" />
      <div style={{ maxWidth: 1080, margin: '0 auto', padding: '44px 0 120px' }}>
        <h1 style={h1}>Glossary</h1>
        <label style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 10, maxWidth: 520, height: 40, padding: '0 12px', border: `1px solid ${EDGE}` }}>
          <span aria-hidden="true" style={{ ...label, color: FAINT }}>Find</span>
          <input className="lb-find" value={find} onChange={e => setFind(e.target.value)} aria-label="Search stats" placeholder="a stat, or what it measures" spellCheck={false}
            style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: INK, fontFamily: MONO, fontSize: 14, caretColor: 'var(--accent)' }} />
        </label>
        {failed && <p style={{ ...label, marginTop: 40 }}>The glossary didn’t load. Try again in a moment.</p>}
        {doc && (
          <Players.Provider value={players}>
            <div className="gl-body" style={{ marginTop: 40, display: 'grid', gridTemplateColumns: '210px minmax(0, 1fr)', gap: 48, alignItems: 'start' }}>
              <nav className="gl-nav" aria-label="Sections" style={{ position: 'sticky', top: 'calc(var(--head-h) + 24px)', maxHeight: 'calc(100vh - var(--head-h) - 48px)', overflowY: 'auto', scrollbarWidth: 'none', display: 'flex', flexDirection: 'column', gap: 2 }}>
                {shown.map(s => {
                  const on = s.whole || s.hits.length
                  return (
                    <div key={s.id} style={{ display: 'contents' }}>
                      <button type="button" onClick={() => jump(s.id)} disabled={!on} aria-current={s.id === lit ? 'true' : undefined}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', border: 0, background: 'transparent', textAlign: 'left', cursor: on ? 'pointer' : 'default', fontFamily: MONO, fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', color: !on ? '#6a645e' : s.id === lit ? INK : DIM, fontWeight: s.id === lit ? 700 : 400 }}>
                        <span aria-hidden="true" style={{ width: 6, height: 6, flex: 'none', background: s.id === lit ? INK : 'transparent', border: `1px solid ${s.id === lit ? INK : 'transparent'}` }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</span>
                        {s.entries.length > 0 && <span style={{ marginLeft: 'auto', color: FAINT, fontWeight: 400 }}>{s.hits.length}</span>}
                      </button>
                      {s.id === lit && s.hits.length > 0 && (
                        <div className="gl-sub" style={{ display: 'flex', flexDirection: 'column', margin: '0 0 6px 14px', paddingLeft: 10, borderLeft: `1px solid ${RULE}` }}>
                          {s.hits.map(e => (
                            <button key={e.id} type="button" onClick={() => jump(e.id)}
                              style={{ padding: '3px 0', border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', fontFamily: MONO, fontSize: 11, color: FAINT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {e.short}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </nav>
              <div>
                {!visible.length && <p style={{ ...label, margin: 0 }}>No stat matches “{find}”</p>}
                {visible.map(s => {
                  const group = doc.data.groups.find(g => g.name === s.name)
                  const labels = statsOf(s.stats)
                  return (
                    <section key={s.id} id={s.id} ref={el => { sections.current[s.id] = el }} data-id={s.id} style={{ marginBottom: 56, scrollMarginTop: 'calc(var(--head-h) + 20px)' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
                        <h2 style={{ margin: 0, fontFamily: SANS, fontSize: 26, fontWeight: 800, letterSpacing: '-.01em', color: INK }}>{s.name}</h2>
                        {group && <Link to={`/leaderboard?group=${group.id}`} style={{ marginLeft: 'auto', ...label, color: SOFT }}>View on leaderboard →</Link>}
                        {labels.length > 0 && <Toggle open={open.has(s.id)} onClick={() => toggle(s.id)} name={s.name} />}
                      </div>
                      {open.has(s.id) && <div style={{ marginBottom: 20 }}><Best labels={labels} data={doc.data} /></div>}
                      {s.blocks.length > 0 && (s.whole || !find.trim()) && (
                        <div style={{ maxWidth: 720, marginBottom: 8 }}>
                          <Blocks blocks={s.blocks} stability={doc.stability} />
                        </div>
                      )}
                      {s.hits.length > 0 && (
                        <div style={{ borderBottom: `1px solid ${RULE}` }}>
                          {s.hits.map(e => <Entry key={e.id} e={e} labels={statsOf(e.stats)} data={doc.data} open={open.has(e.id)} toggle={() => toggle(e.id)} />)}
                        </div>
                      )}
                    </section>
                  )
                })}
              </div>
            </div>
          </Players.Provider>
        )}
      </div>
    </main>
  )
}
