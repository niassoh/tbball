import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { fetchPlayers, headshotUrl, jerseyUrl } from './api.js'
import dataUrl from './data/peaks.json?url'
import BrandMark from './components/BrandMark.jsx'
import Games from './components/Games.jsx'
import JerseyOverlay from './components/JerseyOverlay.jsx'
import SiteNav from './components/SiteNav.jsx'
import { AGE, CAREER, CORP, DEF, DRB, FLOOR, GP, GUESSED, HLIFT, LESS, LIFT, MIN, OFF, ORB, PTS, RATES, RDRB, RORB, RTOV, RTS, TEAM, TOV, YEAR, careers, jerseyFor, logoTeam, mainTeam, peaksBy, plain, rankIn, siteFinder, teamCode, teamText, turn } from './lib/peaks.js'
import { colText } from './lib/format.js'
import { searchInMode } from './lib/mode.js'
import NoFace from './components/NoFace.jsx'
import { asset } from './lib/static.js'
import { teamColor } from './lib/teams.js'
import { useSeasonType } from './useSeasonType.js'

// HISTORICAL LIFT (/historical, HISTORICAL in the nav): every player since 1954-55, the ABA's too, by his best season, his best 3, 5 or 7 running or his
// career, over Ben's historical LIFT. The header is the first three and the best careers in the
// stat until a row is pointed at (or scrolled to the top): then the faces turn till he's in
// front, his team's logo faint behind him, and the chart is his career, the part the row is of
// lit. On a touch screen a finger along his career moves through it. The table is each player's
// best in the column it's sorted by, so another sort can bring up other seasons; clicking a
// row opens every season he has.
const COLS = [[HLIFT, 'hLIFT'], [OFF, 'Offense'], [DEF, 'Defense'], [LIFT, 'LIFT'], [CORP, 'CORP'],
  [PTS, 'PTS/75'], [RTS, 'rTS%'], [ORB, 'ORB%'], [DRB, 'DRB%'], [TOV, 'TOV%'], [RORB, 'rORB%'], [RDRB, 'rDRB%'], [RTOV, 'rTOV%']]
// The header's big word for the column the table is sorted by, and how wide it sets (in ems),
// so each fills the width LIFT does.
const TITLE = { [HLIFT]: ['LIFT', 2.29], [OFF]: ['OFFENSE', 5.03], [DEF]: ['DEFENSE', 5.04], [LIFT]: ['LIFT', 2.29], [CORP]: ['CORP', 3.09],
  [PTS]: ['PTS/75', 3.71], [RTS]: ['rTS%', 2.67], [ORB]: ['ORB%', 3.31], [DRB]: ['DRB%', 3.29], [TOV]: ['TOV%', 3.17], [RORB]: ['rORB%', 3.75], [RDRB]: ['rDRB%', 3.75], [RTOV]: ['rTOV%', 3.62] }
// Those with the rank in their league beside them.
const RANKED = new Set([HLIFT, OFF, DEF, LIFT])
// A column's class: its width, and which go first on a narrower screen (index.css).
const colClass = c => (RANKED.has(c) ? 'pk-wide' : c === CORP ? 'pk-corp' : `pk-box${c === PTS ? ' pk-div' : c === RTS ? '' : c >= RORB ? ' pk-rel' : ' pk-own'}`)
const PLUS = new Set([HLIFT, OFF, DEF, LIFT, RTS, RORB, RDRB, RTOV])
const GAMES = [['regular', 'Reg season'], ['playoffs', 'Playoffs']]
const LENGTHS = [[1, '1yr'], [3, '3yr'], [5, '5yr'], [7, '7yr'], [0, 'Career']]
// The view is in the URL, so it can be linked to: ?sort=offense&reverse=1&decade=1960s&over=5yr,
// each left out where it's the page's own. A column goes by its name there (pts, rts).
const slugOf = name => name.toLowerCase().replace(/%|\/75/, '')
// The header's name and its faces, where there's room for both; the career has the rest.
const NAME = 215
const FACES = 300
// The heights of a row (index.css .pk-row) and of one of the seasons opened under it
// (.pk-seasons), and how many rows go in or out of the page at a time.
const ROW = 46
const SEASON = 26
const STEP = 10
// How often the faces turn as a touch screen scrolls.
const SCROLL_MS = 90

