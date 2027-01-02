import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { headshotUrl } from '../api.js'
import { rowAge } from '../lib/age.js'
import { behind } from '../lib/board.js'
import { asset } from '../lib/static.js'
import { TEAM_NAMES } from '../lib/teams.js'
import { MONO, fmt, heat } from '../lib/format.js'
import { define } from '../lib/glossary.js'
import { boardNames, ranked } from '../lib/leaderboard.js'
import NoFace from './NoFace.jsx'
import { useDeltaCells } from '../useDeltaCells.js'
import Gloss from './Gloss.jsx'

// The Leaderboard's table, compact: rank (in the sorted stat, among the whole season), the player (his team and position small under his name), his age, games and minutes that season,
// then the picked group's stats; the player and his details take the room the board's widest values need
// (the whole board's, so turning a page doesn't move them), the stats share the rest; the rank, player and his details stay put when the stats scroll
// sideways. A header sorts by its stat, best first, and again for worst first. A
// header keeps one size whatever the group or sort: two lines at most, the sorted one
// marked by colour and a rule (not weight), with room kept for its arrow; neighbouring
// stats over the same rolling window sit under one bracket that names it. A cell is shaded by its percentile as the profile's stat tables are (lib/format.js heat:
// blue above the middle, orange below; a style stat, neither, in grey), and a Footprint
// swing that clears the noise carries a small square. `pct`: each cell shows its percentile
// instead of its value. A row is a player, a team (`byTeam`), or a player-season when the board has a
// row per season (`doc.many`, with a season column); rows carry their id (data-id), so
// the page can light the one under the pointer in the scatter. The stats' sideways
// scroll shows on a rail of its own under the stats alone (the browser's bar is hidden,
// index.css). A long board's page control (`pager`) sits in the Player header. A stat's
// head carries its percentile filter (`filters`: label -> the top share kept), marked
// there while on. A column with two sides (Lonestar's change: `sub`, its on and off) opens
// them beside it from a small box in its head's top corner, each headed by its side (`head`,
// shown as the star's: w/ Star, w/o Star), the three framed together.
const INK = '#ece8e3'
const DIM = '#a09a93'
const FAINT = '#7a746e'
const RULE = '#3d3a37'
const label = { fontFamily: MONO, fontSize: 8.5, letterSpacing: '.08em', color: DIM, textTransform: 'uppercase' }
const PORTRAIT_BG = 'radial-gradient(circle at 50% 38%, #1e1d1e 0%, #18181a 55%, #131314 100%)'
// The rank column's width, held by a box in each of its cells (a table squeezed for room
// would narrow the column, and the sticky player column, set this far from the left,
// would then cover the next).
const RANK_W = 32
// A phone's width (index.css turns the stats' snapping off there too).
const NARROW = '(max-width: 600px)'
// A style stat's shade: how far from the middle, in grey.
const plain = p => `rgba(201,195,188,${((Math.abs(p - 50) / 50) * 0.32).toFixed(2)})`
// His age and counts, a column each, sorted by as a stat is (lib/leaderboard.js OWN); `MOST`: what's first, and last.
const BIO = [['AGE', p => rowAge(p) ?? '—'], ['GP', p => p.gp ?? '—'], ['MIN', p => (p.mp === null ? '—' : p.mp.toLocaleString())]]
const CLUB_HEAD = { AGE: ['AGE', 'Average age, by minutes'], GP: ['PLAYERS', 'Players on the board'], MIN: ['MIN', 'Their minutes, added up'] }
const MOST = { AGE: ['oldest', 'youngest'], GP: ['most games', 'fewest'], MIN: ['most minutes', 'fewest'] }

// A rolling window's bracket, drawn a header at a time: a rule along the top of each of
// its columns, turned down at the first and last, the window named once at its left.
function Bracket({ years, start, end }) {
  const line = `1px solid ${FAINT}`
  return (
    <>
      <span aria-hidden="true" style={{ position: 'absolute', top: 6, height: 4, left: start ? 6 : 0, right: end ? 6 : 0, borderTop: line, borderLeft: start ? line : 0, borderRight: end ? line : 0 }} />
      {start && (
        <span title={`Rolling ${years}-season window: this season and the ${years === 2 ? 'one' : years - 1} before it`}
          style={{ ...label, position: 'absolute', top: 1, left: 10, padding: '0 3px', fontSize: 7.5, lineHeight: '10px', background: '#262422' }}>
          {years}YR
        </span>
      )}
    </>
  )
}

