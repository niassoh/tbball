import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMatch, useNavigate, useSearchParams } from 'react-router-dom'
import { fetchTeamboard, fetchTeamboardSeasons } from './api.js'
import { MONO, fmt, heat, ord, thousands } from './lib/format.js'
import { ranked } from './lib/leaderboard.js'
import { behind, peakRows, seasonsBefore } from './lib/board.js'
import { seasonsBetween, seasonsBrief, shortSeason } from './lib/seasons.js'
import { asset } from './lib/static.js'
import { boardOver, placeOf, teamChange, tiedOf, trophiesOf } from './lib/teamboard.js'
import { UNIT_GROUPS, minutesCut } from './lib/unitsView.js'
import { ERAS, readEach, readShare, readSpan, spanParam } from './lib/view.js'
import Games from './components/Games.jsx'
import ModeSwitch from './components/ModeSwitch.jsx'
import SeasonPicker from './components/SeasonPicker.jsx'
import { Each, Eras } from './components/SpanControls.jsx'
import TeamScatter from './components/TeamScatter.jsx'
import BrandMark from './components/BrandMark.jsx'
import DeltaToggle from './components/DeltaToggle.jsx'
import SeasonToggle from './components/SeasonToggle.jsx'
import SiteNav from './components/SiteNav.jsx'
import TeamCard from './components/TeamCard.jsx'
import Popover from './components/Popover.jsx'
import UnitsBoard from './components/UnitsBoard.jsx'
import { useDeltaCells } from './useDeltaCells.js'
import { useDragScroll } from './useDragScroll.js'
import { useLeagueUnits } from './useLeagueUnits.js'
import { useNewNav } from './useNewNav.js'
import { useSeasonType } from './useSeasonType.js'
import { useViewUrl } from './useViewUrl.js'

// The Team board: each team's season from the team sheet (thinking-bball
// lib/teamboard.js), 1996-97 on (the Units page 2013-14 on, the seasons with units), the
// latest to begin with; the Leaderboard's season picker
// for the rest: a season, a span (a row per team-season, or one per team combined), or
// every team's runs of 3, 5 or 7 seasons (lib/teamboard.js boardOver). One screen like the
// Leaderboard (index.css .lb): ORTG against DRTG on
// the left, each team its logo, and a table on the right of the picked group's stats (the
// sheet's own categories: Overview, Offense, Defense, Off Playtype, Def Playtype, Home-Away,
// v Good/Bad, O after D, D after O, Poss Game, Health, Last Month), a head sorting by its stat, best first, again for worst, each cell
// shaded by its percentile among the 30 (blue above the middle, orange below, a style stat
// in grey), RAW its value or RANK its place among the 30, the league's average along the foot. The team under the pointer in either is lit
// in the other. A row or a logo opens the team's card in the chart's place (TeamCard).
// Δ VS PREV (the Leaderboard's switch) sets each season against the one before, or a
// combined span against as many seasons before it (lib/teamboard.js teamChange); none for
// runs or the first season. In playoffs mode (REG SEASON | PLAYOFFS, as the Leaderboard's)
// the board is each postseason's sixteen teams, and its Δ their playoffs minus their regular
// season. The table drags sideways, its teams held. /teams?season=2018-19&team=PHI opens on that season with
// that team's card open (a player page's team name links here). /units, its own page in
// the nav, is the teams' units (UnitsBoard: a table of the 30 by their units of one size
// beside the unit field) over the same seasons; a team there (or a card's ALL UNITS) opens
// its units (UnitsView) as a card over the field, ?team= in the address, so a player
// page's lineups can link to it.
const INK = '#ece8e3'
const DIM = '#a09a93'
const FAINT = '#7a746e'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const label = { fontFamily: MONO, fontSize: 9, letterSpacing: '.12em', color: DIM, textTransform: 'uppercase' }
// A style stat's shade: how far from the middle, in grey (LeaderTable's).
const plain = p => `rgba(201,195,188,${((Math.abs(p - 50) / 50) * 0.32).toFixed(2)})`
// A relative stat (net, rORTG and the like) reads with its sign.
const RELATIVE = /^Net|^r|^Adj r| Net$|^c[ODN]|^PS |SRS$/

