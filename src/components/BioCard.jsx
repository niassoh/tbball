import RoleGlyph from './RoleGlyph.jsx'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { headshotUrl, jerseyUrl, loadTeams } from '../api.js'
import { ageIn } from '../lib/age.js'
import { MONO } from '../lib/format.js'
import { searchInMode } from '../lib/mode.js'
import { rolePart } from '../lib/role.js'
import { splitIds } from '../lib/jersey.js'
import NoFace from './NoFace.jsx'
import TeamPicker from './TeamPicker.jsx'
import LineupPanel from './LineupPanel.jsx'
import JerseyOverlay from './JerseyOverlay.jsx'
import SplitJersey from './SplitJersey.jsx'
import Wink from './Wink.jsx'
import TrophyCase, { CareerCase } from './TrophyCase.jsx'
import { trophiesRisen } from '../lib/trophies.js'
import { teamColor } from '../lib/teams.js'
import { asset } from '../lib/static.js'
import { useSeasonType } from '../useSeasonType.js'

const card = { position: 'relative', border: '1px solid #544f4b', background: '#2c2a28', display: 'flex', flexDirection: 'column', minWidth: 0 }
const INJURY = { OUT: '#fa962a', DTD: '#e6c27a' }

const lastName = name => name.split(' ').slice(1).join(' ') || name

const HERO_H = 128
const PORTRAIT = 116
// Our illustrated portraits fill their frame more than the NBA.com fallbacks, so they
// sit a touch smaller (the hover zoom scales from this).
const GENERATED_PORTRAIT = 108
// The trophy case reaches this far into the portrait's faded left edge, and keeps this
// far from his name.
const TROPHY_OVERLAP = 6
const TROPHY_GAP = 16
// The portrait (or NoFace, without one) sits in the banner's bottom-right corner,
// standing on the rule like a thumbnail subject, and fades into the bokeh on its
// left and top edges; portraits share the banner's charcoal, so no edge shows.
// An ellipse centred right of the face: the face and right side stay solid while the
// left edge and lower-left corner fall off in an arc, so shoulders taper instead of
// being cut by a straight line.
// A second, small arc centred on the bottom-left corner tapers an arm or shoulder that
// the source crop cut off at the box's left edge, so it doesn't end in a straight line.
const fadeIn = size => `radial-gradient(ellipse 80% 115% at 76% 72%, #000 70%, transparent 100%), radial-gradient(circle ${size}px at 0% 100%, transparent 8%, #000 38%)`

