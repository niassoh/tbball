import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { fetchLeaderboard, fetchLeaderboardRecent, fetchLeaderboardSeasons } from './api.js'
import { agesText, liveAges } from './lib/age.js'
import { bestEras, combined, combinedDelta, eachSeason, eras, peakRows, qualified, rowOn, seasonChange, seasonsBefore, singleYear, teamBoard, withPlayer, withWas } from './lib/board.js'
import { MONO, thousands } from './lib/format.js'
import { OWN, ranked, valueOf } from './lib/leaderboard.js'
import { ROLES, hasRole, shortRole } from './lib/role.js'
import RoleGlyph from './components/RoleGlyph.jsx'
import { seasonsBetween, seasonsBrief, shortSeason, spanYears } from './lib/seasons.js'
import { ERAS, agesParam, filtersParam, readAges, readEach, readFilters, readShare, readSpan, spanParam } from './lib/view.js'
import { useSeasonType } from './useSeasonType.js'
import { useViewUrl } from './useViewUrl.js'
import { useDragScroll } from './useDragScroll.js'
import { useNewNav } from './useNewNav.js'
import { TEAM_NAMES, teamColor } from './lib/teams.js'
import { asset } from './lib/static.js'
import LeaderScatter from './components/LeaderScatter.jsx'
import LeaderTable, { FilterMark } from './components/LeaderTable.jsx'
import ModeSwitch from './components/ModeSwitch.jsx'
import PlayerCard from './components/PlayerCard.jsx'
import Games from './components/Games.jsx'
import Popover from './components/Popover.jsx'
import SeasonPicker from './components/SeasonPicker.jsx'
import { Each, Eras } from './components/SpanControls.jsx'
import SeasonToggle from './components/SeasonToggle.jsx'
import BrandMark from './components/BrandMark.jsx'
import DeltaToggle from './components/DeltaToggle.jsx'
import SiteNav from './components/SiteNav.jsx'
import Tour, { TourButton } from './components/Tour.jsx'

// The Leaderboard: one season's players (regular season or playoffs, thinking-bball
// lib/profile.js leaderboard), a stat group's stats as a table (its tabs a row of their own
// over the board, Groups) and any two stats as a
// scatter beside it; a row or a dot opens the player's card in the scatter's place. One
// screen on a laptop (index.css .lb): the table scrolls in its box. Filters (a team, a
// name) narrow the table and fade the scatter's other dots. A small Δ toggle turns it to
// each player's playoffs minus regular season, or in the regular season to his season minus
// the one before; in the regular season a small calendar beside it switches to the latest
// season's last 30 days (its
// stats that can't be scoped to dates, and Footprint, greyed); RUNS (eras in the code)
// turns the regular season's board into every player's runs of 3, 5 or 7 seasons over all
// the years, each averaged; spans read by the years their seasons end ("2023–25"); RAW | PCTL, small in the table's top right corner, sets what the table's cells read in; the row under the pointer,
// as it moves or as the table scrolls beneath it, lights its player's dot. A board longer
// than any season's (eras, many seasons) comes in pages, the scatter drawing the page. A
// stat's head filters the board to its top 75, 50 or 25% by percentile; filters add up
// across stats and groups, each marked on its head and its group's tab. ROLE keeps one of
// Ben's offensive roles (lib/role.js), as TEAM keeps one team.
const INK = '#ece8e3'
const DIM = '#a09a93'
const FAINT = '#7a746e'
const RULE = '#3d3a37'
const EDGE = '#544f4b'
const label = { fontFamily: MONO, fontSize: 9, letterSpacing: '.12em', color: DIM, textTransform: 'uppercase' }
// Each group's scatter to begin with: two of its stats that say different things.
const AXES = {
  impact: ['Off LIFT', 'Def LIFT'],
  creation: ['Load', 'cTOV%'],
  offense: ['Pts / 75', 'rTS%'],
  rim: ['Rim FGA', 'Rim FG%'],
  shooting: ['C&S 3s/36', 'C&S 3%'],
  defense: ['Def FGA <6ft /36', 'Def FGA Diff%'],
  team: ['Team Off', 'Team Def'],
  transition: ['Trans pts/75', 'rTrans TS%'],
  'half-court': ['HC pts/75', 'rHC TS%'],
  'adv-shooting': ['eSQ', 'Shot making'],
  'man-defense': ['Opp Load', 'Adj Matchup Scoring'],
  'adj-factors': ['TS% Impact', 'Opp TS% Impact'],
  footprint: ['Rim scoring', 'Rim protection'],
  lonestar: ['Load Δ', 'Net Δ'],
  'lonestar-duo': ['Duo Load Δ', 'Duo Net Δ']
}
// A group's sort to begin with where it isn't its first stat: Impact's is overall LIFT.
const SORTS = { impact: 'LIFT' }
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
// What a row is.
const ROWS = [['players', 'Players'], ['teams', 'Teams']]
// A board longer than any one season's (eras, many seasons) comes in pages of PAGE rows.
const LONG = 600
const PAGE = 200
// What a greyed group or column says on hover in the last 30 days.
const NA = 'Unavailable for the last 30 days'

