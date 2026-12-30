import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchPlayers, headshotUrl, jerseyUrl } from './api.js'
import dataUrl from './data/peaks.json?url'
import BrandMark from './components/BrandMark.jsx'
import Games from './components/Games.jsx'
import JerseyOverlay from './components/JerseyOverlay.jsx'
import SiteNav from './components/SiteNav.jsx'
import { AST, DEF, FLOOR, GUESSED, LIFT, MIN, OFF, PTS, REB, RTS, TEAM, WHO, YEAR, careers, jerseyFor, logoTeam, peaksBy, plain, siteFinder } from './lib/peaks.js'
import { colText } from './lib/format.js'
import { asset } from './lib/static.js'
import { teamColor } from './lib/teams.js'
import { useSeasonType } from './useSeasonType.js'

// PEAKS: every player since 1964-65 by his best season, over Ben's historical LIFT. The
// header is every season as a dot, offense by defense, until a row is pointed at (or
// scrolled to the top): the dots move aside for that player, his career drawn through
// them, his team's logo faint behind him. Pointing along his career moves through it.
// The table is each player's best season in the column it's sorted by, so another sort can
// bring up another season.
const COLS = [[LIFT, 'hLIFT'], [OFF, 'Offense'], [DEF, 'Defense'], [PTS, 'PTS/75'], [RTS, 'rTS%'], [REB, 'REB/75'], [AST, 'AST/75']]
const RATES = [PTS, RTS, REB, AST]
const PLUS = new Set([LIFT, OFF, DEF, RTS])
const GAMES = [['regular', 'Reg season'], ['playoffs', 'Playoffs']]
const DECADES = [['all', 'All time'], ...[2020, 2010, 2000, 1990, 1980, 1970, 1960].map(d => [String(d), `${d}s`])]
// The header's first column, PEAKS at its full size; and the room for the names beside the
// chart's last dots.
const NAME = 260
const SIDE = 64
// A row's height (index.css .pk-row), and how many go in or out of the page at a time.
const ROW = 44
const STEP = 10
// A row pointed at shows at once. How long the pointer's off the rows before the header goes
// plain (it crosses the headings on its way up there), and a touch screen's scroll has rested.
const LEAVE_MS = 400
const SCROLL_MS = 180

const signed = v => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}`
// A season's stat, ≈ where the file estimates it (some rates before 1980).
const guessed = (r, i) => RATES.includes(i) && ((r[GUESSED] >> RATES.indexOf(i)) & 1) === 1
const read = (r, i) => (r[i] === null ? '–' : `${guessed(r, i) ? '≈' : ''}${PLUS.has(i) ? signed(r[i]) : r[i].toFixed(1)}`)
const yy = y => `’${String(y).slice(2)}`
const span = seasons => `${yy(seasons[0][YEAR])}–${yy(seasons[seasons.length - 1][YEAR])}`
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const extent = (rows, i) => rows.reduce(([a, b], r) => [Math.min(a, r[i]), Math.max(b, r[i])], [0, 0])
// The share of `sorted` (ascending) under v, 0 to 100.
const standing = (sorted, v) => {
  let [lo, hi] = [0, sorted.length]
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid] < v) lo = mid + 1
    else hi = mid
  }
  return (lo / sorted.length) * 100
}
const tint = team => {
  const c = team && teamColor(team)
  return !c ? '#7a746e' : c === '#000000' ? '#c4ced4' : c
}

const canvas = document.createElement('canvas').getContext('2d')
const nameSize = (name, room) => {
  canvas.font = '800 100px Montserrat, sans-serif'
  return clamp((room / canvas.measureText(name.toUpperCase()).width) * 100, 24, 76)
}

// NBA.com's photo, for a player the site has no picture of.
const nbaPhoto = (id, size) => `https://cdn.nba.com/headshots/nba/latest/${size}/${id}.png`

const portrait = (site, photo) => (photo ? nbaPhoto(photo, '520x380') : headshotUrl(site.slug, 400, site.headshotVersion, site.headshot))
const load = src => Object.assign(new Image(), { fetchPriority: 'low', src })

