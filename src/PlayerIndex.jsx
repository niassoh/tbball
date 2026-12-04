import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchLeaderboard, fetchLeaderboardSeasons, fetchPlayers, fetchProfile, headshotUrl, loadTeams, prefetchProfile } from './api.js'
import { MONO } from './lib/format.js'
import { jerseyIn, reducedMotion } from './lib/jersey.js'
import { TEAM_COLORS, TEAM_NAMES, teamColor } from './lib/teams.js'
import { asset } from './lib/static.js'
import TeamInitials from './components/TeamInitials.jsx'
import JerseyOverlay from './components/JerseyOverlay.jsx'
import Wink from './components/Wink.jsx'
import { useSeasonType } from './useSeasonType.js'
import BrandMark from './components/BrandMark.jsx'
import SiteNav from './components/SiteNav.jsx'
import { depthTiers, franchisePlayers, seasonRows, topSeasons } from './lib/library.js'

// The player index: a search line (and the way to the Leaderboard) and the 30 teams'
// logos to filter by, then the
// illustrated portraits (the generated art) as a catalogue, each as his best season (his
// regular season with the highest LIFT among those with 800+ minutes): its team, year,
// jersey and LIFT, and a link opening on it. Everyone else, a parts list, shows only for a
// search or a team. A team shows its franchise's best players instead, each as his best
// season there, and a player with several of its best seasons as a collection that opens
// into them (lib/library.js), and under them everyone else who had a qualified season
// there, by decade. CURRENT is the players active now, as they are now; a team's,
// its depth chart, starters a row of their own. The accent lights what's on. It has no playoffs switch (lib/mode.js modeless); its links open
// player pages in the reader's last mode.
const INK = '#ece8e3'
const DIM = '#a09a93'
const FAINT = '#7a746e'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const label = { fontFamily: MONO, fontSize: 9, letterSpacing: '.12em', color: DIM, textTransform: 'uppercase' }
// Portraits are transparent cutouts; behind them sits the charcoal they were drawn on.
const PORTRAIT_BG = 'radial-gradient(circle at 50% 38%, #1e1d1e 0%, #18181a 55%, #131314 100%)'
const ILLUSTRATED = new Set(['portrait', 'jersey'])
const TEAMS = Object.keys(TEAM_COLORS).sort()
// Team colours as swatches on charcoal: black (BKN, SAS) turns silver, and the darkest
// navies are lifted toward ink so they still read.
const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const swatch = team => {
  const c = teamColor(team)
  if (!c) return FAINT
  if (c === '#000000') return '#c4ced4'
  return luminance(c) < 0.03 ? `color-mix(in oklab, ${c}, ${INK} 35%)` : c
}

