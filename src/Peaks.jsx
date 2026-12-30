import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchPlayers, headshotUrl } from './api.js'
import dataUrl from './data/peaks.json?url'
import BrandMark from './components/BrandMark.jsx'
import Games from './components/Games.jsx'
import JerseyOverlay from './components/JerseyOverlay.jsx'
import SiteNav from './components/SiteNav.jsx'
import { reducedMotion } from './lib/jersey.js'
import { AST, DEF, FLOOR, GUESSED, LIFT, MIN, OFF, PTS, REB, RTS, TEAM, YEAR, careers, jerseyFor, logoTeam, peaksBy, plain, siteFinder } from './lib/peaks.js'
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
const STEP = 80
// A fast scroll passes rows without starting each one's entrance.
const SETTLE_MS = 80

const signed = v => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}`
// A season's stat, ≈ where the file estimates it (some rates before 1980).
const guessed = (r, i) => RATES.includes(i) && ((r[GUESSED] >> RATES.indexOf(i)) & 1) === 1
const read = (r, i) => (r[i] === null ? '–' : `${guessed(r, i) ? '≈' : ''}${PLUS.has(i) ? signed(r[i]) : r[i].toFixed(1)}`)
const yy = y => `’${String(y).slice(2)}`
const span = seasons => `${yy(seasons[0][YEAR])}–${yy(seasons[seasons.length - 1][YEAR])}`
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const extent = (rows, i) => rows.reduce(([a, b], r) => [Math.min(a, r[i]), Math.max(b, r[i])], [0, 0])
const tint = team => {
  const c = team && teamColor(team)
  return !c ? '#7a746e' : c === '#000000' ? '#c4ced4' : c
}

const canvas = document.createElement('canvas').getContext('2d')
const nameSize = (name, room) => {
  canvas.font = '800 100px Montserrat, sans-serif'
  return clamp((room / canvas.measureText(name.toUpperCase()).width) * 100, 24, 76)
}

// What it shows, crossfaded when `id` changes: the last fades out as the new one comes in.
function Fade({ id, className, children }) {
  const [s, set] = useState({ id, now: children, last: null, n: 0 })
  if (s.id !== id) set({ id, now: children, last: s.now, n: s.n + 1 })
  else if (s.now !== children) set({ ...s, now: children })
  return (
    <>
      {s.last && <div key={s.n - 1} className={`${className} pk-out`} onAnimationEnd={e => e.target === e.currentTarget && set(v => ({ ...v, last: null }))}>{s.last}</div>}
      <div key={s.n} className={`${className} pk-in`}>{children}</div>
    </>
  )
}

function Portrait({ site, jersey }) {
  const [on, setOn] = useState(false)
  const nba = site.headshot === 'nba'
  return (
    <div className={`pk-portrait${on ? ' on' : ''}`}>
      <img src={headshotUrl(site.slug, 400, site.headshotVersion, site.headshot)} alt="" onLoad={() => setOn(true)} />
      {!nba && site.layers && <JerseyOverlay slug={site.slug} size={400} layers={site.layers} id={jersey} animate />}
    </div>
  )
}

// Every qualified season as a dot, at one scale both ways, so it's never stretched. They
// gather over the first half second.
function Cloud({ rows, geo }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    const dpr = window.devicePixelRatio || 1
    el.width = geo.w * dpr
    el.height = geo.h * dpr
    const c = el.getContext('2d')
    c.scale(dpr, dpr)
    c.fillStyle = 'rgba(206,199,190,.2)'
    const dots = rows.map((r, i) => [r, (i * 7919) % rows.length]).sort((a, b) => a[1] - b[1])
    const step = reducedMotion() ? dots.length : Math.ceil(dots.length / 34)
    let at = 0
    let frame = 0
    const draw = () => {
      for (const end = Math.min(at + step, dots.length); at < end; at++) {
        c.beginPath()
        c.arc(geo.x(dots[at][0][OFF]), geo.y(dots[at][0][DEF]), 1, 0, 7)
        c.fill()
      }
      if (at < dots.length) frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [rows, geo])
  return <canvas ref={ref} style={{ width: geo.w, height: geo.h }} />
}

function Hero({ kind, stat: i, focus, site, box, onYear }) {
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
    const h = size.h - 28
    const u = h / (y1 - y0)
    return { w: Math.round((x1 - x0) * u), h, x: v => (clamp(v, x0, x1) - x0) * u, y: v => (y1 - clamp(v, y0, y1)) * u }
  }, [size, kind])

  const player = focus && focus.player
  const season = player && (player.seasons.find(r => r[YEAR] === focus.year) || player.peak)
  const team = season && logoTeam(season[TEAM])
  const narrow = size && size.w < 760
  const who = size && (narrow ? size.w : clamp(size.w * 0.42, 340, 580))
  const room = size && geo ? size.w - geo.w - who - 104 : 0
  const cut = player ? player.name.indexOf(' ') : -1
  const last = player && player.name.slice(cut + 1)
  const path = pts => `M${pts.map(p => p.map(v => v.toFixed(1)).join()).join('L')}`

  let career = null
  if (player && room >= 200) {
    const [least, hi] = kind.range[i]
    // Down to −2.5: the few seasons under it sit on the floor, and the line gets the height.
    const lo = i === RTS ? least : Math.max(least, -2.5)
    const h = size.h
    const x = j => 6 + (j / Math.max(1, kind.longest - 1)) * (room - 40)
    const y = v => 40 + ((hi - clamp(v, lo, hi)) / (hi - lo)) * (h - 72)
    const had = player.seasons.filter(r => r[i] !== null)
    const pts = had.map((r, j) => [x(j), y(r[i])])
    const j = Math.max(0, had.indexOf(season))
    const point = e => onYear(had[clamp(Math.round((e.nativeEvent.offsetX - x(0)) / (x(1) - x(0))), 0, had.length - 1)][YEAR])
    career = (
      <svg key={`${player.who}${i}`} className="pk-arc" width={room} height={h} style={{ left: who + 44 }} aria-hidden="true" onPointerMove={point} onPointerLeave={() => onYear(null)}>
        <line x1="0" x2={room - 28} y1={y(0)} y2={y(0)} className="pk-zero" />
        <path d={`${path(pts)}L${pts[pts.length - 1][0]},${y(0)}L${pts[0][0]},${y(0)}Z`} className="pk-area" />
        <path d={path(pts)} pathLength="1" className="pk-line" />
        <text x={pts[0][0]} y={h - 12} textAnchor="middle">{yy(had[0][YEAR])}</text>
        {pts.length > 2 && <text x={pts[pts.length - 1][0]} y={h - 12} textAnchor="middle">{yy(had[pts.length - 1][YEAR])}</text>}
        <g className="pk-mark" style={{ transform: `translate(${pts[j][0]}px,${pts[j][1]}px)` }}>
          <circle r="4" />
          <text y="-14" textAnchor={pts[j][0] < 40 ? 'start' : 'middle'} className="pk-value">{read(season, i)} {yy(season[YEAR])}</text>
        </g>
      </svg>
    )
  }
  const through = player && player.seasons.filter(r => r[MIN] >= kind.floor).map(r => [geo.x(r[OFF]), geo.y(r[DEF])])
  return (
    <section ref={box} className={`pk-hero${player ? ' on' : ''}${narrow ? ' pk-narrow' : ''}`} style={{ '--team': tint(team), '--face': who ? `${who - size.h / 2}px` : undefined }} aria-live="off">
      <div className="pk-stage">
        {size && geo && <>
          <Fade id={team || 'none'} className="pk-logo">{team && <img src={asset(`logos/${team}.png`)} alt="" style={{ left: who - size.h / 2, width: size.h * 1.3, height: size.h * 1.3 }} />}</Fade>
          <div className="pk-who" style={{ width: who }}>
            <Fade id={player ? player.who : 'none'} className="pk-face">{player && site && site.headshot && <Portrait site={site} jersey={jerseyFor(kind.jerseys, site.layers, season[TEAM].split('/')[0], season[YEAR])} />}</Fade>
            {player && (
              <div key={player.who} className="pk-name">
                <span className="pk-meta">{player.rank}<i />{span(player.seasons)}</span>
                {cut > 0 && <span className="pk-first">{player.name.slice(0, cut)}</span>}
                <span className="pk-last" style={{ fontSize: nameSize(last, who - (site && site.headshot ? size.h * 0.72 : 0)) }}><b>{last}</b></span>
              </div>
            )}
          </div>
          {career}
          <div className="pk-cloud" style={{ width: geo.w, height: geo.h, '--mid': `${-(size.w - geo.w) / 2}px` }}>
            <Cloud rows={kind.rows} geo={geo} />
            <svg width={geo.w} height={geo.h} role="img" aria-label="Every season, offense by defense">
              <line x1="0" x2={geo.w} y1={geo.y(0)} y2={geo.y(0)} />
              <line x1={geo.x(0)} x2={geo.x(0)} y1="0" y2={geo.h} />
              <text x={geo.w} y={geo.y(0) + 15} textAnchor="end">Offense</text>
              <text x={geo.x(0) + 8} y="8">Defense</text>
              {player && (
                <g key={player.who}>
                  <path d={path(through)} pathLength="1" className="pk-line" />
                  <g className="pk-mark" style={{ transform: `translate(${geo.x(season[OFF])}px,${geo.y(season[DEF])}px)` }}><circle r="4" /></g>
                </g>
              )}
            </svg>
          </div>
        </>}
      </div>
    </section>
  )
}

// A player's line. The row goes to his page where the site has one; the name is the link.
const Row = memo(function Row({ p, i, site, order }) {
  const navigate = useNavigate()
  const to = site && `/player/${site.slug}`
  const state = site && { preview: { name: site.name, headshot: site.headshot, headshotVersion: site.headshotVersion } }
  return (
    <tr className={`pk-row${order < 24 ? ' pk-enter' : ''}`} data-who={p.who} style={{ '--i': order, cursor: site ? 'pointer' : undefined }}
      onClick={site ? e => !e.target.closest('a') && navigate(to, { state }) : undefined}>
      <td className="pk-rank">{p.rank}</td>
      <th scope="row">{site ? <Link to={to} state={state}>{p.name}</Link> : p.name}</th>
      <td className="pk-when">{p.peak[YEAR] - 1}–{String(p.peak[YEAR]).slice(2)}</td>
      <td className="pk-when">{p.peak[TEAM]}</td>
      {COLS.map(([c]) => <td key={c} className={c === i ? 'pk-sorted' : undefined} title={guessed(p.peak, c) ? 'Estimated' : undefined}>{read(p.peak, c)}</td>)}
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
  const [shown, setShown] = useState(STEP)
  const hero = useRef(null)
  const table = useRef(null)
  const more = useRef(null)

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
    return { floor, by, rows, jerseys: data.jerseys, x: pad(extent(rows, OFF)), y: pad(extent(rows, DEF)), longest: Math.max(...[...by.values()].map(s => s.length)),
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

  // Another list starts from its top.
  const [was, setWas] = useState(list)
  if (was !== list) { setWas(list); setShown(STEP) }
  useEffect(() => {
    if (!more.current) return
    const watch = new IntersectionObserver(([e]) => e.isIntersecting && setShown(n => n + STEP), { rootMargin: '900px' })
    watch.observe(more.current)
    return () => watch.disconnect()
  }, [list, shown])

  // In focus: the row pointed at (or tabbed to), else the one scrolled up to the header,
  // else no one, the header plain. Looking up at the header keeps who's in it.
  useEffect(() => {
    let pointer = null
    let lit = null
    let timer = 0
    let frame = 0
    let last = null
    const look = () => {
      const over = pointer && document.elementFromPoint(...pointer)
      if (over && hero.current && hero.current.contains(over)) return
      let row = over && over.closest('.pk-row')
      if (!row && document.activeElement && document.activeElement.matches('.pk-row a:focus-visible')) row = document.activeElement.closest('.pk-row')
      if (!row && table.current && window.scrollY > 4) {
        const box = table.current.getBoundingClientRect()
        const line = table.current.tHead.rows[0].cells[1].getBoundingClientRect().bottom + 18
        if (table.current.tBodies[0].getBoundingClientRect().top < line - 20) row = [...document.elementsFromPoint(box.left + 60, line)].map(e => e.closest('.pk-row')).find(Boolean)
      }
      if (row !== lit) {
        lit?.classList.remove('on')
        row?.classList.add('on')
        lit = row
      }
      const next = row ? Number(row.dataset.who) : null
      if (last === next) return
      last = next
      clearTimeout(timer)
      timer = setTimeout(() => { setFocus(next); setYear(null) }, SETTLE_MS)
    }
    const move = e => { pointer = e.pointerType === 'touch' ? null : [e.clientX, e.clientY]; look() }
    const gone = () => { pointer = null; look() }
    const scroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(look) }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('scroll', scroll, { passive: true })
    document.addEventListener('focusin', look)
    document.documentElement.addEventListener('pointerleave', gone)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      lit?.classList.remove('on')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('scroll', scroll)
      document.removeEventListener('focusin', look)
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
        <Hero kind={kind} stat={i} focus={player ? { player, year } : null} onYear={setYear} site={player && siteOf(player)} box={hero} />
        <div className="pk-controls lbn-scope" role="group" aria-label="What’s on the list">
          <span className="lbn-pick lbn-all" style={{ width: 98 }}><Games options={GAMES} games={playoffs ? 'playoffs' : 'regular'} set={to => { if (playoffs !== (to === 'playoffs')) setPlayoffs(!playoffs) }} /></span>
          <span className="lbn-pick lbn-all"><Games label="Peaked in" options={DECADES} games={decade} set={setDecade} /></span>
        </div>
        <table ref={table} className="pk-table">
          <thead>
            <tr>
              <th aria-label="Rank" /><th scope="col">Player</th><th scope="col" className="pk-when">Season</th><th scope="col" className="pk-when">Team</th>
              {COLS.map(([c, name]) => <th key={c} scope="col" aria-sort={c === i ? 'descending' : undefined}><button type="button" onClick={() => setStat(c)}>{name}</button></th>)}
            </tr>
          </thead>
          <tbody key={`${i}${playoffs}${decade}`}>
            {list.slice(0, shown).map((p, k) => <Row key={p.who} p={p} i={i} site={siteOf(p)} order={k} />)}
          </tbody>
        </table>
        {!list.length && <p className="pk-none">No players match</p>}
        {shown < list.length && <div ref={more} />}
      </>}
    </main>
  )
}
