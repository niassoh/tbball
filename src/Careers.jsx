import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchLeaderboard, fetchLeaderboardSeasons, headshotUrl } from './api.js'
import { SHAPES, TIME, alikeOf, careersOf, column, domainOf, middle98, peakOf, pctlPos, shapesOf, teammatesOf } from './lib/careers.js'
import { axisOf } from './lib/leaderboard.js'
import { MONO, fmt } from './lib/format.js'
import { ROLES, hasRole, mainRole, shortRole } from './lib/role.js'
import { fold } from './lib/search.js'
import { initials } from './lib/teams.js'
import { useSeasonType } from './useSeasonType.js'
import CareerChart from './components/CareerChart.jsx'
import { AxisPicker } from './components/LeaderScatter.jsx'
import ModeSwitch from './components/ModeSwitch.jsx'
import SeasonToggle from './components/SeasonToggle.jsx'
import BrandMark from './components/BrandMark.jsx'
import SiteNav from './components/SiteNav.jsx'

// Career Trajectories: every career on the season boards (1996-97 on; lib/careers.js) at
// once, any stat up the side and time across (a season, his age, his year of career). Up
// to six players are channels,
// each in a colour of its own (the first green, the rest quieter); a channel's colour is who he is, never better or worse
// (position says that), so the channels keep clear of the site's blue (better), orange
// (worse) and the playoffs' gold. Beside the chart, for the stat on show: each
// channel's peak and prime, and the stat's
// group as small charts that put any of its stats up the side; or, choosing a player, the
// explorer (Explorer). All of it lives in the URL
// (?p=slug,slug,,slug&x=age&y=BPM&scale=pctl&smooth=1), so a view is a link.
const INK = '#ece8e3'
const DIM = '#a09a93'
const FAINT = '#7a746e'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const label = { fontFamily: MONO, fontSize: 9, letterSpacing: '.12em', color: DIM, textTransform: 'uppercase' }
const PORTRAIT_BG = 'radial-gradient(circle at 50% 38%, #1e1d1e 0%, #18181a 55%, #131314 100%)'
// The first player, the one the page is about, in the site's green at full strength; the
// others he's compared with in quieter tones, so he leads.
const CHANNELS = ['#97c197', '#a898c4', '#c9b994', '#86aeb5', '#d28aae', '#a88466']
// Six at most: past that the lines tangle and the quiet tones run together.
const MAX = CHANNELS.length
const TRY = ['lebron-james', 'stephen-curry', 'nikola-jokic', 'tim-duncan']
const X_MODES = [['season', 'Season'], ['age', 'Age'], ['career', 'Career yr']]
const SMOOTH = [['1', '1Y'], ['3', '3Y']]
const DEFAULTS = { x: 'career', y: 'LIFT', scale: 'raw', smooth: '3' }
const surname = n => n.split(' ').slice(1).join(' ') || n
const shortYears = (a, b) => `’${a.slice(5)}–’${b.slice(5)}`
const titled = slug => slug.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ')

// Play: the chart drawn across from its start, a year at a time (CareerChart); playing, it
// stops it.
function Play({ playing, set, disabled }) {
  return (
    <button type="button" aria-pressed={playing} disabled={disabled} onClick={() => set(!playing)} title={playing ? 'Stop' : 'Play the careers across, a year at a time'}
      style={{ height: 30, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', border: `1px solid ${playing ? INK : EDGE}`, background: playing ? '#3a3734' : 'transparent', color: playing ? INK : DIM, fontFamily: MONO, fontSize: 9, fontWeight: playing ? 700 : 500, letterSpacing: '.12em', textTransform: 'uppercase', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1 }}>
      <svg aria-hidden="true" width="8" height="8" viewBox="0 0 8 8">{playing ? <rect width="8" height="8" fill="currentColor" /> : <path d="M0 0L8 4L0 8Z" fill="currentColor" />}</svg>
      {playing ? 'Stop' : 'Play'}
    </button>
  )
}

// The careers, built once a session for each season type: 30 boards, about 2 MB.
const built = {}
// Players (slugs, in channel order) as the chart's channels, those not on the boards left out.
const channelsOf = (store, slugs) => slugs.map((slug, i) => {
  const pl = slug && store.bySlug.get(slug)
  return pl ? { letter: slug, color: CHANNELS[i], pl } : null
}).filter(Boolean)

// A ten-step meter in a channel's colour, its cells lighting in turn (index.css .pc-step).
function Meter({ pc, color, delay = 0 }) {
  const lit = pc === null ? 0 : Math.max(1, Math.round(pc / 10))
  return (
    <span aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 2 }}>
      {Array.from({ length: 10 }, (_, i) => <span key={i} className={i < lit ? 'pc-step' : undefined} style={{ height: 4, background: i < lit ? color : '#34312e', '--d': `${delay + i * 40}ms` }} />)}
    </span>
  )
}