const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
// '2015–16' -> '’16'
const yy = s => `’${s.slice(-2)}`
// A collection's span runs from its first season's start to its last's end ('2016–17' -> '’16'),
// so ten straight seasons read '16–'26, not '17–'26.
const yyFrom = s => `’${s.slice(2, 4)}`
const span = p => (!p.seasons ? '' : p.seasons[0] === p.seasons[1] ? yy(p.seasons[0]) : `${yy(p.seasons[0])}—${yy(p.seasons[1])}`)
const signed = v => (v === null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1).replace('-', '−')}`)
const firstName = name => name.split(' ')[0]
const lastName = name => name.split(' ').slice(1).join(' ') || name
// A surname at the tile's size, shrunk (to 10px at the least) to fit the tile: its width
// measured once on a canvas (no page layout) and the tile's width read from one shared
// ResizeObserver (whose callbacks come after layout), so 219 names cost no reflows.
// Re-fit when the webfont arrives and when a tile changes width.
const NAME_PX = 17
const canvas = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
const textWidth = text => {
  canvas.font = `800 ${NAME_PX}px Montserrat, sans-serif`
  // The name's -.01em letter spacing.
  return canvas.measureText(text.toUpperCase()).width - 0.01 * NAME_PX * text.length
}
const fitters = new WeakMap()
const sizer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(entries => entries.forEach(e => fitters.get(e.target)?.(e.contentRect.width))) : null
function FitName({ text }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    let width = 0
    const fit = w => {
      width = w ?? width
      if (!width) return
      el.style.fontSize = `${Math.max(10, Math.min(NAME_PX, Math.floor((2 * NAME_PX * width) / textWidth(text)) / 2))}px`
    }
    fitters.set(el, fit)
    sizer.observe(el)
    if (document.fonts) document.fonts.ready.then(() => fit())
    return () => sizer.unobserve(el)
  }, [text])
  return <span ref={ref} style={{ fontSize: NAME_PX, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '-.01em', lineHeight: '20px', height: 20, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{text}</span>
}
const low = v => v !== null && v < 0
const best = p => (p.bestSeason ? p.bestSeason.lift : null)
const bestYear = p => (p.bestSeason ? yy(p.bestSeason.season) : '—')
const byBest = (a, b) => (best(b) ?? -99) - (best(a) ?? -99)
// A tile pinned to one season (ALL-TIME's; `bestSeason` is that season) shows it: its team
// and year.
const pastBest = p => (p.pinned && p.bestSeason) || null
const teamOf = p => (pastBest(p) ? pastBest(p).team : p.team)

// Best-season LIFT as a 10-segment meter from −4 to +11 (its peaks run to 11.1).
const METER = [-4, 11]
const lit = v => (v === null ? 0 : Math.max(0, Math.min(10, Math.round(((v - METER[0]) / (METER[1] - METER[0])) * 10))))

function TeamChip({ team }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: MONO, fontSize: 10, letterSpacing: '.06em', color: '#b8b2ab' }}>
      <span aria-hidden="true" style={{ width: 7, height: 7, background: swatch(team), flex: 'none' }} />
      {team || '—'}
    </span>
  )
}

// `small`: the roster's, at half the width.
function Meter({ value, small = false }) {
  const n = lit(value)
  return (
    <span aria-hidden="true" style={{ display: 'flex', gap: small ? 1 : 2 }}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} style={{ width: small ? 2 : 4, height: small ? 8 : 9, background: i < n ? (low(value) ? '#fa962a' : INK) : RULE }} />
      ))}
    </span>
  )
}

// A team's logo as its filter: the white logo at rest, the colour one on hover or when
// picked (pick it again to clear); while one is picked the rest fade back. Hovered or
// focused, its name shows under it at once, over the space below (index.css
// .idx-logo-name), so the row never moves. The row uses
// the logos' 56px copies (logos/sm/): the full ones would come to 900KB, ahead of the faces.
function TeamLogo({ team, on, faded, onClick }) {
  const img = { position: 'absolute', inset: 0, margin: 'auto', width: 26, height: 26, objectFit: 'contain' }
  return (
    <button type="button" className="idx-logo" aria-pressed={on} aria-label={TEAM_NAMES[team]} onClick={onClick}
      style={{ position: 'relative', height: 44, padding: 0, background: on ? '#2f2c2a' : 'transparent', border: `1px solid ${on ? INK : 'transparent'}`, cursor: 'pointer', opacity: faded ? 0.6 : 1 }}>
      <img className="idx-logo-mono" src={asset(`logos/sm/${team}.webp`)} alt="" style={img} />
      <img className="idx-logo-color" src={asset(`logos/color/sm/${team}.webp`)} alt="" style={img} />
      <span className="idx-logo-name" aria-hidden="true">{TEAM_NAMES[team]}</span>
    </button>
  )
}

// Headshots load small first: the 100px image (a sixth of the bytes) fades in as soon as
// it arrives, the first screen's eagerly and in order (`order` staggers the fade), the
// rest as they scroll near; a catalogue tile then swaps in its 400px image over it,
// fetched only once the small one shows, so the small ones never wait behind them. (The
// delay is the fade's only: a tile's image also transitions its hover zoom, index.css.)
const cover = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%', display: 'block' }
// Four rows of the widest grid (9 a row): a desktop's first screen.
const EAGER = 36
// The active dot's soft glow, in the accent.
const GLOW = '0 0 5px 1px color-mix(in srgb, var(--accent) 55%, transparent)'
// `carry`: the portrait the view transition takes into the opened page's header. A player
// no longer active is half greyed, so the current ones stand out without the rest going dead.
function Face({ player, size, square, order = EAGER, onShown, carry = false }) {
  const [failed, setFailed] = useState(false)
  const [small, setSmall] = useState(false)
  const [large, setLarge] = useState(false)
  const show = player.headshot && !failed
  const url = px => headshotUrl(player.slug, px, player.headshotVersion, player.headshot)
  const eager = order < EAGER
  return (
    <span className="idx-face" style={{ position: 'relative', display: 'block', width: square ? '100%' : size, height: square ? 'auto' : size, aspectRatio: '1 / 1', overflow: 'hidden', background: show ? PORTRAIT_BG : '#34312e', flex: 'none', viewTransitionName: carry ? 'player-portrait' : undefined, filter: player.active ? undefined : 'grayscale(.55)' }}>
      {show
        ? <>
            <img src={url(100)} alt="" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" onLoad={() => { setSmall(true); onShown?.() }} onError={() => setFailed(true)}
              className={small ? 'idx-in' : 'idx-wait'} style={{ ...cover, transitionDelay: small && eager && square ? `${order * 8}ms, 0ms` : '0ms' }} />
            {square && small && <img src={url(400)} alt="" decoding="async" onLoad={() => setLarge(true)} className={large ? 'idx-in' : 'idx-wait'} style={cover} />}
            {/* Jersey art is drawn in one jersey; his team on the tile (a pinned season's jersey) is laid over it. */}
            {small && player.layers && <JerseyOverlay slug={player.slug} size={square ? 400 : 100} layers={player.layers} id={player.jersey || teamOf(player)} />}
            {square && small && <Wink slug={player.slug} />}
          </>
        : <TeamInitials name={player.name} team={player.team} fontSize={square ? 40 : 9} />}
    </span>
  )
}

// What a link hands the player's page: what to show while it loads (ProfileLoading), and
// the season to open on: his best, or none (his latest) if he's active.
const previewOf = p => ({ preview: { name: p.name, headshot: p.headshot, headshotVersion: p.headshotVersion }, season: pastBest(p) ? p.bestSeason.season : undefined })

// Opening a player, app-like: his profile is fetched from the hover (or touch) on; the
// click waits for it (OPEN_WAIT_MS at most), the tile running a line of progress, and the
// page then arrives whole, his portrait carried from the tile into the header by a view
// transition (index.css; BioCard's portrait has the same name). A click meant for a new
// tab is left alone.
const OPEN_WAIT_MS = 1500
function useOpen(p, to) {
  const navigate = useNavigate()
  const { playoffs } = useSeasonType()
  const [opening, setOpening] = useState(false)
  const warm = () => prefetchProfile(p.slug, playoffs)
  const open = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    if (opening) return
    setOpening(true)
    const wait = new Promise(resolve => setTimeout(resolve, OPEN_WAIT_MS))
    Promise.race([fetchProfile(p.slug, playoffs).catch(() => null), wait]).then(() => navigate(to, { state: previewOf(p), viewTransition: true }))
  }
  return { opening, events: { onPointerEnter: warm, onTouchStart: warm, onFocus: warm, onClick: open } }
}

// A portrait in the catalogue: team and seasons over the portrait, then the name and his
// best season's LIFT on the meter (none without a qualified season). A current player's
// tile has his span and the LED (lit for players in the latest season); a season's, its
// year (the year a live LED would misread). A collection's tile (`set`, his seasons) is his
// best season with the set's span and its key, which opens the set (`open`: pressed, its
// outline running on into the open set). In an open set (`of`, the franchise) the season
// is the headline, with no head: his team shows, in place of the LIFT label, only where it
// isn't the franchise's code (SEA for OKC).
const SEASON_HEAD = 36
function Tile({ player: p, to, order, onShown, set, open, onSet, dim, of, carry, season }) {
  const { opening, events } = useOpen(p, to)
  const tile = (
    <Link to={to} state={previewOf(p)} {...events} className={order < EAGER ? 'idx-tile' : 'idx-tile idx-later'} style={{ position: 'relative', display: 'flex', flexDirection: 'column', background: '#262422', color: INK, minWidth: 0, border: `1px solid ${open ? INK : RULE}`, borderBottomColor: open ? 'transparent' : RULE, margin: '0 -1px -1px 0', opacity: dim && !set ? 0.35 : undefined }}>
      {/* A team's tiles share one head height, a collection's key (over it) included: its year sets it. */}
      {!of && <span className="idx-tile-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', height: season ? SEASON_HEAD : undefined, boxSizing: 'border-box' }}>
        <TeamChip team={teamOf(p)} />
        {!set && (season
          ? <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1, color: INK }}>{bestYear(p)}</span>
          : pastBest(p)
          ? <span style={{ fontFamily: MONO, fontSize: 10, color: DIM }}>{bestYear(p)}</span>
          : <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: MONO, fontSize: 10, color: DIM }}>
              <span className="idx-tile-span">{span(p)}</span>
              <span title={p.active ? 'Active' : 'Not active'} style={{ width: 6, height: 6, borderRadius: '50%', background: p.active ? 'var(--accent)' : 'transparent', border: `1px solid ${p.active ? 'var(--accent)' : FAINT}`, boxShadow: p.active ? GLOW : 'none' }} />
            </span>)}
      </span>}
      <Face player={p} square order={order} onShown={onShown} carry={opening || carry} />
      <span className="idx-tile-foot" style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '10px 10px 12px', borderTop: `1px solid ${RULE}` }}>
        {!of && <span style={{ ...label, letterSpacing: '.08em' }}>{firstName(p.name)}</span>}
        <FitName text={of ? p.bestSeason.season.replace('-', '–') : lastName(p.name)} />
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          {of && teamOf(p) !== of
            ? <TeamChip team={teamOf(p)} />
            : <span style={label}>{best(p) === null || season || (pastBest(p) && !set) ? 'LIFT' : `LIFT ${bestYear(p)}`}</span>}
          {best(p) !== null && <span className="idx-tile-meter" style={{ display: 'contents' }}><Meter value={best(p)} /></span>}
          <span style={{ marginLeft: 'auto', fontFamily: MONO, fontSize: 11, fontWeight: 600, color: low(best(p)) ? '#fa962a' : INK }}>{signed(best(p))}</span>
        </span>
      </span>
      {opening && <span aria-hidden="true" className="idx-opening" />}
    </Link>
  )
  if (!set) return tile
  // The key sits over the tile's head (a button can't go inside its link); pressed, it's lit.
  return (
    <span className="idx-set" style={{ position: 'relative', zIndex: open ? 1 : undefined, display: 'flex', flexDirection: 'column', minWidth: 0, opacity: dim ? 0.35 : undefined }}>
      {tile}
      <button type="button" className="idx-tile-head" aria-expanded={open} aria-label={`${p.name}: ${set.length} seasons`} onClick={onSet}
        style={{ position: 'absolute', top: 1, right: 1, height: SEASON_HEAD, display: 'flex', alignItems: 'center', gap: 6, padding: '0 9px', background: open ? INK : 'transparent', border: 'none', cursor: 'pointer', fontFamily: MONO, fontSize: 10, color: open ? '#262422' : DIM }}>
        <span title={`${yyFrom(set[0].bestSeason.season)}–${yy(set[set.length - 1].bestSeason.season)}`} style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 20, fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1, color: open ? '#262422' : INK }}>{bestYear(p)}</span>
        <Stack ink={open ? '#262422' : INK} back={open ? '#262422' : FAINT} />
        <span style={{ fontWeight: 600, color: open ? '#262422' : INK }}>{String(set.length).padStart(2, '0')}</span>
      </button>
    </span>
  )
}

// A collection's key: three cards, hairline, the back two peeking up and right.
function Stack({ ink, back }) {
  return (
    <span aria-hidden="true" style={{ position: 'relative', width: 13, height: 10, flex: 'none' }}>
      {[4, 2].map(d => <span key={d} style={{ position: 'absolute', left: d, top: 4 - d, width: 9, height: 6, borderTop: `1px solid ${back}`, borderRight: `1px solid ${back}` }} />)}
      <span style={{ position: 'absolute', left: 0, top: 4, width: 9, height: 6, border: `1px solid ${ink}` }} />
    </span>
  )
}

// A collection opened, a full row under its tile's row (the grid packs dense, so the tiles
// after it fill that row first): a box just wide enough for its seasons (wrapping at the
// grid's columns), centred under the tile and kept inside the grid. Its ink outline meets
// the open tile's, its top rule stopping at the tile's edges, so the set reads as coming
// out of it; the tile (the element before it) and the grid's columns are measured as the
// grid reflows. Its seasons come out from under the tile, each from the tile's centre
// (`from`, measured once they're laid out, before the first paint), staggered in season
// order with the last under 120ms in, and clipped at the box's top so none crosses the
// tiles beside it; `out`, it fades and then goes (`onGone`).
function SetRow({ set, of, playerPath, out, onGone }) {
  const ref = useRef(null)
  const box = useRef(null)
  const [at, setAt] = useState(null)
  const [from, setFrom] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    const fit = () => {
      const a = el.getBoundingClientRect()
      const t = el.previousElementSibling.getBoundingClientRect()
      const cols = getComputedStyle(el.parentElement).gridTemplateColumns.split(' ')
      setAt({ width: a.width, cols: cols.length, col: parseFloat(cols[0]), left: t.left - a.left, right: t.right - a.left })
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (!at || from) return
    const t = ref.current.previousElementSibling.getBoundingClientRect()
    setFrom([...box.current.children].slice(0, set.length).map(el => {
      const r = el.getBoundingClientRect()
      return [(t.left + t.right - r.left - r.right) / 2, (t.top + t.bottom - r.top - r.bottom) / 2]
    }))
  }, [at, from, set.length])
  const step = Math.min(25, 120 / (set.length - 1))
  const per = at && Math.min(set.length, at.cols)
  const width = at && per * at.col
  const x = at && Math.max(0, Math.min(at.width - width, (at.left + at.right) / 2 - width / 2))
  const line = { position: 'absolute', top: 0, height: 1, background: INK }
  return (
    <div ref={ref} style={{ gridColumn: '1 / -1', padding: '0 0 14px' }}>
      {at && (
        <div ref={box} className={out ? 'idx-set-out' : undefined} onAnimationEnd={e => e.animationName === 'idx-set-out' && onGone()}
          style={{ position: 'relative', width, marginLeft: x, display: 'grid', gridTemplateColumns: `repeat(${per}, ${at.col}px)`, padding: '14px 0', clipPath: 'inset(0 -2px -2px -2px)' }}>
          {set.map((s, k) => (
            <span key={s.bestSeason.season} className={from ? 'idx-set-in' : undefined}
              style={{ display: 'flex', flexDirection: 'column', minWidth: 0, ...(from && { '--dx': `${from[k][0]}px`, '--dy': `${from[k][1]}px`, animationDelay: `${k * step}ms` }) }}>
              <Tile player={s} to={playerPath(s.slug)} order={0} of={of} />
            </span>
          ))}
          <span aria-hidden="true" style={{ position: 'absolute', inset: '0 -1px -1px 0', zIndex: 2, pointerEvents: 'none' }}>
            <span className="idx-frame-in" style={{ position: 'absolute', inset: 0, borderLeft: `1px solid ${INK}`, borderRight: `1px solid ${INK}`, borderBottom: `1px solid ${INK}` }} />
            <span style={{ ...line, left: -1, width: Math.max(0, at.left - x) }} />
            <span style={{ ...line, left: at.right - x - 1, right: -1 }} />
          </span>
        </div>
      )}
    </div>
  )
}

// A line in the parts list.
function Row({ player: p, to }) {
  const { opening, events } = useOpen(p, to)
  return (
    <Link to={to} state={previewOf(p)} {...events} className="idx-row idx-later-row" style={{ position: 'relative', display: 'grid', gridTemplateColumns: '22px minmax(0,1fr) 48px 30px 44px', gap: 10, alignItems: 'center', height: 32, padding: '0 4px', borderBottom: `1px solid ${RULE}`, color: INK }}>
      <Face player={p} size={22} carry={opening} />
      <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
      <TeamChip team={teamOf(p)} />
      <span style={{ fontFamily: MONO, fontSize: 10, color: DIM }}>{bestYear(p)}</span>
      <span style={{ fontFamily: MONO, fontSize: 10, textAlign: 'right', color: low(best(p)) ? '#fa962a' : '#b8b2ab' }}>{signed(best(p))}</span>
      {opening && <span aria-hidden="true" className="idx-opening" />}
    </Link>
  )
}

// A team's everyone else (ALL-TIME): every player with a qualified season there, as his
// best one, best first, each row keeping his rank in the whole list (`rank`, a search or
// not): a dense index of rows, each with his face. Split, a column per decade of that
// season (on a phone two abreast); collapsed, one list down four columns (two on a phone).
// The switch is the heading's dim type, the view on in ink.
const VIEWS = [['split', 'Decades'], ['all', 'All-time']]
function Roster({ list, playerPath }) {
  const [view, setView] = useState('split')
  const decades = [...new Set(list.map(decadeOf))].sort()
  const head = (title, count) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '8px 4px 8px', borderTop: `1px solid ${INK}`, borderBottom: `1px solid ${EDGE}` }}>
      <span style={{ fontSize: 'clamp(20px, 1.7vw, 24px)', fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1, color: INK }}>{title}</span>
      <span style={{ fontFamily: MONO, fontSize: 10, color: DIM }}>{count}</span>
    </div>
  )
  return (
    <>
      <div role="group" aria-label="Roster view" style={{ display: 'flex', justifyContent: 'flex-end', gap: 14, marginBottom: 8 }}>
        {VIEWS.map(([v, name]) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
            style={{ ...label, padding: 0, border: 0, background: 'transparent', color: view === v ? INK : DIM, fontWeight: view === v ? 600 : 400, cursor: 'pointer' }}>{name}</button>
        ))}
      </div>
      {view === 'all'
        ? (
          <div className="idx-roster">
            {head('All-time', list.length)}
            <div className="idx-alltime" style={{ columns: 4, columnGap: 24 }}>
              {list.map(p => <ListRow key={p.slug} player={p} to={playerPath(p.slug)} />)}
            </div>
          </div>
        )
        : (
          <div className="idx-roster idx-decades" style={{ display: 'grid', gridTemplateColumns: `repeat(${decades.length}, minmax(0, 1fr))`, columnGap: 24, alignItems: 'start' }}>
            {decades.map(d => {
              const own = list.filter(p => decadeOf(p) === d)
              return (
                <div key={d} style={{ minWidth: 0 }}>
                  {head(`’${d.slice(2)}s`, own.length)}
                  {own.map(p => <ListRow key={p.slug} player={p} to={playerPath(p.slug)} />)}
                </div>
              )
            })}
          </div>
        )}
    </>
  )
}
const decadeOf = p => `${p.bestSeason.season.slice(0, 3)}0`

// A line in a team's roster: his rank, face, initial and surname, best season and its
// LIFT. The face is the one carried into his page when it opens. With two or more qualified
// seasons there (`seasons`), the line opens them beneath it instead (its count and a caret
// by his name), each a line to his page at that season, his best in ink; the list slides
// open and shut (index.css .idx-seasons).
const LIST_COLS = '18px 28px minmax(0, 1fr) 24px 29px 30px'
function ListRow({ player: p, to }) {
  const { opening, events } = useOpen(p, to)
  const [open, setOpen] = useState(false)
  const many = p.seasons && p.seasons.length > 1
  const Root = many ? 'button' : p.stub ? 'span' : Link
  const link = many ? { type: 'button', 'aria-expanded': open, onClick: () => setOpen(o => !o) } : p.stub ? {} : { to, state: previewOf(p), ...events }
  const row = (
    <Root {...link} className="idx-row idx-list-row"
      style={{ position: 'relative', display: 'grid', gridTemplateColumns: LIST_COLS, gap: 8, alignItems: 'center', width: '100%', height: 34, padding: '0 4px', border: 0, borderBottom: `1px solid ${RULE}`, background: 'transparent', color: p.stub ? DIM : INK, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
      <span style={{ fontFamily: MONO, fontSize: 9, color: FAINT }}>{String(p.rank).padStart(2, '0')}</span>
      <Face player={p} size={28} carry={opening} />
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
        <span style={{ minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <span style={{ fontFamily: MONO, fontSize: 10, color: DIM }}>{firstName(p.name)[0]}. </span>
          <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '-.01em' }}>{lastName(p.name)}</span>
        </span>
        {many && <span aria-hidden="true" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 3, fontFamily: MONO, fontSize: 9, color: open ? INK : FAINT }}>×{p.seasons.length}<span className="idx-caret" style={{ transform: open ? 'rotate(180deg)' : 'none' }}>▾</span></span>}
      </span>
      <span className="idx-list-year" style={{ fontFamily: MONO, fontSize: 10, color: DIM }}>{bestYear(p)}</span>
      <span className="idx-tile-meter" style={{ display: 'flex' }}><Meter value={best(p)} small /></span>
      <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 600, textAlign: 'right', color: low(best(p)) ? '#fa962a' : INK }}>{signed(best(p))}</span>
      {opening && <span aria-hidden="true" className="idx-opening" />}
    </Root>
  )
  if (!many) return row
  return (
    <div style={{ breakInside: 'avoid' }}>
      {row}
      <div className={`idx-seasons${open ? ' idx-seasons-open' : ''}`} inert={!open}>
        <div style={{ overflow: 'hidden' }}>
          {p.seasons.map((r, k) => <SeasonLine key={r.season} player={p} row={r} to={to} k={k} />)}
        </div>
      </div>
    </div>
  )
}
// One of a roster player's seasons there: the season (with its team's code where it isn't
// his best season's, SEA among OKC's), its LIFT, to his page at that season.
function SeasonLine({ player: p, row: r, to, k }) {
  const top = r.season === p.bestSeason.season
  const Root = p.stub ? 'span' : Link
  const link = p.stub ? {} : { to, state: { ...previewOf(p), season: r.season } }
  return (
    <Root {...link} className="idx-row" style={{ '--k': k, display: 'grid', gridTemplateColumns: LIST_COLS, gap: 8, alignItems: 'center', height: 26, padding: '0 4px', borderBottom: `1px solid ${RULE}`, background: '#22201e', color: top ? INK : '#b8b2ab' }}>
      <span />
      <span style={{ justifySelf: 'center', width: 1, height: 26, background: EDGE }} />
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, fontFamily: MONO, fontSize: 10, fontWeight: top ? 600 : 400 }}>
        {r.season.replace('-', '–')}
        {r.team !== p.bestSeason.team && <TeamChip team={r.team} />}
      </span>
      <span />
      <span className="idx-tile-meter" style={{ display: 'flex' }}><Meter value={r.lift} small /></span>
      <span style={{ fontFamily: MONO, fontSize: 10.5, fontWeight: top ? 600 : 400, textAlign: 'right', color: low(r.lift) ? '#fa962a' : top ? INK : '#b8b2ab' }}>{signed(r.lift)}</span>
    </Root>
  )
}

function Section({ title, count, controls, children }) {
  return (
    <section style={{ marginTop: 36 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <span style={{ ...label, color: INK, fontWeight: 600 }}>{title}</span>
        <span style={{ flex: 1, height: 1, background: RULE }} />
        <span style={{ fontFamily: MONO, fontSize: 10, color: DIM }}>{count.toLocaleString()}</span>
        {controls}
      </div>
      {children}
    </section>
  )
}

// Every season board's qualified seasons (lib/library.js), fetched once a session on a
// team's first pick: some 4MB gzipped, the 31 boards being the only export with every
// player's season by team.
let seasonsRequest = null
const loadSeasons = () => {
  seasonsRequest = seasonsRequest || fetchLeaderboardSeasons()
    .then(d => Promise.all(d.seasons.map(s => fetchLeaderboard(s).catch(() => null))))
    .then(docs => seasonRows(docs.filter(Boolean)))
    .catch(err => { seasonsRequest = null; throw err })
  return seasonsRequest
}
const MODES = [['all', 'All-time'], ['current', 'Current']]

// ALL-TIME | CURRENT: the side on a block of warm grey, its type ink and its mark lit
// (CURRENT the index's active LED, glowing; ALL-TIME a square, filled), the other dim
// with its mark hollow, so which list this is reads at a glance. It stands no taller
// than the line.
function ModeToggle({ mode, setMode }) {
  return (
    <div role="group" aria-label="Players" style={{ display: 'flex', margin: '-6px 0', border: `1px solid ${EDGE}`, flex: 'none' }}>
      {MODES.map(([m, name], i) => {
        const on = mode === m
        const mark = m === 'current'
          ? { borderRadius: '50%', background: on ? 'var(--accent)' : 'transparent', border: `1px solid ${on ? 'var(--accent)' : FAINT}`, boxShadow: on ? GLOW : 'none' }
          : { background: on ? INK : 'transparent', border: `1px solid ${on ? INK : FAINT}` }
        return (
          <button key={m} type="button" aria-pressed={on} onClick={() => setMode(m)}
            style={{ height: 22, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 10px', border: 0, borderLeft: i ? `1px solid ${EDGE}` : 0, background: on ? '#5e5954' : 'transparent', color: on ? INK : DIM, fontFamily: MONO, fontSize: 9, fontWeight: on ? 700 : 400, letterSpacing: '.12em', textTransform: 'uppercase', cursor: on ? 'default' : 'pointer' }}>
            <span aria-hidden="true" style={{ width: 6, height: 6, boxSizing: 'border-box', flex: 'none', ...mark }} />
            {name}
          </button>
        )
      })}
    </div>
  )
}
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gridAutoFlow: 'dense', paddingRight: 1, paddingBottom: 1 }

export default function PlayerIndex() {
  const { playerPath } = useSeasonType()
  const [players, setPlayers] = useState(null)
  const [query, setQuery] = useState('')
  const [team, setTeam] = useState(null)
  const [mode, setMode] = useState('all')
  // Each team's best seasons once built, and the depth charts.
  const [best, setBest] = useState({})
  const [roster, setRoster] = useState({})
  const [teams, setTeams] = useState(null)
  useEffect(() => { fetchPlayers().then(list => setPlayers(list || [])) }, [])
  // CURRENT ranks by this season's LIFT (the latest board's, fetched up front so the switch
  // is instant) and shows it on the meter under its year; a player yet to play goes last,
  // with none.
  const [now, setNow] = useState(null)
  useEffect(() => {
    fetchLeaderboardSeasons().then(({ seasons }) => {
      const season = seasons[seasons.length - 1]
      return fetchLeaderboard(season).then(d => {
        const k = d.labels.indexOf('LIFT')
        setNow(new Map(d.players.map(p => [p.slug, { season, lift: p.v[k], team: p.team }])))
      })
    }).catch(() => setNow(new Map()))
  }, [])
  const current = useMemo(() => (players && now ? players.filter(p => p.active).map(p => ({ ...p, bestSeason: now.get(p.slug) ?? null })) : null), [players, now])
  const bySlug = useMemo(() => new Map((players || []).map(p => [p.slug, p])), [players])
  // ALL-TIME without a team: each player as his best season, in its jersey where his own
  // jerseys tell which (jerseyIn), else his team's latest he has.
  const peaks = useMemo(() => (players || []).map(p => (p.bestSeason ? { ...p, pinned: true, jersey: jerseyIn(p.layers, p.bestSeason.team) } : p)), [players])
  // The collection open, as team|slug, and the one closing (fading out); another opened
  // closes the last at once.
  const [open, setOpen] = useState(null)
  const [closing, setClosing] = useState(null)
  const flip = at => {
    setClosing(open === at && !reducedMotion() ? at : null)
    setOpen(open === at ? null : at)
  }
  useEffect(() => {
    if (!open) return
    const close = e => {
      if (e.key !== 'Escape') return
      setClosing(reducedMotion() ? null : open)
      setOpen(null)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open])
  // The first screen of tiles renders as soon as the list arrives; the rest of the tiles
  // wait for its faces to show (2.5s at the most), since the first faces otherwise wait on
  // rendering the rest, transition or not. A search or a team renders them at once.
  const [full, setFull] = useState(false)
  const shown = useRef(0)
  // The search takes the keyboard on arrival only where there's a pointer: on a phone a
  // focused box would open the on-screen keyboard over the portraits.
  const search = useRef(null)
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) search.current?.focus()
  }, [])
  const showAll = () => startTransition(() => setFull(true))
  const onShown = () => {
    shown.current += 1
    if (shown.current === EAGER) showAll()
  }
  useEffect(() => {
    if (!players) return
    const t = setTimeout(showAll, 2500)
    return () => clearTimeout(t)
  }, [players])

  // A team code typed into the search works like its logo.
  const q = fold(query.trim())
  const typedTeam = TEAMS.find(t => fold(t) === q)
  const pick = team || typedTeam

  // A team's best seasons arrive whole: each player in that season's jersey, which only his
  // profile knows (the era a season fell in), so the dressed players' profiles come first
  // (warming their links too).
  useEffect(() => {
    if (mode !== 'all' || !pick || !players || best[pick]) return
    loadSeasons().then(rows => {
      setRoster(r => ({ ...r, [pick]: franchisePlayers(rows, pick) }))
      const top = topSeasons(rows, pick).filter(r => bySlug.has(r.slug))
      const dressed = [...new Set(top.filter(r => bySlug.get(r.slug).layers).map(r => r.slug))]
      return Promise.all(dressed.map(s => fetchProfile(s).catch(() => null))).then(profiles => {
        const jerseys = new Map(dressed.map((s, k) => [s, profiles[k]]))
        const jerseyOf = r => jerseys.get(r.slug)?.seasons.find(s => s.season === r.season)?.jersey
        const pinned = r => ({ ...bySlug.get(r.slug), bestSeason: { season: r.season, lift: r.lift, team: r.team }, pinned: true, jersey: jerseyOf(r) })
        setBest(b => ({ ...b, [pick]: top.map(r => ({ ...pinned(r), set: r.set.length > 1 ? r.set.map(pinned) : null })) }))
      })
    }).catch(() => setBest(b => ({ ...b, [pick]: [] })))
  }, [mode, pick, players, bySlug, best])
  useEffect(() => {
    if (mode === 'current' && pick && !teams) loadTeams().then(setTeams, () => setTeams([]))
  }, [mode, pick, teams])

  const named = p => !q || typedTeam || fold(p.name).includes(q)
  const chart = mode === 'current' && pick && teams ? teams.find(t => t.team === pick) : null
  // A team's players now (its depth chart's, starters and bench alike), each by his LIFT this
  // season, best first, as CURRENT ranks everyone; on the chart he's on its team, whichever
  // the index last saw him with; one with no headshot yet is left off, as it's a wall of faces.
  const lineup = chart ? depthTiers(chart.depth).flat().map(d => bySlug.get(d.slug)).filter(p => p && p.headshot && named(p)).map(p => ({ ...p, team: pick, bestSeason: now?.get(p.slug) ?? null })).sort(byBest) : null
  const pool = mode === 'current' ? (pick ? null : current) : pick ? best[pick] : peaks
  const matches = (pool || []).filter(named).sort(byBest)
  const portraits = matches.filter(p => ILLUSTRATED.has(p.headshot))
  const rest = matches.filter(p => !ILLUSTRATED.has(p.headshot))
  const all = full || !!q || !!team
  const key = p => (p.pinned ? `${p.slug}|${p.bestSeason.season}` : p.slug)
  // A team's everyone else: the franchise's whole roster but the tiles' players.
  const tiled = new Set(portraits.map(p => p.slug))
  const listed = mode === 'all' && pick && best[pick] && roster[pick]
    ? roster[pick].filter(r => !tiled.has(r.slug)).map((r, i) => ({ ...(bySlug.get(r.slug) || { slug: r.slug, name: r.name, headshot: null, stub: true }), bestSeason: { season: r.season, lift: r.lift, team: r.team }, pinned: true, jersey: jerseyIn(bySlug.get(r.slug)?.layers, r.team), rank: i + 1, seasons: r.set })).filter(named)
    : null
  // No caption: All-time or Current, in the first section's line, standing no taller than it.
  const toggle = <ModeToggle mode={mode} setMode={setMode} />

  return (
    <main className="page-main" style={{ maxWidth: 1600, margin: '0 auto', padding: '0 var(--page-pad) 64px' }}>
      <div className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)', borderBottom: `1px solid ${EDGE}` }}>
        <BrandMark />
        <SiteNav at="players" />
        <span aria-hidden="true" style={{ flex: 'none', width: 1, height: 20, margin: '0 8px 0 auto', background: RULE }} />
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none', color: DIM }}>
          <circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.3 10.3 15 15" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <input ref={search} className="idx-input" aria-label="Search players" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search" spellCheck={false}
          style={{ width: 'clamp(110px, 22vw, 300px)', minWidth: 0, padding: '10px 0', background: 'transparent', border: 'none', color: INK, fontFamily: MONO, fontSize: 'clamp(16px, 2vw, 22px)', letterSpacing: '.02em', outline: 'none', caretColor: 'var(--accent)' }} />
      </div>
      <div className="idx-logos-wrap" style={{ padding: '12px 0 4px' }}>
        <div role="group" aria-label="Filter by team" className="idx-logos">
          {TEAMS.map(t => <TeamLogo key={t} team={t} on={team === t} faded={!!team && team !== t} onClick={() => setTeam(team === t ? null : t)} />)}
        </div>
      </div>

      {lineup && (
        <Section title={chart.name} count={lineup.length} controls={toggle}>
          <div className="idx-grid" style={grid}>
            {lineup.map((p, i) => <Tile key={p.slug} player={p} to={playerPath(p.slug)} order={i} />)}
          </div>
        </Section>
      )}

      {!lineup && players && (portraits.length > 0 || !rest.length) && (
        <Section title="Illustrated" count={portraits.length} controls={toggle}>
          {/* Tiles share their 1px edges (each overlaps the next by 1px), so a short last row leaves empty cells blank. */}
          <div className="idx-grid" style={grid}>
            {(all ? portraits : portraits.slice(0, EAGER)).map((p, i) => {
              const at = `${pick}|${p.slug}`
              const back = open && open.startsWith(`${pick}|`) && open !== at
              return [
                <Tile key={key(p)} player={p} to={playerPath(p.slug)} order={i} onShown={onShown} season={!!pick} set={p.set} open={open === at} dim={back} onSet={() => flip(at)} />,
                (open === at || closing === at) && p.set && <SetRow key={`${key(p)}+`} set={p.set} of={pick} playerPath={playerPath} out={closing === at} onGone={() => setClosing(null)} />
              ]
            })}
          </div>
        </Section>
      )}

      {listed && listed.length > 0 && (
        <section aria-label="Everyone else" style={{ marginTop: 36 }}>
          <Roster list={listed} playerPath={playerPath} />
        </section>
      )}

      {!lineup && !listed && (q || pick) && rest.length > 0 && (
        <Section title={portraits.length ? 'Everyone else' : 'Players'} count={rest.length} controls={portraits.length ? null : toggle}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', columnGap: 28 }}>
            {rest.map(p => <Row key={key(p)} player={p} to={playerPath(p.slug)} />)}
          </div>
        </Section>
      )}

      {pool && !lineup && matches.length === 0 && (
        <div style={{ marginTop: 36, padding: '28px 0', border: `1px dashed ${EDGE}`, textAlign: 'center', fontFamily: MONO, fontSize: 12, letterSpacing: '.08em', color: DIM }}>NO PLAYERS MATCH</div>
      )}

      <footer style={{ marginTop: 48, paddingTop: 14, borderTop: `1px solid ${EDGE}`, display: 'flex', gap: 22, flexWrap: 'wrap', ...label, fontSize: 9 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', boxShadow: GLOW }} />Active (in the latest season)</span>
        <span>LIFT = the season shown (800+ min) · meter {METER[0]} to +{METER[1]}</span>
        <span>thinkingbasketball.net</span>
      </footer>
    </main>
  )
}
