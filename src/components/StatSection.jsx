import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MONO, col, fmt, heat, ord } from '../lib/format.js'
import { chartModel } from '../lib/chart.js'
import { histogram } from '../lib/dist.js'
import { fetchLeaderboard, loadDistribution } from '../api.js'
import { useSeasonType } from '../useSeasonType.js'
import WindowTag from './WindowTag.jsx'
import Gloss from './Gloss.jsx'
import { rollingStat, spanMean, spanLabel, spanPctl, spanTeams } from '../lib/span.js'
import { teamColor, teamStints } from '../lib/teams.js'
import SectionHeader from './SectionHeader.jsx'
import { asset } from '../lib/static.js'
import { emptyNote } from '../lib/seasons.js'

const pct = (v, of) => `${(v / of * 100).toFixed(2)}%`
// A dragged span is framed like a spreadsheet range; the other seasons fade back.
const SPAN_FRAME = '2px solid #ece8e3'
// The season and team columns stay put while the stat columns scroll under them; the
// team column's right rule marks the edge.
const SEASON_W = 84
const TM_W = 56
const PAGE_BG = '#262422'
// Slim games and minutes columns, pinned with the season and team (the rule after the
// last one marks where the stats scroll).
const G_W = 40
const MIN_W = 58
const pinSeason = bg => ({ position: 'sticky', left: 0, zIndex: 1, background: bg })
const pinTeam = bg => ({ position: 'sticky', left: SEASON_W, zIndex: 1, background: bg, whiteSpace: 'nowrap' })
const pinGames = bg => ({ position: 'sticky', left: SEASON_W + TM_W, zIndex: 1, background: bg, textAlign: 'right', padding: '5px 6px', fontSize: 11 })
const pinMinutes = bg => ({ position: 'sticky', left: SEASON_W + TM_W + G_W, zIndex: 1, background: bg, boxShadow: 'inset -1px 0 0 #3d3a37', whiteSpace: 'nowrap', textAlign: 'right', padding: '5px 8px 5px 6px', fontSize: 11 })
const pctlText = n => (n === null ? '—' : ord(n))
const count = n => (n === null || n === undefined ? '—' : Math.round(n).toLocaleString())
const total = (seasons, key, from, to) => seasons.slice(from, to + 1).reduce((a, s) => a + (s[key] || 0), 0)
// A span value against his career average: blue better, orange worse (flipped for
// lower-is-better stats), plain when they match at the shown precision, and for a stat that
// adds up (CORP): part of a total is always under it.
const vsCareer = (stat, value, career) => {
  if (stat.sum || value === null || career === null || fmt(stat, value) === fmt(stat, career)) return '#ece8e3'
  return (value > career) !== !!stat.lowerBetter ? '#8fb0e6' : '#fa962a'
}

// Flat team-color blocks on the chart's x scale (chartModel's X), one per stint,
// each starting on the point of the team's first season and ending on the last
// (a team new in the latest season trails half a slot past it; see teamStints).
function TeamTimeline({ seasons }) {
  const L = seasons.length - 1
  const X = f => (L ? Math.min(330, 24 + (f / L) * 282) : 165 + f * 60)
  return (
    <div style={{ position: 'relative', height: 16 }}>
      {teamStints(seasons).map(s => {
        const left = X(s.from)
        const w = X(s.to) - left
        const color = teamColor(s.team)
        return (
          <div key={`${s.team}-${s.from}`} title={s.first === s.last ? `${s.team} · ${s.first}` : `${s.team} · ${s.first} – ${s.last}`} style={{ position: 'absolute', top: 0, bottom: 0, left: pct(left, 330), width: `calc(${pct(w, 330)} - 1px)`, background: color ? `color-mix(in srgb, ${color} 70%, #2c2a28)` : '#3d3a37', display: 'flex', alignItems: 'center', gap: 3, padding: w >= 16 ? '0 3px' : 0, boxSizing: 'border-box', overflow: 'hidden' }}>
            {color && w >= 16 && <img src={asset(`logos/${s.team}.png`)} alt="" style={{ width: 10, height: 10, objectFit: 'contain', flex: 'none' }} />}
            {w >= 42 && <span style={{ fontFamily: MONO, fontSize: 8.5, fontWeight: 600, letterSpacing: '.04em', color: '#ece8e3', whiteSpace: 'nowrap' }}>{s.team}</span>}
          </div>
        )
      })}
    </div>
  )
}

