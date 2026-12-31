import { HEAD } from '../lib/logo.js'
import { teamColor } from '../lib/teams.js'

// The head without its cord: from the nape up over the crown and down to the throat, the neck
// run on into the body.
const BUST = `M${HEAD.slice(HEAD.indexOf('112.1 100.4'))}V170H112.1Z`
const BODY = 'M87 134C80 143 50 146 28 156C12 163 5 178 2 200H198C196 178 190 162 176 154C160 146 142 146 138.5 126Z'
const JERSEY = 'M50 148.5L70 142.5C78 178 136 178 146 144L166 149.5C164 166 168 184 176 200H34C44 184 50 166 50 148.5Z'

// A player with no picture anywhere: the logo's own head on a player's shoulders, flat, all of
// it in shades of his team's colour and quieter than a face. `team`: a code, the first of
// several ('LAC/CLE'); one with no colour gets grey.
export default function NoFace({ team }) {
  const c = teamColor((team || '').split(/[^A-Z]/)[0])
  // The black teams' would be lost on the charcoal.
  const base = !c ? '#6b655e' : c === '#000000' ? '#6d757c' : c
  const skin = `color-mix(in oklab, ${base} 28%, #2f2c2a)`
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }}>
      <g style={{ fill: skin }}>
        <path d={BUST} transform="translate(42 12) scale(.86)" />
        <path d={BODY} />
      </g>
      <path d={JERSEY} style={{ fill: `color-mix(in oklab, ${base} 66%, #3f3b38)` }} />
    </svg>
  )
}
