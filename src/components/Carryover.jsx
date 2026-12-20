import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchCarryover, headCrop } from '../api.js'
import { MONO } from '../lib/format.js'
import { trendOf } from '../lib/leaderboard.js'

// How much of LIFT carries over from one season to the next, worked out on the page
// (thinking-bball lib/glossary.js carryoverDoc): each player's value in a season (across)
// against the next (up), a dot each, and the correlation over the dots on show. Each stat's
// tab carries its own correlation under the same filters, which start at Ben's sample
// (1,000+ minutes in both seasons, 1997-2026). The dot under the pointer names the player
// and lights his other seasons (a tap, on a phone); a click, or his name, opens his profile
// at that season.
const INK = '#ece8e3'
const DIM = '#b3ada6'
const FAINT = '#948d86'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const BLUE = '#597ec1'
const SANS = 'Montserrat, sans-serif'
const PORTRAIT_BG = 'radial-gradient(circle at 50% 38%, #1e1d1e 0%, #18181a 55%, #131314 100%)'
const label = { fontFamily: MONO, fontSize: 10, letterSpacing: '.1em', color: FAINT, textTransform: 'uppercase' }
const NAMES = { LIFT: 'LIFT', 'Off LIFT': 'Offense', 'Def LIFT': 'Defense', BPM: 'BPM' }
const SAMPLE = { min: 1000, from: 1997, to: 2026 }
// The chart's square, in its own units, and the room its axes' numbers take.
const S = 400
const PAD = { l: 30, b: 26, t: 6, r: 6 }
const endYear = season => Number(season.slice(0, 4)) + 1
const signed = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`
const corr = r => (r === null ? '—' : r.toFixed(2).replace(/^(-?)0/, '$1'))

// Round steps for an axis over lo..hi: 1, 2 or 5 times a power of ten, about five of them.
function ticks(lo, hi) {
  const raw = (hi - lo) / 5
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map(m => m * p).find(s => s >= raw)
  const out = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(Math.round(v * 1e6) / 1e6)
  return out
}

export default function Carryover({ players }) {
  const navigate = useNavigate()
  const [doc, setDoc] = useState(null)
  const [stat, setStat] = useState(0)
  const [min, setMin] = useState(SAMPLE.min)
  const [from, setFrom] = useState(SAMPLE.from)
  const [to, setTo] = useState(SAMPLE.to)
  const [hot, setHot] = useState(null)
  useEffect(() => { fetchCarryover().then(setDoc, () => setDoc(false)) }, [])
  const years = doc ? doc.seasons.map(endYear) : []
  // The pairs the filters keep: both seasons with the minutes, and inside from..to.
  const kept = useMemo(() => (doc ? doc.pairs.filter(p => p[2] >= min && p[3] >= min && endYear(doc.seasons[p[1]]) >= from && endYear(doc.seasons[p[1]]) + 1 <= to) : []), [doc, min, from, to])
  const rs = useMemo(() => (doc ? doc.stats.map((_, j) => {
    const pts = kept.filter(p => p[4 + 2 * j] !== null && p[5 + 2 * j] !== null).map(p => ({ vx: p[4 + 2 * j], vy: p[5 + 2 * j] }))
    return trendOf(pts)?.r ?? null
  }) : []), [doc, kept])
  const shown = useMemo(() => kept.filter(p => p[4 + 2 * stat] !== null && p[5 + 2 * stat] !== null), [kept, stat])
  // One scale for both axes, over every pair of the stat, so a filter never rescales it.
  const [lo, hi] = useMemo(() => {
    if (!doc) return [0, 1]
    const vs = doc.pairs.flatMap(p => [p[4 + 2 * stat], p[5 + 2 * stat]]).filter(v => v !== null)
    const a = Math.min(...vs)
    const b = Math.max(...vs)
    return [a - (b - a) * 0.03, b + (b - a) * 0.03]
  }, [doc, stat])
  const x = v => PAD.l + ((v - lo) / (hi - lo)) * (S - PAD.l - PAD.r)
  const y = v => S - PAD.b - ((v - lo) / (hi - lo)) * (S - PAD.t - PAD.b)
  const dots = useMemo(() => shown.map((p, i) => <circle key={i} cx={x(p[4 + 2 * stat])} cy={y(p[5 + 2 * stat])} r="2.2" fill={DIM} fillOpacity=".28" />), [shown, stat, lo, hi]) // eslint-disable-line react-hooks/exhaustive-deps -- x, y are lo and hi's
  if (doc === false) return null
  if (!doc) return <div className="lb-skel" style={{ height: S, margin: '18px 0 32px' }} />

  const point = e => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * S
    const py = ((e.clientY - box.top) / box.height) * S
    let best = null
    let d = 12 ** 2
    for (const p of shown) {
      const dd = (x(p[4 + 2 * stat]) - px) ** 2 + (y(p[5 + 2 * stat]) - py) ** 2
      if (dd < d) { d = dd; best = p }
    }
    setHot(best)
  }
  const who = hot && doc.players[hot[0]]
  const face = who && players?.get(who[0])
  const first = hot && doc.seasons[hot[1]]
  const next = hot && doc.seasons[hot[1] + 1]
  const seasonText = s => s.replace('-', '–')
  const select = { height: 26, padding: '0 6px', background: 'transparent', border: `1px solid ${EDGE}`, color: INK, fontFamily: MONO, fontSize: 11 }
  return (
    <figure style={{ margin: '18px 0 36px' }}>
      <div role="group" aria-label="Stat" style={{ display: 'flex', flexWrap: 'wrap', marginLeft: -10 }}>
        {doc.stats.map((l, j) => (
          <button key={l} type="button" className="lb-cat" aria-pressed={j === stat} onClick={() => { setStat(j); setHot(null) }} style={{ fontSize: 11 }}>
            {NAMES[l] || l} <span style={{ color: j === stat ? INK : FAINT, fontWeight: 400 }}>{corr(rs[j])}</span>
          </button>
        ))}
      </div>
      <div className="gl-carry" style={{ display: 'grid', gridTemplateColumns: `minmax(0, ${S}px) minmax(0, 1fr)`, gap: 28, alignItems: 'start', marginTop: 12 }}>
        <svg viewBox={`0 0 ${S} ${S}`} width="100%" role="img" aria-label={`${NAMES[doc.stats[stat]]} one season against the next: correlation ${corr(rs[stat])}`}
          onPointerMove={point} onPointerDown={point} onPointerLeave={e => e.pointerType === 'mouse' && setHot(null)}
          onClick={e => hot && e.nativeEvent.pointerType !== 'touch' && navigate(`/player/${who[0]}`, { state: { season: first } })}
          style={{ display: 'block', cursor: hot ? 'pointer' : 'default', touchAction: 'pan-y' }}>
          {ticks(lo, hi).map(t => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={PAD.t} y2={S - PAD.b} stroke={RULE} strokeWidth=".6" />
              <line x1={PAD.l} x2={S - PAD.r} y1={y(t)} y2={y(t)} stroke={RULE} strokeWidth=".6" />
              <text x={x(t)} y={S - PAD.b + 14} textAnchor="middle" fontFamily={MONO} fontSize="9" fill={FAINT}>{t}</text>
              <text x={PAD.l - 6} y={y(t) + 3} textAnchor="end" fontFamily={MONO} fontSize="9" fill={FAINT}>{t}</text>
            </g>
          ))}
          <line x1={x(lo)} y1={y(lo)} x2={x(hi)} y2={y(hi)} stroke={FAINT} strokeWidth="1" strokeDasharray="3 4" />
          {dots}
          {who && shown.filter(p => p[0] === hot[0]).map(p => <circle key={p[1]} cx={x(p[4 + 2 * stat])} cy={y(p[5 + 2 * stat])} r="3" fill={BLUE} />)}
          {hot && <circle cx={x(hot[4 + 2 * stat])} cy={y(hot[5 + 2 * stat])} r="6" fill="none" stroke={INK} strokeWidth="1.5" />}
        </svg>
        <div>
          <div style={{ fontFamily: MONO, fontSize: 40, fontWeight: 600, lineHeight: 1, color: INK }}>{corr(rs[stat])}</div>
          <div style={{ ...label, marginTop: 8 }}>{NAMES[doc.stats[stat]]} correlation, season to season · {shown.length.toLocaleString()} pairs</div>
          <label style={{ display: 'block', marginTop: 24 }}>
            <span style={label}>Minutes, both seasons <span style={{ color: INK }}>{min.toLocaleString()}+</span></span>
            <input type="range" min={doc.minMinutes} max={2500} step={100} value={min} onChange={e => setMin(Number(e.target.value))} style={{ display: 'block', width: '100%', marginTop: 8, accentColor: 'var(--accent)' }} />
          </label>
          <div style={{ marginTop: 18 }}>
            <span style={label}>Seasons</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <select aria-label="From" value={from} onChange={e => setFrom(Number(e.target.value))} style={select}>
                {years.slice(0, -1).filter(v => v < to).map(v => <option key={v} value={v} style={{ background: '#262422' }}>{v}</option>)}
              </select>
              <span style={{ color: FAINT }}>–</span>
              <select aria-label="To" value={to} onChange={e => setTo(Number(e.target.value))} style={select}>
                {years.slice(1).filter(v => v > from).map(v => <option key={v} value={v} style={{ background: '#262422' }}>{v}</option>)}
              </select>
            </div>
          </div>
          <div style={{ marginTop: 24, minHeight: 64 }}>
            {who && (
              <Link to={`/player/${who[0]}`} state={{ season: first }} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span aria-hidden="true" style={{ width: 40, height: 40, flex: 'none', borderRadius: '50%', background: face?.headshot ? `${headCrop(face)}, ${PORTRAIT_BG}` : PORTRAIT_BG, boxShadow: `0 0 0 1.5px ${EDGE}` }} />
                <span>
                  <span style={{ display: 'block', fontFamily: SANS, fontSize: 14, fontWeight: 700, color: INK }}>{who[1]}</span>
                  <span style={{ display: 'block', marginTop: 3, fontFamily: MONO, fontSize: 11, color: DIM }}>
                    {seasonText(first)} {signed(hot[4 + 2 * stat])} → {seasonText(next)} {signed(hot[5 + 2 * stat])}
                  </span>
                </span>
              </Link>
            )}
          </div>
        </div>
      </div>
      <figcaption style={{ ...label, fontSize: 9.5, letterSpacing: '.06em', textTransform: 'none', marginTop: 10 }}>Each dot: a player’s season (across) and his next (up) · dashed: the same both seasons</figcaption>
    </figure>
  )
}