function Groups({ groups, active, pick }) {
  return (
    <>
    <div className="tb-tabs" role="group" aria-label="Stat group" style={{ display: 'flex', border: `1px solid ${EDGE}`, overflowX: 'auto', minWidth: 0, scrollbarWidth: 'none' }}>
      {groups.map((g, i) => {
        const on = g.id === active
        return (
          <button key={g.id} type="button" className="lb-group" aria-pressed={on} onClick={() => pick(g.id)}
            style={{ flex: 'none', height: 28, padding: '0 11px', border: 0, borderLeft: i ? `1px solid ${EDGE}` : 0, background: on ? '#3a3734' : 'transparent', boxShadow: on ? 'inset 0 -2px 0 var(--accent)' : 'none', color: on ? INK : '#c9c3bc', fontFamily: MONO, fontSize: 10, fontWeight: on ? 700 : 500, letterSpacing: '.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' }}>
            {g.name}
          </button>
        )
      })}
    </div>
    <span className="tb-cat">
      <Popover name={`Category: ${groups.find(g => g.id === active).name}`} minWidth={280} trigger={groups.find(g => g.id === active).name}>
        {close => (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, background: EDGE, border: `1px solid ${EDGE}` }}>
            {groups.map((g, i) => (
              <button key={g.id} type="button" className="lb-group" aria-pressed={g.id === active} onClick={() => { pick(g.id); close() }}
                style={{ gridColumn: i === groups.length - 1 && groups.length % 2 ? 'span 2' : 'auto', height: 34, border: 0, background: g.id === active ? '#3a3734' : '#1f1d1c', color: g.id === active ? INK : DIM, fontFamily: MONO, fontSize: 10, fontWeight: g.id === active ? 700 : 400, textAlign: 'left', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' }}>{g.name}</button>
            ))}
          </div>
        )}
      </Popover>
    </span>
    </>
  )
}

// The groups as the redesigned controls' tabs (useNewNav; index.css .lbn), as the Leaderboard's.
function Tabs({ groups, active, pick }) {
  return (
    <nav aria-label="Stat categories" className="lb-cats">
      <span className="lb-family">
        {groups.map(g => <button key={g.id} type="button" className="lb-group lb-cat" aria-pressed={g.id === active} onClick={() => pick(g.id)}>{g.name}</button>)}
      </span>
    </nav>
  )
}
const GAMES = [['regular', 'Reg season'], ['playoffs', 'Playoffs']]

const td = { height: 30, padding: '0 8px', borderBottom: `1px solid ${RULE}`, textAlign: 'right', whiteSpace: 'nowrap' }

// The rank's column, as wide as the held team column sits from the left (index.css .tb-hold).
const RANK = { width: 30, minWidth: 30, maxWidth: 30, boxSizing: 'border-box', textAlign: 'center', padding: 0 }

// The team's and record's columns, the same in every group.
const TEAM = { width: 172, minWidth: 172, maxWidth: 172, boxSizing: 'border-box' }
const WL = { width: 58, minWidth: 58, maxWidth: 58, boxSizing: 'border-box' }
// Wins and losses read together, in the W–L column.
const RECORD = ['Wins', 'Losses', 'Wins last month', 'Losses last month']
// The record beside a group's stats: Last Month's is that month's own.
const recordOf = id => (id === 'last-month' ? RECORD.slice(2) : RECORD.slice(0, 2))
const UNIT_SIZES = [2, 3, 4, 5]
// UNITS' minutes qualifier, as the Leaderboard's MIN: all the league's units in the pool
// (lib/unitsView.js minutesCut), or the top half, quarter or tenth of them by minutes
// (a tenth, so a season's strictest asks well past the league floor). `cut`: what the pick asks, in minutes.
const TOPS = [[1, 'All'], [0.5, 'Top 50%'], [0.25, 'Top 25%'], [0.1, 'Top 10%']]
const UNIT_TOP = 0.5
// What the board's first sorted by: the sheet's best read of how good a team is.
const BEST = 'Adjusted Win Pace'
function UnitMinutes({ top, set, cut, bare }) {
  return (
    <Popover name={`Unit minutes: ${top === 1 ? 'all' : `top ${top * 100}%`}`} minWidth={240} width={bare ? undefined : 94} trigger={bare ? (top === 1 ? 'All minutes' : cut ? `${thousands(Math.round(cut))}+ minutes` : `Top ${top * 100}% by minutes`) : <><span style={{ ...label, fontWeight: 400 }}>Min</span>{top === 1 ? 'All' : `${top * 100}%`}</>}>
      {close => (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', border: `1px solid ${EDGE}` }}>
            {TOPS.map(([t, name], i) => (
              <button key={t} type="button" className="lb-group" onClick={() => { set(t); close() }}
                style={{ height: 28, border: 0, borderLeft: i ? `1px solid ${EDGE}` : 0, background: t === top ? '#3a3734' : 'transparent', color: t === top ? INK : DIM, fontFamily: MONO, fontSize: 9.5, fontWeight: t === top ? 700 : 400, letterSpacing: '.06em', textTransform: 'uppercase', cursor: 'pointer', whiteSpace: 'nowrap', padding: '0 8px' }}>{name}</button>
            ))}
          </div>
          <span style={{ ...label, color: '#b8b2ab' }}>The top share of the league’s units by minutes together{cut ? `: ${Math.round(cut).toLocaleString()}+ min` : ''}</span>
        </>
      )}
    </Popover>
  )
}