// His row's small picture, already here, till the large one is.
function Portrait({ site, photo, jersey }) {
  const large = portrait(site, photo)
  const [on, setOn] = useState(() => load(large).complete)
  return (
    <div className="pk-portrait">
      {!on && <img src={photo ? nbaPhoto(photo, '260x190') : headshotUrl(site.slug, 100, site.headshotVersion, site.headshot)} alt="" />}
      <img src={large} alt="" decoding="sync" onLoad={() => setOn(true)} style={on ? undefined : { visibility: 'hidden' }} />
      {!photo && site.headshot !== 'nba' && site.layers && <JerseyOverlay slug={site.slug} size={400} layers={site.layers} id={jersey} />}
    </div>
  )
}

// Seasons to name on the plain chart: the players furthest out from average, each once at
// that season, as many as have the room (`fits`: a box that no other's touches).
const landmarks = (rows, names, geo) => {
  const taken = [[0, 0, 100, 14]] // the axis label's corner
  const seen = new Set()
  const out = []
  for (const row of [...rows].sort((a, b) => Math.hypot(b[OFF], b[DEF]) - Math.hypot(a[OFF], a[DEF]))) {
    if (out.length === 9) break
    if (row[LIFT] < 4 || seen.has(row[WHO])) continue
    seen.add(row[WHO])
    const name = names[row[WHO]]
    const text = `${name.slice(name.indexOf(' ') + 1)} ${yy(row[YEAR])}`
    const x = geo.x(row[OFF])
    const y = geo.y(row[DEF])
    const box = [x - 4, y - 8, x + 12 + text.length * 6.1, y + 8]
    if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue
    // Nor one its own neighbours would run through.
    if (rows.filter(r => geo.x(r[OFF]) > x + 6 && geo.x(r[OFF]) < box[2] && Math.abs(geo.y(r[DEF]) - y) < 6).length > 5) continue
    taken.push(box)
    out.push({ x, y, text })
  }
  return out
}

// Every qualified season as a dot, larger and brighter the better it was, at one scale both
// ways, so it's never stretched.
function Cloud({ rows, geo }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    const dpr = window.devicePixelRatio || 1
    el.width = geo.w * dpr
    el.height = geo.h * dpr
    const c = el.getContext('2d')
    c.scale(dpr, dpr)
    for (const row of rows) {
      const good = clamp(row[LIFT] / 7, 0, 1)
      c.fillStyle = `rgba(214,207,198,${(0.16 + 0.6 * good).toFixed(2)})`
      c.beginPath()
      c.arc(geo.x(row[OFF]), geo.y(row[DEF]), 0.9 + 1.3 * good, 0, 7)
      c.fill()
    }
  }, [rows, geo])
  return <canvas ref={ref} style={{ width: geo.w, height: geo.h }} />
}