// The stats' sideways scroll: a rule along the table's foot under the stats alone (from
// `held`, the held columns' width), the part on show a solid block on it. Drag the block,
// or click the rule for the next or last page. Nothing when the stats all fit. The
// scroll stops on a column's start, just clear of the held block (index.css snaps it).
function Rail({ scroller, held, span }) {
  const [view, setView] = useState(null)
  useEffect(() => {
    const el = scroller.current
    const read = () => setView({ at: el.scrollLeft, shown: el.clientWidth - held, total: el.scrollWidth - held, width: el.clientWidth })
    read()
    el.addEventListener('scroll', read, { passive: true })
    const watch = new ResizeObserver(read)
    watch.observe(el)
    watch.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', read)
      watch.disconnect()
    }
  }, [scroller, held])
  if (!view || view.total <= view.shown + 1) return null
  const track = view.width - held - 1
  const thumb = Math.max(24, (view.shown / view.total) * track)
  const x = (view.at / (view.total - view.shown)) * (track - thumb)
  const drag = e => {
    e.preventDefault()
    e.stopPropagation()
    const el = scroller.current
    const from = e.clientX
    const start = el.scrollLeft
    const per = (view.total - view.shown) / (track - thumb)
    const move = m => { el.scrollLeft = start + (m.clientX - from) * per }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }
  const page = e => {
    const r = e.currentTarget.getBoundingClientRect()
    scroller.current.scrollBy({ left: (e.clientX - r.left < x ? -1 : 1) * view.shown, behavior: 'smooth' })
  }
  return (
    <tfoot>
      <tr>
        <td colSpan={span} style={{ position: 'sticky', bottom: 0, zIndex: 4, height: 11, padding: 0, borderTop: `1px solid ${RULE}` }}>
          <div style={{ position: 'sticky', left: 0, width: view.width, height: 11 }}>
            <div role="scrollbar" aria-orientation="horizontal" aria-label="Scroll the stats" aria-valuenow={Math.round((view.at / (view.total - view.shown)) * 100)}
              onPointerDown={page} style={{ position: 'absolute', left: held, right: 0, top: 0, bottom: 0, cursor: 'pointer', borderLeft: `1px solid ${RULE}` }}>
              <span className="lb-rail-thumb" onPointerDown={drag} style={{ position: 'absolute', top: 3, height: 4, left: x, width: thumb, background: DIM, cursor: 'grab' }} />
            </div>
          </div>
        </td>
      </tr>
    </tfoot>
  )
}

// His headshot in a circle, as the profile's top bar has it. In a row it's also his mark on
// the chart (`onMark`): a click puts his face there, and rings his circle while it's there.
function Face({ p, marked, onMark }) {
  const Tag = onMark ? 'button' : 'span'
  return (
    <Tag {...(onMark && { type: 'button', className: 'lb-face', 'aria-pressed': !!marked, 'aria-label': `Mark ${p.name} on the chart`, title: marked ? 'Marked on the chart: click to unmark' : 'Mark on the chart', onClick: e => { e.stopPropagation(); onMark(p.slug) } })}
      style={{ width: 20, height: 20, flex: 'none', padding: 0, borderRadius: '50%', background: PORTRAIT_BG, border: `1px solid ${marked ? '#141312' : '#544f4b'}`, boxShadow: marked ? `0 0 0 1.5px ${INK}` : 'none', overflow: 'hidden', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 7, color: DIM }}>
      {p.headshot
        ? <img src={headshotUrl(p.slug, 100, p.headshotVersion, p.headshot)} alt="" width={20} height={20} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 12%' }} />
        : <NoFace team={p.team} />}
    </Tag>
  )
}