// The unit size, a dropdown in RAW | RANK's place.
// A phone's controls are one line, so the page's own name says they're units.
const PHONE = window.matchMedia('(max-width: 600px)').matches
function SizeSelect({ k, set }) {
  return (
    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', height: 30, border: `1px solid ${EDGE}` }}>
      <select aria-label="Unit size" value={k} onChange={e => set(Number(e.target.value))} className="lb-select"
        style={{ appearance: 'none', height: '100%', padding: '0 28px 0 12px', border: 0, background: 'transparent', color: INK, fontFamily: MONO, fontSize: 10, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', cursor: 'pointer' }}>
        {UNIT_SIZES.map(n => <option key={n} value={n} style={{ background: '#262422' }}>{n}-man{PHONE ? '' : ' units'}</option>)}
      </select>
      <span aria-hidden="true" style={{ position: 'absolute', right: 10, color: DIM, fontSize: 9, pointerEvents: 'none' }}>▾</span>
    </label>
  )
}
// RAW | RANK: a cell's value, or its place among the 30 ("1st", "4th", a shared one "T-6th").
const MODES = [['raw', 'Raw'], ['rank', 'Rank']]
// The play types' columns by play: [name, [[stat, its own part]]], "Def Iso-Post Share" and
// "Def Iso-Post PPC" as Iso-Post's Share and PPC (the tab says whose).
const PLAY_H = 23
const playsOf = stats => {
  const plays = new Map()
  for (const l of stats) {
    const [, name, part] = /^(?:Def )?(.+) (\S+)$/.exec(l) || [null, l, l]
    plays.set(name, [...(plays.get(name) || []), [l, part]])
  }
  return [...plays]
}

// A row of the table; memoized, so a hover redraws only the rows it lights and unlights
// (hundreds over a span or runs).
const Row = memo(function Row({ t, doc, gid, shown, sortLabel, rankView, on, rank, setHot, onPick }) {
  const at = l => doc.labels.indexOf(l)
  const [wins, losses] = recordOf(gid).map(at)
  const stat = l => ({ ...doc.stats[l], relative: !!doc.stats[l].relative || RELATIVE.test(l) })
  return (
    <tr key={t.id} data-id={t.id} className="lb-row" aria-selected={on} onMouseEnter={() => setHot(t.id)} onMouseLeave={() => setHot(null)} onClick={() => onPick(t.id)} style={{ cursor: 'pointer' }}>
      <td className="tb-hold lb-num" style={{ ...td, ...RANK, zIndex: 1, color: DIM, fontSize: 11 }}>{rank}</td>
      <td className="tb-hold" style={{ ...td, zIndex: 1, textAlign: 'left', borderRight: `1px solid ${RULE}` }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <img src={asset(`logos/color/sm/${t.team}.webp`)} alt="" width={20} height={20} style={{ flex: 'none' }} />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', color: INK, lineHeight: doc.dated ? '13px' : undefined }}>{t.name}</span>
            {doc.dated && <span style={{ ...label, fontSize: 8.5, letterSpacing: '.08em', lineHeight: '10px' }}>{t.span}</span>}
          </span>
        </span>
      </td>
      <td style={{ ...td, color: '#d9d3cc' }}>{wins >= 0 && t.v[wins] !== null ? `${t.v[wins]}–${t.v[losses]}` : '—'}</td>
      {shown.map(l => {
        const v = t.v[at(l)]
        const p = t.p[at(l)]
        const shade = v === null || p === null ? undefined : doc.stats[l].neutral ? plain(p) : heat(p)
        return (
          <td key={l} data-cell={l} style={{ ...td, background: shade, color: v === null ? FAINT : INK, fontWeight: sortLabel === l ? 600 : 400 }}>
            {v === null ? '—' : rankView ? `${tiedOf(doc, t, l) ? 'T-' : ''}${ord(placeOf(doc, t, l))}` : fmt(stat(l), v)}
          </td>
        )
      })}
    </tr>
  )
})

function Table({ doc, group, sort, onSort, rankView, hot, setHot, picked, onPick }) {
  const shown = useMemo(() => group.stats.filter(l => !RECORD.includes(l)), [group])
  const stat = l => ({ ...doc.stats[l], relative: !!doc.stats[l].relative || RELATIVE.test(l) })
  const rows = useMemo(() => ranked(doc, doc.teams, sort.label, sort.reverse), [doc, sort])
  const rank = useMemo(() => new Map(ranked(doc, doc.teams, sort.label).map((t, i) => [t.id, i + 1])), [doc, sort.label])
  const head = { position: 'sticky', top: 0, zIndex: 2, height: 46, boxSizing: 'border-box', padding: '15px 8px 6px', borderBottom: `1px solid ${RULE}`, background: '#262422', textAlign: 'right', verticalAlign: 'bottom' }
  const foot = { ...td, position: 'sticky', bottom: 0, zIndex: 2, background: '#2c2a28', borderTop: `1px solid ${EDGE}`, borderBottom: 0 }
  // The play types' tabs: each play once, bracketed over its columns.
  const plays = /playtype$/.test(group.id) && playsOf(shown)
  const over = plays ? { rowSpan: 2 } : {}
  const statHead = (l, short) => {
    const on = sort.label === l
    return (
      <th key={l} style={{ ...head, ...(short && { top: PLAY_H, height: 46 - PLAY_H, padding: '3px 8px 6px' }), minWidth: 72, boxShadow: on ? `inset 0 -2px 0 ${INK}` : 'none' }} aria-sort={on ? (sort.reverse ? 'ascending' : 'descending') : 'none'}>
        <button type="button" className="lb-head-cell" onClick={() => onSort(l)} aria-label={short && l} title={[doc.stats[l].desc, on ? 'Sorted best first; click for worst first' : 'Sort by this stat, best first'].filter(Boolean).join(' · ')}
          style={{ ...label, display: 'inline-flex', alignItems: 'flex-end', gap: 3, maxWidth: 96, padding: 0, border: 0, background: 'transparent', color: on ? INK : DIM, textAlign: 'right', lineHeight: 1.25, whiteSpace: 'normal', cursor: 'pointer' }}>
          {short || l.replace(/ last month$/, '')}<span aria-hidden="true" style={{ width: 7, flex: 'none', color: INK }}>{on ? (sort.reverse ? '↑' : '↓') : ''}</span>
        </button>
      </th>
    )
  }
  const body = useDeltaCells((id, l) => {
    const t = rows.find(x => x.id === id)
    return t ? behind(RELATIVE.test(l) && doc.change ? { ...doc, stats: { [l]: { ...doc.stats[l], signed: true } } } : doc, t, l) : null
  })
  return (
    <table className="lb-table" style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', fontFamily: MONO, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
      <thead>
        <tr>
          <th {...over} className="tb-hold lb-num" style={{ ...head, ...RANK, zIndex: 3, padding: '15px 0 6px' }}><span style={label}>#</span></th>
          <th {...over} className="tb-hold" style={{ ...head, ...TEAM, zIndex: 3, textAlign: 'left', borderRight: `1px solid ${RULE}` }}><span style={label}>Team</span></th>
          <th {...over} style={{ ...head, ...WL }}><span style={label}>W–L</span></th>
          {plays ? plays.map(([name, stats]) => (
            <th key={name} scope="colgroup" colSpan={stats.length} style={{ ...head, height: PLAY_H, padding: '6px 6px 0', borderBottom: 0, textAlign: 'center' }}>
              <span style={{ ...label, display: 'block', color: '#c9c3bc', whiteSpace: 'nowrap', lineHeight: '13px' }}>{name}</span>
              <span aria-hidden="true" style={{ display: 'block', height: 3, border: `1px solid ${EDGE}`, borderBottom: 0 }} />
            </th>
          )) : shown.map(l => statHead(l))}
        </tr>
        {plays && <tr>{plays.flatMap(([, stats]) => stats.map(([l, short]) => statHead(l, short)))}</tr>}
      </thead>
      <tbody ref={body}>
        {rows.map(t => (
          <Row key={t.id} t={t} doc={doc} gid={group.id} shown={shown} sortLabel={sort.label} rankView={rankView} on={t.id === hot || t.id === picked} rank={rank.get(t.id)} setHot={setHot} onPick={onPick} />
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td className="tb-hold lb-num" style={{ ...foot, zIndex: 3 }} />
          <td className="tb-hold" style={{ ...foot, zIndex: 3, textAlign: 'left', borderRight: `1px solid ${RULE}` }}><span style={{ ...label, color: INK }}>League average</span></td>
          <td style={foot} />
          {shown.map(l => (
            <td key={l} style={{ ...foot, color: DIM }}>{doc.league[l] === null || doc.league[l] === undefined || rankView ? '—' : fmt(stat(l), doc.league[l])}</td>
          ))}
        </tr>
      </tfoot>
    </table>
  )
}

export default function TeamBoard() {
  const [params, setParams] = useSearchParams()
  const [opening] = useState(() => readSpan(params.get('season')))
  const [made, setDoc] = useState(null)
  const [group, setGroup] = useState(params.get('group') || 'overview')
  const [sort, setSort] = useState({ label: params.get('sort') || BEST, reverse: params.has('reverse') }) // a past season, without one: its first stat (`by`)
  const [mode, setMode] = useState(params.get('cells') === 'rank' ? 'rank' : 'raw')
  const [hot, setHot] = useState(null)
  const [picked, setPicked] = useState(() => params.get('team'))
  const close = useCallback(() => setPicked(null), [])
  // The Units page (the same board: going between the two keeps its seasons and an open
  // card), its unit size, and the team whose units are open in it, if any.
  const unitsMode = !!useMatch('/units')
  const { playoffs: inPlayoffs, setPlayoffs } = useSeasonType()
  const playoffs = inPlayoffs && !unitsMode
  const newNav = useNewNav()
  const navigate = useNavigate()
  const [unitK, setUnitK] = useState(() => UNIT_SIZES.find(k => String(k) === params.get('size')) || 3)
  const [unitGroup, setUnitGroup] = useState(() => (UNIT_GROUPS.find(x => x.id === params.get('group')) || UNIT_GROUPS[0]).id)
  const [unitTop, setUnitTop] = useState(() => readShare(params.get('minutes'), TOPS.map(([s]) => s)) || UNIT_TOP)
  const unitsOf = unitsMode ? params.get('team') : null
  const setUnitsOf = useCallback(team => setParams(p => {
    const next = new URLSearchParams(p)
    if (team) next.set('team', team)
    else next.delete('team')
    return next
  }, { replace: true }), [setParams])
  const closeUnits = useCallback(() => setUnitsOf(null), [setUnitsOf])
  const openUnits = useCallback(team => navigate(`/units?team=${team}`), [navigate])
  // A row opens its card, or closes it when it's the one open.
  // The board's seasons, its playoffs' (`playoffs`) and those with units (`units`), the Units page's.
  const [index, setIndex] = useState(null)
  const seasons = !index ? null : unitsMode && index.units ? index.units : playoffs ? index.playoffs : index.seasons
  // The span on show; over many seasons a row per team-season (`each`) or one per team;
  // runs' length (3, 5 or 7), or null for the span.
  const [span, setSpan] = useState(null)
  const [each, setEach] = useState(() => readEach(params.get('rows')))
  const [era, setEra] = useState(() => ERAS.find(n => String(n) === params.get('runs')) || null)
  const toggle = useCallback(k => setPicked(p => (p === k || (each === 'peak' && !era && p && p.split('|')[0] === k.split('|')[0]) ? null : k)), [each, era])
  const [delta, setDelta] = useState(params.has('change'))
  // Season documents fetched so far, by season, a postseason's under po|season (false: none for it).
  const [docs, setDocs] = useState({})
  const keyOf = s => (playoffs ? `po|${s}` : s)
  useEffect(() => {
    Promise.all([fetchTeamboardSeasons(), fetchTeamboardSeasons(true)]).then(([d, po]) => {
      setIndex({ ...d, playoffs: po.seasons })
      const last = d.seasons[d.seasons.length - 1]
      setSpan(opening && d.seasons.includes(opening.from) && d.seasons.includes(opening.to) ? opening : { from: last, to: last })
    }, () => setDoc(false))
  }, [opening])
  // Onto the Units page or the playoffs, a span past either end of their seasons is held to them.
  const held = s => (s < seasons[0] ? seasons[0] : s > seasons[seasons.length - 1] ? seasons[seasons.length - 1] : s)
  if (seasons && span && (held(span.from) !== span.from || held(span.to) !== span.to)) setSpan({ from: held(span.from), to: held(span.to) })
  const wanted = !seasons || !span ? [] : era ? seasons : seasonsBetween(span.from, span.to).filter(s => seasons.includes(s))
  // Δ's seasons before: the one before each season, or as many as a combined span has
  // (`need`), none while the board doesn't have them all. The playoffs' sets each postseason
  // against its own regular season.
  const apart = each || wanted.length === 1
  const need = apart ? 1 : wanted.length
  const prior = !wanted.length || era || playoffs ? [] : seasonsBefore(seasons, wanted[0], need)
  const changing = delta && (playoffs ? !era : prior.length > 0)
  const needed = [...(changing ? (playoffs ? wanted : prior) : []), ...wanted.map(keyOf)]
  const wantedKey = needed.join()
  useEffect(() => {
    const missing = needed.filter(s => !(s in docs))
    if (!missing.length) return
    let live = true
    Promise.all(missing.map(s => fetchTeamboard(s.replace('po|', ''), s.startsWith('po|')).then(d => [s, d || false], () => [s, false])))
      .then(got => live && setDocs(d => ({ ...d, ...Object.fromEntries(got) })))
    return () => { live = false }
  }, [wantedKey, docs]) // eslint-disable-line react-hooks/exhaustive-deps -- needed is wantedKey's
  // The board once every season it needs is in; the last one stays on show till then.
  useEffect(() => {
    if (!needed.length || needed.some(s => !(s in docs))) return
    const got = wanted.map(s => docs[keyOf(s)]).filter(Boolean)
    if (!changing) return setDoc(got.length ? { ...boardOver(got, { each: each && got.length > 1, run: era }), postseason: playoffs } : false)
    let board
    if (apart) {
      const before = playoffs ? wanted : [prior[0], ...wanted]
      const changes = wanted.map((s, i) => docs[keyOf(s)] && docs[before[i]] && teamChange(docs[keyOf(s)], docs[before[i]])).filter(Boolean)
      board = changes.length && boardOver(changes, { each: changes.length > 1 })
    } else {
      // A team's playoffs over a span against the regular seasons it made them in.
      const was = playoffs ? got.map(d => ({ ...docs[d.season], teams: docs[d.season].teams.filter(t => d.teams.some(x => x.team === t.team)) })) : prior.map(s => docs[s]).filter(Boolean)
      board = got.length && was.length && teamChange(boardOver(got), boardOver(was))
    }
    setDoc(board ? { ...board, change: true, postseason: playoffs } : false)
  }, [wantedKey, docs, each, era, changing, playoffs]) // eslint-disable-line react-hooks/exhaustive-deps -- needed is wantedKey's
  const g = made ? made.groups.find(x => x.id === group) || made.groups[0] : null
  // A group the view lacks (Last month over many seasons) falls back to the first; so does
  // its sort.
  const by = g && g.stats.includes(sort.label) ? sort : g && { label: g.stats.find(l => !RECORD.includes(l)), reverse: false }
  // PEAK: each team at its best season in the sorted stat, the open card following it there.
  const peak = wanted.length > 1 && !era && each === 'peak'
  const peakBy = peak && by ? by.label : null
  const doc = useMemo(() => (!made || !made.dated || !peakBy ? made : { ...made, teams: peakRows(ranked(made, made.teams, peakBy), t => t.team) }), [made, peakBy])
  const row = doc && picked && (doc.teams.find(t => t.id === picked) || (peak && doc.teams.find(t => t.team === picked.split('|')[0])))
  // What the open card's row is set against: the season before its own, the span before, or
  // (the playoffs) its regular season.
  const against = !row || !doc.change ? null : doc.postseason ? 'reg' : !prior.length ? null : apart ? Array(2).fill(seasonsBefore(seasons, row.season || doc.season, 1)[0]) : [prior[0], prior[prior.length - 1]]
  // The open card's seasons, for its trophies: a run's own, a combined span's all, else its season.
  const covered = !row ? [] : era ? seasonsBetween(...row.id.split('|')[1].split('..')) : doc.many && !each ? wanted : [row.season || doc.season]
  const trophies = row ? trophiesOf(Object.fromEntries(covered.map(s => [s, docs[keyOf(s)]])), covered, row.team) : []
  // The units' seasons: the open card's, else the picked span (units have no runs: a run
  // is a team's own seasons).
  const unitSeasons = row ? covered : wanted
  const boardTeams = doc ? [...new Map(doc.teams.map(t => [t.team, { team: t.team, name: t.name }])).values()].sort((a, b) => a.name.localeCompare(b.name)) : []
  // Every team's units over them, fetched only in UNITS, and the minutes MIN asks.
  const { views: unitViews, loading: unitsLoading } = useLeagueUnits(unitsMode ? unitSeasons : [], boardTeams.map(t => t.team))
  const unitCut = useMemo(() => minutesCut([...unitViews.values()], unitK, unitTop), [unitViews, unitK, unitTop])
  // Dragged sideways like the Leaderboard's.
  const wrap = useRef(null)
  useDragScroll(wrap, !!doc && !unitsMode)
  // The view, in the address (lib/view.js), what's the board's own left out: the seasons, or
  // runs; the rows, group, sort and cells, and the open card (`team`); on the Units page, the
  // units' own picks, its card there already (setUnitsOf).
  const latest = seasons && seasons[seasons.length - 1]
  const seasonParam = span && (span.from !== latest || span.to !== latest) && spanParam(span)
  const plainSort = g && (g.stats.includes(BEST) ? BEST : g.stats.find(l => !RECORD.includes(l)))
  useViewUrl(unitsMode
    ? { season: seasonParam, group: unitGroup !== UNIT_GROUPS[0].id && unitGroup, size: unitK !== 3 && String(unitK), minutes: unitTop !== UNIT_TOP && String(unitTop * 100) }
    : { season: !era && seasonParam, runs: era && String(era), rows: wanted.length > 1 && !era && (each === 'peak' ? 'peak' : each && 'single'), change: changing && '1', group: g && g !== made.groups[0] && g.id,
        sort: by && (by.reverse || by.label !== plainSort) && by.label, reverse: by && by.reverse && '1', cells: mode !== 'raw' && mode, team: row && row.id }, !!doc && !!span)
  const choose = id => {
    const next = doc.groups.find(x => x.id === id)
    setGroup(id)
    if (!next.stats.includes(sort.label)) setSort({ label: next.stats.find(l => !RECORD.includes(l)), reverse: false })
  }
  const seasonsBox = seasons && span
    ? (
      <SeasonPicker seasons={seasons} from={span.from} to={span.to} n={wanted.length} width="auto"
        pick={(from, to) => { setSpan({ from, to }); setEra(null); setEach(false) }}
        brief={newNav ? (era && !unitsMode ? `${era}Y runs` : seasonsBrief(span.from, span.to)) : null}
        readout={unitsMode ? null : era ? `${era}-yr runs` : peak ? `Peak ${shortSeason(span.from)}–${shortSeason(span.to)}` : null}
        aside={wanted.length > 1 && !era && !unitsMode ? <Each each={each} set={setEach} tips={['A row for each team-season', 'Each team’s best season in the stat the table is sorted by', 'One row for each team over the span']} /> : null}
        extra={unitsMode ? null : <Eras era={era} set={setEra} who="team" playoffs={playoffs} />} />
    )
    : <span className="lb-skel" style={{ width: 184, height: 30 }} />
  const deltaToggle = <DeltaToggle on={changing} set={setDelta} disabled={playoffs ? !!era : !prior.length} playoffs={playoffs} who="team"
    n={need} lacking={!playoffs && wanted.length > 0 && !era && !prior.length ? { first: wanted[0], earliest: seasons[0] } : null} />
  return (
    <main className={`lb${newNav ? ' lbn' : ''}`} style={{ maxWidth: 1600, margin: '0 auto', padding: '0 32px' }}>
      {newNav ? <>
        <header className="head-row lbn-head" style={{ borderBottom: `1px solid ${RULE}` }}>
          <BrandMark />
          <SiteNav at={unitsMode ? 'units' : 'teams'} />
        </header>
        <div className="lbn-bar">
          <div className="lbn-scope" role="group" aria-label="What’s on the board">
            <span className={`lbn-pick${era && !unitsMode ? ' lbn-runs' : peak && !unitsMode ? ' lbn-peak' : wanted.length > 1 ? ' lbn-span' : ''}`} style={{ width: 77 }}>{seasonsBox}</span>
            {unitsMode ? <>
              <span className={`lbn-pick${unitTop === 1 ? ' lbn-all' : ''}`} style={{ width: 118 }}><UnitMinutes bare top={unitTop} set={setUnitTop} cut={unitCut} /></span>
              <span className="lbn-pick"><SizeSelect k={unitK} set={setUnitK} /></span>
            </> : (
              <span className="lbn-pick"><Games options={GAMES} games={playoffs ? 'playoffs' : 'regular'} set={to => { if (playoffs !== (to === 'playoffs')) setPlayoffs(!playoffs) }} /></span>
            )}
          </div>
          {!unitsMode && (
            <span className="lbn-display">
              <ModeSwitch name="Cells read in" options={MODES} mode={mode} setMode={setMode} height={26} />
              {deltaToggle}
            </span>
          )}
          {doc && (unitsMode ? <Tabs groups={UNIT_GROUPS} active={unitGroup} pick={setUnitGroup} /> : <Tabs groups={doc.groups} active={g.id} pick={choose} />)}
        </div>
      </> : <>
      <header className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)', borderBottom: `1px solid ${RULE}` }}>
        <BrandMark />
        <SiteNav at={unitsMode ? 'units' : 'teams'} />
        {!unitsMode && (
          <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <SeasonToggle />
            {deltaToggle}
          </span>
        )}
      </header>
      <div className={`tb-controls${unitsMode ? ' tb-units' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0', flexWrap: 'wrap' }}>
        {seasonsBox}
        {doc && unitsMode
          ? <><Groups groups={UNIT_GROUPS} active={unitGroup} pick={setUnitGroup} /><UnitMinutes top={unitTop} set={setUnitTop} cut={unitCut} /></>
          : doc ? <Groups groups={doc.groups} active={g.id} pick={choose} /> : <span className="lb-skel" style={{ width: 560, height: 30 }} />}
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          {unitsMode ? <SizeSelect k={unitK} set={setUnitK} /> : <ModeSwitch name="Cells read in" options={MODES} mode={mode} setMode={setMode} />}
        </span>
      </div>
      </>}
      {doc === false && <div style={{ ...label, padding: 40, border: `1px dashed ${EDGE}`, textAlign: 'center' }}>Unavailable</div>}
      {doc && unitsMode && unitSeasons.length > 0 && <UnitsBoard teams={boardTeams} seasons={unitSeasons} views={unitViews} loading={unitsLoading} k={unitK} min={unitCut} group={unitGroup} card={unitsOf} onPick={setUnitsOf} onClose={closeUnits} />}
      {doc && !unitsMode && (
        <div className="lb-body tb-body lb-enter">
          <div className={`lb-side${row ? ' lb-carded' : ''}`}>
            {row
              ? <TeamCard key={`${picked}|${!!doc.change}`} doc={doc} team={row} season={row.season || doc.season} against={against} trophies={trophies} onClose={close} onUnits={() => openUnits(row.team)} />
              : <TeamScatter doc={doc} group={g.id} hot={hot} setHot={setHot} onPick={setPicked} />}
          </div>
          <div ref={wrap} className="lb-table-wrap" style={{ scrollSnapType: 'none' }}>
            <Table doc={doc} group={g} sort={by} onSort={l => setSort({ label: l, reverse: by.label === l && !by.reverse })} rankView={mode === 'rank'} hot={hot} setHot={setHot} picked={row ? row.id : picked} onPick={toggle} />
          </div>
        </div>
      )}
    </main>
  )
}