// The same three parts whoever's in it, so pointing at a player changes what's in them and
// nothing moves: a name, careers in the stat, and every season. No one's: the page's name, the
// list's first three with a portrait (`faces`) and the best careers together.
function Hero({ kind, names, best, faces, stat: i, focus, site, box, onYear }) {
  const [near, setNear] = useState(null)
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const el = box.current
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [box])
  const geo = useMemo(() => {
    if (!size) return null
    const [x0, x1] = kind.x
    const [y0, y1] = kind.y
    const [dx, dy] = [x1 - x0, y1 - y0]
    // The name, then even columns the same height, as many as fit: faces, careers, seasons.
    const n = size.w >= 1290 ? 3 : size.w >= 940 ? 2 : 0
    const tall = size.h - 48
    const col = n && Math.min((size.w - NAME - n * 44) / n, (tall / dy) * dx + SIDE)
    const u = n ? (col - SIDE) / dx : Math.min(tall / dy, (size.w * 0.44) / dx)
    const h = u * dy
    return { n, col, gap: n && (size.w - NAME) / n - col, top: n ? size.h - 14 - h : 34, w: Math.round(dx * u), h, x: v => (clamp(v, x0, x1) - x0) * u, y: v => (y1 - clamp(v, y0, y1)) * u }
  }, [size, kind])

  const player = focus && focus.player
  const photo = player && !(site && site.headshot) && kind.photos[player.who]
  const pictured = player && ((site && site.headshot) || photo)
  const season = player && (player.seasons.find(r => r[YEAR] === focus.year) || player.peak)
  const team = season && logoTeam(season[TEAM])
  const phone = size && size.w < 600
  const side = phone ? 0 : SIDE
  const grid = geo && geo.n > 0
  const who = !geo ? 0 : grid ? NAME + geo.gap + geo.col : Math.min(size.w - geo.w - side - 20, clamp(size.w * 0.42, 340, 580))
  // A portrait's head comes up level with the charts.
  const face = !geo ? 0 : grid ? Math.min(geo.h * 0.98, geo.col / 1.6) : who * (phone ? 0.5 : 0.46)
  const inset = grid ? (geo.col - face) / 2 : 0
  const marks = useMemo(() => (geo && !phone ? landmarks(kind.rows, names, geo) : []), [kind, names, geo, phone])
  // The season under the pointer on the chart, named.
  const seek = e => {
    const { left, top } = e.currentTarget.getBoundingClientRect()
    const [px, py] = [e.clientX - left, e.clientY - top]
    let best = null
    let far = 12
    for (const row of kind.rows) {
      const d = Math.hypot(geo.x(row[OFF]) - px, geo.y(row[DEF]) - py)
      if (d < far) { far = d; best = row }
    }
    setNear(best)
  }
  const cut = player ? player.name.indexOf(' ') : -1
  const last = player && player.name.slice(cut + 1)
  const path = pts => `M${pts.map(p => p.map(v => v.toFixed(1)).join()).join('L')}`

  let career = null
  if (geo && geo.n === 3) {
    const [least, hi] = kind.range[i]
    // Down to −2.5: the few seasons under it sit on the floor, and the line gets the height.
    const lo = i === RTS ? least : Math.max(least, -2.5)
    const room = geo.col
    const step = (room - 10) / Math.max(1, kind.longest - 1)
    const x = j => 5 + j * step
    const y = v => geo.top + 22 + ((hi - clamp(v, lo, hi)) / (hi - lo)) * (geo.h - 22)
    const played = p => p.seasons.filter(r => r[i] !== null)
    const line = had => had.map((r, j) => [x(j), y(r[i])])
    const had = player ? played(player) : []
    const pts = line(had)
    const j = Math.max(0, had.indexOf(season))
    const point = e => player && onYear(had[clamp(Math.round((e.nativeEvent.offsetX - x(0)) / step), 0, had.length - 1)][YEAR])
    // His teams along the average, each over its seasons.
    const stints = []
    had.forEach((r, k) => {
      const t = r[TEAM].split('/')[0]
      if (stints.length && stints[stints.length - 1].t === t) stints[stints.length - 1].to = k
      else stints.push({ t, from: k, to: k })
    })
    // The best of them, named, while no one's picked.
    const top = best[0]
    const [, statName] = COLS.find(c => c[0] === i)
    career = (
      <svg className="pk-arc" width={room} height={size.h} style={{ left: who + geo.gap }} aria-hidden="true" onPointerMove={point} onPointerLeave={() => onYear(null)}>
        <text x="0" y={geo.top - 8}>{statName} by season{player ? '' : ', top 25'}</text>
        <line x1="0" x2={room} y1={y(0)} y2={y(0)} className="pk-zero" />
        {PLUS.has(i) && (!player || pts[pts.length - 1][0] < room - 60) && <text x={room} y={y(0) + 14} textAnchor="end">Average</text>}
        <g className="pk-field">{best.map(p => <path key={p.who} d={path(line(played(p)))} />)}</g>
        {!player && top && (
          <g key={`top${top.who}${i}`} className="pk-top">
            <path d={path(line(played(top)))} className="pk-line" />
            <g transform={`translate(${line(played(top))[played(top).indexOf(top.peak)]})`}>
              <circle r="3.5" />
              <text y="-12" textAnchor={played(top).indexOf(top.peak) * step < 60 ? 'start' : 'middle'}>{top.name.slice(top.name.indexOf(' ') + 1)} {yy(top.peak[YEAR])}</text>
            </g>
          </g>
        )}
        {player && (
          <g key={`${player.who}${i}`}>
            <path d={`${path(pts)}L${pts[pts.length - 1][0]},${y(0)}L${pts[0][0]},${y(0)}Z`} className="pk-area" />
            <path d={path(pts)} className="pk-line" />
            {pts.map(([cx, cy], k) => <circle key={had[k][YEAR]} cx={cx} cy={cy} r="2" className="pk-dot" />)}
            {stints.map(({ t, from, to }) => (
              <g key={from} className="pk-stint">
                <line x1={x(from) - 3} x2={x(to) + 3} y1={y(0)} y2={y(0)} style={{ stroke: tint(logoTeam(t)) }} />
                {(to - from + 1) * step >= 24 && <text x={(x(from) + x(to)) / 2} y={y(0) + 14} textAnchor="middle">{t}</text>}
              </g>
            ))}
            <g className="pk-mark" style={{ transform: `translate(${pts[j][0]}px,${pts[j][1]}px)` }}>
              <circle r="4.5" />
              <text y="-14" textAnchor={pts[j][0] < 40 ? 'start' : 'middle'} className="pk-value">{read(season, i)} {yy(season[YEAR])}</text>
            </g>
          </g>
        )}
      </svg>
    )
  }
  const worn = (site, r) => jerseyFor(kind.jerseys, site.layers, r[TEAM].split('/')[0], r[YEAR])
  const through = player && player.seasons.filter(r => r[MIN] >= kind.floor).map(r => [geo.x(r[OFF]), geo.y(r[DEF])])
  return (
    <section ref={box} className={`pk-hero${player ? ' on' : ''}`} style={{ '--team': tint(team), '--face': `${who - inset - face / 2}px`, '--inset': `${inset}px`, '--size': `${face}px`, '--lift': phone ? '42px' : grid ? '12px' : 0, '--rise': `${grid ? geo.h * 0.2 : 3}px` }} aria-live="off">
      <div className="pk-stage">
        {size && geo && <>
          <div className="pk-logo">{team && <img key={player.who} src={asset(`logos/${team}.png`)} alt="" decoding="sync" style={{ left: who - inset - face / 2, width: size.h * 1.05, height: size.h * 1.05 }} />}</div>
          <div className="pk-who" style={{ width: who }}>
            <div className="pk-face">
              {player ? pictured && <Portrait key={player.who} site={site} photo={photo} jersey={photo ? null : worn(site, season)} />
                : grid && faces.map(({ p, site }) => <div key={p.who} className="pk-first3"><Portrait site={site} jersey={worn(site, p.peak)} /></div>)}
            </div>
            <div className="pk-name">
              <span className="pk-meta">{player ? <>{player.rank}<i />{span(player.seasons)}</> : <>1965<i />2026</>}</span>
              {cut > 0 && <span className="pk-first">{player.name.slice(0, cut)}</span>}
              <span className="pk-last" style={{ marginLeft: player ? undefined : '-.05em', fontSize: nameSize(last || 'Peaks', who - (!phone && pictured ? inset + face * (grid ? 0.84 : 0.72) : 0)) }}>{last || 'Peaks'}</span>
            </div>
          </div>
          {career}
          <div className="pk-cloud" style={{ width: geo.w, height: geo.h, right: side, top: geo.top }}>
            <Cloud rows={kind.rows} geo={geo} />
            <svg width={geo.w} height={geo.h} role="img" aria-label="Every season since 1965, offense by defense" onPointerMove={seek} onPointerLeave={() => setNear(null)}>
              <rect width={geo.w} height={geo.h} fill="transparent" />
              <line x1="0" x2={geo.w} y1={geo.y(0)} y2={geo.y(0)} />
              <line x1={geo.x(0)} x2={geo.x(0)} y1="0" y2={geo.h} />
              <text x={geo.w} y={geo.h - 4} textAnchor="end">Better offense →</text>
              <text x="0" y="8">↑ Better defense</text>
              <text x="0" y="-8">Each dot is a season</text>
              <g className={`pk-marks${near ? ' pk-hush' : ''}`}>
                {marks.map(m => <g key={m.text}><circle cx={m.x} cy={m.y} r="2.5" /><text x={m.x + 8} y={m.y + 3.5}>{m.text}</text></g>)}
              </g>
              {player && (
                <g key={player.who} className={near ? 'pk-hush' : undefined}>
                  <path d={path(through)} className="pk-line" />
                  {through.map(([cx, cy]) => <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="1.6" className="pk-dot" />)}
                  <g className="pk-mark" style={{ transform: `translate(${geo.x(season[OFF])}px,${geo.y(season[DEF])}px)` }}><circle r="4.5" /><text y="-11" textAnchor="middle" className="pk-value">{yy(season[YEAR])}</text></g>
                </g>
              )}
              {near && (
                <g className="pk-near" transform={`translate(${geo.x(near[OFF])},${geo.y(near[DEF])})`}>
                  <circle r="4.5" />
                  <text y="-12" textAnchor={player ? 'end' : 'middle'} x={player ? 8 : 0} className="pk-value">{names[near[WHO]]} {yy(near[YEAR])} {read(near, LIFT)}</text>
                </g>
              )}
            </svg>
          </div>
        </>}
      </div>
    </section>
  )
}