const signed = v => `${Math.abs(v) < .05 ? '' : v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}`
// A season's stat, ≈ where the file estimates it (some rates before 1980).
const guessed = (r, i) => RATES.includes(i) && ((r[GUESSED] >> RATES.indexOf(i)) & 1) === 1
const read = (r, i) => (r[i] === null ? '–' : `${guessed(r, i) ? '≈' : ''}${PLUS.has(i) ? signed(r[i]) : r[i].toFixed(1).replace('-', '−')}`)
const seasonOf = r => `${r[YEAR] - 1}–${String(r[YEAR]).slice(2)}`
const span = recs => (recs.length === 1 ? seasonOf(recs[0]) : `${yy(recs[0][YEAR])}–${yy(recs[recs.length - 1][YEAR])}`)
const yy = y => `’${String(y).slice(2)}`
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
// A stat's colour by where it stands among all the seasons (the site's blue to orange), for
// those over or under a league's average; the rest are plain.
const shade = (kind, r, i) => {
  if (!PLUS.has(i) || r[i] === null) return undefined
  const s = standing(kind.sorted[i], r[i])
  return colText(LESS.has(i) ? 100 - s : s)
}
// The stretch of a drawn career from its a-th season to its b-th; one season is as far as
// halfway to those beside it.
const stretch = (pts, a, b) => {
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  if (a !== b) return pts.slice(a, b + 1)
  return [pts[a - 1] ? mid(pts[a - 1], pts[a]) : pts[a], pts[a], pts[a + 1] ? mid(pts[a], pts[a + 1]) : pts[a]]
}
const path = pts => `M${pts.map(p => p.map(v => v.toFixed(1)).join()).join('L')}`
const tint = team => {
  const c = team && teamColor(team)
  return !c ? '#7a746e' : c === '#000000' ? '#c4ced4' : c
}

// Our own portraits of players from before the site's, by name: a 400px file dropped in
// src/portraits as <first-last>.webp is on the page. Kareem Abdul-Jabbar's is a photo till
// he's drawn: "Magic Johnson and Kareem Abdul-Jabbar 1980", El Gráfico, public domain,
// Wikimedia Commons.
const DRAWN = Object.fromEntries(Object.entries(import.meta.glob('./portraits/*.webp', { eager: true, query: '?url', import: 'default' }))
  .map(([file, url]) => [file.slice(12, -5), url]))