// The stat groups, a tab each, on a row of their own over the board: every one in view and a
// click away, in the backend's families (value; offense; defense; team), each family's tabs on
// a rail of its own (index.css .lb-cats), a gap apart from the left. Where the board has the
// room they run on one row; where it hasn't (`room`: the board's width,
// against the tabs' own, side by side) the row folds into one box, the
// category on show, that opens every one in its family: in the controls' row (`slot`), so
// a lone box doesn't take a row of its own. A group with a stat filtered
// (`filtered`: labels) carries the filter's mark beside its name; one with nothing to show
// (`na`: Footprint in the playoffs, Man Defense before 2013-14) is greyed and says why on hover.
// The picked tab with other views (`views`: [id, name, the tab's note while on], Lonestar's)
// opens a menu of them from itself, fixed to the page (folded, they're in the box's panel);
// `view` is the one on show.
const FAMILY_STARTS = new Set(['creation', 'defense', 'team'])
function Groups({ groups, active, pick, filtered, views = [], view, room, slot }) {
  const [menu, setMenu] = useState(null)
  useEffect(() => {
    if (!menu) return
    const close = e => { if (!(e.target instanceof Element && e.target.closest('[data-views]'))) setMenu(null) }
    const escape = e => { if (e.key === 'Escape') setMenu(null) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', close, true)
    }
  }, [menu])
  // The tabs' width, measured again as any changes (a tab lit bold, a filter's mark, a font
  // come in); they stay laid out, unseen, while folded, so the row knows when there's room.
  const nav = useRef(null)
  const [need, setNeed] = useState(0)
  useLayoutEffect(() => {
    const fams = [...nav.current.children]
    const measure = () => setNeed(fams.reduce((n, el) => n + el.offsetWidth, 0) + (fams.length - 1) * parseFloat(getComputedStyle(nav.current).columnGap))
    measure()
    const watch = new ResizeObserver(measure)
    fams.forEach(el => watch.observe(el))
    return () => watch.disconnect()
  }, [groups])
  const folded = room !== null && need > room
  const families = []
  for (const g of groups) {
    if (!families.length || FAMILY_STARTS.has(g.id)) families.push([g])
    else families[families.length - 1].push(g)
  }
  const sievedIn = g => g.stats.some(l => filtered.has(l))
  const mark = <span title="A stat here is filtered" style={{ color: 'var(--accent)', marginLeft: -1 }}><FilterMark size={8} /></span>
  const note = view !== active && views.length > 1 ? views.find(([id]) => id === view)[2] : null
  const on = groups.find(g => g.id === active)
  const cell = (lit, last, odd) => ({ gridColumn: last && odd ? 'span 2' : 'auto', height: 30, padding: '0 10px', display: 'flex', alignItems: 'center', gap: 7, border: 0, background: lit ? '#3a3734' : '#1f1d1c', color: lit ? INK : DIM, fontFamily: MONO, fontSize: 9.5, fontWeight: lit ? 700 : 400, letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' })
  const grid = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, background: EDGE, border: `1px solid ${EDGE}` }
  return (
    <>
      <nav ref={nav} aria-label="Stat categories" className={`lb-cats${folded ? ' lb-cats-folded' : ''}`} >
        {families.map(family => (
          <span key={family[0].id} className="lb-family">
            {family.map(g => {
              const lit = g.id === active
              const menued = lit && views.length > 1
              const click = e => {
                if (g.na) return
                if (!menued) return pick(g.id)
                const r = e.currentTarget.getBoundingClientRect()
                setMenu(m => (m ? null : { left: r.left, top: r.bottom + 6 }))
              }
              return (
                <button key={g.id} type="button" className="lb-group lb-cat" data-group={g.id} aria-pressed={lit} aria-disabled={g.na ? true : undefined} aria-haspopup={menued ? 'menu' : undefined} aria-expanded={menued ? !!menu : undefined} data-views={menued || undefined} onClick={click} title={g.na ? (typeof g.na === 'string' ? g.na : NA) : undefined}>
                  {g.name}
                  {menued && note && <span style={{ color: DIM, fontWeight: 500 }}>· {note}</span>}
                  {menued && <span aria-hidden="true" style={{ fontSize: 7, color: DIM }}>{menu ? '▲' : '▼'}</span>}
                  {sievedIn(g) && mark}
                </button>
              )
            })}
          </span>
        ))}
      </nav>
      {folded && slot && createPortal(
        <Popover name={`Category: ${on ? on.name : ''}`} minWidth={300} trigger={<><span className="pick-word" style={{ ...label, fontWeight: 400 }}>Category</span>{on && on.name}{note && <span style={{ color: DIM, fontWeight: 400 }}>· {note}</span>}{groups.some(sievedIn) && mark}</>}>
            {close => (
              <>
                {families.map(family => (
                  <div key={family[0].id} style={grid}>
                    {family.map((g, i) => (
                      <button key={g.id} type="button" className="lb-group" data-group={g.id} disabled={!!g.na} onClick={() => { pick(g.id); close() }} title={g.na ? (typeof g.na === 'string' ? g.na : NA) : undefined}
                        style={{ ...cell(g.id === active, i === family.length - 1, family.length % 2), color: g.id === active ? INK : g.na ? FAINT : DIM, cursor: g.na ? 'not-allowed' : 'pointer' }}>
                        {g.name}{sievedIn(g) && mark}
                      </button>
                    ))}
                  </div>
                ))}
                {views.length > 1 && (
                  <div style={grid}>
                    {views.map(([id, name], i) => (
                      <button key={id} type="button" className="lb-group" onClick={() => { pick(id); close() }} style={cell(id === view, i === views.length - 1, views.length % 2)}>{name}</button>
                    ))}
                  </div>
                )}
              </>
            )}
          </Popover>,
        slot
      )}
      {menu && !folded && (
        <div role="menu" data-views style={{ position: 'fixed', left: menu.left, top: menu.top, zIndex: 20, display: 'flex', flexDirection: 'column', background: '#1f1d1c', border: '1px solid #837d76', boxShadow: '0 8px 24px rgba(0,0,0,.5)' }}>
          {views.map(([id, name], i) => (
            <button key={id} type="button" role="menuitemradio" aria-checked={id === view} className="lb-group" onClick={() => { pick(id); setMenu(null) }}
              style={{ height: 30, padding: '0 14px', textAlign: 'left', border: 0, borderTop: i ? `1px solid ${EDGE}` : 0, background: id === view ? '#3a3734' : 'transparent', color: id === view ? INK : DIM, fontFamily: MONO, fontSize: 9.5, fontWeight: id === view ? 700 : 400, letterSpacing: '.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' }}>{name}</button>
          ))}
        </div>
      )}
    </>
  )
}

// A long board's pages, slim, in the table's Player header (so it adds no line to the
// page): the rows on show of how many, and a step back or on.
function Pager({ n, pages, total, turn }) {
  const step = (to, name, sign) => (
    <button type="button" aria-label={name} disabled={to < 0 || to >= pages} onClick={() => turn(to)}
      style={{ width: 16, height: 16, padding: 0, border: 0, background: 'transparent', color: to < 0 || to >= pages ? FAINT : INK, fontFamily: MONO, fontSize: 12, lineHeight: 1, cursor: to < 0 || to >= pages ? 'default' : 'pointer' }}>{sign < 0 ? '‹' : '›'}</button>
  )
  return (
    <span role="group" aria-label="Pages" style={{ display: 'inline-flex', alignItems: 'center', height: 16, whiteSpace: 'nowrap' }}>
      {step(n - 1, 'Previous page', -1)}
      <span style={{ ...label, fontSize: 8.5, letterSpacing: '.06em', color: INK }}>
        {(n * PAGE + 1).toLocaleString()}–{Math.min(total, (n + 1) * PAGE).toLocaleString()}<span style={{ color: DIM }}> / {total.toLocaleString()}</span>
      </span>
      {step(n + 1, 'Next page', 1)}
    </span>
  )
}

// The ages the picker offers by age: every season's players at those ages (their age on
// February 1 of it), a row each or combined over the span; once the seasons are in, an age
// no player had (18: the 1996-97 board lacks Kobe) is dim and can't be picked. Turning it on
// reads one age, 25. A span picked, by year or by age, starts combined.
const AGES = Array.from({ length: 26 }, (_, i) => 18 + i)
const FIRST_AGE = 25
// The minutes qualifier: everyone, or the top three-quarters, half or quarter of the rows
// by minutes (playoff minutes in the playoffs), the box saying about what that comes to
// (`cut`: the fewest a row on show has, as the MIN column reads them, to the hundred).
const roundish = n => (n < 100 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100)
const TOPS = [[1, 'All'], [0.75, 'Top 75%'], [0.5, 'Top 50%'], [0.25, 'Top 25%']]
const SHARES = TOPS.map(([share]) => share)
function Minutes({ top, cut, set, playoffs, bare }) {
  const least = top === 1 ? 'All minutes' : cut === null ? `Top ${top * 100}% by minutes` : `≈${thousands(roundish(cut))}+ minutes`
  return (
    <Popover name={`Minutes: ${top === 1 ? 'all' : `top ${top * 100}%`}`} minWidth={220} trigger={bare ? least : <><span style={{ ...label, fontWeight: 400 }}>Minutes</span>{top === 1 ? 'All' : `Top ${top * 100}%`}{cut !== null && <span style={{ color: DIM, fontWeight: 400 }}>≈ {roundish(cut).toLocaleString()}</span>}</>}>
      {close => (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', border: `1px solid ${EDGE}` }}>
            {TOPS.map(([t, name], i) => (
              <button key={t} type="button" className="lb-group" onClick={() => { set(t); close() }}
                style={{ height: 28, border: 0, borderLeft: i ? `1px solid ${EDGE}` : 0, background: t === top ? '#3a3734' : 'transparent', color: t === top ? INK : DIM, fontFamily: MONO, fontSize: 9.5, fontWeight: t === top ? 700 : 400, letterSpacing: '.06em', textTransform: 'uppercase', cursor: 'pointer', whiteSpace: 'nowrap', padding: '0 8px' }}>{name}</button>
            ))}
          </div>
          <span style={{ ...label, color: '#b8b2ab' }}>The top share by {playoffs ? 'playoff ' : ''}minutes, among the rows on show</span>
        </>
      )}
    </Popover>
  )
}

// The latest season's last 30 days: a small calendar reading 30, a sub-switch of the
// season toggle like the playoffs' Δ, lit while on; off (greyed, in its place) in the
// playoffs, as the window is the latest regular season's.
function RecentButton({ on, set, disabled }) {
  return (
    <button type="button" aria-pressed={on} aria-label="Last 30 days" disabled={disabled} onClick={() => set(!on)} title={disabled ? 'The last 30 days are the regular season’s' : on ? 'Back to the full season' : 'The last 30 days'}
      style={{ flex: 'none', width: 30, height: 26, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: `1px solid ${on ? 'var(--accent)' : EDGE}`, background: 'transparent', color: on ? 'var(--accent)' : DIM, opacity: disabled ? 0.35 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="2.5" y="4" width="15" height="13.5" />
        <path d="M2.5 7.5H17.5M6.5 2V5.5M13.5 2V5.5" />
        <text x="10" y="15.3" textAnchor="middle" stroke="none" fill="currentColor" fontFamily={MONO} fontSize="7" fontWeight="700">30</text>
      </svg>
    </button>
  )
}

// The top boxes' widths, each its longest reading's, so a choice never moves the controls.
// The seasons and minutes boxes are as wide as what they say (the last on their side, they
// move nothing); SEASONS_W and MIN_W, their usual readings', size their placeholders.
const SEASONS_W = 144
const MIN_W = 188
const TEAM_W = 140

// The redesigned controls (useNewNav; index.css .lbn). A filter in the controls' line, with
// an × that clears it, in its arrow's place, once picked; `all`: it leaves nothing out;
// `color`: a tint of its own, the team's; `width`: its longest reading's, so a pick
// never moves what's after it.
function Narrow({ on, all = !on, clear, what, color, width, children }) {
  return (
    <span className={`lbn-pick${all ? ' lbn-all' : ''}${on ? ' lbn-on' : ''}${color ? ' lbn-team' : ''}`} style={{ width, '--team': color }}>
      {children}
      {on && <button type="button" className="lbn-x" onClick={clear} aria-label={`Clear the ${what}`} title={`Clear the ${what}`}>×</button>}
    </span>
  )
}
// One choice of three: the last 30 days are the regular season's, so they never go with the playoffs.
const GAMES = [['regular', 'Reg season'], ['recent', 'Last 30 days'], ['playoffs', 'Playoffs']]

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const day = d => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}`

function Teams({ teams, team, set, bare }) {
  return (
    <Popover name={`Team: ${team || 'all'}`} align={bare ? 'left' : 'right'} minWidth={280} width={bare ? undefined : TEAM_W} trigger={<>{!bare && <span style={{ ...label, fontWeight: 400 }}>Team</span>}{bare && team && <img src={asset(`logos/color/sm/${team}.webp`)} alt="" width={20} height={20} style={{ flex: 'none', objectFit: 'contain' }} />}{team || 'All teams'}</>}>
      {close => (
        <div className="lb-teams">
          {[null, ...teams].map(t => (
            <button key={t || 'all'} type="button" aria-pressed={t === team} aria-label={TEAM_NAMES[t]} title={TEAM_NAMES[t]} onClick={() => { set(t); close() }}>
              {t && <img src={asset(`logos/color/sm/${t}.webp`)} alt="" width={16} height={16} />}
              {t || 'All teams'}
            </button>
          ))}
        </div>
      )}
    </Popover>
  )
}

// Ben's offensive roles, every part one can have in one list: a pick keeps the rows with it
// anywhere in their role (lib/role.js hasRole), so a player is under each of his, each
// choice saying how many rows on the board have it.
const ROLE_W = 150
function Roles({ role, set, players, bare }) {
  const count = r => players.filter(p => hasRole(p.role, r)).length
  const grid = { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', border: `1px solid ${EDGE}` }
  return (
    <Popover name={`Role: ${role || 'all'}`} align={bare ? 'left' : 'right'} minWidth={390} width={bare ? undefined : ROLE_W} trigger={<>{!bare && <span style={{ ...label, fontWeight: 400 }}>Role</span>}{bare && role && <RoleGlyph role={role} size={17} />}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{role ? shortRole(role) : 'All roles'}</span></>}>
      {close => {
        const choice = (r, right, top) => {
          const n = r ? count(r) : null
          return (
            <button key={r || 'all'} type="button" className="lb-group" disabled={n === 0} onClick={() => { set(r); close() }}
              style={{ gridColumn: r ? 'auto' : 'span 2', height: 28, padding: '0 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: 0, borderTop: top ? `1px solid ${EDGE}` : 0, borderLeft: right ? `1px solid ${EDGE}` : 0, background: r === role ? '#3a3734' : 'transparent', color: r === role ? INK : n === 0 ? FAINT : DIM, fontFamily: MONO, fontSize: 9.5, fontWeight: r === role ? 700 : 400, letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: n === 0 ? 'default' : 'pointer' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>{r && <RoleGlyph role={r} size={17} />}{r || 'All roles'}</span>{r && <span style={{ color: FAINT, fontWeight: 400 }}>{n}</span>}
            </button>
          )
        }
        return <div style={grid}>{choice(null, false, false)}{ROLES.map((r, i) => choice(r, i % 2 === 1, true))}</div>
      }}
    </Popover>
  )
}

// A shimmering placeholder of a control or a value, while the first board loads.
const Skel = ({ w, h, round }) => <span className="lb-skel" style={{ width: w, height: h, borderRadius: round ? '50%' : 0, flex: 'none' }} />

// The line along the board's top while another board loads: filling as many seasons come
// in (`share`), or running along it for one.
const Progress = ({ share }) => (
  <div className={`lb-progress${share === null ? ' lb-indet' : ''}`} role="progressbar" aria-label="Loading" aria-valuenow={share === null ? undefined : Math.round(share * 100)}>
    <span style={share === null ? undefined : { transform: `scaleX(${Math.max(0.04, share)})` }} />
  </div>
)

// The board's shape before its first data: the table's rows and the chart's frame where
// they'll be, so the board comes up in place rather than after a blank page.
const SKEL_NAMES = [92, 70, 108, 84, 64, 100, 78]
function BoardSkeleton() {
  return (
    <div className="lb-body" aria-busy="true" aria-label="Loading the leaderboard">
      <div className="lb-table-wrap" style={{ overflow: 'hidden' }}>
        <div style={{ height: 46, borderBottom: `1px solid ${RULE}` }} />
        {Array.from({ length: 30 }, (_, i) => (
          <div key={i} style={{ height: 28, display: 'grid', gridTemplateColumns: '32px 184px 126px repeat(5, minmax(0, 1fr))', alignItems: 'center', borderBottom: `1px solid ${RULE}` }}>
            <span style={{ justifySelf: 'center' }}><Skel w={12} h={7} /></span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '0 8px 0 4px' }}><Skel w={20} h={20} round /><Skel w={SKEL_NAMES[i % SKEL_NAMES.length]} h={9} /></span>
            <span style={{ display: 'flex', gap: 12, padding: '0 7px' }}>{[22, 16, 30].map((w, j) => <Skel key={j} w={w} h={7} />)}</span>
            {[0, 1, 2, 3, 4].map(j => <span key={j} style={{ justifySelf: 'end', paddingRight: 7 }}><Skel w={34} h={8} /></span>)}
          </div>
        ))}
      </div>
      <div className="lb-side">
        <div style={{ display: 'flex', gap: 8, padding: '10px 12px', borderBottom: `1px solid ${RULE}` }}><Skel w={96} h={28} /><Skel w={96} h={28} /></div>
        <div style={{ flex: 1, minHeight: 240, margin: '16px 14px 30px 30px', border: `1px solid ${RULE}` }} />
        <div style={{ height: 62, borderTop: `1px solid ${RULE}` }} />
      </div>
    </div>
  )
}

export default function Leaderboard() {
  const { playoffs, setPlayoffs } = useSeasonType()
  const newNav = useNewNav()
  const [seasons, setSeasons] = useState(null)
  // The span on show; with more than one season, a row per player-season (`each`) or one
  // per player over the span; the minutes qualifier the reader picked (null: the view's
  // default, `top` below), cleared by a new span or a switch of mode or of runs.
  const [params] = useSearchParams()
  const [span, setSpan] = useState(() => readSpan(params.get('season')))
  const [each, setEach] = useState(() => readEach(params.get('rows')))
  const [chosenTop, setTop] = useState(() => readShare(params.get('minutes'), SHARES))
  // Season documents fetched so far, by kind and season (false: none for it).
  const [cache, setCache] = useState({})
  // Every pick opens as the address has it (?group=rim, the Glossary's links; ?season=2024-25
  // &role=Connector, a profile's role) and is kept there (useViewUrl, below); a group or stat
  // the board doesn't have gives way to the first.
  const start = params.get('group') || 'impact'
  const [group, setGroup] = useState(start)
  const [sort, setSort] = useState({ label: params.get('sort') || SORTS[start] || null, reverse: params.has('reverse') })
  const [axes, setAxes] = useState({ x: params.get('x') || (AXES[start] || [])[0], y: params.get('y') || (AXES[start] || [])[1] })
  const [team, setTeam] = useState(params.get('team'))
  // Rows by team, in the table and on the chart (lib/board.js teamBoard).
  const [byTeam, setByTeam] = useState(params.has('teams'))
  const [role, setRole] = useState(() => (ROLES.includes(params.get('role')) ? params.get('role') : null))
  const [find, setFind] = useState(params.get('find') || '')
  // On a phone the controls past the seasons fold behind one button (index.css .lb-more).
  const [more, setMore] = useState(false)
  const [picked, setPicked] = useState(null)
  const [delta, setDelta] = useState(params.has('change'))
  const [recent, setRecent] = useState(params.has('recent'))
  // Eras' length (3, 5 or 7 seasons), or null for seasons; the ages picked by age, or null.
  const [era, setEra] = useState(() => ERAS.find(n => String(n) === params.get('runs')) || null)
  const toggle = useCallback(k => setPicked(p => (p === k || (each === 'peak' && !era && p && p.split('|')[0] === k.split('|')[0]) ? null : k)), [each, era])
  const [ages, setAges] = useState(() => readAges(params.get('ages'), AGES))
  const [mode, setMode] = useState(params.get('cells') === 'pctl' ? 'pctl' : 'raw')
  const [hot, setHot] = useState(null)
  const [chart, setChart] = useState(true)
  // The chart at twice the table's width instead of two-thirds of it (its rail's ‹ and ›).
  const [big, setBig] = useState(false)
  const [catSlot, setCatSlot] = useState(null)
  const [touring, setTouring] = useState(false)
  // The seasons panel held open by the tour.
  const [panelHeld, holdPanel] = useState(false)
  const close = useCallback(() => setPicked(null), [])
  // A row opens its card, or closes it when it's the one open.
  // Players marked on the chart, by slug, so a mark holds across seasons: a click on his face
  // in the table marks or unmarks him.
  const [marked, setMarked] = useState(() => new Set())
  const mark = useCallback(slug => setMarked(m => { const n = new Set(m); if (!n.delete(slug)) n.add(slug); return n }), [])
  const unmarkAll = useCallback(() => setMarked(new Set()), [])
  // Whether a card was already open, so the next one's intro plays only when the card opens.
  const wasOpen = useRef(false)
  const wrap = useRef(null)
  // The row under the pointer: found from where the pointer is, so a scroll (which moves
  // rows under a still pointer and fires no pointer events) finds the new one too.
  const pointer = useRef(null)
  const under = () => {
    const at = pointer.current
    const row = at && document.elementFromPoint(at.x, at.y)?.closest('tr[data-id]')
    setHot(row ? row.dataset.id : null)
  }
  const track = e => {
    pointer.current = { x: e.clientX, y: e.clientY }
    under()
  }
  const leave = () => {
    pointer.current = null
    setHot(null)
  }

  const wasPlayoffs = useRef(playoffs)
  useEffect(() => {
    let live = true
    if (wasPlayoffs.current !== playoffs) setTop(null)
    wasPlayoffs.current = playoffs
    fetchLeaderboardSeasons(playoffs).then(d => {
      if (!live) return
      const list = d ? d.seasons : []
      setSeasons(list)
      const last = list[list.length - 1] || null
      setSpan(s => (s && list.includes(s.from) && list.includes(s.to) ? s : last && { from: last, to: last }))
    })
    return () => { live = false }
  }, [playoffs])

  // The documents the board is built from: each season's of the mode on show, or, for a
  // combined span of playoffs minus regular season, both kinds for every season. Keys are
  // kind|season; the effects follow them as strings.
  // The last 30 days are one document whatever the span; eras take every season (in the
  // playoffs, every playoff season, without the Δ: a run averages one kind of season).
  const windowed = recent && !playoffs
  const eraOn = !windowed ? era : null
  const ageOn = !windowed ? ages : null
  // The ages the seasons loaded so far have players at.
  const agesThere = useMemo(() => {
    const kind = playoffs ? 'playoffs|' : 'regular|'
    const there = new Set()
    for (const [k, d] of Object.entries(cache)) if (d && k.startsWith(kind)) for (const p of d.players) if (p.age !== null && p.age !== undefined) there.add(Math.floor(p.age))
    return AGES.filter(a => there.has(a))
  }, [cache, playoffs])
  const inSpan = useMemo(() => (!seasons ? [] : eraOn || ageOn ? seasons : span ? seasonsBetween(span.from, span.to).filter(x => seasons.includes(x)) : []), [span, seasons, eraOn, ageOn])
  const many = !windowed && inSpan.length > 1
  // The minutes qualifier (the top share by minutes): the reader's pick, else the view's
  // default: the top three-quarters for one playoff season, else the top half (one regular
  // season too: its sheet has no minutes floor).
  const top = chosenTop ?? (playoffs && !eraOn && !ageOn && !many ? 0.75 : 0.5)
  const kinds = windowed ? ['recent'] : !playoffs ? ['regular'] : !delta || eraOn || ageOn ? ['playoffs'] : many && !each ? ['playoffs', 'regular'] : ['delta', 'regular']
  // The regular season's Δ sets the span against the seasons before it: the one before each
  // of its seasons, or for a combined span as many as it has (`need`), off while the site
  // doesn't have them all; none for runs or ages. The last 30 days' sets them against their
  // whole season.
  const counted = !playoffs && !windowed && !eraOn && !ageOn && inSpan.length > 0
  const need = many && !each ? inSpan.length : 1
  const prior = windowed ? (seasons || []).slice(-1) : counted ? seasonsBefore(seasons, inSpan[0], need) : []
  const before = delta ? prior.length : 0
  const changeTop = before ? top : null
  const wantedKey = windowed ? `${before ? `regular|${prior[0]},` : ''}recent|window` : kinds.flatMap(kind => [...(before ? prior : []), ...inSpan].map(x => `${kind}|${x}`)).join()
  const missingKey = wantedKey ? wantedKey.split(',').filter(k => !(k in cache)).join() : ''
  useEffect(() => {
    if (!missingKey) return
    let live = true
    for (const key of missingKey.split(',')) {
      const [kind, x] = key.split('|')
      const load = kind === 'recent' ? fetchLeaderboardRecent() : fetchLeaderboard(x, kind !== 'regular', kind === 'delta')
      // Each season with its Player group (age and height), but for playoffs minus regular
      // season, where neither is a change.
      const ready = d => (kind === 'delta' ? liveAges(d) : withPlayer(liveAges(d)))
      load.then(d => live && setCache(c => ({ ...c, [key]: d ? ready(d) : false })), () => live && setCache(c => ({ ...c, [key]: false })))
    }
    return () => { live = false }
  }, [missingKey])
  const fresh = useMemo(() => {
    const wanted = wantedKey ? wantedKey.split(',') : []
    if (!wanted.length || wanted.some(k => !(k in cache))) return null
    const docsOf = kind => wanted.filter(k => k.startsWith(`${kind}|`)).map(k => cache[k]).filter(Boolean)
    if (wanted.some(k => k.startsWith('regular|')) && wanted.some(k => k.startsWith('playoffs|'))) {
      const po = docsOf('playoffs')
      const rs = docsOf('regular')
      if (!po.length || !rs.length) return false
      const board = combinedDelta(po, rs.map(singleYear))
      return board
    }
    // Each season less the one before, or the span less the seasons before it, qualified in
    // both at the board's minutes qualifier (`changeTop`), so it's made here rather than below.
    if (before) {
      const docs = wanted.map(k => cache[k])
      if (docs.some(d => !d)) return false
      const now = docs.slice(before)
      return each || now.length === 1 ? eachSeason(now.map((d, i) => seasonChange(d, docs[before + i - 1], changeTop))) : seasonChange(combined(now.map(singleYear)), combined(docs.slice(0, before).map(singleYear)), changeTop)
    }
    // Over many seasons the shooting stats are each season's own: their rolling windows
    // would overlap.
    const loaded = docsOf(wanted[0].split('|')[0]).map(d => (d.type === 'delta' && cache[`regular|${d.season}`] ? withWas(d, cache[`regular|${d.season}`]) : d))
    if (!loaded.length) return false
    const docs = loaded.length > 1 ? loaded.map(singleYear) : loaded
    // By age, each season keeps its players at those ages.
    const aged = !ageOn ? docs : docs.map(d => ({ ...d, players: d.players.filter(p => p.age !== null && p.age !== undefined && Math.floor(p.age) >= ageOn.from && Math.floor(p.age) <= ageOn.to) }))
    const board = eraOn ? eras(aged, eraOn) : each || aged.length === 1 ? eachSeason(aged) : combined(aged)
    // By age, a combined row's seasons differ from player to player: each carries its own
    // span (`era`), beside his name as a run's is.
    const players = ageOn && board.combined ? board.players.map(p => ({ ...p, era: [p.seasons[0], p.seasons[p.seasons.length - 1]] })) : board.players
    return { ...board, players, sources: aged }
  }, [cache, wantedKey, each, eraOn, ageOn, before, changeTop])
  // While another board loads (a span, eras, the last 30 days, the playoffs) the last one
  // stays up, dimmed under a progress line, and the new one comes up in its place; before
  // the first, the board's shape shows (BoardSkeleton).
  const [held, setHeld] = useState(null)
  if (fresh && fresh !== held) setHeld(fresh)
  const board = fresh === null ? held : fresh
  // The table pans under a mouse drag, once the board is in.
  useDragScroll(wrap, !!board)
  const loading = fresh === null && !!board
  const wanted = wantedKey ? wantedKey.split(',') : []
  const progress = wanted.length > 1 ? wanted.filter(k => k in cache).length / wanted.length : null

  // A group the season type lacks (Footprint in the playoffs), or one greyed in the last 30
  // days, falls back to the first;
  // a sort or axis the document lacks, to the group's own. A sort or default axis with no
  // values (a stat its board doesn't have: LIFT in the last 30 days) gives
  // way to the group's next one that has.
  // The table's tabs: every group but those only for the chart's axes (Player) and a tab's
  // other view (`alt`: Lonestar without his top two, its switch's).
  // A board without Footprint or Lonestar (the playoffs') keeps their tabs in place, greyed;
  // so does a group none of whose stats has a value on it (Man Defense before 2013-14).
  const tabs = useMemo(() => {
    if (!board) return []
    const blank = x => x.stats.every(l => {
      const k = board.labels.indexOf(l)
      return !board.players.some(p => p.v[k] !== null && p.v[k] !== undefined)
    })
    return [
      ...board.groups.filter(x => !x.axesOnly && !x.alt).map(x => (!x.na && blank(x) ? { ...x, na: 'No data for these seasons' } : x)),
      ...[['footprint', 'Footprint'], ['lonestar', 'Lonestar']].filter(([id]) => !board.groups.some(x => x.id === id)).map(([id, name]) => ({ id, name, stats: [], na: 'Regular season only' }))
    ]
  }, [board])
  const g = board ? board.groups.find(x => x.id === group && x.alt) || tabs.find(x => x.id === group && !x.na) || tabs[0] : null
  const tab = g && (g.alt || g.id)
  const alts = board ? board.groups.filter(x => x.alt === tab) : []
  // Lonestar's minutes are its own, those without his star (or stars), so on its tab they're
  // the MIN column, what the minutes filter keeps the top of and the chart's dot sizes: a
  // run where he had none to be without doesn't stand on his minutes alongside them.
  const ownMin = g && g.mins && g.mins[0]
  const doc = useMemo(() => {
    if (!board || board.change) return board
    const rows = ownMin ? board.players.map(p => {
      const mp = valueOf(board, p, ownMin)
      return { ...p, mp: mp === null ? null : Math.round(mp) }
    }) : board.players
    return { ...board, players: qualified(rows, top) }
  }, [board, ownMin, top])
  // A row's numbers with one of its teams alone (lib/board.js rowOn): the rows a traded
  // player's opens into and, with a team picked, his row. Not for a change or the last 30
  // days, which don't have his seasons by team.
  const partOf = useMemo(() => {
    if (!board || !board.sources) return null
    const pools = new Map()
    return (p, t) => {
      const row = rowOn(board, board.sources, pools, p, t)
      if (!row || !ownMin) return row
      const mp = valueOf(board, row, ownMin)
      return { ...row, mp: mp === null ? null : Math.round(mp) }
    }
  }, [board, ownMin])
  const soloDoc = useMemo(() => (!doc || !team || byTeam || !partOf ? doc : { ...doc, players: doc.players.map(p => (p.teams || []).includes(team) ? partOf(p, team) || p : p) }), [doc, team, byTeam, partOf])
  const cut = useMemo(() => {
    const ms = !doc || top >= 1 ? [] : doc.players.map(p => p.mp).filter(m => m !== null && m !== undefined)
    return ms.length ? ms.reduce((a, b) => Math.min(a, b)) : null
  }, [doc, top])
  // The board's width (the table and the chart), for the category row to run (Groups): a
  // category sets the chart's axes as well as the table's columns. Measured here, after the
  // board's box is in, as it comes up and whenever it resizes.
  const [boardW, setBoardW] = useState(null)
  const boardUp = !!doc
  useLayoutEffect(() => {
    const box = wrap.current && wrap.current.parentElement
    if (!box) return undefined
    const measure = () => setBoardW(box.offsetWidth)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [boardUp])
  const sifted = [chosenTop !== null, team, role, find.trim()].filter(Boolean).length
  const has = l => doc && doc.labels.includes(l)
  const filled = l => has(l) && doc.players.some(p => p.v[doc.labels.indexOf(l)] !== null)
  const axesOf = gr => [...new Set([...(AXES[gr.id] || []), ...gr.stats])].filter(filled).slice(0, 2)
  const sortLabel = OWN[sort.label] || filled(sort.label) ? sort.label : g && (g.stats.find(filled) || g.stats[0])
  // PEAK: each player at his best season in the sorted stat, so another sort can be another
  // season; one with the team and role picked, where he has one.
  const peak = many && !eraOn && each === 'peak'
  const teamDoc = useMemo(() => {
    if (!soloDoc || !peak || !soloDoc.many || !sortLabel) return soloDoc
    const fits = p => (!team || byTeam || p.team === team || (p.teams || []).includes(team)) && (!role || hasRole(p.role, role))
    return { ...soloDoc, players: peakRows(ranked(soloDoc, soloDoc.players, sortLabel), p => p.slug, fits) }
  }, [soloDoc, peak, sortLabel, team, byTeam, role])
  const pair = g && axesOf(g)
  // An axis on a stat with no values here (the last 30 days lack some) gives way too.
  const x = filled(axes.x) ? axes.x : pair && pair[0]
  const y = filled(axes.y) ? axes.y : pair && pair[1]
  const choose = id => {
    const next = doc.groups.find(gr => gr.id === id)
    setGroup(id)
    setSort({ label: SORTS[id] || next.stats[0], reverse: false })
    const [ax, ay] = axesOf(next)
    setAxes({ x: ax, y: ay })
  }
  const onSort = useCallback(l => setSort(s => ({ label: l, reverse: sortLabel === l && !s.reverse })), [sortLabel])
  // Percentile filters by stat (label -> the top share kept), across groups and boards.
  const [filters, setFilters] = useState(() => readFilters(params.getAll('top'), SHARES))
  const setFilter = useCallback((l, share) => setFilters(f => {
    const next = { ...f }
    if (share) next[l] = share
    else delete next[l]
    return next
  }), [])
  const filtered = useMemo(() => new Set(Object.keys(filters)), [filters])
  // The view, in the address (lib/view.js), what's the board's own left out.
  const latest = seasons && seasons[seasons.length - 1]
  const plainSort = g && (filled(SORTS[g.id]) ? SORTS[g.id] : g.stats.find(filled) || g.stats[0])
  useViewUrl({
    season: !windowed && !eraOn && !ageOn && span && (span.from !== latest || span.to !== latest) && spanParam(span),
    recent: windowed && '1',
    runs: eraOn && String(eraOn),
    ages: ageOn && agesParam(ageOn),
    rows: many && !eraOn && (each === 'peak' ? 'peak' : each && 'single'),
    change: delta && (playoffs ? !eraOn && !ageOn : !!before) && '1',
    minutes: chosenTop !== null && String(chosenTop * 100),
    teams: byTeam && '1',
    team, role, find: find.trim(),
    group: g && g !== tabs[0] && g.id,
    sort: sortLabel !== plainSort && sortLabel,
    reverse: sort.reverse && '1',
    top: filtersParam(filters),
    x: pair && x !== pair[0] && x,
    y: pair && y !== pair[1] && y,
    cells: mode !== 'raw' && mode
  }, !!doc && !loading)
  // A new season, group or sort starts the table at its top; only a new group (other
  // columns) starts it at its left as well, so a sort keeps the stats in view.
  const gid = g ? g.id : null
  useEffect(() => { if (wrap.current) wrap.current.scrollTo({ top: 0 }) }, [span, playoffs, delta, windowed, each, eraOn, ageOn, top, gid, sortLabel, sort.reverse, byTeam])
  useEffect(() => { if (wrap.current) wrap.current.scrollTo({ left: 0 }) }, [gid])

  const q = fold(find.trim())
  // Kept between renders so lighting a dot doesn't redraw the table (LeaderTable is memo).
  // Ranked once per board and sort, so typing a name (on thousands of eras) only filters.
  const sorted = useMemo(() => {
    if (!teamDoc) return null
    const best = ranked(teamDoc, teamDoc.players, sortLabel)
    return {
      list: sort.reverse ? ranked(teamDoc, teamDoc.players, sortLabel, true) : best,
      rank: new Map(best.map((p, i) => [p.id, valueOf(teamDoc, p, sortLabel) === null ? null : i + 1]))
    }
  }, [teamDoc, sortLabel, sort.reverse])
  // A stat's filter keeps the rows at or above its share's percentile (the top 25%: the
  // 75th and up); a stat this board lacks (the last 30 days lack some) filters nothing.
  const sieve = useMemo(() => (!teamDoc ? [] : Object.entries(filters).map(([l, share]) => [teamDoc.labels.indexOf(l), 100 - share * 100]).filter(([k]) => k >= 0)), [teamDoc, filters])
  const { rank, rows, shown } = useMemo(() => {
    if (!sorted) return { rank: new Map(), rows: [], shown: new Set() }
    // By team, only the role narrows the players averaged; the rest narrow the teams (clubs).
    const keep = p => (!role || hasRole(p.role, role)) && (byTeam || ((!team || p.team === team || (p.teams || []).includes(team)) && (!q || fold(p.name).includes(q)) && sieve.every(([k, least]) => p.p[k] !== null && p.p[k] !== undefined && p.p[k] >= least)))
    const list = sorted.list.filter(keep)
    return { rank: sorted.rank, rows: list, shown: new Set(list.map(p => p.id)) }
  }, [sorted, team, byTeam, role, q, sieve])
  // The teams: ranked among them all, then those the team picked, the search (a team's name, or
  // a player of its) and the columns' filters keep. Over a player's many rows, his one is the
  // best in the sorted stat, with its years beside his name.
  const clubs = useMemo(() => {
    if (!byTeam || !teamDoc) return null
    const board = teamBoard(teamDoc, rows)
    const players = board.players.map(t => (!teamDoc.many && !teamDoc.eras ? t : { ...t, members: peakRows(ranked(teamDoc, t.members, sortLabel), p => p.slug).map(p => ({ ...p, era: p.era || [p.season, p.season] })) }))
    const best = ranked(board, players, sortLabel)
    const fits = t => (!team || t.team === team) && (!q || fold(`${TEAM_NAMES[t.team] || ''} ${t.team}`).includes(q) || t.members.some(p => fold(p.name).includes(q))) && sieve.every(([k, least]) => t.p[k] !== null && t.p[k] >= least)
    return {
      rank: new Map(best.map((t, i) => [t.id, valueOf(board, t, sortLabel) === null ? null : i + 1])),
      doc: { ...board, players: (sort.reverse ? ranked(board, players, sortLabel, true) : best).filter(fits) }
    }
  }, [byTeam, teamDoc, rows, sortLabel, sort.reverse, team, q, sieve])
  // A long board (eras, many seasons) comes a page at a time, and the chart draws that page:
  // thousands of rows and dots at once make the table and chart crawl. A new list (another
  // sort, filter or span) starts at its first page.
  const [paging, setPaging] = useState({ rows: null, n: 0 })
  const pages = !byTeam && rows.length > LONG ? Math.ceil(rows.length / PAGE) : 1
  const pageN = paging.rows === rows ? Math.min(paging.n, pages - 1) : 0
  const drawn = useMemo(() => (pages > 1 ? rows.slice(pageN * PAGE, (pageN + 1) * PAGE) : rows), [rows, pages, pageN])
  useEffect(() => { if (wrap.current) wrap.current.scrollTo({ top: 0 }) }, [pageN])
  // Made once per page, so the table (memo) isn't redrawn as a dot lights.
  const pager = useMemo(() => (pages > 1 ? <Pager n={pageN} pages={pages} total={rows.length} turn={n => setPaging({ rows, n })} /> : null), [pageN, pages, rows])
  // The chart: everyone on the board, the table's rows lit and the rest faint behind them; on
  // a board in pages only the page's rows are lit (live), as thousands of live dots crawl.
  // A board with many rows a player (eras, or every season of a span) draws each player once,
  // at his peak for the chart's two stats (bestEras; a lit player's best among the table's
  // rows), his other rows coming out as his dot is hovered (`runOf`: each row's player's rows).
  const { chartDoc, lit, runOf } = useMemo(() => {
    if (!teamDoc) return { chartDoc: teamDoc, lit: shown, runOf: null }
    if ((teamDoc.eras || teamDoc.many) && x && y) {
      const peaks = bestEras({ ...teamDoc, players: rows }, x, y).players
      const up = new Set(peaks.map(p => p.slug))
      const runs = new Map()
      for (const p of rows) (runs.get(p.slug) || runs.set(p.slug, []).get(p.slug)).push(p)
      return {
        chartDoc: { ...teamDoc, players: [...bestEras(teamDoc, x, y).players.filter(p => !up.has(p.slug)), ...peaks] },
        lit: new Set(peaks.map(p => p.id)),
        runOf: new Map(rows.map(p => [p.id, runs.get(p.slug)]))
      }
    }
    if (pages === 1) return { chartDoc: teamDoc, lit: shown, runOf: null }
    const ids = new Set(teamDoc.players.map(p => p.id))
    return { chartDoc: { ...teamDoc, players: [...teamDoc.players, ...drawn.filter(p => !ids.has(p.id))] }, lit: new Set(drawn.map(p => p.id)), runOf: null }
  }, [teamDoc, pages, drawn, rows, shown, x, y])
  const teams = doc ? [...new Set(doc.players.flatMap(p => p.teams || [p.team]))].filter(t => !/TM$/.test(t)).sort() : []
  // The open card follows him to another peak as the sort changes.
  const player = teamDoc && picked ? teamDoc.players.find(p => p.id === picked) || (peak && teamDoc.players.find(p => p.slug === picked.split('|')[0])) || null : null
  useEffect(() => { wasOpen.current = !!player })
  // A board with no one on it at all (no player of those ages): no table, nothing to chart.
  const none = doc && !doc.players.length ? (ageOn ? `No players at ${agesText(ageOn.from, ageOn.to).toLowerCase()}` : 'No players') : null
  const spanText = windowed ? 'Last 30 days' : eraOn ? `${eraOn}-season runs` : ageOn ? agesText(ageOn.from, ageOn.to) : !span ? '' : span.from === span.to ? span.from.replace('-', '–') : spanYears(span.from, span.to)

  // The tour (Ben's six steps): seasons, then runs (the seasons panel opens on RUNS and 5 YR
  // is picked in it), finding a stat (Offense opened, ranked by ScoreVal, the run on top
  // named once its board is in), the column filters and the minutes box, the header's
  // filters, and one team or every team's average.
  const tourSteps = () => {
    const top = eraOn === 5 && sortLabel === 'ScoreVal' && !sort.reverse && !loading && drawn[0]
    const seasonsBox = '.lb button[aria-label^="Seasons"]'
    const panel = '.lb [role="dialog"][aria-label^="Seasons"]'
    return [
      { title: 'Seasons', target: seasonsBox, action: () => { setRecent(false); holdPanel(false) },
        text: '**Seasons** sets what a row is: one season, a span of seasons, or a run.' },
      { title: 'Runs', target: [seasonsBox, panel], mark: '.lb [data-era="5"]',
        action: () => {
          setRecent(false); setAges(null); setEra(null); holdPanel(true)
          // 5 YR is picked a beat after the panel opens, so the pick is seen.
          const pick = setTimeout(() => { setEra(5); setTop(null); setTeam(null); setFind(''); setFilters({}) }, 350)
          return () => clearTimeout(pick)
        },
        text: "A **run** averages a player's consecutive seasons into one row, so every 3-, 5- or 7-year stretch sits side by side.",
        example: 'With 5 YR, every five-season stretch is on the board.' },
      { title: 'Find the stat', target: ['.lb [data-group="offense"]', '.lb th[data-stat="ScoreVal"]'],
        action: () => { holdPanel(false); choose('offense'); setSort({ label: 'ScoreVal', reverse: false }) },
        text: 'To find a stat, **click a category**, then **sort by a stat**.',
        example: `ScoreVal is an Offense stat, so click OFFENSE and then ScoreVal to see leaders${top ? `: **good:${top.name} ${spanYears(top.era[0], top.era[1])}**.` : '.'}` },
      { title: 'Filters', target: '.lb button[aria-label^="Filter ScoreVal"]',
        text: "The little mark on each column keeps only the **top 75%, 50% or 25%** in that stat; they add up across stats.",
        example: '**MINUTES** up top does the same for minutes, across the whole board.' },
      { title: 'More filters', target: ['.lb [data-tour="header-filters"]', '.lb [data-tour="display"]'],
        text: 'Up here: the **last 30 days**, **regular season or playoffs**, and **Δ VS PREV**, each value as its change from the season before.' },
      { title: 'Teams', target: ['.lb button[aria-label^="Team:"]', '.lb [aria-label="Rows"]'], mark: ['.lb button[aria-label^="Team:"]', '.lb [aria-label="Rows"]'],
        text: '**Team** narrows the board to one team; **TEAMS** turns the table and chart into each team\'s average.' }
    ]
  }

  const seasonsBox = seasons && span
    ? (
      <SeasonPicker seasons={seasons} from={span.from} to={span.to} n={inSpan.length} width="auto" held={panelHeld}
        title={windowed ? '30 days' : 'Seasons'} disabled={windowed}
        pick={(from, to) => { setSpan({ from, to }); setEra(null); setEach(false); setTop(null) }}
        ages={{
          on: !!ages,
          set: on => { setAges(on ? a => a || { from: FIRST_AGE, to: FIRST_AGE } : null); setTop(null); if (on) { setEra(null); setEach(false) } },
          list: agesThere.length ? agesThere : AGES,
          all: AGES,
          from: ages ? ages.from : FIRST_AGE,
          to: ages ? ages.to : FIRST_AGE,
          pick: (from, to) => { setAges({ from, to }); setEach(false); setTop(null) }
        }}
        brief={newNav ? (eraOn ? `${eraOn}Y runs` : ageOn ? `${ages.from === ages.to ? ages.from : `${ages.from}–${ages.to}`}YO` : seasonsBrief(span.from, span.to)) : null}
        readout={windowed ? (doc && doc.window ? `${day(doc.window.start)}–${day(doc.window.end)}` : '…') : eraOn ? `${eraOn}-yr runs` : peak && !ageOn ? `Peak ${shortSeason(span.from)}–${shortSeason(span.to)}` : null}
        aside={many && !eraOn ? <Each each={each} set={setEach} /> : null}
        extra={<Eras era={eraOn} set={n => { setEra(n); setTop(null); if (n) setAges(null) }} playoffs={playoffs} />} />
    )
    : <Skel w={SEASONS_W} h={30} />
  const deltaToggle = <DeltaToggle on={delta && (playoffs ? !eraOn && !ageOn : !!before)} set={setDelta} disabled={playoffs ? !!eraOn || !!ageOn : !prior.length} playoffs={playoffs} recent={windowed}
    n={counted ? need : 1} lacking={counted && !prior.length ? { first: inSpan[0], earliest: seasons[0] } : null} />
  const categories = doc ? <Groups groups={tabs} active={tab} pick={choose} filtered={filtered} views={alts.length ? [[tab, 'Without top star'], ...alts.map(x => [x.id, 'Without top two', 'Top two'])] : []} view={g.id} room={newNav ? null : boardW} slot={catSlot} /> : null
  const games = playoffs ? 'playoffs' : recent ? 'recent' : 'regular'
  const pickGames = to => {
    setRecent(to === 'recent')
    if (playoffs !== (to === 'playoffs')) setPlayoffs(to === 'playoffs')
  }

  return (
    <main className={`lb${newNav ? ' lbn' : ''}`} style={{ maxWidth: 1600, margin: '0 auto', padding: '0 32px' }}>
      {newNav ? <>
        <header className="head-row lbn-head" style={{ borderBottom: `1px solid ${RULE}` }}>
          <BrandMark />
          <SiteNav at="leaderboard" />
          <label className="head-find lbn-find">
            <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M10.3 10.3 15 15" stroke="currentColor" strokeWidth="1.5" /></svg>
            <input className="idx-input" value={find} onChange={e => setFind(e.target.value)} aria-label="Search players" placeholder="Search" spellCheck={false} />
            <button type="button" className="lbn-x" style={{ visibility: find ? 'visible' : 'hidden' }} onClick={() => setFind('')} aria-label="Clear the search">×</button>
          </label>
          {/* Keeps its place while the board loads, so the search beside it doesn't move. */}
          <span className="lbn-tour" style={{ visibility: doc ? 'visible' : 'hidden' }}><TourButton bare onClick={() => setTouring(true)} /></span>
        </header>
        <div className="lbn-bar">
          <div className="lbn-scope" role="group" aria-label="What’s on the board">
            <span className={`lbn-pick${eraOn ? ' lbn-runs' : peak ? ' lbn-peak' : many || ageOn ? ' lbn-span' : ''}`} style={{ width: 77 }} title={windowed && doc && doc.window ? `${day(doc.window.start)}–${day(doc.window.end)}` : undefined}>{seasonsBox}</span>
            <span className="lbn-pick" style={{ width: 98 }} data-tour="header-filters"><Games options={GAMES} short={{ recent: '30 days' }} games={games} set={pickGames} /></span>
            {doc ? <>
              <Narrow on={chosenTop !== null} all={top === 1} clear={() => setTop(null)} what="minutes filter" width={125}><Minutes bare top={top} cut={cut} set={setTop} playoffs={playoffs} /></Narrow>
              <Narrow on={!!team} clear={() => setTeam(null)} what="team filter" width={91} color={team ? teamColor(team) : undefined}><Teams bare teams={teams} team={team} set={setTeam} /></Narrow>
              <Narrow on={!!role} clear={() => setRole(null)} what="role filter"><Roles bare role={role} set={setRole} players={doc.players} /></Narrow>
            </> : <Skel w={330} h={14} />}
          </div>
          <span className="lbn-display" data-tour="display">
            <ModeSwitch name="Rows" options={ROWS} mode={byTeam ? 'teams' : 'players'} setMode={v => setByTeam(v === 'teams')} height={26} />
            <ModeSwitch mode={mode} setMode={setMode} height={26} />
            {deltaToggle}
          </span>
          {categories}
        </div>
      </> : <>
      <header className="head-row" style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 'var(--head-h)', borderBottom: `1px solid ${RULE}` }}>
        <BrandMark />
        <SiteNav at="leaderboard" />
        <span data-tour="header-filters" style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <RecentButton on={recent && !playoffs} set={setRecent} disabled={playoffs} />
          <SeasonToggle regularLit={!recent} onRegular={() => setRecent(false)} />
          {deltaToggle}
        </span>
      </header>

      <div className={`lb-controls${more ? ' lb-open' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0', flexWrap: 'wrap' }}>
        {/* One box for the seasons whatever's on: the last 30 days read their dates in it, the
            picker off; it's a placeholder of its size until the seasons are known. */}
        {seasonsBox}
        {/* A phone's: the folded controls' button, saying how many of them narrow the board. */}
        <button type="button" className="lb-more" aria-expanded={more} onClick={() => setMore(m => !m)}
          style={{ height: 30, padding: '0 12px', alignItems: 'center', gap: 10, border: `1px solid ${more ? DIM : EDGE}`, background: more ? '#3a3734' : 'transparent', color: INK, fontFamily: MONO, fontSize: 10, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'pointer' }}>
          Filters{sifted > 0 && <span style={{ color: 'var(--accent)' }}>{sifted}</span>}
          <span aria-hidden="true" style={{ fontSize: 7, color: DIM }}>{more ? '▲' : '▼'}</span>
        </button>
        <span className="lb-fold" style={{ display: 'contents' }}>
          {doc ? <Minutes top={top} cut={cut} set={setTop} playoffs={playoffs} /> : <Skel w={MIN_W} h={30} />}
        </span>
        {/* The category box, when its tabs haven't the room for a row (Groups). */}
        <span ref={setCatSlot} className="lb-cat-slot" style={{ display: 'contents' }}>{doc === null && <Skel w={150} h={30} />}</span>
        <span className="lb-fold" style={{ marginLeft: 'auto', display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', maxWidth: '100%' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 10px', border: `1px solid ${EDGE}` }}>
            <span aria-hidden="true" style={{ ...label, color: FAINT }}>Find</span>
            <input className="lb-find" value={find} onChange={e => setFind(e.target.value)} aria-label="Find a player" placeholder="player name" spellCheck={false}
              style={{ width: 150, background: 'transparent', border: 0, outline: 'none', color: INK, fontFamily: MONO, fontSize: 11, caretColor: 'var(--accent)' }} />
          </label>
          {doc ? <Teams teams={teams} team={team} set={setTeam} /> : <Skel w={TEAM_W} h={30} />}
          {doc ? <Roles role={role} set={setRole} players={doc.players} /> : <Skel w={ROLE_W} h={30} />}
          <ModeSwitch name="Rows" options={ROWS} mode={byTeam ? 'teams' : 'players'} setMode={v => setByTeam(v === 'teams')} />
          <ModeSwitch mode={mode} setMode={setMode} />
          {doc && <TourButton onClick={() => setTouring(true)} />}
        </span>
      </div>
      {categories}
      </>}

      {doc === false && <div style={{ ...label, padding: 40, border: `1px dashed ${EDGE}`, textAlign: 'center' }}>Unavailable</div>}
      {doc === null && <BoardSkeleton />}
      {doc && (
        <div className={`lb-body lb-enter${loading ? ' lb-loading' : ''}${!chart && !player ? ' lb-wide' : ''}${chart && big && !player ? ' lb-big' : ''}`} aria-busy={loading || undefined}>
          {/* Many seasons (a long span, or eras' every one) fill it as they come in. */}
          {loading && <Progress share={progress} />}
          <div ref={wrap} className="lb-table-wrap" onPointerMove={track} onPointerLeave={leave} onScroll={under}>
            <LeaderTable doc={clubs ? clubs.doc : teamDoc} byTeam={byTeam} partOf={team ? null : partOf} group={g} rows={clubs ? clubs.doc.players : drawn} pager={pager} rank={clubs ? clubs.rank : rank} sortLabel={sortLabel} reverse={sort.reverse} onSort={onSort} pct={mode === 'pctl'} filters={filters} setFilter={setFilter}
              picked={player ? player.id : picked} onPick={toggle} marked={marked} onMark={mark} scroller={wrap} />
            {!(clubs ? clubs.doc.players : rows).length && <div style={{ ...label, padding: 28, textAlign: 'center' }}>{none || (byTeam ? 'No teams match' : 'No players match')}</div>}
          </div>
          {/* The chart folded away: a rail at the table's right edge brings it back. */}
          {!chart && !player && (
            <button type="button" className="lb-rail-show" onClick={() => setChart(true)} aria-label="Show the chart" title="Show the chart">
              <svg width="12" height="10" viewBox="0 0 12 10" aria-hidden="true"><path d="M10 1L6 5l4 4M6 1L2 5l4 4" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>
              <span style={{ ...label, writingMode: 'vertical-rl', color: 'inherit' }}>Chart</span>
            </button>
          )}
          {(chart || player) && <div className={`lb-side${player ? ' lb-carded' : ''}`}>
            {/* On its left edge: ‹ widens the chart, › narrows it back, then folds it away. */}
            {!player && (
              <div className="lb-size">
                <button type="button" onClick={() => setBig(true)} disabled={big} aria-label="Widen the chart" title="Widen the chart">
                  <svg width="7" height="12" viewBox="0 0 6 10" aria-hidden="true"><path d="M5 1L1 5l4 4" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                </button>
                <button type="button" onClick={() => (big ? setBig(false) : setChart(false))} aria-label={big ? 'Narrow the chart' : 'Hide the chart'} title={big ? 'Narrow the chart' : 'Hide the chart'}>
                  <svg width="7" height="12" viewBox="0 0 6 10" aria-hidden="true"><path d="M1 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                </button>
              </div>
            )}
            {player
              ? <PlayerCard key={`${player.id}|${spanText}|${doc.type}|${doc.combined ? 'c' : 'e'}`} intro={!wasOpen.current} doc={teamDoc} player={player} rank={rank.get(player.id)} sortLabel={sortLabel} onClose={close} spanText={player.era ? (player.era[0] === player.era[1] ? player.era[0].replace('-', '–') : spanYears(player.era[0], player.era[1])) : spanText} />
              : x && y
                ? <LeaderScatter doc={chartDoc} shown={lit} hot={hot} runOf={runOf} x={x} y={y} setAxis={(k, v) => setAxes(a => ({ ...a, [k]: v }))} onPick={setPicked} seasonLabel={spanText} marked={marked} onUnmarkAll={unmarkAll} clubs={clubs && clubs.doc} />
                : <div style={{ ...label, padding: 28, textAlign: 'center' }}>{none || 'Nothing to chart'}</div>}
          </div>}
        </div>
      )}
      {touring && <Tour steps={tourSteps()} onClose={() => { setTouring(false); holdPanel(false) }} />}
    </main>
  )
}