// In the season's jersey (JerseyOverlay) when his portrait has jersey layers; a season
// he was traded in, split between its teams' (`split`, SplitJersey). A player with a wink
// winks `winkDelay` ms into a hover, once the trophy case has risen.
function Headshot({ slug, version, source, name, team, layers, jersey, split, winkDelay }) {
  const [failed, setFailed] = useState(!source)
  const size = source === 'portrait' ? GENERATED_PORTRAIT : PORTRAIT
  const mask = fadeIn(size)
  return (
    // The hover zoom scales this whole box (mask included), not the image inside it:
    // transparent portraits run to the top of the frame, so a zoom inside the box
    // would clip the hair flat.
    // Named for the view transition that carries the portrait in from the index.
    <div className="hero-face fade-in" style={{ position: 'absolute', right: 0, bottom: 0, width: size, height: size, WebkitMaskImage: mask, WebkitMaskComposite: 'source-in', maskImage: mask, maskComposite: 'intersect', viewTransitionName: 'player-portrait' }}>
      {failed ? <NoFace team={team} /> : <img src={headshotUrl(slug, 400, version, source)} alt={name} onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%', display: 'block' }} />}
      {source === 'jersey' && (split ? <SplitJersey slug={slug} size={400} layers={layers} ids={split} /> : <JerseyOverlay slug={slug} size={400} layers={layers} id={jersey} animate />)}
      <Wink slug={slug} delay={winkDelay} />
    </div>
  )
}

// First name on one line, the rest below; long surnames get a smaller size so they
// stop short of the portrait (~0.62em per character in this face).
const nameLines = name => {
  const [first, ...rest] = name.split(' ')
  return rest.length ? [first, rest.join(' ')] : [name]
}
const nameSize = lines => Math.min(30, Math.floor(240 / (0.62 * Math.max(...lines.map(l => l.length)))))

// "2017 DRAFT · R1 #30 · UTA", or UNDRAFTED.
const draftLine = d => (!d ? null : d.undrafted ? 'UNDRAFTED' : `${d.year} DRAFT · R${d.round} #${d.overall} · ${d.team}`)

// A soft overhead light along the top-right hides the seam where the headshot box begins.
// Named for the view transition too, which lifts the portrait: the light stays over it.
const HeroLight = () => <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', viewTransitionName: 'hero-light', background: 'radial-gradient(ellipse 42% 60% at 84% -8%, rgba(236,232,227,.16), rgba(236,232,227,.06) 45%, transparent 75%)' }} />

// His header while his page loads (ProfileLoading): his name, and his portrait when the
// index handed it over, where they'll stay, the rule under them sweeping.
export function BioCardLoading({ slug, name, preview }) {
  const lines = nameLines(name)
  return (
    <div style={card}>
      <div className="hero loading" role="progressbar" aria-label="Loading" style={{ position: 'relative', height: HERO_H, background: '#1f1d1c', borderBottom: '2px solid var(--trim)', overflow: 'hidden' }}>
        <img src={asset('banner-bokeh.webp')} decoding="sync" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55, display: 'block' }} />
        {preview && preview.headshot && <Headshot slug={slug} version={preview.headshotVersion} source={preview.headshot} name={name} />}
        <HeroLight />
        <div className="hero-bar" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, background: '#837d76' }} />
        <h1 style={{ position: 'absolute', left: 14, bottom: 12, margin: 0, fontSize: nameSize(lines), lineHeight: 1.02, fontWeight: 600, letterSpacing: '-.005em', textShadow: '0 1px 8px rgba(0,0,0,.5)' }}>
          {lines.map(l => <span key={l} style={{ display: 'block', whiteSpace: 'nowrap' }}>{l}</span>)}
        </h1>
      </div>
    </div>
  )
}

// The card for the season picked on the season rail (an index into p.seasons): the
// team he played most for that season, his age in it (the sheet's Age stat, else by his birth
// date: lib/age.js), its lineups and its rotation (p.seasons[i].card). The depth chart's own
// season (and a profile without seasons) shows today's team, lineups and depth chart.
// `season` is the one shown, for the Team board's links ('' when there's none).
const seasonView = (p, i) => {
  const s = p.seasons[i]
  const sheet = p.stats.Age && p.stats.Age.vals[i]
  const ageOf = (season, known) => (sheet ? sheet.n : p.bio.born && season ? ageIn(p.bio.born, season) : known)
  if (!s || (!s.card && p.depth && s.season === p.depth.season)) {
    return { team: p.team, teamName: p.teamName, age: ageOf(p.depth && p.depth.season, p.bio.age), lineups: p.lineups, chart: p.depth, rotation: false, season: (s && s.season) || (p.depth && p.depth.season) || '' }
  }
  if (!s.card) return { team: s.teams[s.teams.length - 1], teamName: null, age: ageOf(s.season, s.age), lineups: null, chart: null, rotation: true, season: s.season }
  return { team: s.card.team, teamName: s.card.teamName, age: ageOf(s.season, s.age), lineups: s.card.lineups, chart: s.card.rotation, rotation: true, season: s.season }
}