const drawnOf = name => DRAWN[name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')]

// How far in from the chart's left the careers fade up.
const EDGE = 90

// NBA.com's photo (by his id there), for a player the site has no picture of, or ours (its address).
const nbaPhoto = (photo, size) => (typeof photo === 'string' ? photo : `https://cdn.nba.com/headshots/nba/latest/${size}/${photo}.png`)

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

// Pointing at a player changes what's in the header and nothing moves but the faces.
function Hero({ kind, best, faces, stat: i, focus, years, box, onYear }) {
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const el = box.current
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [box])

  // The page opens with the header lifting into place (index.css .pk-first): it
  // runs its course before the header turns to whoever's pointed at, and comes once.
  const [opening, setOpening] = useState(true)
  const [first, setFirst] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setOpening(false), 2000)
    return () => clearTimeout(t)
  }, [])
  // Another sort's word lifts in on its own; the first comes with the page's opening.
  const [opened] = useState(i)
  const [turned, setTurned] = useState(false)
  if (!turned && i !== opened) setTurned(true)
  const player = !opening && focus && focus.player
  if (player && first) setFirst(false)
  const pointed = player && player.seasons.find(r => r[YEAR] === focus.year)
  const season = pointed || (player && player.top)
  const team = pointed ? logoTeam(pointed[TEAM]) : player && mainTeam(player.recs)
  const grid = size && size.w >= 860
  // A phone's are the same three side by side, its title set smaller (index.css): the faces stand on
  // the chart's average line, filling the gap before it.
  const face = !size ? 0 : grid ? size.h - 8 : Math.min(size.h - 20, size.w * 0.21)
  const name = !size || size.w > 748 ? NAME : size.w < 340 ? 94 : 110
  const gap = !size ? 0 : grid ? FACES : face * 1.64
  const who = name + gap
  const inset = (gap - face) / 2
  let lift = 8

  let career = null
  if (size) {
    const [least, hi] = kind.range[i]
    // Down to −2.5: the few seasons under it sit on the floor, and the line gets the height.
    const lo = PLUS.has(i) && i !== RTS ? Math.max(least, -2.5) : least
    const left = who + (grid ? 40 : 2)
    const room = size.w - left
    const step = (room - 10) / Math.max(1, kind.longest - 1)
    const x = j => 5 + j * step
    // Under the average there's room for the teams; a stat with none to speak of keeps some.
    const head = 30
    const edge = Math.min(EDGE, room * .3)
    const y = v => head + ((hi - clamp(v, lo, hi)) / (hi - lo)) * (size.h - head - (PLUS.has(i) ? 4 : 20))
    if (!grid) lift = Math.min(24, size.h - y(0)) - face * .03
    const played = p => p.seasons.filter(r => r[i] !== null)
    const line = had => had.map((r, j) => [x(j), y(r[i])])
    const had = player ? played(player) : []
    const pts = line(had)
    // The seasons his row is of; the one pointed at, if any, is marked over them.
    const own = player ? player.recs.filter(r => r[i] !== null) : []
    const lit = own.length ? stretch(pts, had.indexOf(own[0]), had.indexOf(own[own.length - 1])) : []
    const j = focus && focus.year ? had.indexOf(season) : -1
    // Above the lit stretch: the row's own number.
    const label = own.length && (j >= 0 ? [pts[j][0], pts[j][1], `${read(season, i)} ${yy(season[YEAR])}`] : [(lit[0][0] + lit[lit.length - 1][0]) / 2, Math.min(...lit.map(p => p[1])), `${read(player.peak, i)} ${own.length === 1 ? yy(own[0][YEAR]) : span(own)}`])
    // In a narrow one it's kept whole inside it.
    const half = label ? label[2].length * 3 : 0
    const shift = label && room < 300 ? clamp(label[0], half, room - half) - label[0] : 0
    const point = e => player && onYear(had[clamp(Math.round((e.nativeEvent.offsetX - x(0)) / step), 0, had.length - 1)][YEAR])
    // His teams along the average, each over its seasons.
    const stints = []
    had.forEach((r, k) => {
      const code = r[TEAM].split('/')[0]
      const t = teamCode(code)
      if (stints.length && stints[stints.length - 1].t === t) stints[stints.length - 1].to = k
      else stints.push({ t, logo: logoTeam(code), from: k, to: k })
    })
    const [, statName] = COLS.find(c => c[0] === i)
    career = (
      <svg className="pk-arc" width={room} height={size.h} style={{ left }} aria-hidden="true" onPointerMove={point} onPointerLeave={() => onYear(null)}>
        {/* A phone's goes without his name: he's the row under it. */}
        {(!player || room >= 300) && <text x={room} y="12" textAnchor="end">{player && <tspan className="pk-named">{player.name}{'  '}</tspan>}{statName}{room < 300 ? '' : ` by season${player ? '' : ', top 25'}`}</text>}
        <line x1="0" x2={room} y1={y(0)} y2={y(0)} className="pk-zero" />
        {PLUS.has(i) && (!player || pts[pts.length - 1][0] < room - 60) && <text x={room} y={y(0) + 14} textAnchor="end">Average</text>}
        <mask id="pk-edge" maskUnits="userSpaceOnUse" x="0" y="0" width={room} height={size.h}>
          <linearGradient id="pk-in"><stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#fff" /></linearGradient>
          <rect width={edge} height={size.h} fill="url(#pk-in)" /><rect x={edge} width={room} height={size.h} fill="#fff" />
        </mask>
        <g mask="url(#pk-edge)" className="pk-field">{best.map(p => <path key={p.who} d={path(line(played(p)))} />)}</g>
        {!player && <g mask="url(#pk-edge)" className="pk-field pk-pictured">{faces.filter(f => Math.abs(f.spot) < 2).map(({ p }) => <path key={p.who} d={path(line(played(p)))} />)}</g>}
        {!player && <g mask="url(#pk-edge)" className="pk-glint">{faces.filter(f => Math.abs(f.spot) < 2).map(({ p, spot }) => {
          const d = path(line(played(p)))
          return <g key={p.who} data-spot={spot} style={{ '--team': tint(mainTeam(p.recs)) }}><path d={d} /><path d={d} /></g>
        })}</g>}
        {player && (
          <g key={`${player.who}${i}`} className="pk-career">
            <path d={`${path(pts)}L${pts[pts.length - 1][0]},${y(0)}L${pts[0][0]},${y(0)}Z`} mask="url(#pk-edge)" className="pk-area" />
            <path d={path(pts)} mask="url(#pk-edge)" className="pk-line" />
            {own.length > 0 && <g className="pk-hum">{[19, 14, 10, 7, 4].map(w => <path key={w} d={path(lit)} className="pk-halo" style={{ strokeWidth: w }} />)}</g>}
            {own.length > 0 && <path d={path(lit)} className="pk-line pk-lit" />}
            {stints.map(({ t, logo, from, to }) => (
              <g key={from} className="pk-stint">
                <line x1={x(from) - 3} x2={x(to) + 3} y1={y(0)} y2={y(0)} style={{ stroke: tint(logo) }} />
                {(to - from + 1) * step >= 24 && <text x={(x(from) + x(to)) / 2} y={y(0) + 14} textAnchor="middle">{t}</text>}
              </g>
            ))}
            {label && <g className="pk-mark" style={{ transform: `translate(${label[0]}px,${label[1]}px)` }}>
              {j >= 0 && <circle r="4.5" />}
              <text x={shift} y="-14" textAnchor={room < 300 ? 'middle' : label[0] < 50 ? 'start' : label[0] > room - 60 ? 'end' : 'middle'} className="pk-value">{label[2]}</text>
            </g>}
          </g>
        )}
      </svg>
    )
  }
  const worn = (site, r) => jerseyFor(kind.jerseys, site.layers, r[TEAM].split('/')[0], r[YEAR])
  const pictured = (
    <div className="pk-face">
      {faces.map(({ p, site, photo, spot }) => (
        <div key={p.who} className="pk-turn" data-spot={spot}>{!site && !photo ? <div className="pk-portrait"><NoFace team={mainTeam(p.recs)} /></div> : <Portrait site={site} photo={photo} jersey={photo ? null : worn(site, spot === 0 && season ? season : p.top)} />}</div>
      ))}
    </div>
  )
  return (
    <section ref={box} className={`pk-hero${player ? ' on' : ''}${first ? ' pk-first' : ''}${opening ? ' pk-opening' : ''}`} style={{ '--team': tint(team), '--face': `${who - inset - face / 2}px`, '--inset': `${inset}px`, '--size': `${face}px`, '--lift': `${lift}px` }} aria-live="off">
      <div className="pk-stage">
        {size && <>
          <div className="pk-logo">{team && <img key={player.who} src={asset(`logos/${team}.${team === 'ABA' ? 'svg' : 'png'}`)} alt="" decoding="sync" style={{ left: who - inset - face / 2, width: size.h * 1.05, height: size.h * 1.05 }} />}</div>
          <div className="pk-who" style={{ width: who }}>
            {pictured}
            {!player && <div className="pk-shine"><div>{pictured}</div></div>}
            <div className="pk-name">
              <h1 aria-label={`${i === LIFT ? 'Modern' : 'Historical'} ${TITLE[i][0]}`}>
                <small className={i === LIFT ? 'pk-modern' : undefined}>{i === LIFT ? 'Modern' : 'Historical'}</small>
                <span><b key={i} className={`${turned ? 'pk-turned' : ''}${/^[OC]/.test(TITLE[i][0]) ? ' pk-round' : ''}`} style={{ fontSize: `${2.29 / TITLE[i][1]}em` }}>{TITLE[i][0]}</b></span>
              </h1>
              <span className={`pk-meta${i === LIFT ? ' pk-since' : ''}`}>{i === LIFT ? 1997 : years[0]}<i />{years[1]}</span>
            </div>
          </div>
          {career}
        </>}
      </div>
    </section>
  )
}

