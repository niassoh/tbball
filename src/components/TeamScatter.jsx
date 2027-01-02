import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MONO, colText, fmt } from '../lib/format.js'
import { asset } from '../lib/static.js'
import { swathAt, swathLights, swaths } from '../lib/swaths.js'
import { frameOf, placeOf } from '../lib/teamboard.js'
import { AxisPicker } from './LeaderScatter.jsx'

// The Team board's chart: every team as its logo, ORTG across and DRTG up (a lower DRTG
// higher: better up and right), both axes on one scale so net rating runs at 45°,
// the league's average crossing at the centre. Faint swaths run from the bad-bad corner to
// the good-good one.
// Each logo is in its colours with a dark halo; the team under the pointer, here or in
// the table (`hot`), grows and its swath lightens a touch; on the
// chart a small card says its two stats (and net, on the ratings). A click opens its card. Over many
// seasons (a span or runs) it plots rORTG and rDRTG, each against its season's league.
// Any two of the board's stats can be picked instead (the Leaderboard's X and Y): each
// axis then on its own scale, the league at the centre, better up and right (a style,
// pace or a share, just more).
const INK = '#ece8e3'
const DIM = '#a09a93'
const FAINT = '#7a746e'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const BLUE = '#597ec1'
const ORANGE = '#fa962a'
const label = { fontFamily: MONO, fontSize: 9, letterSpacing: '.1em', color: DIM, textTransform: 'uppercase' }
const M = { l: 36, r: 16, t: 22, b: 38 }
// A logo's size; each in its own colours with a tight dark halo, so clustered teams stay
// apart without boxes.
const LOGO = 30
const HALO = 'drop-shadow(0 0 1.5px rgba(20,19,18,.95)) drop-shadow(0 1px 3px rgba(0,0,0,.6))'
// Over many seasons: each row a square MARK wide; the best ELITE franchises (each by its
// best row) keep their logos.
const MARK = 7
const ELITE = 6
// Each category's chart to begin with, where two of its stats say different things; the
// rest, and seasons without them, get the two ratings.
const AXES = {
  offense: ['ORTG', 'ORTG v Top Def'],
  defense: ['DRTG', 'DRTG vs Top Off'],
  'off-playtype': ['PnR Game PPC', 'Off-Ball PPC'],
  'def-playtype': ['Def PnR PPC', 'Def Off-Ball PPC'],
  'home-away': ['Home Net', 'Away Net'],
  'v-good-bad': ['Net v Bot10', 'Net v Top10'],
  'o-after-d': ['ORTG after STOP', 'ORTG after MAKE'],
  'd-after-o': ['DRTG after STOP', 'DRTG after MAKE'],
  'poss-game': ['Net TOV', 'Glass'],
  healthy: ['Healthy Win Pace', 'Health Score'],
  'last-month': ['ORTG last month', 'DRTG last month']
}
const LIT = 1.3
// A team-season of fewer games than this (a season just begun) stays off the field: three
// games' ratings would stretch its frame to ±35 and take the best franchises' places.
const FIELD_GAMES = 15