// His career in the stat, his best season marked: every row's on one scale, so a longer
// line is a longer career and a higher one a better.
function Spark({ p, i, range, longest }) {
  const [least, hi] = range
  const lo = i === RTS ? least : Math.max(least, -2.5)
  const had = p.seasons.filter(r => r[i] !== null)
  const pts = had.map((r, j) => [3 + (j / Math.max(1, longest - 1)) * 134, 4 + ((hi - clamp(r[i], lo, hi)) / (hi - lo)) * 28])
  const line = pts.map(q => q.map(v => v.toFixed(1)).join()).join('L')
  const [bx, by] = pts[had.indexOf(p.peak)]
  return (
    <svg className="pk-spark" viewBox="0 0 140 36" aria-hidden="true">
      <path d={`M${line}L${pts[pts.length - 1][0].toFixed(1)},36L3,36Z`} className="pk-under" />
      <path d={`M${line}`} />
      <circle cx={bx} cy={by} r="2.6" />
    </svg>
  )
}

// A player's face, or his team's logo where neither the site nor NBA.com has one.
function Head({ site, photo, team }) {
  const [failed, setFailed] = useState(false)
  const own = site && site.headshot
  const show = (own || photo) && !failed
  const src = show ? own ? headshotUrl(site.slug, 100, site.headshotVersion, site.headshot) : nbaPhoto(photo, '260x190') : team && asset(`logos/color/sm/${team}.webp`)
  return <span className={`pk-head${show ? '' : ' pk-badge'}`}>{src && <img src={src} alt="" width="32" height="32" decoding="async" onError={show ? () => setFailed(true) : undefined} />}</span>
}

