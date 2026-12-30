import { Fragment, memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchPlayers, headshotUrl, jerseyUrl } from './api.js'
import dataUrl from './data/peaks.json?url'
import moreUrl from './data/peaks-more.json?url'
import BrandMark from './components/BrandMark.jsx'
import Games from './components/Games.jsx'
import JerseyOverlay from './components/JerseyOverlay.jsx'
import SiteNav from './components/SiteNav.jsx'
import { AST, CORP, DEF, FLOOR, GUESSED, LIFT, MIN, MORE, OFF, PTS, REB, RTS, TEAM, YEAR, careers, jerseyFor, logoTeam, peaksBy, plain, siteFinder, turn } from './lib/peaks.js'
import { colText } from './lib/format.js'
import { asset } from './lib/static.js'
import { teamColor } from './lib/teams.js'
import { useSeasonType } from './useSeasonType.js'

// PEAKS: every player since 1964-65 by his best season, over Ben's historical LIFT. The
// header is the first three and the best careers in the stat until a row is pointed at (or
// scrolled to the top): then the faces turn till he's in front, his team's logo faint behind
// him, and the chart is his career. On a touch screen a finger along his career moves through it.
// The table is each player's best season in the column it's sorted by, so another sort can
// bring up another season; clicking a row opens the rest of that season's stats under it.
const COLS = [[LIFT, 'hLIFT'], [OFF, 'Offense'], [DEF, 'Defense'], [CORP, 'CORP'], [PTS, 'PTS/75'], [RTS, 'rTS%'], [REB, 'REB/75'], [AST, 'AST/75']]
const RATES = [PTS, RTS, REB, AST]
const PLUS = new Set([LIFT, OFF, DEF, RTS])
const GAMES = [['regular', 'Reg season'], ['playoffs', 'Playoffs']]
const DECADES = [['all', 'All time'], ...[2020, 2010, 2000, 1990, 1980, 1970, 1960].map(d => [String(d), `${d}s`])]
// The header's name and its faces, where there's room for both; the career has the rest.
const NAME = 260
const FACES = 300
// A row's height (index.css .pk-row), and how many go in or out of the page at a time.
const ROW = 44
const STEP = 10
// How long a touch screen's scroll has rested on a row before it's shown.
const SCROLL_MS = 180

