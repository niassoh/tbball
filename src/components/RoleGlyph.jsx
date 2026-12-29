import { ROLES } from '../lib/role.js'

// A line glyph for each offensive role and tag (lib/role.js ROLES), drawn as a coach would
// diagram it and in the Footprint glyphs' hand (FootprintGlyph.jsx): 28×28, one stroke, in
// currentColor. A solid dot is the player, a dashed line his run or the pass to him, the
// curve the three-point line. Always beside the role's name: alone they'd need decoding.
const Dot = ({ x, y, r = 2.4 }) => <circle cx={x} cy={y} r={r} fill="currentColor" stroke="none" />
const Arc = () => <path d="M3 19 Q14 1 25 19" />

const GLYPHS = {
  // Everything starts with him: three ways out of one ball.
  'Primary Creator': <><Dot x={14} y={22} r={3.4} /><path d="M14 16 L14 4 M10.8 7.2 L14 4 L17.2 7.2" /><path d="M9.5 18 L4 11 M4 15.4 L4 11 L8.4 11" /><path d="M18.5 18 L24 11 M24 15.4 L24 11 L19.6 11" /></>,
  // The ball swings to him and he goes.
  'Secondary Creator': <><circle cx={5} cy={21} r={2.4} /><path d="M9.5 21 L16 21" strokeDasharray="2 2.6" /><Dot x={20} y={21} r={3.4} /><path d="M20 15 L20 4 M16.8 7.2 L20 4 L23.2 7.2" /></>,
  // The middle link.
  Connector: <><circle cx={5} cy={20} r={2.6} /><circle cx={23} cy={20} r={2.6} /><Dot x={14} y={9} r={3.4} /><path d="M11.6 12.2 L7 17.6 M16.4 12.2 L21 17.6" /></>,
  // Off a screen and up into the shot.
  'Movement Shooter': <><path d="M4 24 Q4 9 18 9" strokeDasharray="2.4 2.6" /><path d="M15.5 5.8 L18.8 9 L15.5 12.2" /><Dot x={23.4} y={9} r={2.8} /><path d="M10 21 L17 14 M13.5 17.5 L17 21" /></>,
  // Feet set on the line, waiting.
  'Spot-Up Shooter': <><Arc /><Dot x={14} y={10} /><circle cx={14} cy={10} r={5.4} /><path d="M10 24 L12.4 24 M15.6 24 L18 24" /></>,
  // Out of the paint, past the line.
  'Stretch / Pick-and-Pop': <><path d="M3 12 Q14 28 25 12" transform="rotate(180 14 14)" /><path d="M8 25 L20 25 M14 25 L14 20" /><path d="M14 17.5 L14 9.5" strokeDasharray="2 2" /><Dot x={14} y={4} r={2.8} /></>,
  // On the elbow.
  'Mid-Range': <><path d="M8 25 L8 9 L20 9 L20 25" /><path d="M8 9 Q14 2 20 9" /><Dot x={20} y={18} r={3} /><path d="M15.5 18 L11.5 18 M13 16 L11 18 L13 20" /></>,
  // On the block, turning in to the hoop.
  'Post-Up': <><path d="M4 4 L24 4 M8 4 L8 25 M20 4 L20 25" /><circle cx={14} cy={7.6} r={2.4} /><Dot x={20} y={19} r={3.4} /><path d="M15.4 19 L14 19 L14 13 M11.4 15.4 L14 12.8 L16.6 15.4" /></>,
  // A shot from each range: at the hoop, in between and past the line.
  'Mixed Scorer': <><Arc /><path d="M10 25 L18 25" /><Dot x={14} y={21} /><Dot x={9} y={15.6} /><Dot x={20.5} y={5.5} /></>,
  // Down through the hoop.
  'Rim Finisher': <><path d="M4 14 L24 14 M8 14 L10 25 L18 25 L20 14 M9 19.5 L19 19.5" /><Dot x={14} y={4.6} r={3} /><path d="M14 9.4 L14 11.4" /></>,
  // Pulls the floor wide.
  Spacer: <><Arc /><path d="M4 24 L24 24 M7 21 L4 24 L7 27 M21 21 L24 24 L21 27" /></>,
  // A cut behind everyone to the hoop.
  'Off-Ball Finisher': <><path d="M13 9 L25 9 M15 9 L16 16 L22 16 L23 9" /><path d="M4 7 Q4 23 14.5 21.5" strokeDasharray="2.4 2.6" /><path d="M12.6 18.4 L16 21.2 L13 24.6" /><Dot x={4} y={4.4} /></>,
  // His own dribble gets him there.
  'Self-Creator': <><Dot x={6} y={23} r={3} /><path d="M8 18 L15 18 L10 12 L20 12 L20 4 M16.8 7.2 L20 4 L23.2 7.2" /></>,
  // The ball off the glass, two hands up for it.
  'Board-Man': <><rect x={4} y={3} width={20} height={11} /><rect x={10.5} y={6.5} width={7} height={4.5} /><Dot x={14} y={19} r={2.6} /><path d="M7.5 25 L7.5 20 L10 17.4 M20.5 25 L20.5 20 L18 17.4" /></>
}

export default function RoleGlyph({ role, size = 22 }) {
  const at = GLYPHS[role] ? role : ROLES.find(r => role && role.startsWith(r))
  if (!GLYPHS[at]) return null
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="square" strokeLinejoin="miter" style={{ display: 'block', flex: 'none' }} aria-hidden="true">
      {GLYPHS[at]}
    </svg>
  )
}