// A player's line. The row goes to his page where the site has one; the name is the link.
// The other stats' colour is where that season stands among all of them (the site's blue to orange).
const Row = memo(function Row({ p, i, site, kind, on }) {
  const navigate = useNavigate()
  const to = site && `/player/${site.slug}`
  const state = site && { preview: { name: site.name, headshot: site.headshot, headshotVersion: site.headshotVersion } }
  const team = logoTeam(p.peak[TEAM])
  return (
    <tr className={`pk-row${on ? ' on' : ''}`} data-who={p.who} style={{ '--team': tint(team), cursor: site ? 'pointer' : undefined }}
      onClick={site ? e => !e.target.closest('a') && navigate(to, { state }) : undefined}>
      <td>{p.rank}</td>
      <th scope="row">
        <span className="pk-player">
          <Head site={site} photo={kind.photos[p.who]} team={team} />
          <span>{site ? <Link to={to} state={state}>{p.name}</Link> : p.name}<small>{p.peak[YEAR] - 1}–{String(p.peak[YEAR]).slice(2)} · {p.peak[TEAM]}</small></span>
        </span>
      </th>
      <td><Spark p={p} i={i} range={kind.range[i]} longest={kind.longest} /></td>
      {COLS.map(([c]) => <td key={c} className={c === i ? 'pk-sorted' : undefined} style={c === i || p.peak[c] === null ? undefined : { color: colText(standing(kind.sorted[c], p.peak[c])) }} title={guessed(p.peak, c) ? 'Estimated' : undefined}>{read(p.peak, c)}</td>)}
    </tr>
  )
})