function Face({ pl, size = 22 }) {
  return (
    <span style={{ width: size, height: size, flex: 'none', borderRadius: '50%', overflow: 'hidden', background: PORTRAIT_BG, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 8, color: DIM }}>
      {pl.headshot ? <img src={headshotUrl(pl.slug, 100, pl.headshotVersion, pl.headshot)} alt="" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 12%' }} /> : initials(pl.name)}
    </span>
  )
}

// A channel's portrait: a square tile on the portraits' charcoal, framed in a hairline and
// standing on a bar of his colour, like a sample pad lit in its track's colour.
function Portrait({ pl, color, size = 56, res = 400 }) {
  return (
    <span style={{ position: 'relative', width: size, height: size, flex: 'none', boxSizing: 'border-box', overflow: 'hidden', background: PORTRAIT_BG, border: `1px solid ${EDGE}`, boxShadow: `inset 0 -3px 0 ${color}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 11, color: DIM }}>
      {pl.headshot
        ? <img src={headshotUrl(pl.slug, res, pl.headshotVersion, pl.headshot)} alt="" width={size} height={size} style={{ position: 'absolute', inset: 0, width: '100%', height: 'calc(100% - 3px)', objectFit: 'cover', objectPosition: '50% 14%' }} />
        : initials(pl.name)}
    </span>
  )
}

// The players, as chips sized to their names: the first (the one the page is about) in
// green and washed in it, the rest quieter. A name clicked opens the explorer to swap him
// for another, his chip outlined in the meantime; + ADD PLAYER opens it for another player
// (`adding`, lit while it's open), up to MAX. A chip's square is hollow when he has no value
// in the stat up the side.
function Slots({ slots, store, y, x, playoffs, playerPath, remove, clear, editing, setEditing, adding }) {
  const k = store ? store.labels.indexOf(y) : -1
  const next = CHANNELS[slots.length]
  return (
    // One line (index.css .cg-chips; a phone's wraps), the chips' names giving way, cut
    // short, when there's too little room.
    <div role="group" aria-label="Players" className="cg-chips" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 1 }}>
      {slots.map((slug, i) => {
        const color = CHANNELS[i]
        const swapping = editing === i
        const pl = store ? store.bySlug.get(slug) : null
        const has = pl && k >= 0 && pl.rows.some(r => r.v[k] !== null && r.v[k] !== undefined)
        const note = swapping ? 'Choosing…' : !store ? null : !pl ? (playoffs ? 'Not on the playoff boards' : 'Not on the boards') : x === 'age' && !pl.born ? 'No birth date' : x === 'career' && pl.censored ? 'Began before ’97' : null
        const name = pl ? pl.name : titled(slug)
        return (
          <span key={slug} style={{ flex: '0 1 auto', minWidth: 0, maxWidth: 260, height: 34, display: 'flex', alignItems: 'center', gap: 8, padding: '0 6px 0 0', boxSizing: 'border-box', border: swapping ? `1px dashed ${color}` : `1px solid color-mix(in srgb, ${color} ${i ? 35 : 55}%, transparent)`, background: `color-mix(in srgb, ${color} ${i ? 7 : 14}%, transparent)` }}>
            <span style={{ alignSelf: 'stretch', width: 5, flex: 'none', background: color }} />
            {pl && <Face pl={pl} size={24} />}
            <span title={has ? undefined : `No ${y}`} style={{ width: 9, height: 9, flex: 'none', border: `1.5px solid ${color}`, background: has ? color : 'transparent' }} />
            <button type="button" className="cg-name-btn" aria-pressed={swapping} onClick={() => setEditing(swapping ? null : i)} title={swapping ? 'Keep him' : 'Swap for another player'}
              style={{ display: 'flex', flexDirection: 'column', minWidth: 0, padding: 0, border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
              <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{surname(name)}</span>
              {note && <span style={{ ...label, fontSize: 7.5, color: swapping ? color : FAINT, whiteSpace: 'nowrap' }}>{note}</span>}
            </button>
            <Link to={playerPath(slug)} aria-label={`${name}'s profile`} title="Profile"
              style={{ flex: 'none', marginLeft: 4, fontFamily: MONO, fontSize: 11, color: DIM, textDecoration: 'none' }}>↗</Link>
            <button type="button" aria-label={`Remove ${name}`} onClick={() => remove(i)}
              style={{ flex: 'none', width: 18, height: 18, padding: 0, border: 0, background: 'transparent', color: DIM, fontFamily: MONO, fontSize: 13, lineHeight: 1, cursor: 'pointer' }}>×</button>
          </span>
        )
      })}
      {slots.length < MAX && (
        <button type="button" aria-pressed={adding} onClick={() => setEditing(adding && slots.length ? null : slots.length)}
          style={{ flex: 'none', height: 34, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', border: `1px ${adding ? 'solid' : 'dashed'} ${adding ? next : EDGE}`, background: adding ? `color-mix(in srgb, ${next} 10%, transparent)` : 'transparent', color: adding ? INK : '#b8b2ab', fontFamily: MONO, fontSize: 9.5, letterSpacing: '.12em', textTransform: 'uppercase', cursor: 'pointer' }}>
          <span style={{ width: 9, height: 9, border: `1.5px solid ${next}` }} />+ Add player
        </button>
      )}
      {slots.length > 1 && (
        <button type="button" className="cg-clear" onClick={clear} title="Remove every player"
          style={{ flex: 'none', height: 34, padding: '0 6px', border: 0, background: 'transparent', color: FAINT, fontFamily: MONO, fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase', cursor: 'pointer' }}>Clear all</button>
      )}
    </div>
  )
}

// The explorer: every career on the boards to browse for one to chart, in the side panel
// while it's open, beside the chart, which draws the career under the pointer as it would
// go in (`setPreview`). Careers come by offensive role (his main one, by minutes;
// lib/role.js), the era he played in, the shape of his career in the stat up the side
// (lib/careers.js SHAPES), and from the players on the chart: the careers most like one's,
// his teammates. Each lens counts what it would leave beside the others; a search looks
// across everyone, the best first. Best by default is a prime (his best three seasons in a
// row, lib/careers.js peakOf), as one season can be a fluke (a short playoff run's most of
// all). A card is a career at a glance: its years and role, its line in the stat
// (percentiles, the league's median dashed, the prime shaded, the peak a tick) and the
// figure it's sorted by. `close`: null with no one on the chart (there's nothing else to
// show).
const PAGE = 48
const byPeak = (a, b) => b.top - a.top || b.best - a.best
const byPrime = (a, b) => b.prime - a.prime || b.primeV - a.primeV || byPeak(a, b)
const SORTS = {
  prime: byPrime,
  peak: byPeak,
  seasons: (a, b) => b.pl.rows.length - a.pl.rows.length || byPrime(a, b),
  recent: (a, b) => b.pl.rows[b.pl.rows.length - 1].year - a.pl.rows[a.pl.rows.length - 1].year || byPrime(a, b)
}
// Eras to browse by: eight seasons each from the boards' first, the last up to now.
const erasOf = store => {
  const ys = store.seasons.map(s => Number(s.slice(0, 4)) + 1)
  const out = []
  for (let a = ys[0]; a <= ys[ys.length - 1]; a += 8) out.push([a, Math.min(a + 7, ys[ys.length - 1])])
  return out
}
const yy = n => `’${String(n).slice(2)}`

function Lens({ name, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '6px 12px' }}>
      <span style={{ ...label, fontSize: 8 }}>{name}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{children}</div>
    </div>
  )
}

function Chip({ on, n, set, title, color, children }) {
  const none = !on && n === 0
  return (
    <button type="button" className="cx-chip" aria-pressed={on} onClick={set} title={title} disabled={none}
      style={{ height: 26, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 9px', border: `1px solid ${on ? INK : EDGE}`, background: on ? '#3a3734' : 'transparent', boxShadow: on ? 'inset 0 -2px 0 var(--accent)' : 'none', color: on ? INK : '#b8b2ab', fontFamily: MONO, fontSize: 9, fontWeight: on ? 700 : 500, letterSpacing: '.1em', textTransform: 'uppercase', cursor: none ? 'not-allowed' : 'pointer', opacity: none ? 0.35 : 1 }}>
      {color && <span style={{ width: 7, height: 7, flex: 'none', background: color }} />}
      {children}
      {n !== undefined && <span style={{ color: FAINT, fontWeight: 400 }}>{n.toLocaleString()}</span>}
    </button>
  )
}

// A career's card: picked, it goes on the chart; on it already (`on`, his colour), it's lit,
// and picked again it comes off (`drop`).
function Card({ s, k, st, i, color, on, pick, drop, setPreview, peakFirst }) {
  const { pl, pk } = s
  const rows = pl.rows
  const from = rows[0].year
  const to = rows[rows.length - 1].year
  const X = yr => (to === from ? 50 : 3 + ((yr - from) / (to - from)) * 94)
  const Y = p => 21 - (p / 100) * 18
  const runs = []
  rows.forEach(r => {
    const p = r.p[k]
    if (p === null || p === undefined) return
    const run = runs[runs.length - 1]
    if (run && r.year - run[run.length - 1][0] === 1) run.push([r.year, p])
    else runs.push([[r.year, p]])
  })
  const top = pk.peak === null ? null : rows[pk.peak]
  const run = pk.run
  const [fig, when] = !peakFirst && run && run.v !== null
    ? [fmt(st, run.v), shortYears(rows[run.from].season, rows[run.to].season)]
    : top ? [fmt(st, top.v[k]), yy(top.year)] : ['—', null]
  const hot = on || color
  const peek = on ? undefined : () => setPreview(pl.slug)
  const leave = on ? undefined : () => setPreview(null)
  return (
    <button type="button" className="cx-card" aria-pressed={!!on} onClick={() => (on ? drop(pl.slug) : pick(pl.slug))} onMouseEnter={peek} onMouseLeave={leave} onFocus={peek} onBlur={leave}
      title={on ? `Take ${pl.name} off the chart` : `Chart ${pl.name}`}
      style={{ '--c': hot, '--i': i, display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', gap: '8px 9px', alignItems: 'center', padding: 8, border: `1px solid ${on ? `color-mix(in srgb, ${on} 55%, transparent)` : RULE}`, background: on ? `color-mix(in srgb, ${on} 9%, transparent)` : 'transparent', textAlign: 'left', cursor: 'pointer' }}>
      <Portrait pl={pl} color={on || EDGE} size={40} res={100} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: on || INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pl.name}</span>
        <span style={{ ...label, fontSize: 7.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortYears(rows[0].season, rows[rows.length - 1].season)} · {on ? <><span className="cx-on">On the chart</span><span className="cx-off">Remove ×</span></> : shortRole(s.role)}</span>
      </span>
      <span style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'flex-end', gap: 8, minWidth: 0 }}>
        <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" style={{ flex: 1, minWidth: 0, height: 24, display: 'block' }}>
          {run && <rect x={X(rows[run.from].year) - 1.5} width={X(rows[run.to].year) - X(rows[run.from].year) + 3} y={0} height={24} fill={hot} fillOpacity={0.07} />}
          <line x1={0} x2={100} y1={Y(50)} y2={Y(50)} stroke={EDGE} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
          {top && <line x1={X(top.year)} x2={X(top.year)} y1={Y(top.p[k])} y2={24} stroke={hot} strokeOpacity={0.5} vectorEffect="non-scaling-stroke" />}
          {runs.map((run, j) => (run.length > 1
            ? <polyline key={j} className="cx-spark" points={run.map(([a, p]) => `${X(a)},${Y(p)}`).join(' ')} fill="none" stroke={on || DIM} strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            : <line key={j} className="cx-spark" x1={X(run[0][0]) - 1.5} x2={X(run[0][0]) + 1.5} y1={Y(run[0][1])} y2={Y(run[0][1])} stroke={on || DIM} strokeWidth={2} vectorEffect="non-scaling-stroke" />))}
        </svg>
        <span style={{ flex: 'none', textAlign: 'right', lineHeight: 1 }}>
          <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600, color: when ? INK : FAINT }}>{fig}</span>
          {when && <span style={{ ...label, fontSize: 7.5, color: FAINT, marginLeft: 4 }}>{when}</span>}
        </span>
      </span>
    </button>
  )
}

function Explorer({ store, y, slots, target, choose, drop, setPreview, close, focus }) {
  const [q, setQ] = useState('')
  const [role, setRole] = useState(null)
  const [era, setEra] = useState(null)
  const [shape, setShape] = useState(null)
  // From a player on the chart: { kind: 'alike' | 'mates', slug }.
  const [near, setNear] = useState(null)
  const [sort, setSort] = useState('prime')
  const [shown, setShown] = useState({ key: '', n: PAGE })
  const k = store.labels.indexOf(y)
  const st = store.stats[y]
  const eras = useMemo(() => erasOf(store), [store])
  const all = useMemo(() => store.players.map(pl => {
    const pk = peakOf(store, pl, y)
    const main = mainRole(pl.rows)
    const v = pk.peak === null ? null : pl.rows[pk.peak].v[k]
    const signed = x => (x === null || x === undefined ? -Infinity : st.lowerBetter ? -x : x)
    // By percentile, the value breaking a tie (the stars share the 99th).
    return { pl, pk, role: main, roles: new Set(ROLES.filter(r => hasRole(main, r))), shapes: shapesOf(store, pl, pk), top: pk.peak === null ? -1 : pl.rows[pk.peak].p[k], best: signed(v), prime: pk.run ? pk.run.p : -1, primeV: signed(pk.run && pk.run.v) }
  }), [store, y, k, st])
  const nearOn = near && slots.includes(near.slug) ? near : null
  const order = useMemo(() => {
    if (!nearOn) return null
    const pl = store.bySlug.get(nearOn.slug)
    return new Map((nearOn.kind === 'alike' ? alikeOf(store, pl) : teammatesOf(store, pl)).map((o, j) => [o.slug, j]))
  }, [store, nearOn])
  const sortOn = sort === 'near' && !order ? 'prime' : sort
  const f = fold(q.trim())
  const view = useMemo(() => {
    const inEra = (s, e) => s.pl.rows.some(r => r.year >= eras[e][0] && r.year <= eras[e][1])
    const fits = (s, skip) => (skip === 'role' || !role || s.roles.has(role))
      && (skip === 'era' || era === null || inEra(s, era))
      && (skip === 'shape' || !shape || s.shapes.has(shape))
      && (!order || order.has(s.pl.slug))
    const count = (skip, has) => all.reduce((n, s) => n + (fits(s, skip) && has(s) ? 1 : 0), 0)
    const pool = all.filter(s => fits(s, 'role')).sort(byPrime)
    const roles = ROLES.map(r => {
      const of = pool.filter(s => s.roles.has(r))
      return { r, n: of.length, faces: of.slice(0, 3).map(s => s.pl) }
    })
    const named = s => fold(s.pl.name).split(' ').some(w => w.startsWith(f))
    const list = f
      ? all.filter(s => fold(s.pl.name).includes(f)).sort((a, b) => named(b) - named(a) || byPrime(a, b))
      : all.filter(s => fits(s)).sort(sortOn === 'near' ? (a, b) => order.get(a.pl.slug) - order.get(b.pl.slug) : SORTS[sortOn])
    return { roles, eraN: eras.map((_, e) => count('era', s => inEra(s, e))), shapeN: SHAPES.map(([key]) => count('shape', s => s.shapes.has(key))), list }
  }, [all, eras, role, era, shape, order, f, sortOn])

  useEffect(() => {
    if (!close) return undefined
    const key = e => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [close])

  const key = [f, role, era, shape, nearOn && `${nearOn.kind} ${nearOn.slug}`, sortOn].join('|')
  const n = shown.key === key ? shown.n : PAGE
  const color = CHANNELS[target]
  const onChart = new Map(slots.map((slug, i) => [slug, CHANNELS[i]]))
  const charted = slots.map((slug, i) => ({ pl: store.bySlug.get(slug), color: CHANNELS[i] })).filter(c => c.pl)
  const swapping = target < slots.length ? store.bySlug.get(slots[target]) : null
  const lensed = role || era !== null || shape || nearOn
  const clearAll = () => { setRole(null); setEra(null); setShape(null); setNear(null) }
  const pickFirst = () => { const s = view.list.find(o => !onChart.has(o.pl.slug)); if (s) choose(s.pl.slug) }
  const sorts = [...(order ? [['near', nearOn.kind === 'alike' ? 'Most alike' : 'Most together']] : []), ['prime', `Best 3 ${y}`], ['peak', 'Peak'], ['seasons', 'Seasons'], ['recent', 'Recent']]

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px 8px' }}>
        <span style={{ width: 9, height: 9, flex: 'none', border: `1.5px solid ${color}`, background: `color-mix(in srgb, ${color} 25%, transparent)` }} />
        <span style={{ ...label, fontSize: 8.5, color: INK, fontWeight: 700, whiteSpace: 'nowrap' }}>{swapping ? `Swap ${surname(swapping.name)} for` : slots.length ? 'Add a player' : 'Choose a career'}</span>
        <span style={{ ...label, fontSize: 8, color: FAINT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{all.length.toLocaleString()} on the boards</span>
        {close && (
          <button type="button" className="cx-chip" onClick={close} title="Back to peak & prime (Esc)"
            style={{ marginLeft: 'auto', flex: 'none', height: 24, padding: '0 8px', border: `1px solid ${EDGE}`, background: 'transparent', color: '#b8b2ab', fontFamily: MONO, fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase', cursor: 'pointer' }}>Done</button>
        )}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 36, margin: '0 12px 6px', padding: '0 10px', border: `1px solid ${f ? INK : EDGE}`, background: '#1f1d1c', color: DIM }}>
        <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none' }}>
          <circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.3 10.3 15 15" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') pickFirst() }} autoFocus={focus} spellCheck={false}
          aria-label="Find a player" placeholder="Find a player, or browse below"
          style={{ flex: 1, minWidth: 0, height: '100%', padding: 0, border: 0, outline: 'none', background: 'transparent', color: INK, fontFamily: MONO, fontSize: 11, letterSpacing: '.06em' }} />
        {q && <button type="button" aria-label="Clear the search" onClick={() => setQ('')} style={{ flex: 'none', padding: 0, border: 0, background: 'transparent', color: DIM, fontFamily: MONO, fontSize: 13, cursor: 'pointer' }}>×</button>}
      </label>

      {/* The lenses, set back while a search looks past them. */}
      <div style={{ opacity: f ? 0.4 : 1, transition: 'opacity .2s ease' }}>
        <Lens name="Offensive role · his main one">
          <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 4 }}>
            {view.roles.map(({ r, n: count, faces }) => {
              const on = role === r
              const none = !on && !count
              return (
                <button key={r} type="button" className="cx-tile" aria-pressed={on} disabled={none} onClick={() => setRole(on ? null : r)} title={r}
                  style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, padding: '7px 8px', border: `1px solid ${on ? INK : RULE}`, background: on ? '#3a3734' : 'transparent', boxShadow: on ? 'inset 0 -2px 0 var(--accent)' : 'none', textAlign: 'left', cursor: none ? 'not-allowed' : 'pointer', opacity: none ? 0.35 : 1 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 6, width: '100%' }}>
                    <span style={{ ...label, fontSize: 8.5, color: on ? INK : '#b8b2ab', fontWeight: on ? 700 : 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortRole(r)}</span>
                    <span style={{ ...label, fontSize: 8, color: FAINT }}>{count.toLocaleString()}</span>
                  </span>
                  <span style={{ display: 'flex', height: 20 }}>
                    {faces.map((pl, j) => <span key={pl.slug} style={{ marginLeft: j ? -6 : 0, borderRadius: '50%', boxShadow: '0 0 0 1.5px #262422', display: 'inline-flex' }}><Face pl={pl} size={20} /></span>)}
                  </span>
                </button>
              )
            })}
          </div>
        </Lens>
        <Lens name="Played in">
          {eras.map(([a, b], e) => <Chip key={a} on={era === e} n={view.eraN[e]} set={() => setEra(era === e ? null : e)} title={`A season on the boards from ${a - 1}–${String(a).slice(2)} to ${b - 1}–${String(b).slice(2)}`}>{yy(a)}–{yy(b)}</Chip>)}
        </Lens>
        <Lens name={`Career shape · in ${y}`}>
          {SHAPES.map(([id, name, tip], j) => <Chip key={id} on={shape === id} n={view.shapeN[j]} set={() => setShape(shape === id ? null : id)} title={tip}>{name}</Chip>)}
        </Lens>
        {charted.length > 0 && (
          <Lens name="From the chart">
            {charted.map(c => [['alike', 'Like', 'The careers most like his: the nearest percentiles across every stat'], ['mates', 'With', 'His teammates on the boards, most seasons together first']].map(([kind, word, tip]) => {
              const on = !!nearOn && nearOn.kind === kind && nearOn.slug === c.pl.slug
              return <Chip key={kind + c.pl.slug} on={on} color={c.color} title={tip} set={() => { setNear(on ? null : { kind, slug: c.pl.slug }); setSort(on ? 'prime' : 'near') }}>{word} {surname(c.pl.name)}</Chip>
            }))}
          </Lens>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px 10px', padding: '10px 12px 8px', marginTop: 4, borderTop: `1px solid ${RULE}`, flexWrap: 'wrap' }}>
        <span style={{ ...label, fontSize: 8.5, color: INK, fontWeight: 700 }}>{view.list.length.toLocaleString()} {f ? `named “${q.trim()}”` : view.list.length === 1 ? 'career' : 'careers'}</span>
        {lensed && !f && <button type="button" className="cg-clear" onClick={clearAll} style={{ ...label, fontSize: 8, padding: 0, border: 0, background: 'transparent', color: FAINT, cursor: 'pointer' }}>Clear lenses</button>}
        {!f && <span style={{ marginLeft: 'auto' }}><ModeSwitch name="Sort" options={sorts} mode={sortOn} setMode={setSort} /></span>}
      </div>
      {view.list.length
        ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6, padding: '0 12px 12px' }}>
            {view.list.slice(0, n).map((o, i) => <Card key={o.pl.slug} s={o} k={k} st={st} i={i % PAGE} color={color} on={onChart.get(o.pl.slug)} pick={choose} drop={drop} setPreview={setPreview} peakFirst={sortOn === 'peak'} />)}
          </div>
        )
        : <div style={{ ...label, fontSize: 8, color: FAINT, padding: '12px 12px 20px' }}>No career fits all of these</div>}
      {view.list.length > n && (
        <button type="button" className="cx-chip" onClick={() => setShown({ key, n: n + PAGE })}
          style={{ margin: '0 12px 14px', height: 30, border: `1px dashed ${EDGE}`, background: 'transparent', color: '#b8b2ab', fontFamily: MONO, fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase', cursor: 'pointer' }}>
          Show {Math.min(PAGE, view.list.length - n)} more · {(view.list.length - n).toLocaleString()} left
        </button>
      )}
    </div>
  )
}

// The loader: a cell per season, lit as its board comes in.
function Loader({ list, done }) {
  return (
    <div style={{ flex: 1, minHeight: 340, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <div className="ld-cells" style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(list.length, 1)}, 9px)`, gap: 3 }}>
        {list.map((s, i) => <span key={s} style={{ width: 9, height: 9, '--i': i, ...(done.includes(s) ? { background: 'var(--accent)', animation: 'none' } : {}) }} />)}
      </div>
      <span style={{ ...label, fontSize: 8 }}>{list.length ? `${shortYears(list[0], list[list.length - 1])} · Loading seasons ${done.length}/${list.length}` : 'Loading seasons'}</span>
    </div>
  )
}

const Head = ({ children }) => <div style={{ ...label, fontSize: 8.5, color: INK, fontWeight: 700, padding: '10px 12px 8px', borderTop: `1px solid ${RULE}` }}>{children}</div>

// Each channel's peak season, best three in a row and 90th-percentile seasons in the stat.
function Prime({ store, channels, y }) {
  const st = store.stats[y]
  const k = store.labels.indexOf(y)
  const cols = '30px minmax(0, 1.3fr) repeat(3, minmax(0, 1fr))'
  const big = { fontFamily: MONO, fontSize: 13, fontWeight: 600, color: INK, lineHeight: 1 }
  const small = { ...label, fontSize: 7.5, color: FAINT, marginLeft: 5 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', padding: '0 12px 6px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 10, padding: '0 0 4px' }}>
        <span /><span />
        {['Peak', 'Best 3', '≥90th'].map(h => <span key={h} style={{ ...label, fontSize: 7.5, color: FAINT }}>{h}</span>)}
      </div>
      {channels.map(c => {
        const rows = c.pl.rows
        const { peak, run, elite } = peakOf(store, c.pl, y)
        const n = elite.filter(e => e !== null)
        return (
          <div key={`${c.letter}${y}`} style={{ display: 'grid', gridTemplateColumns: cols, gap: 10, alignItems: 'center', padding: '6px 0', borderTop: `1px solid ${RULE}` }}>
            <Portrait pl={c.pl} color={c.color} size={30} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: c.color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{surname(c.pl.name)}</span>
              <span style={{ ...label, fontSize: 7.5 }}>{shortYears(rows[0].season, rows[rows.length - 1].season)}</span>
            </span>
            {peak === null
              ? <span style={{ ...label, fontSize: 8, color: FAINT, gridColumn: 'span 3' }}>No {y}{st.since ? ` · from ${st.since.replace('-', '–')}` : ''}</span>
              : (
                <>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                    <span style={{ whiteSpace: 'nowrap' }}><span style={big}>{fmt(st, rows[peak].v[k])}</span><span style={small}>’{rows[peak].season.slice(5)}</span></span>
                    <Meter pc={rows[peak].p[k]} color={c.color} />
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                    <span style={{ whiteSpace: 'nowrap' }}><span style={big}>{run ? fmt(st, run.v) : '—'}</span>{run && <span style={small}>{shortYears(rows[run.from].season, rows[run.to].season)}</span>}</span>
                    <Meter pc={run ? run.p : null} color={c.color} delay={200} />
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                    <span style={big}>{n.filter(Boolean).length}<span style={{ ...small, marginLeft: 2 }}>/{n.length}</span></span>
                    <span aria-hidden="true" style={{ display: 'flex', gap: 1.5, overflow: 'hidden' }}>
                      {elite.map((e, i) => <span key={i} title={rows[i].season} style={{ flex: '0 1 5px', minWidth: 2, height: 4, boxSizing: 'border-box', border: e === null ? `1px solid ${RULE}` : 0, background: e ? c.color : e === false ? '#34312e' : 'transparent' }} />)}
                    </span>
                  </span>
                </>
              )}
          </div>
        )
      })}
    </div>
  )
}

// The stat's group, each of its stats a small copy of the main chart: the same scale (raw
// or percentiles), smoothing, years across and axis (lib/careers.js middle98: the league's
// middle 98% with the players' own seasons kept in), the league's median dashed, a season
// off the board a break. The cells share whatever height the panel has left, so the whole
// group shows at once; one clicked puts its stat up the side, the one up now lit.
function StatGrid({ store, group, y, setY, channels, mode, scale, smooth, dim }) {
  const at = TIME[mode]
  const pct = scale === 'pctl'
  const stats = group.stats.filter(l => store.stats[l] && store.stats[l].since)
  const cols = useMemo(() => Object.fromEntries(stats.map(l => [l, column(store, l, smooth, channels.map(c => c.pl))])), [store, group, channels, smooth]) // eslint-disable-line react-hooks/exhaustive-deps -- stats is group's
  const axes = useMemo(() => Object.fromEntries(stats.map(l => {
    if (pct) return [l, pctlPos]
    const k = store.labels.indexOf(l)
    const mine = cols[l].flatMap(c => c.v).filter(v => v !== null)
    return [l, axisOf([...middle98(store.rows.map(r => r.v[k]).filter(v => v !== null && v !== undefined)), ...mine], store.stats[l].lowerBetter).pos]
  })), [store, cols, pct]) // eslint-disable-line react-hooks/exhaustive-deps -- stats is cols' keys
  const league = useMemo(() => store.rows.map(at).filter(v => v !== null), [store, at])
  const [d0, d1] = domainOf(channels.flatMap(c => c.pl.rows.map(at)).filter(v => v !== null), league)
  const px = v => ((v - d0) / ((d1 - d0) || 1)) * 100
  const py = (l, v) => 78 - Math.max(0, Math.min(1, axes[l](v))) * 76
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${stats.length > 9 ? 4 : 3}, minmax(0, 1fr))`, gridAutoRows: 'minmax(84px, 1fr)', borderTop: `1px solid ${RULE}` }}>
      {stats.map(l => {
        const on = l === y
        const why = dim(l)
        return (
          <button key={l} type="button" className="cg-cell" onClick={() => setY(l)} aria-pressed={on} title={why || `Chart ${l}`}
            style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0, padding: '8px 9px 7px', border: 0, background: on ? '#3a3734' : 'transparent', boxShadow: `inset -1px -1px 0 ${RULE}${on ? `, inset 0 0 0 1px ${INK}, inset 0 -3px 0 var(--accent)` : ''}`, cursor: 'pointer', textAlign: 'left', opacity: why ? 0.45 : 1 }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 6, width: '100%' }}>
              <span className="cg-name" style={{ ...label, fontSize: 8.5, color: on ? INK : '#b8b2ab', fontWeight: on ? 700 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</span>
              {on && <span aria-hidden="true" style={{ width: 6, height: 6, flex: 'none', marginTop: 2, background: 'var(--accent)' }} />}
            </span>
            <svg viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true" style={{ width: '100%', flex: 1, minHeight: 0, display: 'block' }}>
              <rect x={0} y={0} width={100} height={80} fill="none" stroke={RULE} vectorEffect="non-scaling-stroke" />
              <line x1={0} x2={100} y1={40} y2={40} stroke={EDGE} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
              {channels.map((c, j) => [c, j]).reverse().map(([c, j]) => {
                const vals = pct ? cols[l][j].p : cols[l][j].v
                // Runs of consecutive years, each its own line.
                const runs = []
                c.pl.rows.forEach((r, k) => {
                  if (at(r) === null || vals[k] === null) return
                  const run = runs[runs.length - 1]
                  const pt = [at(r), vals[k]]
                  if (run && pt[0] - run[run.length - 1][0] === 1) run.push(pt)
                  else runs.push([pt])
                })
                return runs.map((run, n) => (
                  <polyline key={`${c.letter}${n}`} points={run.map(([a, b]) => `${px(a)},${py(l, b)}`).join(' ')} fill="none" stroke={c.color} strokeWidth={j ? 1.25 : 2} strokeOpacity={j ? 0.7 : 1} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                ))
              })}
            </svg>
          </button>
        )
      })}
    </div>
  )
}