export default function TeamScatter({ doc, group, hot, setHot, onPick }) {
  const box = useRef(null)
  const [size, setSize] = useState({ w: 560, h: 520 })
  // The team under the pointer on the chart itself: only it gets the card.
  const [hover, setHover] = useState(null)
  const point = id => { setHover(id); setHot(id) }
  // The axes picked by hand, until another category's.
  const [own, setOwn] = useState({})
  const filled = l => doc.labels.includes(l) && doc.teams.some(t => t.v[doc.labels.indexOf(l)] !== null)
  const pair = (AXES[group] || []).every(filled) ? AXES[group] : null
  const axes = { x: pair?.[0], y: pair?.[1], ...(own.group === group && own) }
  const setAxis = (k, v) => setOwn(o => ({ ...(o.group === group && o), group, [k]: v }))
  useLayoutEffect(() => {
    // Its real size before it's first painted: the guess is wider than a phone.
    setSize({ w: box.current.clientWidth, h: box.current.clientHeight })
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  const { w, h } = size
  // Over many seasons each team against its own season's league (rORTG, rDRTG), so a span
  // across eras of scoring (the league's 105 in 2014, 115 in 2024) sits on one centre, 0.
  const X = doc.labels.includes(axes.x) ? axes.x : doc.many ? 'rORTG' : 'ORTG'
  const Y = doc.labels.includes(axes.y) ? axes.y : doc.many ? 'rDRTG' : 'DRTG'
  const sx = doc.stats[X]
  const sy = doc.stats[Y]
  // The ratings, offense against defense: one scale.
  const ratings = (X === 'ORTG' && Y === 'DRTG') || (X === 'rORTG' && Y === 'rDRTG')
  const rel = ratings && X === 'rORTG'
  const kx = doc.labels.indexOf(X)
  const ky = doc.labels.indexOf(Y)
  const lgO = doc.league.ORTG ?? 116
  const lgDRTG = doc.league.DRTG ?? lgO
  const end = v => ((rel || doc.change) && v > 0 ? `+${v.toFixed(0)}` : v.toFixed(0).replace('-', '−'))
  const field = !!doc.dated
  const games = t => (t.v[doc.labels.indexOf('Wins')] ?? 0) + (t.v[doc.labels.indexOf('Losses')] ?? 0)
  const teams = doc.teams.filter(t => t.v[kx] !== null && t.v[ky] !== null && (!field || doc.postseason || games(t) >= FIELD_GAMES))
  const mean = k => teams.reduce((n, t) => n + t.v[k], 0) / teams.length
  const league = rel ? 0 : ratings ? lgO : doc.league[X] ?? mean(kx)
  const lgD = rel ? 0 : ratings ? lgDRTG : doc.league[Y] ?? mean(ky)
  // The ratings on one scale both ways: the frame's span fills the plot's shorter side, the
  // longer side shows more rating around the centre. Other stats each to their farthest
  // team from the league, a lower-is-better one reversed. (x0, y0: the left and top ends.)
  const { x0, x1, y0, y1 } = useMemo(() => {
    const pw = w - M.l - M.r
    const ph = h - M.t - M.b
    if (!ratings) {
      const half = (k, c, px) => Math.max(...teams.map(t => Math.abs(t.v[k] - c)), 1e-6) * (1 + (LOGO * 2) / px)
      const hx = half(kx, league, pw)
      const hy = half(ky, lgD, ph)
      const [l, r] = sx.lowerBetter ? [league + hx, league - hx] : [league - hx, league + hx]
      const [t, b] = sy.lowerBetter ? [lgD - hy, lgD + hy] : [lgD + hy, lgD - hy]
      return { x0: l, x1: r, y0: t, y1: b }
    }
    const f = frameOf(teams.map(t => t.v[kx]), teams.map(t => t.v[ky]), league)
    const s = Math.min(pw, ph) / (f.x[1] - f.x[0])
    const fr = { x: [league - pw / s / 2, league + pw / s / 2], y: [lgD - ph / s / 2, lgD + ph / s / 2] }
    return { x0: fr.x[0], x1: fr.x[1], y0: fr.y[0], y1: fr.y[1] }
  }, [doc, w, h, X, Y]) // eslint-disable-line react-hooks/exhaustive-deps -- teams, kx, ky, sx, sy, ratings, league and lgD are doc's, X's and Y's
  const px = v => M.l + ((v - x0) / (x1 - x0)) * (w - M.l - M.r)
  // Lower DRTG is better: it sits higher.
  const py = v => M.t + ((v - y0) / (y1 - y0)) * (h - M.t - M.b)
  const cx = px(league)
  const cy = py(lgD)
  const net = tm => tm.v[kx] - tm.v[ky]
  // How far up and right, in the plot: on the ratings' one scale, net rating.
  const toward = tm => px(tm.v[kx]) - cx + (cy - py(tm.v[ky]))
  // A row per team-season or per run (`dated`): hundreds of rows, so each is a plain square
  // and only the era's best franchises keep a logo, their years beside it; pointing at any
  // row draws its franchise's arc (below).
  const logo = (tm, s = LOGO) => (
    <g key={tm.id} data-id={tm.id} className="tb-logo" style={{ transform: `translate(${px(tm.v[kx])}px, ${py(tm.v[ky])}px)`, cursor: 'pointer' }}>
      <image href={asset(`logos/color/${tm.team}.png`)} x={-s / 2} y={-s / 2} width={s} height={s} style={{ filter: HALO }} />
    </g>
  )
  const marks = useMemo(() => {
    // Each logo answers over its lit size, or its edge would flicker between the two; these
    // lie under every logo, so a neighbor's never covers one.
    if (!field) return [...teams.map(tm => <circle key={`${tm.id}-reach`} data-id={tm.id} cx={px(tm.v[kx])} cy={py(tm.v[ky])} r={(LOGO * LIT) / 2} fill="transparent" style={{ cursor: 'pointer' }} />), ...teams.map(tm => logo(tm))]
    const bestOf = new Map()
    for (const tm of teams) if (!bestOf.has(tm.team) || toward(tm) > toward(bestOf.get(tm.team))) bestOf.set(tm.team, tm)
    const elite = [...bestOf.values()].sort((a, b) => toward(b) - toward(a)).slice(0, ELITE)
    const top = new Set(elite.map(tm => tm.id))
    return (
      <>
        {teams.filter(tm => !top.has(tm.id)).map(tm => (
          <rect key={tm.id} data-id={tm.id} x={px(tm.v[kx]) - MARK / 2} y={py(tm.v[ky]) - MARK / 2} width={MARK} height={MARK} fill={DIM} fillOpacity={0.6} style={{ cursor: 'pointer' }} />
        ))}
        {elite.map(tm => (
          <g key={tm.id}>
            {logo(tm, LOGO * 0.8)}
            <text x={px(tm.v[kx]) + LOGO * 0.45} y={py(tm.v[ky]) + 3} style={{ ...label, fontSize: 8, fill: INK, paintOrder: 'stroke', stroke: '#262422', strokeWidth: 3, pointerEvents: 'none' }}>{tm.span}</text>
          </g>
        ))}
      </>
    )
  }, [doc, w, h, X, Y]) // eslint-disable-line react-hooks/exhaustive-deps -- teams, px, py, kx, ky, logo and toward are doc's, w's, h's, X's and Y's
  // The lit row (`t` while it's on the chart) and its franchise's rows on the field, in
  // season order: its arc, drawn even for a row off the field (a season just begun).
  const litRow = hot && doc.teams.find(x => x.id === hot)
  const t = litRow && teams.includes(litRow) ? litRow : null
  const arc = litRow && field ? teams.filter(x => x.team === litRow.team).sort((a, b) => (a.id < b.id ? -1 : 1)) : null
  const best = teams.reduce((a, b) => (net(b) > net(a) ? b : a), teams[0])
  // Better and worse corners, where both stats have a better (not a style, pace or a share).
  const better = !sx.neutral && !sy.neutral
  // The lit team's swath, by how far it is from the bad-bad corner.
  const swath = t ? swathAt(ratings
    ? 0.5 + toward(t) / (w - M.l - M.r + h - M.t - M.b)
    : ((px(t.v[kx]) - M.l) / (w - M.l - M.r) + (h - M.b - py(t.v[ky])) / (h - M.t - M.b)) / 2) : null
  const slant = ratings ? '45deg' : undefined
  const tick = (st, v) => (ratings ? end(v) : fmt(st, v))
  const lgText = (st, v) => (rel ? 'League' : ratings ? v.toFixed(1) : fmt(st, v))
  const title = (l, st, way) => (ratings ? `${l} · ${way} →` : `${l} · ${st.neutral ? 'more' : 'better'} →`)
  const corner = (dx, dy) => teams.filter(tm => dx * (px(tm.v[kx]) - cx) > 0 && dy * (cy - py(tm.v[ky])) > 0).length
  const cell = { padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, borderLeft: `1px solid ${RULE}` }
  const big = { fontFamily: MONO, fontSize: 18, fontWeight: 600, color: INK, lineHeight: 1 }
  const cap = { ...label, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
  return (
    <>
      <div className="sc-axes" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderBottom: `1px solid ${RULE}`, flexWrap: 'wrap' }}>
        <AxisPicker doc={doc} axis="X" value={X} set={v => setAxis('x', v)} />
        <AxisPicker doc={doc} axis="Y" value={Y} set={v => setAxis('y', v)} />
      </div>
      <div ref={box} style={{ position: 'relative', flex: 1, minHeight: 320 }} onMouseLeave={() => point(null)}>
        {better && (
          <div aria-hidden="true" style={{ position: 'absolute', left: M.l, right: M.r, top: M.t, bottom: M.b, background: swaths(slant) }}>
            {/* Eased, so crossing from team to team doesn't flash. */}
            {swathLights(slant).map((g, k) => <div key={k} style={{ position: 'absolute', inset: 0, background: g, opacity: k === swath ? 1 : 0, transition: `opacity ${k === swath ? 250 : 600}ms ease-out` }} />)}
          </div>
        )}
        <svg width={w} height={h} style={{ position: 'absolute', inset: 0, display: 'block' }} role="img" aria-label={`Every team's ${X} against its ${Y}`}>
          <defs>
            <clipPath id="tb-plot"><rect x={M.l} y={M.t} width={w - M.l - M.r} height={h - M.t - M.b} /></clipPath>
          </defs>
          <g clipPath="url(#tb-plot)">
            <line x1={cx} x2={cx} y1={M.t} y2={h - M.b} stroke={EDGE} strokeDasharray="2 3" />
            <line x1={M.l} x2={w - M.r} y1={cy} y2={cy} stroke={EDGE} strokeDasharray="2 3" />
          </g>
          <rect x={M.l} y={M.t} width={w - M.l - M.r} height={h - M.t - M.b} fill="none" stroke={RULE} />
          {ratings && (
            <>
              <text x={w - M.r - 8} y={M.t + 14} textAnchor="end" style={{ ...label, fontSize: 8.5, fill: BLUE }}>GOOD O · GOOD D</text>
              <text x={M.l + 8} y={h - M.b - 8} style={{ ...label, fontSize: 8.5, fill: ORANGE }}>BAD O · BAD D</text>
              <text x={M.l + 8} y={M.t + 14} style={{ ...label, fontSize: 8 }}><tspan style={{ fill: ORANGE }}>BAD O</tspan><tspan style={{ fill: FAINT }}> · </tspan><tspan style={{ fill: BLUE }}>GOOD D</tspan></text>
              <text x={w - M.r - 8} y={h - M.b - 8} textAnchor="end" style={{ ...label, fontSize: 8 }}><tspan style={{ fill: BLUE }}>GOOD O</tspan><tspan style={{ fill: FAINT }}> · </tspan><tspan style={{ fill: ORANGE }}>BAD D</tspan></text>
            </>
          )}
          {/* The axes: their ends and the league's average. */}
          <text x={M.l} y={h - M.b + 14} style={{ ...label, fill: FAINT }}>{tick(sx, x0)}</text>
          <text x={cx} y={h - M.b + 14} textAnchor="middle" style={{ ...label, fill: DIM }}>{lgText(sx, league)}</text>
          <text x={w - M.r} y={h - M.b + 14} textAnchor="end" style={{ ...label, fill: FAINT }}>{tick(sx, x1)}</text>
          <text x={(M.l + cx) / 2} y={h - M.b + 30} textAnchor="middle" style={{ ...label, fontSize: 8, fill: DIM }}>{title(X, sx, 'points scored')}</text>
          <text x={M.l - 6} y={M.t + 4} textAnchor="end" style={{ ...label, fill: FAINT }} transform={`rotate(-90 ${M.l - 6} ${M.t + 4})`}>{tick(sy, y0)}</text>
          <text x={M.l - 6} y={cy} textAnchor="middle" style={{ ...label, fill: DIM }} transform={`rotate(-90 ${M.l - 6} ${cy})`}>{lgText(sy, lgD)}</text>
          <text x={M.l - 6} y={(M.t + cy) / 2} textAnchor="middle" style={{ ...label, fontSize: 8, fill: DIM }} transform={`rotate(-90 ${M.l - 6} ${(M.t + cy) / 2})`}>{cy - M.t < 230 ? `${Y} →` : title(Y, sy, 'fewer allowed')}</text>
        </svg>
        {/* The marks, drawn once a board and size, on a layer a hover leaves alone; the lit one
            again, larger, in its place, with its franchise's arc, on the layer over it. One
            listener for them all. */}
        {t && <style>{`.tb-logos [data-id="${t.id}"] image { opacity: 0 }`}</style>}
        <svg width={w} height={h} className="tb-logos" style={{ position: 'absolute', inset: 0, display: 'block' }}
          onMouseOver={e => { const id = e.target.closest('[data-id]')?.dataset.id; point(id ?? null) }}
          onClick={e => { const id = e.target.closest('[data-id]')?.dataset.id; if (id) onPick(id) }}>
          {marks}
        </svg>
        {arc && arc.length > 0 && (
          <svg width={w} height={h} style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}>
            <polyline points={arc.map(x => `${px(x.v[kx])},${py(x.v[ky])}`).join(' ')} fill="none" stroke={INK} strokeWidth={1.5} strokeLinejoin="miter" />
            {arc.map(x => <rect key={x.id} x={px(x.v[kx]) - MARK / 2} y={py(x.v[ky]) - MARK / 2} width={MARK} height={MARK} fill={INK} />)}
            {/* Each point its year (a run's by the year it ends), so the path reads in order. */}
            {arc.map(x => (
              <text key={x.id} x={px(x.v[kx]) + (x === t ? (LOGO * LIT) / 2 + 2 : 6)} y={py(x.v[ky]) - 5} style={{ ...label, fontSize: 8.5, fill: INK, paintOrder: 'stroke', stroke: '#262422', strokeWidth: 3 }}>’{x.season.slice(5)}</text>
            ))}
          </svg>
        )}
        {t && (
          <svg width={w} height={h} style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}>
            <image href={asset(`logos/color/${t.team}.png`)} x={px(t.v[kx]) - (LOGO * LIT) / 2} y={py(t.v[ky]) - (LOGO * LIT) / 2} width={LOGO * LIT} height={LOGO * LIT} style={{ filter: HALO }} />
          </svg>
        )}
        {t && hover && (() => {
          // Beside its mark, toward the middle; with an arc, in the corner farthest from it.
          const avg = f => arc.reduce((n, x) => n + f(x), 0) / arc.length
          const [tx, ty] = [px(t.v[kx]), py(t.v[ky])]
          const onLeft = arc ? avg(x => px(x.v[kx])) > cx : tx > cx
          const side = onLeft ? { right: arc ? undefined : w - tx + 26, left: arc ? M.l + 8 : undefined } : { left: arc ? undefined : tx + 26, right: arc ? M.r + 8 : undefined }
          const high = arc ? (avg(x => py(x.v[ky])) > cy ? { top: M.t + 8 } : { bottom: M.b + 8 }) : { top: Math.max(52, Math.min(h - 52, ty)), transform: 'translateY(-50%)' }
          // Each number's colour is its stat's place among the teams, best bluest; a style, pace
          // or a share has no better. Across seasons a rating's is against its own league.
          const tone = l => {
            const place = doc.stats[l].neutral ? null : placeOf(doc, t, l)
            return place ? colText(100 * (1 - (place - 1) / Math.max(1, doc.teams.length - 1))) : INK
          }
          const rows = (ratings ? [['ORTG', X], ['DRTG', Y], ['Net', 'Net']] : [[X, X], [Y, Y]]).filter(([l]) => doc.labels.includes(l))
          return (
            <div className="tb-tip" style={{ position: 'absolute', ...side, ...high, minWidth: 124, maxWidth: w / 2 - 20, boxSizing: 'border-box', pointerEvents: 'none', zIndex: 5, background: 'rgba(31, 29, 28, .96)', border: '1px solid #837d76', padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 800, textTransform: 'uppercase', color: INK, whiteSpace: 'nowrap' }}>{doc.dated ? t.team : t.name}</span>
                {doc.dated && <span style={{ ...label, fontSize: 10, letterSpacing: '.04em', flex: 'none' }}>{t.span}</span>}
              </span>
              <span style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, rowGap: 3, alignItems: 'baseline' }}>
                {rows.map(([l, ranked]) => (
                  <Fragment key={l}>
                    <span style={{ ...cap, fontSize: 10 }}>{l}</span>
                    <span style={{ fontFamily: MONO, fontSize: 13, fontWeight: 600, textAlign: 'right', color: tone(ranked) }}>{fmt(l === 'Net' ? { ...doc.stats.Net, relative: true } : doc.stats[l], t.v[doc.labels.indexOf(l)])}</span>
                  </Fragment>
                ))}
              </span>
            </div>
          )
        })()}
      </div>
      <div className="sc-foot" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', borderTop: `1px solid ${RULE}` }}>
        {ratings
          ? <>
            <div style={{ ...cell, borderLeft: 0 }}><span style={label}>League ORTG</span><span style={big}>{lgO.toFixed(1)}</span></div>
            <div style={cell}><span style={label}>League DRTG</span><span style={big}>{lgDRTG.toFixed(1)}</span></div>
            <div style={cell}><span style={label}>Best net</span><span style={{ ...big, display: 'flex', alignItems: 'center', gap: 6 }}><img src={asset(`logos/${best.team}.png`)} alt={best.name} width={18} height={18} />{net(best) > 0 ? '+' : '−'}{Math.abs(net(best)).toFixed(1)}</span></div>
            <div style={cell}><span style={label}>Net above 0</span><span style={{ ...big, color: BLUE }}>{teams.filter(x => net(x) > 0).length}<span style={{ ...label, fontSize: 9, marginLeft: 4 }}>/ {teams.length}</span></span></div>
          </>
          : <>
            <div style={{ ...cell, borderLeft: 0 }}><span style={cap}>League {X}</span><span style={big}>{fmt(sx, league)}</span></div>
            <div style={cell}><span style={cap}>League {Y}</span><span style={big}>{fmt(sy, lgD)}</span></div>
            <div style={cell}><span style={label}>Top right</span><span style={{ ...big, color: better ? BLUE : INK }}>{corner(1, 1)}<span style={{ ...label, fontSize: 9, marginLeft: 4 }}>/ {teams.length}</span></span></div>
            <div style={cell}><span style={label}>Bottom left</span><span style={{ ...big, color: better ? ORANGE : INK }}>{corner(-1, -1)}<span style={{ ...label, fontSize: 9, marginLeft: 4 }}>/ {teams.length}</span></span></div>
          </>}
      </div>
    </>
  )
}