export default function Peaks() {
  const { playoffs, setPlayoffs } = useSeasonType()
  const [data, setData] = useState(null)
  const [site, setSite] = useState(null)
  const [i, setStat] = useState(LIFT)
  const [decade, setDecade] = useState('all')
  const [find, setFind] = useState('')
  const [focus, setFocus] = useState(null)
  const [year, setYear] = useState(null)
  const [from, setFrom] = useState(0)
  const hero = useRef(null)
  const table = useRef(null)
  const controls = useRef(null)

  useEffect(() => {
    fetch(dataUrl).then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))).then(setData).catch(() => setData(false))
    // Only his portrait and the way to his page: the list stands without them.
    fetchPlayers().then(all => setSite(() => siteFinder(all))).catch(() => {})
  }, [])

  const kind = useMemo(() => {
    if (!data) return null
    const floor = FLOOR[playoffs ? 'playoffs' : 'regular']
    const all = data[playoffs ? 'playoffs' : 'regular']
    const by = careers(all)
    const rows = all.filter(r => r[MIN] >= floor)
    const pad = ([a, b]) => [a - 0.4, b + 0.4]
    return { floor, by, rows, jerseys: data.jerseys, photos: data.photos, x: pad(extent(rows, OFF)), y: pad(extent(rows, DEF)), longest: Math.max(...[...by.values()].map(s => s.length)),
      sorted: Object.fromEntries(COLS.map(([c]) => [c, rows.map(r => r[c]).filter(v => v !== null).sort((a, b) => a - b)])),
      range: Object.fromEntries(COLS.map(([c]) => [c, extent(rows, c)])) }
  }, [data, playoffs])
  const everyone = useMemo(() => kind && peaksBy(kind.by, i, kind.floor, decade === 'all' ? null : Number(decade)).map(p => {
    const name = data.players[p.who]
    return { ...p, name, key: plain(name) }
  }), [kind, i, decade, data])
  const wanted = plain(useDeferredValue(find))
  const list = useMemo(() => everyone && (wanted ? everyone.filter(p => p.key.includes(wanted)) : everyone), [everyone, wanted])
  const byWho = useMemo(() => new Map(list ? list.map(p => [p.who, p]) : []), [list])
  const siteOf = useCallback(p => site && site(p.name, p.seasons[0][YEAR], p.seasons[p.seasons.length - 1][YEAR]), [site])

  const faces = useMemo(() => (everyone || []).slice(0, 40).map(p => ({ p, site: siteOf(p) })).filter(f => f.site && f.site.headshot && f.site.headshot !== 'nba').slice(0, 3), [everyone, siteOf])

  // Only the rows near the screen are in the page, however long the list: all of them made
  // each scroll and each face that arrived lay the whole table out again.
  const rows = Math.ceil(window.innerHeight / ROW / STEP) * STEP + 4 * STEP
  const first = list ? Math.max(0, Math.min(from, Math.ceil((list.length - rows) / STEP) * STEP)) : 0
  useEffect(() => {
    const at = () => {
      if (!table.current) return
      const above = -table.current.tBodies[0].getBoundingClientRect().top
      setFrom(Math.max(0, Math.floor(above / ROW / STEP) - 1) * STEP)
    }
    at()
    window.addEventListener('scroll', at, { passive: true })
    return () => window.removeEventListener('scroll', at)
  }, [list])

  // The header's pictures for the rows on screen, fetched before they're pointed at, once the
  // scroll has rested: during it they'd hold up the rows' own.
  useEffect(() => {
    if (!list) return
    const timer = setTimeout(() => {
      for (const p of list.slice(first + (first && STEP), first + rows - 2 * STEP)) {
        const site = siteOf(p)
        const own = site && site.headshot
        if (own || kind.photos[p.who]) load(portrait(site, own ? null : kind.photos[p.who]))
        if (own && site.headshot !== 'nba' && site.layers) load(jerseyUrl(site.slug, 400, site.layers.v))
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [list, first, rows, siteOf, kind])

  // Another list starts from its top.
  const was = useRef(list)
  useLayoutEffect(() => {
    if (was.current && was.current !== list && table.current) window.scrollTo({ top: Math.min(window.scrollY, controls.current.offsetHeight), behavior: 'instant' })
    was.current = list
  }, [list])

  // In focus: the row pointed at (or tabbed to), else no one, the header plain. Scrolling
  // changes nothing, so the list reads as a list; only a touch screen, with no pointer, takes
  // the row scrolled up to the header. Looking up at the header keeps who's in it.
  useEffect(() => {
    const touch = window.matchMedia('(hover: none)').matches
    let pointer = null
    let timer = 0
    let rest = 0
    let last = null
    let shown = null
    let at = 0
    const look = () => {
      const over = pointer && document.elementFromPoint(...pointer)
      if (over && hero.current && hero.current.contains(over)) { clearTimeout(timer); last = shown; return }
      let row = over && over.closest('.pk-row')
      if (!row && document.activeElement && document.activeElement.matches('.pk-row a:focus-visible')) row = document.activeElement.closest('.pk-row')
      if (!row && touch && table.current && window.scrollY > 4) {
        const box = table.current.getBoundingClientRect()
        const line = table.current.tHead.rows[0].cells[1].getBoundingClientRect().bottom + 18
        if (table.current.tBodies[0].getBoundingClientRect().top < line - 20) row = [...document.elementsFromPoint(box.left + 60, line)].map(e => e.closest('.pk-row')).find(Boolean)
      }
      const who = row ? Number(row.dataset.who) : null
      if (last === who) return
      last = who
      clearTimeout(timer)
      const rank = row ? Number(row.cells[0].textContent) : 0
      const show = () => {
        // Which way down the list he is from the last one: his picture comes in from there.
        hero.current.style.setProperty('--way', rank > at ? 1 : -1)
        at = rank
        shown = who
        setFocus(who)
        setYear(null)
      }
      if (who === null) timer = setTimeout(show, LEAVE_MS)
      else show()
    }
    const move = e => {
      if (e.pointerType === 'touch') return
      // The browser also reports a move when the page scrolls under a still pointer.
      if (pointer && pointer[0] === e.clientX && pointer[1] === e.clientY) return
      pointer = [e.clientX, e.clientY]
      look()
    }
    const gone = () => { pointer = null; look() }
    const scroll = () => { clearTimeout(rest); rest = setTimeout(look, SCROLL_MS) }
    window.addEventListener('pointermove', move, { passive: true })
    if (touch) window.addEventListener('scroll', scroll, { passive: true })
    const tab = () => look()
    document.addEventListener('focusin', tab)
    document.documentElement.addEventListener('pointerleave', gone)
    return () => {
      clearTimeout(timer)
      clearTimeout(rest)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('scroll', scroll)
      document.removeEventListener('focusin', tab)
      document.documentElement.removeEventListener('pointerleave', gone)
    }
  }, [list])

  const player = focus !== null && byWho.get(focus)
  return (
    <main className="page-main pk" style={{ maxWidth: 1600, margin: '0 auto', padding: '0 var(--page-pad) 96px' }}>
      <header className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)' }}>
        <BrandMark />
        <SiteNav at="peaks" />
        <label className="head-find">
          <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none' }}><circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M10.3 10.3 15 15" stroke="currentColor" strokeWidth="1.5" /></svg>
          <input className="idx-input" value={find} onChange={e => setFind(e.target.value)} aria-label="Search players" placeholder="Search" spellCheck={false} />
        </label>
      </header>
      {data === false && <p className="pk-none">Unavailable</p>}
      {kind && <>
        <Hero kind={kind} names={data.players} best={everyone.slice(0, 25)} faces={faces} stat={i} focus={player ? { player, year } : null} onYear={setYear} site={player && siteOf(player)} box={hero} />
        <div ref={controls} className="pk-controls lbn-scope" role="group" aria-label="What’s on the list">
          <span className="lbn-pick lbn-all" style={{ width: 119 }}><Games options={GAMES} games={playoffs ? 'playoffs' : 'regular'} set={to => { if (playoffs !== (to === 'playoffs')) setPlayoffs(!playoffs) }} /></span>
          <span className="lbn-pick lbn-all"><Games label="Peaked in" options={DECADES} games={decade} set={setDecade} /></span>
        </div>
        <table ref={table} className="pk-table" aria-rowcount={list.length + 1}>
          <thead>
            <tr>
              <th aria-label="Rank" /><th scope="col">Player</th><th scope="col">Career</th>
              {COLS.map(([c, name]) => <th key={c} scope="col" aria-sort={c === i ? 'descending' : undefined}><button type="button" onClick={() => setStat(c)}>{name}</button></th>)}
            </tr>
          </thead>
          <tbody key={`${i}${playoffs}${decade}`}>
            {first > 0 && <tr aria-hidden="true" style={{ height: first * ROW }} />}
            {list.slice(first, first + rows).map(p => <Row key={p.who} p={p} i={i} site={siteOf(p)} kind={kind} on={p.who === focus} />)}
            {first + rows < list.length && <tr aria-hidden="true" style={{ height: (list.length - first - rows) * ROW }} />}
          </tbody>
        </table>
        {!list.length && <p className="pk-none">No players match</p>}
      </>}
    </main>
  )
}