export default function Careers() {
  const { playoffs, playerPath } = useSeasonType()
  const kind = playoffs ? 'playoffs' : 'regular'
  const [params, setParams] = useSearchParams()
  const [loaded, setLoaded] = useState({})
  const [progress, setProgress] = useState({})

  useEffect(() => {
    if (built[kind]) return
    let live = true
    fetchLeaderboardSeasons(playoffs).then(d => {
      if (!live) return
      const list = d ? d.seasons : []
      if (!list.length) return setLoaded(l => ({ ...l, [kind]: false }))
      setProgress(p => ({ ...p, [kind]: { list, done: [] } }))
      Promise.all(list.map(s => fetchLeaderboard(s, playoffs).catch(() => null).then(doc => {
        if (live) setProgress(p => ({ ...p, [kind]: { list, done: [...p[kind].done, s] } }))
        return doc
      }))).then(docs => {
        if (!live) return
        const ok = docs.filter(Boolean)
        if (ok.length) built[kind] = careersOf(ok)
        setLoaded(l => ({ ...l, [kind]: built[kind] || false }))
      })
    })
    return () => { live = false }
  }, [kind, playoffs])
  const store = built[kind] || loaded[kind] || (loaded[kind] === false ? false : null)

  const get = k => params.get(k) || DEFAULTS[k]
  const set = changes => setParams(q => {
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === DEFAULTS[k]) q.delete(k)
      else q.set(k, v)
    }
    return q
  }, { replace: true })
  const slots = useMemo(() => (params.get('p') || '').split(',').filter(Boolean).slice(0, MAX), [params])
  const setSlots = next => set({ p: next.join(',') || null })
  // The chip the explorer is choosing for (a player's index, or slots.length for a new one),
  // or null: closed, unless there's no one on the chart yet. `preview`: the career under the
  // pointer in it, drawn on the chart as it would go in, in the frame the chart's own players
  // set (CareerChart `frame`), so the rest of the chart holds still.
  const [editing, setEditing] = useState(null)
  const [preview, setPreview] = useState(null)
  const [playing, setPlaying] = useState(false)
  const exploring = !!store && (editing !== null || !slots.length)
  const target = editing ?? slots.length
  const close = () => { setEditing(null); setPreview(null) }
  // He goes in at the explorer's chip; a new player keeps it open for the next, up to MAX.
  const choose = slug => {
    const next = [...slots]
    next[target] = slug
    setSlots(next)
    setEditing(target === slots.length && next.length < MAX ? next.length : null)
    setPreview(null)
  }
  // Picked again in the explorer, he comes off the chart; it stays open, now for a new player.
  const drop = slug => {
    const next = slots.filter(s => s !== slug)
    setSlots(next)
    setEditing(next.length || null)
    setPreview(null)
  }

  // A stat this season type doesn't have (Footprint in the playoffs) shows BPM, or age
  // across, without changing the URL: the regular season gets it back.
  const has = l => store && store.stats[l] && store.stats[l].since
  const y = has(get('y')) ? get('y') : 'BPM'
  const x = get('x') in TIME ? get('x') : 'career'
  const scale = get('scale') === 'pctl' ? 'pctl' : 'raw'
  const smooth = get('smooth') === '3' ? 3 : 1

  const channels = useMemo(() => (!store ? [] : channelsOf(store, slots)), [store, slots])
  const peek = exploring ? preview : null
  const charted = useMemo(() => {
    if (!peek) return channels
    const next = [...slots]
    next[target] = peek
    return channelsOf(store, next)
  }, [store, channels, slots, target, peek])
  const ys = useMemo(() => store && column(store, y, smooth), [store, y, smooth])
  const pickDoc = useMemo(() => store && { ...store, players: store.rows }, [store])
  const dim = l => {
    if (!channels.length || !store) return null
    const k = store.labels.indexOf(l)
    if (channels.some(c => c.pl.rows.some(r => r.v[k] !== null && r.v[k] !== undefined))) return null
    const since = store.stats[l] && store.stats[l].since
    return `No data for ${channels.map(c => surname(c.pl.name).toUpperCase()).join(', ')}${since ? ` · from ${since.replace('-', '–')}` : ''}`
  }
  const group = store && (store.groups.find(g => g.stats.includes(y)) || store.groups[0])
  const prog = progress[kind]

  return (
    <main className="lb" style={{ maxWidth: 1600, margin: '0 auto', padding: '0 32px' }}>
      <header className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)', borderBottom: `1px solid ${RULE}`, flexWrap: 'wrap' }}>
        <BrandMark />
        <SiteNav at="careers" />
        <span style={{ marginLeft: 'auto' }}><SeasonToggle /></span>
      </header>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0 8px', flexWrap: 'wrap' }}>
        <Slots slots={slots} store={store} y={y} x={x} playoffs={playoffs} playerPath={playerPath} remove={i => { close(); setSlots(slots.filter((_, j) => j !== i)) }} clear={() => { close(); setSlots([]) }} editing={editing} setEditing={i => { setEditing(i); setPreview(null) }} adding={exploring && target === slots.length} />
      </div>
      {!slots.length && (
        <button type="button" onClick={() => setSlots(TRY)} style={{ ...label, alignSelf: 'flex-start', padding: '0 0 8px', border: 0, background: 'transparent', color: '#b8b2ab', cursor: 'pointer' }}>Try: James · Curry · Jokić · Duncan →</button>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px 12px', padding: '4px 0 12px', flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={label}>X</span>
          <ModeSwitch name="Across" options={X_MODES} mode={x} setMode={v => set({ x: v })} />
        </span>
        {pickDoc ? <AxisPicker doc={pickDoc} axis="Y" value={y} set={v => set({ y: v })} dim={dim} /> : <span className="lb-skel" style={{ width: 120, height: 30 }} />}
        <ModeSwitch mode={scale} setMode={v => set({ scale: v })} />
        <ModeSwitch name="Smoothing" options={SMOOTH} mode={String(smooth)} setMode={v => set({ smooth: v })} />
        <Play playing={playing} set={setPlaying} disabled={!store} />
      </div>

      {store === false && <div style={{ ...label, padding: 40, border: `1px dashed ${EDGE}`, textAlign: 'center' }}>Unavailable</div>}
      {store !== false && (
        <div className="lb-body" style={{ gridTemplateRows: 'minmax(0, 1fr)' }}>
          <div className="lb-side">
            {store
              ? <CareerChart store={store} x={x} y={y} scale={scale} ys={ys} channels={charted} frame={channels} playing={playing} setPlaying={setPlaying} />
              : <Loader list={prog ? prog.list : []} done={prog ? prog.done : []} />}
          </div>
          <div className="lb-side cg-scroll" style={{ overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
            {exploring && <Explorer store={store} y={y} slots={slots} target={target} choose={choose} drop={drop} setPreview={setPreview} close={slots.length ? close : null} focus={editing !== null} />}
            {store && !exploring && (
              <>
                <div style={{ ...label, fontSize: 8.5, color: INK, fontWeight: 700, padding: '10px 12px 8px' }}>Peak & prime · {y}</div>
                {channels.length ? <Prime store={store} channels={channels} y={y} /> : <div style={{ ...label, fontSize: 8, color: FAINT, padding: '0 12px 10px' }}>Add a player to read his peak</div>}
                <Head>{group.name} · {scale === 'pctl' ? 'pctl' : 'raw'} by {x === 'career' ? 'career yr' : x}{smooth === 3 ? ' · 3Y' : ''}</Head>
                {channels.length
                  ? <StatGrid store={store} group={group} y={y} setY={v => set({ y: v })} channels={channels} mode={x} scale={scale} smooth={smooth} dim={dim} />
                  : <div style={{ ...label, fontSize: 8, color: FAINT, padding: '0 12px 10px' }}>Add a player to see his {group.name.toLowerCase()} stats</div>}
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