// Lonestar's stars, those he was without (`stars`: each team's, with its seasons; Min off
// and Min on are the row's own, `mins` their labels): a star's small face tucked onto his,
// and over it the whole of them.
// Seasons in full, a run of them as its first and last ('2016-17 – 2017-18').
const yrs = seasons => {
  const runs = []
  for (const s of seasons) {
    const last = runs[runs.length - 1]
    if (last && Number(s.slice(0, 4)) === Number(last[1].slice(0, 4)) + 1) last[1] = s
    else runs.push([s, s])
  }
  return runs.map(([a, b]) => (a === b ? a : `${a} – ${b}`)).join(', ')
}
function Mini({ who, size, style }) {
  return (
    <span style={{ width: size, height: size, flex: 'none', borderRadius: '50%', overflow: 'hidden', background: PORTRAIT_BG, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: size * 0.36, color: DIM, ...style }}>
      {who.headshot
        ? <img src={headshotUrl(who.slug || who.face, 100, who.headshotVersion, who.headshot)} alt="" width={size} height={size} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 12%' }} />
        : <NoFace team={who.team} />}
    </span>
  )
}
function Without({ p, parts, mins, doc }) {
  const [at, setAt] = useState(null)
  const tip = useRef(null)
  const show = e => {
    const r = e.currentTarget.getBoundingClientRect()
    setAt({ left: r.right + 10, mid: r.top + r.height / 2, top: null })
  }
  // Centred on his face, but kept on screen.
  useLayoutEffect(() => {
    if (!at || at.top !== null) return
    const h = tip.current.offsetHeight
    setAt(a => ({ ...a, top: Math.max(8, Math.min(window.innerHeight - h - 8, a.mid - h / 2)) }))
  }, [at])
  const min = l => {
    const x = p.v[doc.labels.indexOf(l)]
    return x === null || x === undefined ? '—' : Math.round(x).toLocaleString()
  }
  return (
    <span onPointerEnter={show} onPointerLeave={() => setAt(null)} style={{ position: 'relative', flex: 'none', display: 'inline-flex' }}>
      <Face p={p} />
      <Mini who={parts[0].stars[0]} size={11} style={{ position: 'absolute', right: -4, bottom: -3, boxShadow: '0 0 0 1.5px #1f1d1c' }} />
      {at && createPortal(
        <div ref={tip} role="tooltip" style={{ position: 'fixed', left: at.left, top: at.top ?? at.mid, visibility: at.top === null ? 'hidden' : 'visible', zIndex: 40, minWidth: 220, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 9, background: '#1f1d1c', border: '1px solid #837d76', boxShadow: '0 8px 24px rgba(0,0,0,.5)', fontFamily: MONO, pointerEvents: 'none' }}>
          <span style={{ fontSize: 8.5, letterSpacing: '.12em', color: FAINT, textTransform: 'uppercase' }}>Without</span>
          {parts.map((pt, i) => (
            <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={{ display: 'flex', flex: 'none' }}>{pt.stars.map((t, j) => <Mini key={j} who={t} size={26} style={{ marginLeft: j ? -7 : 0, border: '1px solid #544f4b' }} />)}</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700, color: INK, whiteSpace: 'nowrap' }}>{pt.stars.map(t => t.name).join(' + ')}</span>
                <span style={{ fontSize: 9.5, letterSpacing: '.06em', color: DIM }}>{pt.team} · {yrs(pt.seasons)}</span>
              </span>
            </span>
          ))}
          <span style={{ display: 'flex', gap: 14, paddingTop: 8, borderTop: `1px solid ${RULE}`, fontSize: 9.5, letterSpacing: '.06em', color: DIM, textTransform: 'uppercase' }}>
            <span><span style={{ color: INK, fontWeight: 700 }}>{min(mins[0])}</span> min without</span>
            <span><span style={{ color: INK, fontWeight: 700 }}>{min(mins[1])}</span> with</span>
          </span>
        </div>,
        document.body
      )}
    </span>
  )
}

const CELL = { height: 28, padding: '0 7px', borderBottom: `1px solid ${RULE}`, whiteSpace: 'nowrap' }
// A group with offense and defense stats (Footprint's, by `side`) parts them: a rule down
// the first defensive column's left, and over each side's first header its name.
const sideAt = (doc, group, i) => (i >= 0 && i < group.stats.length ? doc.stats[group.stats[i]].side : undefined)
const turnsDef = (doc, group, i) => sideAt(doc, group, i) === 'def' && sideAt(doc, group, i - 1) === 'off'
const sideStarts = (doc, group, i) => sideAt(doc, group, i) && sideAt(doc, group, i) !== sideAt(doc, group, i - 1)
const stick = left => ({ position: 'sticky', left, zIndex: 1 })
// A held column at its measured offset (`lefts`); on a phone only the player is held.
const lockOf = (lefts, narrow) => k => (lefts.length && !narrow ? stick(lefts[k]) : {})
// The held block's right edge, a rule the stats slide under.
// The sort arrow hangs in the head's right padding, so a label ends where its numbers do.
const SORT_ARROW = { width: 7, marginRight: -7, flex: 'none', textAlign: 'left' }
const edge = i => (i === BIO.length - 1 ? { borderRight: `1px solid ${RULE}` } : {})

