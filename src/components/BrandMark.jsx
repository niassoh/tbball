import { HEAD } from '../lib/logo.js'

// The Thinking Basketball logo, linking back to the main site from each page's top left:
// a head in profile, a light bulb in it on its cord, the bulb's glass a basketball. Drawn
// as strokes: the head and cord one line (the centre of a trace of the site's logo), the
// bulb rebuilt from circles and arcs. Under the pointer the bulb is lit: the ball glowing
// orange with its seams gone dark, in a warm halo, rays round it (index.css .brand).

// The bulb's glass (the ball and its neck), the line where they meet, the ball's seams
// (clipped to the ball), and the two bands of its base.
const GLASS = 'M62.2 71.4A22.2 22.2 0 1 1 85.9 71.4V84.3Q85.9 87.3 82.9 87.3H65.2Q62.2 87.3 62.2 84.3Z'
const CHORD = 'M62.2 73.4H85.9'
const SEAMS = 'M74.1 30V74M51.8 49Q74 45.2 96.3 49M65.6 33.3Q69.6 39 69.9 46.5M82.6 33.3Q78.6 39 78.3 46.5M69.6 49Q63 55.5 57.5 64.8M78.6 49Q85.2 55.5 90.7 64.8'
const BASE = 'M65.1 92.1H83.1M67.2 96.6H80.9'
// Rays round the top of the ball, from 28 to 37 out from its centre.
const RAYS = [-165, -135, -105, -75, -45, -15].map(a => {
  const c = Math.cos((a * Math.PI) / 180)
  const s = Math.sin((a * Math.PI) / 180)
  return `M${(74.05 + 28 * c).toFixed(1)} ${(52.6 + 28 * s).toFixed(1)}L${(74.05 + 37 * c).toFixed(1)} ${(52.6 + 37 * s).toFixed(1)}`
}).join('')

const Bulb = ({ seams, chord }) => <>
  <path d={CHORD} stroke={chord} strokeWidth={2} />
  <path d={SEAMS} stroke={seams} strokeWidth={3.4} clipPath="url(#bm-ball)" />
</>

export default function BrandMark() {
  return (
    <a className="brand" href="https://thinkingbasketball.net/" aria-label="Thinking Basketball">
      <svg viewBox="0 0 134.1 147.86" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <clipPath id="bm-ball"><circle cx={74.05} cy={52.6} r={22.4} /></clipPath>
          <radialGradient id="bm-glow" cx={72} cy={47} r={30} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffe2a0" />
            <stop offset=".45" stopColor="#f59a3e" />
            <stop offset="1" stopColor="#c95f22" />
          </radialGradient>
          <radialGradient id="bm-halo">
            <stop offset="0" stopColor="#ffb85c" stopOpacity=".7" />
            <stop offset=".5" stopColor="#ff9a3c" stopOpacity=".22" />
            <stop offset="1" stopColor="#ff9a3c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="bm-halo" cx={74.05} cy={55} r={46} fill="url(#bm-halo)" />
        {/* pathLength 1: the patron gate draws the outline in (index.css .gate .bm-line). */}
        <g className="bm-base" stroke="currentColor">
          <path className="bm-line" d={HEAD} strokeWidth={3.8} pathLength={1} />
          <path className="bm-line" d={BASE} strokeWidth={3.8} pathLength={1} />
          <path className="bm-line" d={GLASS} strokeWidth={3.8} pathLength={1} />
          <Bulb seams="currentColor" chord="currentColor" />
        </g>
        <g className="bm-lit">
          <path d={GLASS} fill="url(#bm-glow)" stroke="#ffe9bd" strokeWidth={3.8} />
          <Bulb seams="#4a2410" chord="#8a4a1c" />
        </g>
        <path className="bm-rays" d={RAYS} stroke="#ffd27a" strokeWidth={4.5} />
      </svg>
    </a>
  )
}
