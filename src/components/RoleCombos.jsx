import { useEffect, useMemo, useState } from 'react'
import { headshotUrl } from '../api.js'
import { MONO, signed } from '../lib/format.js'
import { comboLeague, comboName, lanesOf, liftOf, rate, roleName, spotsOf } from '../lib/roleCombos.js'
import RoleGlyph from './RoleGlyph.jsx'
import RoleMakeup, { RoleMakeupHead } from './RoleMakeup.jsx'
import { asset } from '../lib/static.js'
import { initials } from '../lib/teams.js'
import { statsOf } from '../lib/unitsView.js'

// The units card by role (UnitsBoard, the ROLES switch): a team's role combos of the
// board's size, most minutes first. A five-man combo opens to who filled it: a lane for
// each role, a row in it for each spot, its players as wide as their minutes in it and tinted by the team's net with
// them, so one player's job reads as one block and a shared one as several; a player
// picked narrows every lane to the lineups he's in. Under the lanes, the lineups themselves.
const INK = '#ece8e3'
const DIM = '#a09a93'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const BLUE = '#8fb0e6'
const ORANGE = '#fa962a'
const label = { fontFamily: MONO, fontSize: 9, letterSpacing: '.1em', color: DIM, textTransform: 'uppercase' }
const PORTRAIT_BG = 'radial-gradient(circle at 50% 38%, #1e1d1e 0%, #18181a 55%, #131314 100%)'
const tone = v => (v === null ? DIM : v >= 0 ? BLUE : ORANGE)
const net = v => (v === null ? '—' : signed(v))
const mins = v => Math.round(v).toLocaleString()
const surname = name => (name || '?').split(' ').slice(1).join(' ') || name || '?'
// Under this many minutes a player's net in a combo says little: his block stays grey.
const TINT_MIN = 40
const tint = r => (r.net === null || r.minutes < TINT_MIN ? '#34312e' : `rgba(${r.net >= 0 ? '89,126,193' : '250,150,42'},${(0.16 + 0.44 * Math.min(1, Math.abs(r.net) / 20)).toFixed(2)})`)