const signed = v => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}`
// A season's stat, ≈ where the file estimates it (some rates before 1980).
const guessed = (r, i) => RATES.includes(i) && ((r[GUESSED] >> RATES.indexOf(i)) & 1) === 1
const read = (r, i) => (r[i] === null ? '–' : `${guessed(r, i) ? '≈' : ''}${PLUS.has(i) ? signed(r[i]) : r[i].toFixed(1).replace('-', '−')}`)
const seasonOf = r => `${r[YEAR] - 1}–${String(r[YEAR]).slice(2)}`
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
const tint = team => {
  const c = team && teamColor(team)
  return !c ? '#7a746e' : c === '#000000' ? '#c4ced4' : c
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

// Pointing at a player changes what's in the header and nothing moves but the faces.
function Hero({ kind, best, faces, stat: i, focus, box, onYear }) {
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const el = box.current
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [box])

  const player = focus && focus.player
  const season = player && (player.seasons.find(r => r[YEAR] === focus.year) || player.peak)
  const team = season && logoTeam(season[TEAM])
  const grid = size && size.w >= 860
  const who = !size ? 0 : grid ? NAME + FACES : size.w * 0.54
  const face = !size ? 0 : Math.min(size.h - 8, who * 0.46)
  const inset = grid ? (FACES - face) / 2 : 0
  const path = pts => `M${pts.map(p => p.map(v => v.toFixed(1)).join()).join('L')}`

  let career = null
  if (size) {
    const [least, hi] = kind.range[i]
    // Down to −2.5: the few seasons under it sit on the floor, and the line gets the height.
    const lo = i === RTS ? least : Math.max(least, -2.5)
    const left = who + (grid ? 40 : 12)
    const room = size.w - left
    const step = (room - 10) / Math.max(1, kind.longest - 1)
    const x = j => 5 + j * step
    // Under the average there's room for the teams; a stat with none to speak of keeps some.
    // The narrowest starts lower, clear of the title.
    const head = room < 400 ? 46 : 30
    const y = v => head + ((hi - clamp(v, lo, hi)) / (hi - lo)) * (size.h - head - (PLUS.has(i) ? 4 : 20))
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
    const [, statName] = COLS.find(c => c[0] === i)
    career = (
      <svg className="pk-arc" width={room} height={size.h} style={{ left }} aria-hidden="true" onPointerMove={point} onPointerLeave={() => onYear(null)}>
        <text x={room} y="12" textAnchor="end">{player && <tspan className="pk-named">{player.name}{'  '}</tspan>}{statName}{room < 300 ? '' : ` by season${player ? '' : ', top 25'}`}</text>
        <line x1="0" x2={room} y1={y(0)} y2={y(0)} className="pk-zero" />
        {PLUS.has(i) && (!player || pts[pts.length - 1][0] < room - 60) && <text x={room} y={y(0) + 14} textAnchor="end">Average</text>}
        <g className="pk-field">{best.map(p => <path key={p.who} d={path(line(played(p)))} />)}</g>
        {!player && grid && <g className="pk-field pk-pictured">{faces.filter(f => Math.abs(f.spot) < 2).map(({ p }) => <path key={p.who} d={path(line(played(p)))} />)}</g>}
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
  return (
    <section ref={box} className={`pk-hero${player ? ' on' : ''}`} style={{ '--team': tint(team), '--face': `${who - inset - face / 2}px`, '--inset': `${inset}px`, '--size': `${face}px`, '--lift': grid || !size ? '8px' : '28px' }} aria-live="off">
      <div className="pk-stage">
        {size && <>
          <div className="pk-logo">{team && <img key={player.who} src={asset(`logos/${team}.png`)} alt="" decoding="sync" style={{ left: who - inset - face / 2, width: size.h * 1.05, height: size.h * 1.05 }} />}</div>
          <div className="pk-who" style={{ width: who }}>
            <div className="pk-face">
              {faces.filter(f => grid || f.spot === 0).map(({ p, site, photo, spot }) => (
                <div key={p.who} className="pk-turn" data-spot={spot}><Portrait site={site} photo={photo} jersey={photo ? null : worn(site, spot === 0 && season ? season : p.peak)} /></div>
              ))}
            </div>
            <div className="pk-name">
              <span className="pk-meta">1965<i />2026</span>
              <span className="pk-last">Peaks</span>
            </div>
          </div>
          {career}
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

// A player's line; a click opens his season under it. The other stats' colour is where that
// season stands among all of them (the site's blue to orange).
const Row = memo(function Row({ p, i, site, kind, on, open, toggle }) {
  const team = logoTeam(p.peak[TEAM])
  return (
    <tr className={`pk-row${on ? ' on' : ''}`} data-who={p.who} data-rank={p.rank} style={{ '--team': tint(team) }} onClick={() => toggle(p.who)}>
      <td>{p.rank}</td>
      <th scope="row">
        <span className="pk-player">
          <Head site={site} photo={kind.photos[p.who]} team={team} />
          <span><button type="button" aria-expanded={open}>{p.name}</button><small>{seasonOf(p.peak)} · {p.peak[TEAM]}</small></span>
        </span>
      </th>
      <td><Spark p={p} i={i} range={kind.range[i]} longest={kind.longest} /></td>
      {kind.cols.map(([c]) => <td key={c} className={`${c === i ? 'pk-sorted' : ''}${c === CORP ? ' pk-corp' : ''}`} style={c === i || p.peak[c] === null ? undefined : { color: colText(standing(kind.sorted[c], p.peak[c])) }} title={guessed(p.peak, c) ? 'Estimated' : undefined}>{read(p.peak, c)}</td>)}
    </tr>
  )
})

// The season a row shows, opened: the stats the row has no column for (on a narrower screen
// those it dropped, too), and the way to his page at that season where the site has it.
function Season({ p, site, kind, more, height }) {
  const { playerPath } = useSeasonType()
  const r = p.peak
  const rest = more && more[kind.all.indexOf(r)]
  const has = site && site.seasons && r[YEAR] > Number(site.seasons[0].slice(0, 4)) && r[YEAR] <= Number(site.seasons[1].slice(0, 4)) + 1
  // The share of qualified seasons it beats.
  const beats = (v, j, less) => {
    const all = more.filter((m, k) => kind.all[k][MIN] >= kind.floor && m[j] !== null)
    return (all.filter(m => (less ? m[j] > v : m[j] < v)).length / all.length) * 100
  }
  const cells = [
    ...kind.cols.slice(1).map(([c, name]) => ({ name, v: read(r, c), color: r[c] === null ? undefined : colText(standing(kind.sorted[c], r[c])), row: c === OFF || c === DEF ? 'pk-in720' : c === CORP ? 'pk-in1180' : 'pk-in1000' })),
    ...MORE.slice(1).map(([, name, less], k) => {
      const v = rest ? rest[k + 1] : null
      return { name, v: v === null ? '–' : `${(rest[MORE.length] >> (k + 1)) & 1 ? '≈' : ''}${v.toFixed(1)}`, color: v === null ? undefined : colText(beats(v, k + 1, less)) }
    })
  ]
  return (
    <tr className="pk-open" data-who={p.who} data-rank={p.rank} style={{ height }}>
      <td>
        <div className="pk-season" style={{ height }}>
          <div className="pk-when">
            <strong>{seasonOf(r)}</strong>
            <span>{r[TEAM]} · {rest && `${rest[0]} games · `}{r[MIN].toLocaleString('en-US')} min</span>
            {has && <Link to={playerPath(site.slug)} state={{ season: seasonOf(r).replace('–', '-'), preview: { name: site.name, headshot: site.headshot, headshotVersion: site.headshotVersion } }}>Open {seasonOf(r)} profile <span aria-hidden="true">→</span></Link>}
          </div>
          <dl>{cells.map(c => <div key={c.name} className={c.row}><dt>{c.name}</dt><dd style={{ color: c.color }}>{c.v}</dd></div>)}</dl>
        </div>
      </td>
    </tr>
  )
}

export default function Peaks() {
  const { playoffs, setPlayoffs } = useSeasonType()
  const [data, setData] = useState(null)
  const [more, setMore] = useState(null)
  const [site, setSite] = useState(null)
  const [stat, setStat] = useState(LIFT)
  // CORP is the regular season's alone.
  const i = playoffs && stat === CORP ? LIFT : stat
  const [decade, setDecade] = useState('all')
  const [find, setFind] = useState('')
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

  // What an opened row adds, once the list's up.
  useEffect(() => {
    if (data) fetch(moreUrl).then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))).then(setMore).catch(() => {})
  }, [data])

  const kind = useMemo(() => {
    if (!data) return null
    const floor = FLOOR[playoffs ? 'playoffs' : 'regular']
    const all = data[playoffs ? 'playoffs' : 'regular']
    const by = careers(all)
    const rows = all.filter(r => r[MIN] >= floor)
    return { floor, by, all, cols: playoffs ? COLS.filter(([c]) => c !== CORP) : COLS, jerseys: data.jerseys, photos: data.photos, longest: Math.max(...[...by.values()].map(s => s.length)),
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

  // One row open at a time, till there's another list. Its height is set, so the page's is
  // known while it's scrolled out of the rows in the page.
  const toggle = useCallback(who => setOpened(o => (o && o.who === who && o.list === list ? null : { who, list })), [list])
  const openAt = opened && opened.list === list ? list.findIndex(p => p.who === opened.who) : -1
  const tall = window.innerWidth <= 720 ? 348 : window.innerWidth <= 1000 ? 156 : 112
  const above = first * ROW + (openAt >= 0 && openAt < first ? tall : 0)
  const below = list ? Math.max(0, list.length - first - rows) * ROW + (openAt >= first + rows ? tall : 0) : 0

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
  // the row scrolled up to the header.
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
        if (table.current.tBodies[0].getBoundingClientRect().top < line - 20) row = [...document.elementsFromPoint(box.left + 60, line)].map(e => e.closest('.pk-row, .pk-open')).find(Boolean)
      }
      const who = row ? Number(row.dataset.who) : null
      if (last === who) return
      last = who
      // Which way down the list he is from the last one: his picture comes in from there.
      const rank = row ? Number(row.dataset.rank) : 0
      hero.current.style.setProperty('--way', rank > at ? 1 : -1)
      at = rank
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
    const scroll = () => { clearTimeout(rest); rest = setTimeout(look, SCROLL_MS) }
    window.addEventListener('pointermove', move, { passive: true })
    if (touch) window.addEventListener('scroll', scroll, { passive: true })
    const gone = () => { pointer = null; look() }
    document.addEventListener('focusin', gone)
    document.documentElement.addEventListener('pointerleave', gone)
    return () => {
      clearTimeout(rest)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('scroll', scroll)
      document.removeEventListener('focusin', gone)
      document.documentElement.removeEventListener('pointerleave', gone)
    }
  }, [list])

  const player = focus !== null && byWho.get(focus)
  const faces = useMemo(() => {
    if (!everyone) return []
    const seen = p => { const s = siteOf(p); return s && s.headshot ? { site: s } : kind.photos[p.who] ? { photo: kind.photos[p.who] } : null }
    return turn(everyone, player ? player.rank - 1 : 0, seen).map(([p, spot]) => ({ p, spot, ...seen(p) }))
  }, [everyone, player, siteOf, kind])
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
        <Hero kind={kind} best={everyone.slice(0, 25)} faces={faces} stat={i} focus={player ? { player, year } : null} onYear={setYear} box={hero} />
        <div ref={controls} className="pk-controls lbn-scope" role="group" aria-label="What’s on the list">
          <span className="lbn-pick lbn-all" style={{ width: 119 }}><Games options={GAMES} games={playoffs ? 'playoffs' : 'regular'} set={to => { if (playoffs !== (to === 'playoffs')) setPlayoffs(!playoffs) }} /></span>
          <span className="lbn-pick lbn-all"><Games label="Peaked in" options={DECADES} games={decade} set={setDecade} /></span>
        </div>
        <table ref={table} className="pk-table" aria-rowcount={list.length + 1}>
          <thead>
            <tr>
              <th aria-label="Rank" /><th scope="col">Player</th><th scope="col">Career</th>
              {kind.cols.map(([c, name]) => <th key={c} scope="col" className={c === CORP ? 'pk-corp' : undefined} aria-sort={c === i ? 'descending' : undefined}><button type="button" onClick={() => setStat(c)}>{name}</button></th>)}
            </tr>
          </thead>
          <tbody key={`${i}${playoffs}${decade}`}>
            {above > 0 && <tr aria-hidden="true" style={{ height: above }} />}
            {list.slice(first, first + rows).map((p, k) => (
              <Fragment key={p.who}>
                <Row p={p} i={i} site={siteOf(p)} kind={kind} on={p.who === focus} open={first + k === openAt} toggle={toggle} />
                {first + k === openAt && <Season p={p} site={siteOf(p)} kind={kind} more={more && more[playoffs ? 'playoffs' : 'regular']} height={tall} />}
              </Fragment>
            ))}
            {below > 0 && <tr aria-hidden="true" style={{ height: below }} />}
          </tbody>
        </table>
        {!list.length && <p className="pk-none">No players match</p>}
      </>}
    </main>
  )
}