// An opened column (its change, then its sides) is framed: solid rules down the change's left
// and the last side's right (and along their heads' top), a dashed one between the change and
// its sides.
const SIDES = { On: 'w/ Star', Off: 'w/o Star' }
const opened = (doc, stats, i) => !!doc.stats[stats[i]].sub && stats[i + 1] === doc.stats[stats[i]].sub[0]
const sideRule = (doc, stats, i, color) => {
  const { head } = doc.stats[stats[i]]
  if (opened(doc, stats, i)) return { borderLeft: `1px solid ${color}` }
  if (head === 'On') return { borderLeft: `1px dashed ${color}` }
  return head === 'Off' ? { borderRight: `1px solid ${color}` } : {}
}

// A player's row. Its own component, kept while its props hold, so when the drawn rows
// move (Leaderboard.jsx) only the newly drawn ones are made.
// A traded player's opens into a row per team (`split`: whether it's open; `onSplit`), each
// (`part`) under his name's place with the team's. `club`: a team's own row; `of`: the team a
// player's row sits under.
const Row = memo(function Row({ p, name, rank, selected, onPick, marked, onMark, doc, group, sortLabel, pct, narrow, lefts, bioCh, split, onSplit, part = false, club = false, of: team }) {
  const lock = lockOf(lefts, narrow)
  const yr = doc.many ? 1 : 0
  const lit = new Set(p.lit || [])
  return (
    <tr data-id={team ? `${team}|${p.id}` : p.id} className={`lb-row${part || team ? ' lb-part' : ''}`} aria-selected={selected} onClick={() => onPick(p.id)}>
      <td className="lb-num" style={{ ...CELL, ...stick(0), padding: 0, textAlign: 'center', color: DIM, fontSize: 10.5 }}><span style={{ display: 'inline-block', width: RANK_W }}>{part || team ? '' : rank ?? '—'}</span></td>
      <td style={{ ...CELL, ...stick(RANK_W), padding: '0 8px 0 4px', borderRight: `1px solid ${RULE}` }}>
        {club ? <button type="button" className="lb-club" aria-expanded={split} aria-label={`${split ? 'Hide' : 'Show'} the ${name}’s players`} onClick={e => { e.stopPropagation(); onPick(p.id) }}>
          <img src={asset(`logos/color/${p.team}.png`)} alt="" width={20} height={20} />
          <span style={{ width: narrow ? 116 : 158 }}>{narrow ? name.split(' ').pop() : name}</span>
          <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true"><path d={split ? 'M0 4.5h9' : 'M0 4.5h9M4.5 0v9'} stroke="currentColor" strokeWidth="1.2" /></svg>
        </button> : part ? <span style={{ display: 'flex', alignItems: 'center', gap: 7, paddingLeft: 27, color: '#b8b2ab', fontSize: 11 }}><span aria-hidden="true" style={{ color: FAINT }}>└</span>with {p.team}</span> : <span className={team ? 'lb-of' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          {group.mins && p.stars && p.stars[group.id] ? <Without p={p} parts={p.stars[group.id]} mins={group.mins} doc={doc} /> : <Face p={p} marked={marked} onMark={onMark} />}
          <span style={{ flex: 'none', display: 'flex', flexDirection: 'column' }}>
            <span style={{ width: narrow ? 116 : 144, lineHeight: '14px', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700, color: INK, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
            <Under p={p} split={split} onSplit={onSplit} bare={!!team} />
          </span>
          {p.era && <span style={{ flex: 'none', fontFamily: MONO, fontSize: 10.5, color: DIM, letterSpacing: '.04em' }}>’{p.era[0].slice(5)}{p.era[1] !== p.era[0] && `–’${p.era[1].slice(5)}`}</span>}
        </span>}
      </td>
      {doc.many && <td style={{ ...CELL, ...lock(0), color: '#b8b2ab', fontSize: 10.5 }}>’{p.season.slice(5)}</td>}
      {BIO.map(([l, of], i) => <td key={l} style={{ ...CELL, ...lock(yr + i), minWidth: `calc(${bioCh[i]}ch + 15px)`, textAlign: 'right', color: sortLabel === l ? INK : DIM, fontWeight: sortLabel === l ? 600 : 400, fontSize: 11.5, ...edge(i) }}>{of(p)}</td>)}
      {group.stats.map((l, i) => {
        const k = doc.labels.indexOf(l)
        const stat = doc.stats[l]
        const v = p.v[k]
        const pc = p.p[k]
        const shade = v === null || pc === null ? undefined : stat.neutral ? plain(pc) : heat(pc)
        return (
          <td key={l} data-cell={l} style={{ ...CELL, textAlign: 'right', background: shade, ...(turnsDef(doc, group, i) ? { borderLeft: '1px solid #544f4b' } : {}), ...sideRule(doc, group.stats, i, '#837d76'), color: v === null ? FAINT : INK, fontWeight: sortLabel === l ? 600 : 400 }}>
            {lit.has(k) && <span aria-label="clears the noise" style={{ display: 'inline-block', width: 4, height: 4, marginRight: 5, verticalAlign: 2, background: INK }} />}
            {pct ? (v === null || pc === null ? '—' : pc) : fmt(stat, v)}
          </td>
        )
      })}
    </tr>
  )
})

// Under his name: his team (a traded player's opens his teams; none under his team's own row,
// `bare`) and position. His
// offensive role (Ben's, whole) opens from his position at once on a point (Gloss).
function Under({ p, split, onSplit, bare }) {
  return (
    <span className="lb-under" style={{ lineHeight: '11px', fontSize: 9, letterSpacing: 0 }}>
      {bare ? null : onSplit && p.teams ? <Split open={split} p={p} toggle={onSplit} /> : p.team}
      {p.pos && <>{!bare && ' · '}{p.role ? <Gloss term="Offensive role" note={p.role}>{p.pos}</Gloss> : p.pos}</>}
    </span>
  )
}

// '2 TM', opening his row into one per team.
function Split({ open, p, toggle }) {
  return (
    <button type="button" className="lb-split" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} ${p.name} by team`} title={open ? 'Hide each team' : p.teams.join(' · ')} onClick={e => { e.stopPropagation(); toggle(p.id) }}>
      {p.team}<span aria-hidden="true" style={{ fontSize: 7 }}>{open ? '▲' : '▼'}</span>
    </button>
  )
}

// The percentile filter's mark: three bars narrowing, a sieve, in its holder's colour (the
// accent where a filter is on: a stat's head here, its group's tab in Leaderboard.jsx).
export function FilterMark({ size = 9 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 9 9" style={{ display: 'block', flex: 'none' }}>
      <rect x="0" y="0.5" width="9" height="1.6" fill="currentColor" />
      <rect x="2" y="3.7" width="5" height="1.6" fill="currentColor" />
      <rect x="3.6" y="6.9" width="1.8" height="1.6" fill="currentColor" />
    </svg>
  )
}

// A disclosure triangle in a two-sided column's top right corner: pointing right, it opens
// its sides beside it; pointing back, it closes them.
function Expand({ open, stat, toggle }) {
  return (
    <button type="button" className="lb-expand" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} ${stat} with and without the star`} title={open ? 'Hide w/ and w/o Star' : 'Show w/ and w/o Star'} onClick={toggle}
      style={{ position: 'absolute', top: 2, right: 2, width: 14, height: 14, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 0, background: 'transparent', color: open ? DIM : '#5f5a55', cursor: 'pointer' }}>
      <svg width="4" height="6" viewBox="0 0 5 8" aria-hidden="true" style={{ transform: open ? 'scaleX(-1)' : 'none' }}>
        <path d="M0 0l5 4-5 4z" fill="currentColor" />
      </svg>
    </button>
  )
}

// A stat's percentile filter: keep the rows in its top 75%, 50% or 25% on the board, or all.
// Its mark sits at the head's foot (faint until the head is hovered, lit in the accent with
// its share while on) and opens a panel drawn over the page (the table's box would cut it
// off); a press outside, Escape or a scroll closes it.
const SHARES = [[null, 'All'], [0.75, 'Top 75%'], [0.5, 'Top 50%'], [0.25, 'Top 25%']]
const PANEL_W = 260
function ColumnFilter({ stat, share, set }) {
  const btn = useRef(null)
  const panel = useRef(null)
  const [at, setAt] = useState(null)
  useEffect(() => {
    if (!at) return
    const close = () => setAt(null)
    const outside = e => { if (!panel.current.contains(e.target) && !btn.current.contains(e.target)) close() }
    const escape = e => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    document.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      document.removeEventListener('scroll', close, true)
    }
  }, [at])
  return (
    <>
      <button ref={btn} type="button" className={`lb-filter${share ? ' lb-filter-on' : ''}`} aria-haspopup="dialog" aria-expanded={!!at}
        aria-label={`Filter ${stat} by percentile${share ? `: top ${share * 100}%` : ''}`} title={share ? `Top ${share * 100}% in ${stat}` : `Filter by ${stat}`}
        onClick={() => setAt(a => (a ? null : btn.current.getBoundingClientRect()))}
        style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 3, height: 13, padding: '0 2px', border: 0, background: 'transparent', color: share ? 'var(--accent)' : DIM, fontFamily: MONO, fontSize: 8, fontWeight: 700, letterSpacing: '.04em', cursor: 'pointer' }}>
        <FilterMark />{share && <span>{share * 100}</span>}
      </button>
      {at && createPortal(
        <div ref={panel} role="dialog" aria-label={`Filter ${stat}`}
          style={{ position: 'fixed', top: at.bottom + 6, left: Math.max(16, Math.min(at.left, document.documentElement.clientWidth - 16 - PANEL_W)), width: PANEL_W, zIndex: 40, display: 'flex', flexDirection: 'column', gap: 10, padding: 12, background: '#1f1d1c', border: '1px solid #837d76', boxShadow: '0 8px 24px rgba(0,0,0,.5)', fontFamily: MONO }}>
          <span style={{ ...label, display: 'flex', alignItems: 'center', gap: 6, color: INK }}><FilterMark />{stat}</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', border: '1px solid #544f4b' }}>
            {SHARES.map(([s, name], i) => (
              <button key={name} type="button" className="lb-group" aria-pressed={s === (share || null)} onClick={() => { set(stat, s); setAt(null) }}
                style={{ height: 28, padding: 0, border: 0, borderLeft: i ? '1px solid #544f4b' : 0, background: s === (share || null) ? '#3a3734' : 'transparent', color: s === (share || null) ? INK : DIM, fontFamily: MONO, fontSize: 9.5, fontWeight: s === (share || null) ? 700 : 400, letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' }}>{name}</button>
            ))}
          </div>
          <span style={{ ...label, fontSize: 8, color: FAINT }}>By percentile on the board · filters add up across stats</span>
        </div>,
        document.body
      )}
    </>
  )
}