// His career in the stat, the part his row is of lit: every row's on one scale, so a longer
// line is a longer career and a higher one a better.
function Spark({ p, i, range, longest }) {
  const [least, hi] = range
  const lo = PLUS.has(i) && i !== RTS ? Math.max(least, -2.5) : least
  const had = p.seasons.filter(r => r[i] !== null)
  const own = p.recs.filter(r => r[i] !== null)
  const pts = had.map((r, j) => [3 + (j / Math.max(1, longest - 1)) * 134, 4 + ((hi - clamp(r[i], lo, hi)) / (hi - lo)) * 28])
  const lit = stretch(pts, had.indexOf(own[0]), had.indexOf(own[own.length - 1]))
  return (
    <svg className="pk-spark" viewBox="0 0 140 36" aria-hidden="true">
      <path d={path(pts)} />
      <path d={path(lit)} className="pk-halo" />
      <path d={path(lit)} className="pk-lit" />
    </svg>
  )
}

// A player's face, or NoFace where neither the site nor NBA.com has one.
function Head({ site, photo, team }) {
  const [failed, setFailed] = useState(false)
  const own = site && site.headshot
  const show = (own || photo) && !failed
  return <span className="pk-head">{show ? <img src={own ? headshotUrl(site.slug, 100, site.headshotVersion, site.headshot) : nbaPhoto(photo, '260x190')} alt="" decoding="async" onError={() => setFailed(true)} /> : <NoFace team={team} />}</span>
}