function Face({ p, size = 22 }) {
  return (
    <span style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', background: PORTRAIT_BG, border: `1px solid ${EDGE}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: size * 0.36, fontWeight: 700, color: DIM, flex: 'none' }}>
      {p.slug && p.headshot ? <img src={headshotUrl(p.slug, 100, p.headshotVersion, p.headshot)} alt="" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 12%' }} /> : initials(p.name || '?')}
    </span>
  )
}

// One role's lane: a row for each of the five who plays it, its glyph at the head, so three
// spot-ups are three rows under one name, each row the combo's minutes shared out.
function Lane({ lane, who, onPick }) {
  return (
    <div className="rc-lane">
      <span className="rc-role" title={`${lane.n} × ${lane.role}`}>{roleName(lane.role)}</span>
      <div className="rc-spots" data-many={lane.n > 1 || undefined}>
        {spotsOf(lane).map((parts, i) => (
          <div key={i} className="rc-spot">
            <span className="rc-glyph"><RoleGlyph role={lane.role} size={20} /></span>
            {parts.map(({ p, minutes, rest }) => (
              <button key={p.id} type="button" className="rc-player" aria-pressed={who === p.id} onClick={() => onPick(p.id)}
                aria-label={`${p.name}: ${mins(p.with.minutes)} minutes, net ${net(p.with.net)}`} aria-hidden={rest || undefined} tabIndex={rest ? -1 : undefined}
                title={`${p.name} · ${mins(p.with.minutes)} min · net ${net(p.with.net)}${p.with.minutes < TINT_MIN ? ' (too few minutes to color)' : ''}`}
                style={{ flex: `${minutes} 1 0`, background: tint(p.with), boxShadow: who === p.id ? `inset 0 0 0 1.5px ${INK}` : 'none' }}>
                <span className="rc-in">
                  <Face p={p} />
                  {!rest && <span className="rc-name">
                    <b>{surname(p.name)}</b>
                    <span>{mins(p.with.minutes)} min · {net(p.with.net)}</span>
                  </span>}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

const FIVES = 6
function Detail({ view, views, combo }) {
  const [who, setWho] = useState(null)
  const lanes = useMemo(() => lanesOf(view, combo.key, who), [view, combo, who])
  const league = useMemo(() => comboLeague(views, 5, combo.key), [views, combo])
  const lift = useMemo(() => liftOf(view, combo.key), [view, combo])
  const fives = useMemo(() => view.fives.filter(l => l.combo === combo.key && (!who || l.ids.includes(who))).sort((a, b) => b.seconds - a.seconds), [view, combo, who])
  const player = who && lanes.flatMap(l => l.players).find(p => p.id === who)
  const without = who && rate(view.fives.filter(l => l.combo === combo.key && !l.ids.includes(who)))
  const pick = id => setWho(w => (w === id ? null : id))
  const order = l => [...l.ids].map(id => view.people.get(id)).sort((a, b) => combo.ids.indexOf(a.main) - combo.ids.indexOf(b.main) || b.minutes - a.minutes)
  return (
    <div className="rc-detail">
      <div style={{ ...label, display: 'flex', flexWrap: 'wrap', gap: '4px 16px', minHeight: 14, letterSpacing: '.06em' }}>
        {player
          ? <>
            <span style={{ color: INK, fontWeight: 700 }}>{player.name}</span>
            <span>With <b style={{ color: tone(player.with.net) }}>{net(player.with.net)}</b> in {mins(player.with.minutes)} min</span>
            <span>{without.minutes ? <>Without <b style={{ color: tone(without.net) }}>{net(without.net)}</b> in {mins(without.minutes)} min</> : 'In every lineup of this combo'}</span>
          </>
          : <>
            <span title="The same mix of roles on every team that season, this one included">League {net(league.net)} · {league.teams} {league.teams === 1 ? 'team' : 'teams'} · {mins(league.minutes)} min</span>
            {lift !== null && <span title="The five players’ LIFT added up, averaged over this combo’s minutes: a rough guide to how much of its net is talent rather than the mix">Players’ LIFT {signed(lift)}</span>}
          </>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {lanes.map(l => <Lane key={l.role} lane={l} who={who} onPick={pick} />)}
      </div>
      <span style={{ ...label, fontSize: 8.5, letterSpacing: '.04em', textTransform: 'none' }}>Width is minutes, color is the team’s net with him. {who ? 'Only his lineups are shown; pick him again for all.' : 'Pick a player to see who he played with.'}</span>
      <div>
        <div className="rc-head"><span style={{ ...label, color: INK }}>Lineups</span><span style={{ ...label, fontSize: 8.5, letterSpacing: '.04em', textTransform: 'none' }}>{fives.length > FIVES ? `Most used ${FIVES} of ${fives.length}` : fives.length}</span></div>
        {fives.slice(0, FIVES).map(l => {
          const r = rate([l])
          return (
            <div key={l.ids.join()} className="rc-five">
              <span style={{ display: 'inline-flex' }}>{order(l).map((p, i) => <span key={p.id} title={p.name} style={{ marginLeft: i ? -4 : 0, display: 'inline-flex' }}><Face p={p} size={20} /></span>)}</span>
              <span className="rc-names">{order(l).map(p => surname(p.name)).join(' · ')}</span>
              <span>{mins(r.minutes)} min</span>
              <span style={{ color: r.minutes < TINT_MIN ? DIM : tone(r.net) }}>{net(r.net)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// `view`: the team's (lib/roleCombos.js roleView); `views`: every team's; `k`: the size.
export default function RoleCombos({ view, views, name, k, onClose }) {
  const combos = useMemo(() => (view ? view.units[k].map(u => ({ ...u, s: statsOf(u, view.fields) })).filter(u => u.s.net !== null).sort((a, b) => b.seconds - a.seconds) : []), [view, k])
  // The most-used five-man combo comes open.
  const [open, setOpen] = useState(undefined)
  const [all, setAll] = useState(false)
  const at = open === undefined ? (combos[0] || {}).key : open
  useEffect(() => {
    const escape = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [onClose])
  return (
    <div className="lb-enter rc" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${RULE}`, background: '#262422', fontFamily: MONO }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderBottom: `1px solid ${RULE}` }}>
        {view && <img src={asset(`logos/color/sm/${view.team}.webp`)} alt="" width={20} height={20} style={{ flex: 'none' }} />}
        <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 800, textTransform: 'uppercase', color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
        {view && k === 5 && <span title="The rest has a player with no offensive role yet, so it’s in no five-man combo" style={{ ...label, fontSize: 8.5, whiteSpace: 'nowrap' }}>Covers {Math.round(100 * view.covered)}% of minutes</span>}
        <button type="button" aria-label="Close role combos" onClick={onClose} className="uv-key rc-close">×</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin', scrollbarColor: `${EDGE} transparent` }}>
        <div className="rc-row rc-top"><span className="rc-combo">{k === 5 && <span style={{ width: 12, flex: 'none' }} />}<RoleMakeupHead /></span><span>Min</span><span>Net</span><span>ORTG</span><span>DRTG</span></div>
        {(all ? combos : combos.slice(0, 12)).map(u => {
          const on = k === 5 && at === u.key
          const row = (
            <>
              <span className="rc-combo">{k === 5 && <span aria-hidden="true" style={{ width: 12, flex: 'none', color: on ? INK : DIM }}>{on ? '▾' : '▸'}</span>}<RoleMakeup ids={u.ids} /></span>
              <span>{mins(u.s.minutes)}</span>
              <span style={{ color: u.s.minutes < TINT_MIN ? DIM : tone(u.s.net), fontWeight: 700 }}>{signed(u.s.net)}</span>
              <span>{u.s.ortg.toFixed(1)}</span>
              <span>{u.s.drtg.toFixed(1)}</span>
            </>
          )
          return (
            <div key={u.key} style={{ borderBottom: `1px solid ${RULE}` }}>
              {k === 5
                ? <button type="button" className="rc-row rc-open" aria-expanded={on} aria-label={`${comboName(u.ids)}, ${mins(u.s.minutes)} minutes, net ${signed(u.s.net)}`} onClick={() => setOpen(on ? null : u.key)}>{row}</button>
                : <div className="rc-row">{row}</div>}
              {on && <Detail view={view} views={views} combo={u} />}
            </div>
          )
        })}
        {combos.length > 12 && <button type="button" className="uv-key rc-more" style={{ margin: '10px 12px' }} onClick={() => setAll(a => !a)}>{all ? 'Fewer' : `All ${combos.length} combos`}</button>}
        {k !== 5 && combos.length > 0 && <div style={{ ...label, padding: 12, letterSpacing: '.04em', textTransform: 'none' }}>Switch to 5-man to open a combo and see its players.</div>}
        {!combos.length && <div style={{ ...label, padding: 30, textAlign: 'center' }}>{view ? 'No role combos yet' : 'Loading'}</div>}
      </div>
    </div>
  )
}