export default function BioCard({ profile: p, season, loading = false, playing = false }) {
  const { playoffs, playerPath } = useSeasonType()
  const v = seasonView(p, season)
  const layers = p.jerseys ? p.jerseys[p.slug] : null
  // His jersey sprite now, so stepping seasons never waits on it; teammates' small ones
  // when the browser is idle.
  useEffect(() => {
    if (!p.jerseys) return
    const own = p.jerseys[p.slug]
    if (own) new Image().src = jerseyUrl(p.slug, 400, own.v)
    const later = window.requestIdleCallback || (f => setTimeout(f, 300))
    later(() => Object.entries(p.jerseys).forEach(([s, l]) => { new Image().src = jerseyUrl(s, 100, l.v) }))
  }, [p.slug, p.jerseys])
  // Spec strip: team logo, then position / height / age split by hard rules (labels as tooltips).
  const specs = [['POS', p.bio.position], ['HT', p.bio.height], ['AGE', v.age !== null ? v.age.toFixed(1) : null]].filter(([, x]) => x)
  // The season's games and minutes, in the draft line's slot above the spec strip; the draft takes it on hover.
  const sp = p.seasons[season]
  const played = sp && sp.gp && sp.mp ? sp : null
  const unit = { marginLeft: 2, fontSize: 8, fontWeight: 400, letterSpacing: '.06em', color: '#a09a93' }
  const lines = nameLines(p.name)
  // The season on show, for the trophies won in it.
  const shown = p.seasons[season] ? p.seasons[season].season : null
  // The trophy case's room: the banner between the end of his name and his portrait (a
  // little into its faded edge), re-measured as the card resizes. Layout offsets, not
  // on-screen boxes, so the name's swap-in doesn't throw it.
  const heroRef = useRef(null)
  const nameRef = useRef(null)
  const portraitW = p.headshot === 'portrait' ? GENERATED_PORTRAIT : PORTRAIT
  const [trophyRoom, setTrophyRoom] = useState(0)
  useLayoutEffect(() => {
    const hero = heroRef.current
    const name = nameRef.current
    if (!hero || !name) return undefined
    const measure = () => setTrophyRoom(Math.max(0, hero.clientWidth - (portraitW - TROPHY_OVERLAP) - (name.offsetLeft + name.offsetWidth) - TROPHY_GAP))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(hero)
    watch.observe(name)
    return () => watch.disconnect()
  }, [p.slug, portraitW])
  const color = teamColor(v.team)
  // Black (BKN, SAS) would vanish on the dark banner, so those teams' bar is silver.
  const accent = color === '#000000' ? '#c4ced4' : color
  // Hover line over the specs: the draft pick and the season's offensive role, its base (the
  // strip under the banner has it whole), e.g. "2017 DRAFT · R1 #30 · UTA · PRIMARY CREATOR
  // (DUAL)" (the specs' dividers stop short of the row's top to leave it room).
  const draft = [draftLine(p.bio.draft), sp && sp.role && sp.role.split(' + ')[0].toUpperCase()].filter(Boolean).join(' · ') || null
  // The header logo toggles the team switcher, which opens just below it (picking holds
  // that element); the depth chart's team name opens the team on the Team board.
  const [picking, setPicking] = useState(null)
  // The career trophy case, open for this player from the trophy clicked (CareerCase).
  const [trophy, setTrophy] = useState(null)
  const closeCase = useCallback(() => setTrophy(null), [])
  const closePicker = useCallback(() => setPicking(null), [])
  const open = e => setPicking(picking ? null : e.currentTarget)
  const switcher = { onClick: open, onPointerEnter: () => { loadTeams().catch(() => {}) }, title: 'Switch team' }

  // The depth chart's header rule lines up with the percentile card's DEFENSE rule
  // beside it: the space above the chart is measured to put the two rules level, and
  // re-measured whenever either card resizes. When the cards stack (narrow screens),
  // the chart just sits on the card's bottom edge.
  const cardRef = useRef(null)
  const depthRef = useRef(null)
  const ruleRef = useRef(null)
  const [depthGap, setDepthGap] = useState(null)
  useLayoutEffect(() => {
    const box = cardRef.current
    const target = document.querySelector('[data-align-rule="defense"]')
    if (!box || !target) return
    // Layout positions (offsets), not on-screen boxes: the cards' swap-in animation
    // shifts the boxes while it runs.
    const top = el => {
      let y = 0
      for (let e = el; e; e = e.offsetParent) y += e.offsetTop + (e.offsetParent ? e.offsetParent.clientTop : 0)
      return y
    }
    const align = () => {
      const depth = depthRef.current
      const rule = ruleRef.current
      if (!depth || !rule || target.getBoundingClientRect().left < box.getBoundingClientRect().right) return setDepthGap(null)
      const prev = depth.previousElementSibling
      const above = top(prev) + prev.offsetHeight
      const ruleInDepth = top(rule) + rule.offsetHeight - top(depth)
      setDepthGap(Math.max(0, top(target) + target.offsetHeight - above - ruleInDepth))
    }
    align()
    const ro = new ResizeObserver(align)
    for (const el of [box.parentElement, ...box.parentElement.children, target.parentElement.parentElement]) ro.observe(el)
    return () => ro.disconnect()
  }, [p.slug])

  return (
    <div ref={cardRef} style={card}>
      <div ref={heroRef} className={`hero${loading ? ' loading' : ''}${playing ? ' playing' : ''}`} style={{ position: 'relative', height: HERO_H, background: '#1f1d1c', borderBottom: '2px solid var(--trim)', overflow: 'hidden' }}>
        <img className="hero-bokeh" src={asset('banner-bokeh.webp')} decoding="sync" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55, display: 'block' }} />
        <Headshot key={p.slug} slug={p.slug} version={p.headshotVersion} source={p.headshot} name={p.name} team={v.team} layers={layers} jersey={p.seasons[season] ? p.seasons[season].jersey : null} split={splitIds(layers, p.seasons[season] && p.seasons[season].jerseys)} winkDelay={trophiesRisen(p.awards, shown, trophyRoom)} />
        <HeroLight />
        <div key={`specs-${p.slug}-${v.team}`} className="swap-in" style={{ position: 'absolute', left: 14, top: 12, display: 'flex', alignItems: 'stretch', fontFamily: MONO }}>
          {color && (
            // The real logo, muted at rest (index.css); full colour on hover.
            <div style={{ paddingRight: 10, borderRight: '1px solid #837d76', margin: '-5px 10px -5px 0' }}>
              <button type="button" className="team-switch" aria-label={`${v.teamName || v.team}: switch team`} {...switcher} style={{ display: 'block', padding: 0, margin: 0, background: 'none', border: 'none', cursor: 'pointer' }}>
                <img className="hero-logo" src={asset(`logos/color/${v.team}.png`)} alt={v.team} style={{ display: 'block', width: 44, height: 44, objectFit: 'contain' }} />
              </button>
            </div>
          )}
          {specs.map(([label, value], i) => (
            <span key={label} title={label} style={{ display: 'flex', alignItems: 'center', margin: '13px 0 0', padding: '0 10px', paddingLeft: i === 0 && !color ? 0 : 10, borderRight: i < specs.length - 1 ? '1px solid #837d76' : 'none', fontSize: 12, fontWeight: 600, color: '#ece8e3' }}>
              {value}
              {label === 'AGE' && <span style={{ marginLeft: 3, fontSize: 8, fontWeight: 400, letterSpacing: '.06em', color: '#a09a93' }}>YRS</span>}
            </span>
          ))}
        </div>
        {played && (
          <span key={`played-${p.slug}-${season}`} className={draft ? 'hero-rest' : undefined} title="Games and minutes this season" style={{ position: 'absolute', left: color ? 89 : 14, top: 10, fontFamily: MONO, fontSize: 9, fontWeight: 600, letterSpacing: '.08em', color: '#d9d3cc', whiteSpace: 'nowrap' }}>
            {played.gp}<span style={unit}>GP</span><span style={{ margin: '0 6px', color: '#837d76' }}>·</span>{played.mp.toLocaleString()}<span style={unit}>MIN</span>
          </span>
        )}
        {draft && (
          <span key={`draft-${p.slug}`} className="hero-more" style={{ position: 'absolute', left: color ? 89 : 14, right: 8, top: 10, overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: MONO, fontSize: 9, letterSpacing: '.08em', color: '#b3ada6', whiteSpace: 'nowrap' }}>{draft}</span>
        )}
        {accent && <div className="hero-bar" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, background: accent }} />}
        <h1 ref={nameRef} key={`name-${p.slug}`} className="swap-in" style={{ position: 'absolute', left: 14, bottom: 12, margin: 0, fontSize: nameSize(lines), lineHeight: 1.02, fontWeight: 600, letterSpacing: '-.005em', textShadow: '0 1px 8px rgba(0,0,0,.5)' }}>
          {lines.map(l => <span key={l} style={{ display: 'block', whiteSpace: 'nowrap' }}>{l}</span>)}
        </h1>
        <TrophyCase key={`awards-${p.slug}-${shown}`} awards={p.awards} season={shown} room={trophyRoom} right={portraitW - TROPHY_OVERLAP} away={!!trophy && trophy.slug === p.slug} onOpen={(award, from) => setTrophy({ slug: p.slug, award, season: shown, from })} />
      </div>

      {/* His offensive role in the season on show (Ben's sheet; the regular season's in the
          playoffs): its base role in ink, its tags after it quieter. Held while a season has
          none, so the card doesn't jump as the rail moves. Each part opens the Leaderboard
          on that season with that role picked. */}
      {p.seasons.some(s => s.role) && (
        <div key={`role-${p.slug}-${season}`} className="swap-in" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, padding: '8px 14px', borderBottom: '1px solid #3d3a37', fontFamily: MONO, fontSize: 10, letterSpacing: '.08em', textTransform: 'uppercase', color: '#a09a93', whiteSpace: 'nowrap' }}>
          <span style={{ flex: 'none', fontSize: 8.5, letterSpacing: '.12em', color: '#7a746e' }}>Role</span>
          {sp && sp.role && <span style={{ flex: 'none', margin: '-4px 0', color: '#ece8e3' }}><RoleGlyph role={sp.role} size={18} /></span>}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {sp && sp.role
              ? sp.role.split(' + ').map((part, i) => (
                <span key={part}>
                  {i ? ' + ' : ''}
                  <Link to={{ pathname: '/leaderboard', search: searchInMode(`?season=${sp.season}&role=${encodeURIComponent(rolePart(part))}`, playoffs) }} className="role-link" title={`Every ${rolePart(part)} in ${sp.season.replace('-', '–')}, on the Leaderboard`} style={i ? undefined : { color: '#ece8e3', fontWeight: 600 }}>{part}</Link>
                </span>
              ))
              : '—'}
          </span>
        </div>
      )}

      {/* Remounted per season type: its chosen minimums belong to that type's pools. */}
      <LineupPanel key={p.seasonType} profile={{ ...p, lineups: v.lineups }} accent={accent} />

      {v.chart && (
        <div ref={depthRef} style={{ marginTop: depthGap === null ? 'auto' : depthGap, padding: 14, display: 'flex', flexDirection: 'column', gap: 6, '--team': accent || '#ece8e3' }}>
          <div ref={ruleRef} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid #544f4b', paddingBottom: 5 }}>
            <Link to={`/teams?season=${v.season}&team=${v.team}`} className="team-switch" title="Open on the Team board" style={{ color: '#ece8e3', fontSize: 11, fontWeight: 800, letterSpacing: '.12em' }}>
              {(v.teamName || v.team).toUpperCase()}
            </Link>
            <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '.08em', color: '#a09a93', display: 'flex', gap: 8, alignItems: 'center' }}>
              {v.rotation
                ? <span title="First row: the team's most-used five. Then everyone with an hour on the floor, by minutes">ROTATION · BY MIN</span>
                : <>
                    <span>DEPTH</span>
                    {Object.entries(INJURY).map(([k, c]) => (
                      <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 6, height: 6, background: c }} />{k}</span>
                    ))}
                  </>}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: '0 3px' }}>
            {v.chart.rows.map(row => (
              <div key={row.pos} style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', minWidth: 0 }}>
                <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '.08em', color: '#b3ada6', textAlign: 'center', paddingBottom: 3 }}>{row.pos}</span>
                {row.players.map((pl, i) => {
                  const me = pl.slug === p.slug
                  const Name = pl.hasProfile && !me ? Link : 'span'
                  return (
                    <Name key={pl.espnId || `${pl.name}-${i}`} {...(Name === Link && { to: playerPath(pl.slug), state: v.rotation ? { season: p.seasons[season].season } : undefined, className: 'depth-link' })} {...(me && { className: 'depth-me' })} title={v.rotation ? `${pl.name} · ${pl.minutes} MIN` : pl.name} style={{ fontSize: 10.5, lineHeight: 1.3, fontWeight: me ? 700 : 500, color: me ? '#ece8e3' : pl.status ? '#a09a93' : i > 2 ? '#a09a93' : '#d6d1cb', textAlign: 'center', padding: '3px 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', borderBottom: me ? '2px solid var(--accent)' : '2px solid transparent', background: me ? 'var(--accent-soft)' : 'transparent' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {lastName(pl.name)}
                        {pl.status && <span title={pl.status} style={{ width: 5, height: 5, background: INJURY[pl.status], flex: 'none' }} />}
                      </span>
                    </Name>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      {picking && <TeamPicker profile={p} season={v.season} anchor={picking} onClose={closePicker} />}
      {trophy && trophy.slug === p.slug && <CareerCase awards={p.awards} seasons={p.seasons.map(x => x.season)} name={p.name} focus={trophy.award} season={trophy.season} from={trophy.from} top={HERO_H} onClose={closeCase} />}
    </div>
  )
}