// A stat, and its rank among its pool where it has one.
const Stat = ({ r, i, kind, pool, sorted }) => (
  <td className={`${colClass(i)}${sorted ? ' pk-sorted' : ''}`} style={sorted ? undefined : { color: shade(kind, r, i) }} title={guessed(r, i) ? 'Estimated' : undefined}>
    {read(r, i)}{RANKED.has(i) && <i>{pool && r[i] !== null && `(${rankIn(pool, r, i)})`}</i>}
  </td>
)

// A player's line; a click opens his seasons under it.
const Row = memo(function Row({ p, i, at, site, kind, pool, on, open, toggle }) {
  const team = mainTeam(p.recs)
  const [first, ...rest] = p.name.split(' ')
  const last = rest.join(' ') || first
  return (
    <tr className={`pk-row${on ? ' on' : ''}${p.rank ? '' : ' pk-low'}`} data-who={p.who} data-at={at} style={{ '--team': tint(team), '--at': at }} onClick={() => toggle(p.who)}>
      <td>{p.rank || '–'}</td>
      <th scope="row">
        <span className="pk-player">
          <Head site={site} photo={kind.photos[p.who]} team={team} />
          <button type="button" aria-expanded={open} aria-label={p.name} style={{ '--n': last.length }}>
            <small>{rest.length ? first : ''}</small>
            <strong>{last}</strong>
            <small>{span(p.recs)} · {p.span === 'career' ? `${p.recs.length} season${p.recs.length === 1 ? '' : 's'}` : teamText(p.peak[TEAM])}</small>
          </button>
        </span>
      </th>
      <td><Spark p={p} i={i} range={kind.range[i]} longest={kind.longest} /></td>
      {kind.cols.map(([c]) => <Stat key={c} r={p.peak} i={c} kind={kind} pool={p.rank ? pool : null} sorted={c === i} />)}
    </tr>
  )
})

