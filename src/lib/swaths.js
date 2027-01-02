// The charts' background: value runs corner to corner, as the marks' colors do, a shade
// darker and warmer toward the bottom left, lighter and cooler toward the top right, so the
// worse end recedes. Colors, not a tint of the site's blue and orange: at this strength a
// tint rounds off to other hues. Nine bands, each a step or two of color from the next, so
// it shifts rather than stripes. Hard edges: blurred ones looked curved behind the dots.
const BANDS = ['#231c16', '#241f19', '#25211c', '#26221f', 'transparent', '#272626', '#282829', '#292a2d', '#2b2d32']
// `at`: where along the diagonal each band but the last ends.
export const swaths = (direction = 'to top right', at = [18.5, 27.5, 36.5, 45.5, 54.5, 63.5, 72.5, 81.5].map(p => `${p}%`)) =>
  `linear-gradient(${direction}, ${BANDS.map((c, i) => `${c} ${at[i - 1] ?? '0%'} ${at[i] ?? '100%'}`).join(', ')})`