// Where he sat in that season's league: the qualified pool as a histogram, better to the
// right. Bars up to his are filled in percentile colour (orange low, blue high), so the
// filled area is the share of the league he's ahead of; bars past him stay flat grey.
// His bar is white, a marker at his exact value carries his percentile, and a dashed
// tick marks the league average. The bars ease between seasons as the pointer moves.
const DIST_W = 216
function DistStrip({ values, stat, value, pctl, lg }) {
  const h = histogram(values, !!stat.lowerBetter)
  const mine = h.bin(value)
  const at = h.pos(value) * 100
  return (
    <div style={{ width: DIST_W, marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ position: 'relative', height: 62, paddingTop: 14, display: 'flex', alignItems: 'flex-end', gap: 1, borderBottom: '1px solid #837d76' }}>
        {h.bars.map((b, i) => (
          <div key={i} className="dist-bar" style={{ flex: 1, height: `${b.count ? Math.max(5, b.height * 100) : 0}%`, background: i === mine ? '#ece8e3' : i < mine ? col(b.pct) : '#3d3a37' }} />
        ))}
        {lg !== null && lg !== undefined && <div className="dist-mark" style={{ position: 'absolute', left: `${h.pos(lg) * 100}%`, top: 14, bottom: 0, borderLeft: '1px dashed #b3ada6' }} />}
        <div className="dist-mark" style={{ position: 'absolute', left: `${at}%`, top: 11, bottom: -4, width: 1, marginLeft: -0.5, background: '#ece8e3' }} />
        {pctl !== null && pctl !== undefined && <span className="dist-mark" style={{ position: 'absolute', left: `${at}%`, top: 0, transform: at < 12 ? 'none' : at > 88 ? 'translateX(-100%)' : 'translateX(-50%)', fontSize: 9, fontWeight: 700, letterSpacing: '.06em', color: '#ece8e3', lineHeight: 1 }}>{ord(pctl).toUpperCase()}</span>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8.5, letterSpacing: '.04em', color: '#a09a93' }}>
        <span>{fmt(stat, h.worst)}</span>
        <span>{values.length} QUALIFIED</span>
        <span>{fmt(stat, h.best)}</span>
      </div>
    </div>
  )
}

// Hover card for one season point: square, flat, mono, the site's orange rule.
function PointTip({ p, season, stat, dist, note }) {
  const teams = season.teams && season.teams.length ? season.teams.join('/') : season.tm
  const flip = p.x > 200
  const anchor = Math.min(110, Math.max(20, p.has ? p.y : p.ly ?? 75))
  return (
    <div style={{ position: 'absolute', left: pct(p.x, 330), top: pct(anchor, 150), transform: flip ? 'translate(calc(-100% - 12px), -50%)' : 'translate(12px, -50%)', zIndex: 2, pointerEvents: 'none', background: '#1f1d1c', border: '1px solid #837d76', borderTop: '2px solid #fa962a', padding: '6px 9px 7px', fontFamily: MONO, whiteSpace: 'nowrap', display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span style={{ fontSize: 9, letterSpacing: '.06em', color: '#a09a93' }}>{season.label} · {teams}</span>
      <span style={{ fontSize: 15, fontWeight: 700, color: p.has ? '#ece8e3' : '#837d76', lineHeight: 1.1 }}>{p.has ? p.value : '—'}</span>
      {note && <span style={{ fontSize: 9, letterSpacing: '.06em', color: '#a09a93' }}>{note}</span>}
      {p.has && <span style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: '.04em', color: p.color }}>{p.detail}</span>}
      {p.showLg && <span style={{ fontSize: 9, letterSpacing: '.04em', color: '#a09a93' }}>LG {p.lgValue}</span>}
      {p.has && dist && dist.length > 1 && <DistStrip values={dist} stat={stat} value={stat.vals[p.i].n} pctl={stat.vals[p.i].p} lg={stat.lg[p.i]} />}
    </div>
  )
}