// Every season he has, oldest first, those his row is of lit and those under the minutes
// faint and unranked; a season the site has opens his page there.
function Seasons({ p, at, site, kind, height }) {
  const { playerPath } = useSeasonType()
  const has = r => site && site.seasons && r[YEAR] > Number(site.seasons[0].slice(0, 4)) && r[YEAR] <= Number(site.seasons[1].slice(0, 4)) + 1
  return (
    <tr className="pk-open" data-who={p.who} data-at={at} style={{ height }}>
      <td>
        <div className="pk-drawer" style={{ height }}>
          <table className="pk-seasons">
            <thead><tr><th scope="col">Season</th><th scope="col">Team</th><th scope="col">Age</th><th scope="col">G</th><th scope="col">Min</th>{kind.cols.map(([c, name]) => <th key={c} scope="col" className={colClass(c)}>{name}</th>)}</tr></thead>
            <tbody>
              {p.seasons.map(r => (
                <tr key={r[YEAR]} className={`${p.recs.includes(r) ? 'pk-in' : ''}${r[MIN] < kind.floor ? ' pk-low' : ''}`}>
                  <th scope="row">{has(r) ? <Link to={playerPath(site.slug)} title={`Open his ${seasonOf(r)} profile`} state={{ season: seasonOf(r).replace('–', '-'), preview: { name: site.name, headshot: site.headshot, headshotVersion: site.headshotVersion } }}>{seasonOf(r)}</Link> : seasonOf(r)}</th>
                  <td>{teamText(r[TEAM])}</td><td>{r[AGE] ?? '–'}</td><td>{r[GP]}</td><td>{r[MIN].toLocaleString('en-US')}</td>
                  {kind.cols.map(([c]) => <Stat key={c} r={r} i={c} kind={kind} pool={r[MIN] < kind.floor ? null : kind.pools.get(r[YEAR])} />)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </td>
    </tr>
  )
}

// Where a touch screen's scroll comes to rest (index.css .pk-stops): a whole row under the header,
// or one of an opened player's seasons. Every row's, as only those near the screen are in the
// page and a flick goes past them: the browser slows into one, with no second move after it.
const Stops = memo(function Stops({ rows, openAt, tall }) {
  // An opened player's: his header line, then each season, the last with the space under it.
  const open = tall ? [40, ...Array((tall - 58) / SEASON - 1).fill(SEASON), SEASON + 18] : []
  const stops = Array(rows).fill(ROW).toSpliced(openAt + 1, 0, ...open)
  return <div className="pk-stops" aria-hidden="true">{stops.map((height, k) => <i key={k} style={{ height }} />)}</div>
})

export default function Peaks() {
  const { playoffs, setPlayoffs } = useSeasonType()
  const [data, setData] = useState(null)
  const [site, setSite] = useState(null)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const pick = to => {
    const q = new URLSearchParams(params)
    for (const [k, v] of Object.entries(to)) {
      if (v) q.set(k, v)
      else q.delete(k)
    }
    navigate({ search: searchInMode(q.toString(), playoffs) }, { replace: true })
  }
  const [stat] = COLS.find(([, name]) => slugOf(name) === params.get('sort')) || COLS[0]
  const flip = params.has('reverse')
  const [len] = LENGTHS.find(([, name]) => name.toLowerCase() === params.get('over')) || LENGTHS[0]
  const [find, setFind] = useState('')
  // CORP and LIFT are the regular season's alone.
  const none = c => playoffs && (c === CORP || c === LIFT)
  const i = none(stat) ? HLIFT : stat
  const [focus, setFocus] = useState(null)
  const [year, setYear] = useState(null)
  const [from, setFrom] = useState(0)
  const [opened, setOpened] = useState(null)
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
    return { floor, by, all, ready: Map.groupBy(data.ready[playoffs ? 'playoffs' : 'regular'], r => r[0]), cols: playoffs ? COLS.filter(([c]) => c !== CORP && c !== LIFT) : COLS, pools: Map.groupBy(rows, r => r[YEAR]), jerseys: data.jerseys, photos: { ...data.photos, ...Object.fromEntries(data.players.map((name, who) => [who, drawnOf(name)]).filter(([, url]) => url)) }, longest: Math.max(...[...by.values()].map(s => s.length)),
      sorted: Object.fromEntries(COLS.map(([c]) => [c, rows.map(r => r[c]).filter(v => v !== null).sort((a, b) => a - b)])),
      range: Object.fromEntries(COLS.map(([c]) => [c, extent(rows, c)])) }
  }, [data, playoffs])
  // The years the page has, and the decades in them.
  const years = useMemo(() => data && data.regular.reduce(([a, b], r) => [Math.min(a, r[YEAR]), Math.max(b, r[YEAR])], [9999, 0]), [data])
  const decades = useMemo(() => {
    const out = [['all', 'All time']]
    if (years) for (let d = Math.floor(years[1] / 10) * 10; d + 9 >= years[0]; d -= 10) out.push([String(d), `${d}s`])
    return out
  }, [years])
  const [decade] = decades.find(([, name]) => name === params.get('decade')) || decades[0]
  const { list, low, pools } = useMemo(() => {
    if (!kind) return {}
    const named = p => ({ ...p, name: data.players[p.who] })
    const got = peaksBy(kind.by, i, kind.floor, { len, decade: decade === 'all' ? null : Number(decade), career: CAREER[playoffs ? 'playoffs' : 'regular'],
      // A regular-season run is the average of its seasons; the playoffs' are Ben's.
      ready: playoffs || len === 0 ? kind.ready : undefined })
    return { ...got, list: got.list.map(named), low: got.low.map(named) }
  }, [kind, i, len, decade, playoffs, data])
  // The rows: the list, worst first if flipped, or whoever's found, those under the minutes last.
  const shown = useMemo(() => {
    if (!list) return null
    const rows = flip ? list.toReversed() : list
    const q = plain(find)
    const hit = p => plain(p.name).includes(q)
    return q ? [...rows.filter(hit), ...low.filter(hit).sort((a, b) => a.name.localeCompare(b.name))] : rows
  }, [list, low, flip, find])
  const byWho = useMemo(() => new Map(shown ? shown.map((p, at) => [p.who, { ...p, at }]) : []), [shown])
  // One we've drawn shows that over the site's picture.
  const siteOf = useCallback(p => {
    const s = site && site(p.name, p.seasons[0][YEAR], p.seasons[p.seasons.length - 1][YEAR])
    return s && drawnOf(p.name) ? { ...s, headshot: null } : s
  }, [site])

  // Only the rows near the screen are in the page, however long the list: all of them made
  // each scroll and each face that arrived lay the whole table out again.
  const rows = Math.ceil(window.innerHeight / ROW / STEP) * STEP + 4 * STEP
  const first = shown ? Math.max(0, Math.min(from, Math.ceil((shown.length - rows) / STEP) * STEP)) : 0
  useEffect(() => {
    const at = () => {
      if (!table.current) return
      const above = -table.current.tBodies[0].getBoundingClientRect().top
      setFrom(Math.max(0, Math.floor(above / ROW / STEP) - 1) * STEP)
    }
    at()
    window.addEventListener('scroll', at, { passive: true })
    return () => window.removeEventListener('scroll', at)
  }, [shown])

  // One row open at a time, till there's another list. Its height is set, so the page's is
  // known while it's scrolled out of the rows in the page.
  const toggle = useCallback(who => setOpened(o => (o && o.who === who && o.list === shown ? null : { who, list: shown })), [shown])
  const openAt = opened && opened.list === shown ? shown.findIndex(p => p.who === opened.who) : -1
  const tall = openAt >= 0 ? shown[openAt].seasons.length * SEASON + 58 : 0
  const above = first * ROW + (openAt >= 0 && openAt < first ? tall : 0)
  const below = shown ? Math.max(0, shown.length - first - rows) * ROW + (openAt >= first + rows ? tall : 0) : 0

  // The header's pictures for the rows on screen, fetched before they're pointed at, once the
  // scroll has rested: during it they'd hold up the rows' own.
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => {
      for (const p of shown.slice(first + (first && STEP), first + rows - 2 * STEP)) {
        const site = siteOf(p)
        const own = site && site.headshot
        if (own || kind.photos[p.who]) load(portrait(site, own ? null : kind.photos[p.who]))
        if (own && site.headshot !== 'nba' && site.layers) load(jerseyUrl(site.slug, 400, site.layers.v))
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [shown, first, rows, siteOf, kind])

  // Another list starts from its top.
  const was = useRef(shown)
  useLayoutEffect(() => {
    if (was.current && was.current !== shown && table.current) window.scrollTo({ top: Math.min(window.scrollY, controls.current.offsetHeight), behavior: 'instant' })
    was.current = shown
  }, [shown])

  // In focus: the row pointed at (or tabbed to), else no one, the header plain. Scrolling
  // changes nothing, so the list reads as a list; only on a touch screen, with no pointer, do the
  // faces turn with the scroll, to the row that's up at the header.
  useEffect(() => {
    const touch = window.matchMedia('(hover: none)').matches
    let pointer = null
    let rest = 0
    let last = null
    let at = 0
    const look = () => {
      const over = pointer && document.elementFromPoint(...pointer)
      let row = over && over.closest('.pk-row, .pk-open')
      if (!row && document.activeElement && document.activeElement.matches('.pk-row button:focus-visible, .pk-open a:focus-visible')) row = document.activeElement.closest('.pk-row, .pk-open')
      if (!row && touch && table.current && window.scrollY > 4) {
        const box = table.current.getBoundingClientRect()
        const line = table.current.tHead.rows[0].cells[1].getBoundingClientRect().bottom + 18
        if (table.current.tBodies[0].getBoundingClientRect().top < line - 17) row = [...document.elementsFromPoint(box.left + 60, line)].map(e => e.closest('.pk-row, .pk-open')).find(Boolean)
      }
      show(row)
    }
    const show = row => {
      const who = row ? Number(row.dataset.who) : null
      if (last === who) return
      last = who
      // Which way down the list he is from the last one: his picture comes in from there.
      const now = row ? Number(row.dataset.at) : 0
      hero.current.style.setProperty('--way', now > at ? 1 : -1)
      at = now
      setFocus(who)
      setYear(null)
    }
    const move = e => {
      if (e.pointerType === 'touch') return
      // The browser also reports a move when the page scrolls under a still pointer.
      if (pointer && pointer[0] === e.clientX && pointer[1] === e.clientY) return
      pointer = [e.clientX, e.clientY]
      look()
    }
    // A tap opens a row, and turns the faces to him.
    const tap = e => { const row = e.target.closest('.pk-row'); if (row) show(row) }
    const scroll = () => { rest ||= setTimeout(() => { rest = 0; look() }, SCROLL_MS) }
    window.addEventListener('pointermove', move, { passive: true })
    if (touch) {
      window.addEventListener('scroll', scroll, { passive: true })
      window.addEventListener('click', tap)
    }
    const gone = () => { pointer = null; look() }
    document.addEventListener('focusin', gone)
    document.documentElement.addEventListener('pointerleave', gone)
    return () => {
      clearTimeout(rest)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('click', tap)
      document.removeEventListener('focusin', gone)
      document.documentElement.removeEventListener('pointerleave', gone)
    }
  }, [shown])

  const player = focus !== null && byWho.get(focus)
  const faces = useMemo(() => {
    if (!list) return []
    const seen = p => { const s = siteOf(p); return s && s.headshot ? { site: s } : kind.photos[p.who] ? { photo: kind.photos[p.who] } : null }
    const got = turn(player ? shown : list, player ? player.at : Math.max(0, list.findIndex(seen)), seen).map(([p, spot]) => ({ p, spot, ...seen(p) }))
    // One pointed at with no picture has NoFace; only the faces beside him are passed over for it.
    return player && !seen(player) ? [{ p: player, spot: 0 }, ...got] : got
  }, [list, shown, player, siteOf, kind])
  return (
    <main className="page-main pk" style={{ maxWidth: 1600, margin: '0 auto', padding: '0 var(--page-pad) 96px' }}>
      <header className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)' }}>
        <BrandMark />
        <SiteNav at="peaks" />
      </header>
      {data === false && <p className="pk-none">Unavailable</p>}
      {kind && <>
        <Hero kind={kind} best={list.slice(0, 25)} faces={faces} stat={i} focus={player ? { player, year } : null} years={years} onYear={setYear} box={hero} />
        <div ref={controls} className="pk-controls lbn-scope" role="group" aria-label="What’s on the list">
          {shown.length > 0 && <Stops rows={shown.length} openAt={openAt} tall={tall} />}
          <span className="lbn-pick" style={{ width: 119 }}><Games options={GAMES} games={playoffs ? 'playoffs' : 'regular'} set={to => { if (playoffs !== (to === 'playoffs')) setPlayoffs(!playoffs) }} /></span>
          <span className={`lbn-pick${decade === 'all' ? ' lbn-all' : ''}`}><Games label="Seasons in" options={decades} games={decade} set={d => pick({ decade: d !== 'all' && `${d}s` })} /></span>
          {/* Where there's room for one stat in the table (index.css), which. */}
          <span className={`lbn-pick pk-stat${i === HLIFT ? ' lbn-all' : ''}`}><Games label="Stat" options={kind.cols.map(([c, name]) => [c, /^[hr]/.test(name) ? name : name.toUpperCase()])} games={i} set={c => pick({ sort: c !== HLIFT && slugOf(COLS.find(o => o[0] === c)[1]), reverse: false })} /></span>
          <span className="lbn-pick pk-over" role="group" aria-label="Over">
            {LENGTHS.map(([n, name]) => <button key={n} type="button" aria-pressed={len === n} onClick={() => pick({ over: n !== 1 && name.toLowerCase() })}>{name}</button>)}
          </span>
        </div>
        <table ref={table} className={`pk-table${playoffs ? ' pk-po' : ''}`} aria-rowcount={shown.length + 1}>
          <thead>
            <tr>
              <th aria-label="Rank" />
              <th scope="col" aria-label="Player">
                  <label className="head-find pk-find">
                    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M10.3 10.3 15 15" stroke="currentColor" strokeWidth="1.5" /></svg>
                    <input className="idx-input" value={find} onChange={e => setFind(e.target.value)} aria-label="Search player" placeholder="Search player" autoComplete="off" spellCheck={false} />
                    <button type="button" className="lbn-x" style={{ visibility: find ? 'visible' : 'hidden' }} onClick={() => setFind('')} aria-label="Clear the search">×</button>
                  </label>
              </th>
              <th scope="col">Career</th>
              {kind.cols.map(([c, name]) => (
                <th key={c} scope="col" className={colClass(c)} aria-sort={c !== i ? undefined : LESS.has(c) === flip ? 'descending' : 'ascending'}>
                  {(c === HLIFT || c === PTS) && <span className="pk-group">{c === PTS ? 'Box score' : 'Impact'}</span>}
                  <button type="button" disabled={none(c)} onClick={() => pick({ sort: c !== HLIFT && slugOf(name), reverse: c === i && !flip && '1' })}>{name}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody key={`${i}${playoffs}${decade}${len}${flip}`}>
            {above > 0 && <tr aria-hidden="true" style={{ height: above }} />}
            {shown.slice(first, first + rows).map((p, k) => (
              <Fragment key={p.who}>
                <Row p={p} i={i} at={first + k} site={siteOf(p)} kind={kind} pool={pools.get(p.span)} on={p.who === focus} open={first + k === openAt} toggle={toggle} />
                {first + k === openAt && <Seasons p={p} at={openAt} site={siteOf(p)} kind={kind} height={tall} />}
              </Fragment>
            ))}
            {below > 0 && <tr aria-hidden="true" style={{ height: below }} />}
          </tbody>
        </table>
        {shown.length === 0 && <p className="pk-none">No player matches</p>}
      </>}
    </main>
  )
}
