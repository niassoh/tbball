import { MONO } from '../lib/format.js'

const DIM = '#a09a93'
const EDGE = '#544f4b'

// Playoffs minus regular season, a regular season minus the one before, or (`recent`) the
// last 30 days minus the season they're in: a small switch
// beside the season toggle, so the toggle stays the choice that matters; off (greyed, in its
// place) where there's nothing to set against. VS REG and VS FULL are held to VS PREV's width, so a switch
// of mode doesn't move the season toggle; on a phone it reads Δ alone (index.css .lb-vs).
// `who`: whose seasons the tip names, a player's (the Leaderboard) or a team's; `n`: the
// seasons a combined span sets against as many before it; `lacking`: the span's first season
// and the site's, when there aren't `n` seasons between them, said on the greyed switch.
const dash = season => season.replace('-', '–')
export default function DeltaToggle({ on, set, disabled, playoffs, recent = false, who = 'player', n = 1, lacking = null }) {
  const whose = who === 'team' ? "Each team's" : "Each player's"
  const tip = playoffs ? `${whose} playoffs minus ${who === 'team' ? 'its' : 'his'} regular season`
    : recent ? 'Each player\'s last 30 days minus his full season'
    : lacking ? (lacking.first === lacking.earliest ? `No season before ${dash(lacking.first)} here to set it against` : `Needs the ${n} seasons before ${dash(lacking.first)}; the earliest here is ${dash(lacking.earliest)}`)
    : n > 1 ? `${whose} ${n} seasons minus the ${n} before them`
    : who === 'team' ? "Each team's season minus its season before" : "Each player's season minus his season before"
  return (
    <button type="button" aria-pressed={on} aria-label={playoffs ? 'Δ vs regular season' : recent ? 'Δ vs full season' : 'Δ vs previous season'} disabled={disabled} onClick={() => set(!on)} title={tip}
      style={{ height: 26, display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0 9px', border: `1px solid ${on ? 'var(--accent)' : EDGE}`, background: 'transparent', color: on ? 'var(--accent)' : DIM, fontFamily: MONO, fontSize: 10, fontWeight: on ? 700 : 400, letterSpacing: '.08em', opacity: disabled ? 0.35 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}>
      <span aria-hidden="true" style={{ width: 6, height: 6, border: '1px solid currentColor', background: on ? 'currentColor' : 'transparent' }} />
      Δ<span className="lb-vs" style={{ minWidth: '4.8em' }}>VS {playoffs ? 'REG' : recent ? 'FULL' : 'PREV'}</span>
    </button>
  )
}