function SeasonChart({ stat, label, lineLabel = 'PLAYER', seasons, span, type }) {
  const m = chartModel(stat, seasons)
  const [hover, setHover] = useState(null)
  // The charted stat's league spread per season, for the hover card (not for Year to
  // Year's derived changes, which have none).
  const [dist, setDist] = useState(null)
  const { playoffs } = useSeasonType()
  useEffect(() => {
    if (stat.derived) return
    let live = true
    loadDistribution(label, playoffs).then(d => live && setDist({ label, seasons: (d && d.seasons) || {} })).catch(() => {})
    return () => { live = false }
  }, [label, stat.derived, playoffs])
  // (Also off for a rolling average of a real stat, whose distribution may already be loaded.)
  const seasonDist = hover !== null && !stat.derived && dist && dist.label === label ? dist.seasons[seasons[hover].season] : null
  const L = seasons.length - 1
  const slot = L ? 282 / L : 60
  // A dragged span in the table shades its seasons here, with its average as a line.
  const band = span && { x0: Math.max(0, m.pts[span.from].x - slot / 2), x1: Math.min(330, m.pts[span.to].x + slot / 2) }
  const bandY = span && span.mean !== null ? m.Y(span.mean) : null
  return (
    <div style={{ flex: '0 1 330px', minWidth: 260, display: 'flex', flexDirection: 'column', gap: 10, background: '#2c2a28', border: '1px solid #544f4b', padding: 16, alignSelf: 'stretch' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: '.03em' }}><Gloss term={label}>{label}</Gloss><WindowTag stat={stat} /></span>
        <span style={{ display: 'flex', gap: 10, fontFamily: MONO, fontSize: 9, color: '#a09a93' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 12, height: 2, background: '#ece8e3' }} />{lineLabel}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 12, height: 0, borderTop: '2px dashed #a09a93' }} />{m.legend}</span>
        </span>
      </div>
      <div onMouseLeave={() => setHover(null)} style={{ position: 'relative', flex: 1, minHeight: 200, display: 'flex' }}>
        <svg viewBox="0 0 330 150" preserveAspectRatio="none" style={{ width: '100%', height: '100%', minHeight: 200, display: 'block', overflow: 'visible', position: 'absolute', inset: 0 }}>
          {band && <rect x={band.x0} y="0" width={band.x1 - band.x0} height="134" fill="rgba(0,0,0,.34)" />}
          {m.bands.map((b, i) => <path key={i} d={b.d} fill={b.fill} />)}
          <line x1="0" x2="330" y1="134" y2="134" stroke="#837d76" vectorEffect="non-scaling-stroke" />
          {m.leagueLines.map((pts, i) => <polyline key={i} points={pts} fill="none" stroke="#a09a93" strokeWidth="1.5" strokeDasharray="4 3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
          {m.playerLines.map((pts, i) => <polyline key={i} points={pts} fill="none" stroke="#ece8e3" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
          {bandY !== null && <line x1={band.x0} x2={band.x1} y1={bandY} y2={bandY} stroke="#d6d1cb" strokeWidth="1.5" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />}
        </svg>
        {/* Where the y scale starts: the value at the axis line, tagged on its left end. */}
        <span style={{ position: 'absolute', left: 0, top: pct(134, 150), transform: 'translateY(-50%)', paddingRight: 4, background: '#2c2a28', fontFamily: MONO, fontSize: 8.5, lineHeight: 1, letterSpacing: '.04em', color: '#a09a93', pointerEvents: 'none' }}>{m.axisLabel}</span>
        {bandY !== null && <span style={{ position: 'absolute', left: pct(band.x1, 330), top: pct(bandY, 150), transform: band.x1 > 290 ? 'translate(calc(-100% - 4px), -130%)' : 'translate(4px, -50%)', fontFamily: MONO, fontSize: 10, fontWeight: 700, color: '#ece8e3', whiteSpace: 'nowrap', pointerEvents: 'none' }}>{fmt(stat, span.mean)}</span>}
        {m.pts.map(p => (
          <span key={`dots-${p.i}`}>
            {p.ly !== null && <span style={{ position: 'absolute', left: pct(p.x, 330), top: pct(p.ly, 150), width: 5, height: 5, marginLeft: -2.5, marginTop: -2.5, borderRadius: '50%', background: '#a09a93', pointerEvents: 'none' }} />}
            {/* A season without values of this type: a hollow mark on the axis, its reason on hover. */}
            {seasons[p.i].empty && <span style={{ position: 'absolute', left: pct(p.x, 330), top: pct(134, 150), width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: '50%', border: '1.5px solid #6a645e', background: '#2c2a28', boxSizing: 'border-box', pointerEvents: 'none' }} />}
            {p.has && (() => {
              const r = hover === p.i ? Math.max(p.r, 3.5) + 1.5 : p.r
              return <span style={{ position: 'absolute', left: pct(p.x, 330), top: pct(p.y, 150), width: r * 2, height: r * 2, marginLeft: -r, marginTop: -r, borderRadius: '50%', background: p.color, border: p.current || hover === p.i ? '1.5px solid #ece8e3' : 'none', boxSizing: 'border-box', pointerEvents: 'none' }} />
            })()}
          </span>
        ))}
        {m.pts.map(p => (
          <span key={`labels-${p.i}`}>
            {p.showValue && <span style={{ position: 'absolute', left: pct(p.x, 330), top: pct(p.valueY, 150), transform: 'translate(-50%,-50%)', fontFamily: MONO, fontSize: 10.5, fontWeight: 600, color: '#ece8e3', whiteSpace: 'nowrap', pointerEvents: 'none' }}>{p.value}</span>}
            {p.showValue && p.showLg && <span style={{ position: 'absolute', left: pct(p.x, 330), top: pct(p.lgY, 150), transform: 'translate(-50%,-50%)', fontFamily: MONO, fontSize: 8.5, color: '#a09a93', whiteSpace: 'nowrap', pointerEvents: 'none' }}>{p.lgValue}</span>}
            <span style={{ position: 'absolute', left: pct(p.x, 330), top: '96%', transform: 'translate(-50%,-50%)', fontFamily: MONO, fontSize: seasons.length > 9 ? 8.5 : 9.5, color: p.current || hover === p.i ? '#ece8e3' : '#a09a93', whiteSpace: 'nowrap', display: p.hideSeason && hover !== p.i ? 'none' : 'block' }}>{p.season}</span>
          </span>
        ))}
        {hover !== null && <span style={{ position: 'absolute', left: pct(m.pts[hover].x, 330), top: 0, bottom: '9%', width: 1, background: 'rgba(236,232,227,.22)', pointerEvents: 'none' }} />}
        {m.pts.map(p => {
          const from = Math.max(0, p.x - slot / 2)
          const to = Math.min(330, p.x + slot / 2)
          return <span key={`hit-${p.i}`} onMouseEnter={() => setHover(p.i)} style={{ position: 'absolute', top: 0, bottom: 0, left: pct(from, 330), width: pct(to - from, 330) }} />
        })}
        {hover !== null && <PointTip p={m.pts[hover]} season={seasons[hover]} stat={stat} dist={seasonDist} note={seasons[hover].empty ? emptyNote(seasons[hover], type) : null} />}
      </div>
      <TeamTimeline seasons={seasons} />
    </div>
  )
}

// `controls`: anything the tab adds to the header's right end (Year to Year's RAW | PCTL).
export default function StatSection({ profile: p, tab, sel, setSel, pctView = false, setPctView, controls }) {
  const shown = tab.stats.filter(l => p.stats[l].available)
  const [charted, setCharted] = useState(shown[0])
  const k = p.seasons.length - 1
  // Drag across season rows to average that span; a click (a press without moving to
  // another row) switches the table between values and percentiles. sel and pctView are
  // owned by the page, so they survive tab switches; sel holds the row the drag started
  // on and the row it's on; drag tracks a press in progress.
  const drag = useRef(null)
  const from = sel && Math.min(sel.a, sel.b)
  const to = sel && Math.max(sel.a, sel.b)
  const spanOn = sel !== null && to > from
  // With a span picked, the chart can show the stat as a rolling average over the span's
  // length (sel.rolling travels with the span across tabs; a new span starts it off).
  const spanLen = spanOn ? to - from + 1 : 0
  const rollingOn = spanOn && !!sel.rolling

  useEffect(() => {
    const up = () => {
      const d = drag.current
      if (!d) return
      drag.current = null
      // (Year to Year's table, already in percentile changes, has no percentile view.)
      if (!d.moved && setPctView) setPctView(v => !v)
    }
    // The browser took the gesture (e.g. a touch scroll): put the old selection back.
    const cancel = () => {
      if (drag.current) setSel(drag.current.prev)
      drag.current = null
    }
    const key = e => { if (e.key === 'Escape') setSel(null) }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', key)
    }
  }, [setSel, setPctView])

  const press = (e, i) => {
    if (e.button !== 0) return
    drag.current = { start: i, moved: false, prev: sel }
  }
  const enter = i => {
    const d = drag.current
    if (!d || i === d.start && !d.moved) return
    d.moved = true
    setSel({ a: d.start, b: i })
  }
  // A season he was traded in, opened into a row per team: his `splits` on that season's
  // Leaderboard, fetched as it's opened (null while they come). Not in Year to Year, whose
  // cells are changes.
  const [splits, setSplits] = useState({})
  const canSplit = s => s.split && !!setPctView
  const toggleSplit = season => {
    if (season in splits) return setSplits(o => Object.fromEntries(Object.entries(o).filter(([k]) => k !== season)))
    setSplits(o => ({ ...o, [season]: null }))
    fetchLeaderboard(season).catch(() => null).then(d => {
      const parts = ((d && d.players.find(x => x.slug === p.slug)) || {}).splits || []
      setSplits(o => (season in o ? { ...o, [season]: parts.map(x => ({ ...x, at: l => { const i = d.labels.indexOf(l); return i < 0 || x.v[i] === null || x.v[i] === undefined ? null : { n: x.v[i], p: x.p[i] } } })) } : o))
    })
  }
  // The span's rows, measured for the CLEAR tab on the frame's left side.
  const rows = useRef([])
  const [band, setBand] = useState(null)
  useLayoutEffect(() => {
    const a = spanOn && rows.current[from]
    const b = spanOn && rows.current[to]
    setBand(a && b ? { top: a.offsetTop, height: b.offsetTop + b.offsetHeight - a.offsetTop } : null)
  }, [spanOn, from, to, splits])
  const grid = `${SEASON_W}px ${TM_W}px ${G_W}px ${MIN_W}px repeat(${shown.length},minmax(84px,1fr))`
  const minW = SEASON_W + TM_W + G_W + MIN_W + shown.length * 84 + 'px'
  // A fade on the right edge while more stat columns lie off to the right.
  const scroller = useRef(null)
  const [more, setMore] = useState(false)
  const measure = useCallback(() => {
    const el = scroller.current
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])
  useEffect(() => {
    const ro = new ResizeObserver(measure)
    ro.observe(scroller.current)
    ro.observe(scroller.current.firstChild)
    return () => ro.disconnect()
  }, [measure])

  return (
    <section id={`sec-${tab.id}`} style={{ scrollMarginTop: 'calc(var(--topbar-h, 0px) + 48px)', display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 24 }}>
      <SectionHeader title={tab.name}>
        <span style={{ fontFamily: MONO, fontSize: 10, color: '#a09a93', letterSpacing: '.06em' }}>
          {spanOn
            ? <>
                <span style={{ color: '#ece8e3' }}>{spanLen}-{p.seasonType === 'playoffs' ? 'RUN' : 'SEASON'} {p.stats[charted].sum ? 'TOTAL' : 'AVERAGE'}</span>{' · '}
                {/* Chart the stat as a rolling average over the span's length. */}
                <button type="button" onClick={() => setSel({ ...sel, rolling: !sel.rolling })} aria-pressed={rollingOn} style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '.06em', lineHeight: 'inherit', padding: '0 5px', border: '1px solid #837d76', background: rollingOn ? '#ece8e3' : 'transparent', color: rollingOn ? '#1f1d1c' : '#ece8e3', cursor: 'pointer' }}>ROLLING {spanLen}-YR</button>
                {' · CLEAR OR ESC'}
              </>
            : <>
                {setPctView && (pctView ? <><span style={{ color: '#ece8e3' }}>PERCENTILES</span>{' · CLICK FOR VALUES · '}</> : 'CLICK FOR PERCENTILES · ')}
                {'DRAG ACROSS SEASONS TO AVERAGE · CLICK A COLUMN TO CHART IT'}
              </>}
        </span>
        {controls}
      </SectionHeader>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}>
        <SeasonChart stat={rollingOn ? rollingStat(p, charted, spanLen) : p.stats[charted]} label={charted} lineLabel={rollingOn ? `${spanLen}-YR ${p.stats[charted].sum ? 'TOTAL' : 'AVG'}` : 'PLAYER'} seasons={p.seasons} type={p.seasonType} span={spanOn ? { from, to, mean: p.stats[charted].sum ? null : spanMean(p, charted, from, to) } : null} />
        <div style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ position: 'relative' }}>
          {/* Clears the span: a slim tab on the frame's left side, outside the scrolling
              table so it stays put, running the span's height. */}
          {band && (
            <button type="button" className="span-clear" onClick={() => setSel(null)} aria-label="Clear the span" style={{ position: 'absolute', left: -17, top: band.top, height: band.height, width: 17, zIndex: 3, padding: 0, background: '#1f1d1c', border: SPAN_FRAME, borderRight: 'none', color: '#ece8e3', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontFamily: MONO, fontSize: 8.5, fontWeight: 600, letterSpacing: '.14em' }}>CLEAR</span>
            </button>
          )}
          <div ref={scroller} className="stat-scroll" onScroll={measure} style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: minW, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'grid', gridTemplateColumns: grid, fontFamily: MONO, fontSize: 10, letterSpacing: '.04em', borderBottom: '1px solid #837d76', alignItems: 'end' }}>
                <span style={{ padding: '5px 10px', color: '#a09a93', alignSelf: 'stretch', display: 'flex', alignItems: 'flex-end', ...pinSeason(PAGE_BG) }}>SEASON</span>
                <span style={{ padding: '5px 10px', color: '#a09a93', alignSelf: 'stretch', display: 'flex', alignItems: 'flex-end', ...pinTeam(PAGE_BG) }}>TM</span>
                <span style={{ color: '#a09a93', alignSelf: 'stretch', display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', ...pinGames(PAGE_BG), fontSize: 10 }}>G</span>
                <span style={{ color: '#a09a93', alignSelf: 'stretch', display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', ...pinMinutes(PAGE_BG), fontSize: 10 }}>MIN</span>
                {shown.map(l => {
                  const on = l === charted
                  return (
                    <span key={l} onClick={() => setCharted(l)} style={{ padding: '8px 10px', textAlign: 'right', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, color: on ? '#ece8e3' : '#a09a93', fontWeight: on ? 600 : 400, boxShadow: on ? 'inset 0 -3px 0 #fa962a' : 'none', background: on ? '#2f2c2a' : 'transparent' }}>
                      <span style={{ textTransform: 'uppercase', lineHeight: 1.3 }}><Gloss term={l} style={{ cursor: 'pointer' }}>{l}</Gloss><WindowTag stat={p.stats[l]} /></span>
                    </span>
                  )
                })}
              </div>
              {p.seasons.map((s, i) => {
                const picked = sel !== null && i >= from && i <= to
                return (
                <div key={s.season} ref={el => { rows.current[i] = el }} onPointerDown={e => press(e, i)} onPointerEnter={() => enter(i)} style={{ position: 'relative', fontFamily: MONO, fontSize: 13, cursor: 'pointer', userSelect: 'none', WebkitUserSelect: 'none', opacity: spanOn && !picked ? 0.4 : 1, transition: 'opacity .15s' }}>
                  {/* One frame around the whole span: its top and bottom at the span's ends, its left
                      edge on the pinned season cell (so it stays while the stats scroll), and its
                      right edge at the table's far end. */}
                  {picked && <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: i === to ? 0 : -1, zIndex: 2, pointerEvents: 'none', borderRight: SPAN_FRAME, borderTop: i === from ? SPAN_FRAME : 'none', borderBottom: i === to ? SPAN_FRAME : 'none' }} />}
                  <div style={{ display: 'grid', gridTemplateColumns: grid, borderBottom: '1px solid #3d3a37' }}>
                  <span style={{ padding: '5px 10px', fontWeight: 600, color: picked || i === k ? '#ece8e3' : '#b3ada6', ...pinSeason(PAGE_BG), boxShadow: picked ? 'inset 2px 0 0 #ece8e3' : i === k ? 'inset 3px 0 0 var(--accent)' : 'none' }}>
                    {s.label}
                  </span>
                  <span style={{ padding: '5px 10px', color: '#b3ada6', ...pinTeam(PAGE_BG) }}>{canSplit(s)
                    ? <button type="button" className="st-split" aria-expanded={s.season in splits} aria-label={`${s.season in splits ? 'Hide' : 'Show'} ${s.label} by team`} title={s.season in splits ? 'Hide each team' : s.teams.join(' · ')} onPointerDown={e => e.stopPropagation()} onClick={() => toggleSplit(s.season)}>{s.tm}<span aria-hidden="true" style={{ fontSize: 7 }}>{s.season in splits ? '▲' : '▼'}</span></button>
                    : s.tm}</span>
                  <span style={{ color: '#a09a93', ...pinGames(PAGE_BG) }}>{count(s.gp)}</span>
                  <span style={{ color: '#a09a93', ...pinMinutes(PAGE_BG) }}>{count(s.mp)}</span>
                  {/* A season without values of this type says why across its row. */}
                  {s.empty ? <span style={{ gridColumn: `span ${shown.length}`, alignSelf: 'center', padding: '0 10px', fontSize: 9.5, letterSpacing: '.1em', color: '#837d76', whiteSpace: 'nowrap' }}>{emptyNote(s, p.seasonType)}</span> : shown.map(l => {
                    const st = p.stats[l]
                    const v = st.vals[i]
                    return (
                      <span key={l} style={{ padding: '5px 10px', textAlign: 'right', background: v ? heat(v.p, i === k ? 0.12 : 0) : 'transparent', fontWeight: l === charted ? 600 : 400, color: v ? '#ece8e3' : '#837d76' }}>
                        {v ? (pctView ? (v.p === null ? '—' : ord(v.p)) : fmt(st, v.n)) : '—'}
                      </span>
                    )
                  })}
                  </div>
                  {(splits[s.season] || []).map(x => (
                    <div key={x.team} style={{ display: 'grid', gridTemplateColumns: grid, borderBottom: '1px solid #3d3a37', background: '#211f1e', fontSize: 12 }}>
                      <span aria-hidden="true" style={{ padding: '5px 10px', textAlign: 'right', color: '#7a746e', ...pinSeason('#211f1e') }}>└</span>
                      <span style={{ padding: '5px 10px', color: '#b3ada6', ...pinTeam('#211f1e') }}>{x.team}</span>
                      <span style={{ color: '#a09a93', ...pinGames('#211f1e') }}>{count(x.gp)}</span>
                      <span style={{ color: '#a09a93', ...pinMinutes('#211f1e') }}>{count(x.mp)}</span>
                      {shown.map(l => {
                        const v = x.at(l)
                        return <span key={l} title={v ? undefined : 'Not worked out by team'} style={{ padding: '5px 10px', textAlign: 'right', background: v ? heat(v.p, 0) : 'transparent', color: v ? '#ece8e3' : '#837d76' }}>{v ? (pctView ? pctlText(v.p) : fmt(p.stats[l], v.n)) : '—'}</span>
                      })}
                    </div>
                  ))}
                </div>
                )
              })}
              {/* Always in the table (a faint placeholder until a span is picked), so picking one
                  never changes the table's height, or the chart's beside it. */}
              <div onClick={spanOn ? () => setSel(null) : undefined} title={spanOn ? `Average of ${p.seasons[from].label} to ${p.seasons[to].label} · click to clear` : undefined} style={{ display: 'grid', gridTemplateColumns: grid, borderTop: `1px solid ${spanOn ? '#837d76' : '#3d3a37'}`, borderBottom: `1px solid ${spanOn ? '#837d76' : '#3d3a37'}`, background: spanOn ? '#141312' : 'transparent', fontFamily: MONO, fontSize: 13, fontWeight: 600, cursor: spanOn ? 'pointer' : 'default', transition: 'background-color .15s, border-color .15s' }}>
                <span style={{ padding: '5px 10px', color: spanOn ? '#ece8e3' : '#544f4b', ...pinSeason(spanOn ? '#141312' : PAGE_BG) }}>{spanOn ? spanLabel(p.seasons, from, to) : 'SPAN'}</span>
                <span style={{ padding: '5px 10px', color: '#b3ada6', ...pinTeam(spanOn ? '#141312' : PAGE_BG) }}>{spanOn ? spanTeams(p.seasons, from, to) : ''}</span>
                <span style={{ color: '#a09a93', fontWeight: 400, ...pinGames(spanOn ? '#141312' : PAGE_BG) }}>{spanOn ? count(total(p.seasons, 'gp', from, to)) : ''}</span>
                <span style={{ color: '#a09a93', fontWeight: 400, ...pinMinutes(spanOn ? '#141312' : PAGE_BG) }}>{spanOn ? count(total(p.seasons, 'mp', from, to)) : ''}</span>
                {shown.map(l => {
                  if (!spanOn) return <span key={l} style={{ padding: '5px 10px', textAlign: 'right', color: '#3d3a37' }}>—</span>
                  const st = p.stats[l]
                  const value = spanMean(p, l, from, to)
                  return <span key={l} style={{ padding: '5px 10px', textAlign: 'right', color: vsCareer(st, value, spanMean(p, l, 0, k)) }}>{pctView ? pctlText(spanPctl(p, l, from, to)) : fmt(st, value)}</span>
                })}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: grid, borderBottom: '2px solid #ece8e3', background: '#34312e', fontFamily: MONO, fontSize: 13, fontWeight: 600 }}>
                <span style={{ padding: '5px 10px', ...pinSeason('#34312e') }}>{p.seasonType === 'playoffs' ? 'PLAYOFFS' : 'CAREER'}</span>
                <span style={{ padding: '5px 10px', color: '#b3ada6', ...pinTeam('#34312e') }}>{p.careerTm}</span>
                <span style={{ color: '#b3ada6', fontWeight: 400, ...pinGames('#34312e') }}>{count(total(p.seasons, 'gp', 0, k))}</span>
                <span style={{ color: '#b3ada6', fontWeight: 400, ...pinMinutes('#34312e') }}>{count(total(p.seasons, 'mp', 0, k))}</span>
                {shown.map(l => <span key={l} style={{ padding: '5px 10px', textAlign: 'right' }}>{pctView ? pctlText(spanPctl(p, l, 0, k)) : fmt(p.stats[l], spanMean(p, l, 0, k))}</span>)}
              </div>
            </div>
          </div>
          <div aria-hidden="true" style={{ position: 'absolute', top: 0, right: 0, bottom: 8, width: 40, pointerEvents: 'none', background: `linear-gradient(to right, rgba(38,36,34,0), ${PAGE_BG})`, opacity: more ? 1 : 0, transition: 'opacity .2s' }} />
          </div>
        </div>
      </div>
    </section>
  )
}
