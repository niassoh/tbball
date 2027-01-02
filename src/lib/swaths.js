// The charts' background: value runs corner to corner, as the marks' colors do, a shade
// darker and warmer toward the bottom left, lighter and cooler toward the top right, so the
// worse end recedes. Colors, not a tint of the site's blue and orange: at this strength a
// tint rounds off to other hues. Nine even bands, each a step or two of color from the next, so
// it shifts rather than stripes. Hard edges: blurred ones looked curved behind the dots.
const BANDS = ['#231c16', '#241f19', '#25211c', '#26221f', 'transparent', '#272626', '#282829', '#292a2d', '#2b2d32']
const edge = i => `${(100 * i) / BANDS.length}%`
export const swaths = (direction = 'to top right') =>
  `linear-gradient(${direction}, ${BANDS.map((c, i) => `${c} ${edge(i)} ${edge(i + 1)}`).join(', ')})`
// Each one alone, barely lighter, to lay over them; and which one a mark sits in, by how far
// along it is (0 to 1).
export const swathLights = (direction = 'to top right') =>
  BANDS.map((_, k) => `linear-gradient(${direction}, transparent ${edge(k)}, rgba(236, 232, 227, .011) ${edge(k)} ${edge(k + 1)}, transparent ${edge(k + 1)})`)
export const swathAt = at => Math.max(0, Math.min(BANDS.length - 1, Math.floor(at * BANDS.length)))