// A stat head's least width: its name on two lines (LIFT / ON TM), beside its filter and arrow.
const headWidth = name => {
  const words = name.split(/\s|(?<=-)/)
  const lines = words.map((_, i) => Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length))
  return Math.max(58, Math.ceil(Math.min(...lines) * 6.5 + 42))
}

function LeaderTable({ doc, byTeam, find, setFind, partOf, group, rows, pager, rank, sortLabel, reverse, onSort, picked, onPick, marked, onMark, scroller, pct = false, filters = {}, setFilter }) {
  const head = { position: 'sticky', top: 0, zIndex: 2, height: 46, boxSizing: 'border-box', padding: '15px 7px 6px', borderBottom: `1px solid ${RULE}`, textAlign: 'right', verticalAlign: 'bottom' }
  // The season and details columns stay put where they sit: each held at its own offset,
  // measured (they're as wide as their widest value, which a span's totals widen).
  const headRow = useRef(null)
  const [lefts, setLefts] = useState([])
  useLayoutEffect(() => {
    // The columns before each: the rank, the player, then the held ones. Their widths are
    // added up (a held cell's own position includes how far it's been held, so it can't
    // be read back); the last entry is the whole held block's width.
    const lead = [...headRow.current.children].slice(0, 2 + headRow.current.querySelectorAll('th[data-lock]').length)
    const measure = () => setLefts(was => {
      const now = []
      let x = 0
      lead.forEach((th, i) => {
        if (i >= 2) now.push(x)
        x += th.getBoundingClientRect().width
      })
      now.push(x)
      return now.join() === was.join() ? was : now
    })
    measure()
    const watch = new ResizeObserver(measure)
    for (const th of lead) watch.observe(th)
    return () => watch.disconnect()
  }, [doc.many])
  // On a phone the details would fill the screen, leaving no room for the stats: only the
  // rank and player stay put there, and the names are shorter.
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches)
  useEffect(() => {
    const m = window.matchMedia(NARROW)
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  const lock = lockOf(lefts, narrow)
  const held = !lefts.length ? 0 : narrow ? lefts[0] : lefts[lefts.length - 1]
  const yr = doc.many ? 1 : 0
  // Each detail column's widest value on the whole board (in characters: the table is
  // monospaced), so a page of short values doesn't narrow it.
  const bioCh = useMemo(() => BIO.map(([, of]) => Math.max(1, ...doc.players.map(p => String(of(p)).length))), [doc])
  const names = useMemo(() => boardNames(byTeam ? doc.players.flatMap(t => t.members) : doc.players), [doc, byTeam])
  // The opened columns, and the group's columns with each one's sides after it.
  const [open, setOpen] = useState(() => new Set())
  const toggle = l => setOpen(o => {
    const next = new Set(o)
    if (next.has(l)) next.delete(l)
    else next.add(l)
    return next
  })
  // The traded players' rows opened by team.
  const [split, setSplit] = useState(() => new Set())
  const onSplit = useCallback(id => setSplit(o => {
    const next = new Set(o)
    if (!next.delete(id)) next.add(id)
    return next
  }), [])
  // The stats on show, without those the last 30 days can't have (`na`).
  const shown = useMemo(() => ({ ...group, stats: group.stats.flatMap(l => (open.has(l) && doc.stats[l].sub ? [l, ...doc.stats[l].sub] : [l])).filter(l => !doc.stats[l].na) }), [group, open, doc])
  const body = useDeltaCells((id, l) => {
    const p = !byTeam && rows.find(x => x.id === id)
    return p ? behind(doc, p, l) : null
  })
  return (
    <table className="lb-table" style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', fontFamily: MONO, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
      <thead>
        <tr ref={headRow}>
          <th className="lb-num" style={{ ...head, ...stick(0), zIndex: 3, width: '1%', paddingLeft: 0, paddingRight: 0, textAlign: 'center' }}><span style={{ ...label, display: 'inline-block', width: RANK_W }}>#</span></th>
          <th style={{ ...head, ...stick(RANK_W), zIndex: 3, width: '1%', textAlign: 'left', borderRight: `1px solid ${RULE}` }}>
            <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
              <label className="lb-find-head">
                <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M10.3 10.3 15 15" stroke="currentColor" strokeWidth="1.8" /></svg>
                <input value={find} onChange={e => setFind(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setFind('') }} aria-label={byTeam ? 'Find a team, or a player’s' : 'Find a player'} placeholder={byTeam ? 'Find team' : 'Find player'} spellCheck={false} />
                {find && <button type="button" onClick={() => setFind('')} aria-label="Clear the search">×</button>}
              </label>{pager}
            </span>
          </th>
          {doc.many && <th data-lock style={{ ...head, ...lock(0), zIndex: narrow ? 2 : 3, width: '1%', textAlign: 'left' }}><span style={label}>Yr</span></th>}
          {BIO.map(([name], i) => <th key={name} data-lock style={{ ...head, ...lock(yr + i), zIndex: narrow ? 2 : 3, width: '1%', textAlign: 'right', ...edge(i), ...(sortLabel === name && { boxShadow: `inset 0 -2px 0 ${INK}` }) }} aria-sort={sortLabel === name ? (reverse ? 'ascending' : 'descending') : 'none'}>
            <button type="button" className="lb-head-cell" onClick={() => onSort(name)} title={byTeam ? CLUB_HEAD[name][1] : sortLabel === name ? `Sorted ${MOST[name][reverse ? 1 : 0]} first; click for ${MOST[name][reverse ? 0 : 1]} first` : `Sort ${MOST[name][0]} first`}
              style={{ ...label, display: 'flex', width: '100%', justifyContent: 'flex-end', padding: '0 0 0 10px', border: 0, background: 'transparent', cursor: 'pointer', color: sortLabel === name ? INK : DIM }}>
              {byTeam ? CLUB_HEAD[name][0] : name}<span aria-hidden="true" style={{ ...SORT_ARROW, color: sortLabel === name ? INK : 'transparent' }}>{reverse ? '↑' : '↓'}</span>
            </button>
          </th>)}
          {shown.stats.map((l, i) => {
            const on = sortLabel === l
            const years = doc.stats[l].years
            // A side's head is its side; a change's Δ stays on its name's last line.
            const part = doc.stats[l].head
            const name = part ? SIDES[part] : l.replace(/ Δ$/, '\u00a0Δ')
            const yearsAt = j => (j >= 0 && j < shown.stats.length ? doc.stats[shown.stats[j]].years : null)
            return (
              <th key={l} data-stat={l} style={{ ...head, minWidth: part ? 46 : headWidth(name), scrollSnapAlign: 'start', scrollMarginLeft: held, boxShadow: on ? `inset 0 -2px 0 ${INK}` : 'none', ...(turnsDef(doc, shown, i) ? { borderLeft: '1px solid #837d76' } : {}), ...sideRule(doc, shown.stats, i, '#837d76'), ...(part || opened(doc, shown.stats, i) ? { borderTop: '1px solid #837d76' } : {})}} aria-sort={on ? (reverse ? 'ascending' : 'descending') : 'none'}>
                {years && <Bracket years={years} start={yearsAt(i - 1) !== years} end={yearsAt(i + 1) !== years} />}
                {doc.stats[l].sub && <Expand open={open.has(l)} stat={l} toggle={() => toggle(l)} />}
                {sideStarts(doc, shown, i) && <span style={{ position: 'absolute', top: 4, left: 7, fontSize: 8, letterSpacing: '.14em', color: '#837d76', whiteSpace: 'nowrap' }}>{doc.stats[l].side === 'def' ? 'DEFENSE' : 'OFFENSE'}</span>}
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4 }}>
                  {setFilter && <ColumnFilter stat={l} share={filters[l]} set={setFilter} />}
                  <button type="button" className="lb-head-cell" onClick={() => onSort(l)} title={on ? 'Sorted best first; click for worst first' : 'Sort by this stat, best first'}
                    style={{ ...label, display: 'flex', width: '100%', alignItems: 'flex-end', justifyContent: 'flex-end', padding: '0 0 0 10px', border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'right', lineHeight: 1.25, color: on ? INK : DIM }}>
                    <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={define(l) || doc.stats[l].desc ? `${l}: ${define(l) || doc.stats[l].desc}` : l}>{name}</span>
                    <span aria-hidden="true" style={{ ...SORT_ARROW, color: on ? INK : 'transparent' }}>{reverse ? '↑' : '↓'}</span>
                  </button>
                </div>
              </th>
            )
          })}
        </tr>
      </thead>
      <tbody ref={body}>
        {rows.flatMap(p => {
          const open = !!partOf && !!p.teams && split.has(p.id)
          const row = { onPick, onMark, doc, group: shown, sortLabel, pct, narrow, lefts, bioCh }
          // A team, opened by a click into its players on the board, in the table's order, each a
          // row as he has among the players.
          if (byTeam) {
            const on = split.has(p.id)
            return [
              <Row key={p.id} {...row} p={p} name={TEAM_NAMES[p.team] || p.team} rank={rank.get(p.id)} selected={false} onPick={onSplit} club split={on} />,
              ...(on ? ranked(doc, p.members, sortLabel, reverse).map(m => <Row key={`${p.id}|${m.id}`} {...row} p={m} name={names.get(m.slug)} selected={picked === m.id} marked={marked.has(m.slug)} of={p.id} />) : [])
            ]
          }
          return [
            <Row key={p.id} {...row} p={p} name={names.get(p.slug)} rank={rank.get(p.id)} selected={picked === p.id} marked={marked.has(p.slug)} split={open} onSplit={partOf ? onSplit : undefined} />,
            ...(open ? p.teams.map(t => partOf(p, t)).filter(Boolean).map(s => <Row key={`${p.id}|${s.team}`} {...row} p={s} part />) : [])
          ]
        })}
      </tbody>
      {/* With no one left (a search), an unseen row keeps the columns their widths. */}
      {!rows.length && doc.players[0] && (
        <tbody aria-hidden="true" style={{ visibility: 'collapse' }}>
          <Row p={doc.players[0]} name="" doc={doc} group={shown} narrow={narrow} lefts={lefts} bioCh={bioCh} club={byTeam} />
        </tbody>
      )}
      {scroller && lefts.length > 0 && <Rail scroller={scroller} held={held} span={2 + yr + BIO.length + shown.stats.length} />}
    </table>
  )
}

export default memo(LeaderTable)
