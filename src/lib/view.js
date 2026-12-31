import { searchInMode, readMode } from './mode.js'

// A board's view in its URL (useViewUrl.js): what's picked on it, each left out where it's the
// board's own, so a bare address is the board as it comes and any other can be linked to.

// Seasons, one or a span: 2024-25, 2020-21..2024-25.
export const spanParam = s => (s.from === s.to ? s.from : `${s.from}..${s.to}`)
export const readSpan = text => {
  const m = /^(\d{4}-\d{2})(?:\.\.(\d{4}-\d{2}))?$/.exec(text || '')
  if (!m) return null
  const [from, to] = [m[1], m[2] || m[1]].sort()
  return { from, to }
}

// Runs' lengths, in seasons.
export const ERAS = [3, 5, 7]

// The rows of a span: one a season (single), the best of them (peak), or together.
export const readEach = text => (text === 'peak' ? 'peak' : text === 'single')

// Ages, one or a range, within `ages`: 25, 25-29.
export const agesParam = a => (a.from === a.to ? String(a.from) : `${a.from}-${a.to}`)
export const readAges = (text, ages) => {
  const m = /^(\d+)(?:-(\d+))?$/.exec(text || '')
  if (!m) return null
  const [from, to] = [Number(m[1]), Number(m[2] || m[1])].sort((a, b) => a - b)
  return ages.includes(from) && ages.includes(to) ? { from, to } : null
}

// A share, one of `shares`, as a percent (.25: 25), or null.
export const readShare = (text, shares) => shares.find(s => String(s * 100) === text) || null

// The columns' own filters, a param each: top=ScoreVal:25.
export const filtersParam = filters => Object.entries(filters).map(([l, share]) => `${l}:${share * 100}`)
export const readFilters = (texts, shares) => Object.fromEntries(texts.map(t => {
  const at = t.lastIndexOf(':')
  return [t.slice(0, at), readShare(t.slice(at + 1), shares)]
}).filter(([l, share]) => l && share))

// A query with the view's params set (a list: one each) or, where empty, dropped; the mode
// and any other param kept.
export const searchOf = (search, view) => {
  const q = new URLSearchParams(search)
  for (const [k, v] of Object.entries(view)) {
    q.delete(k)
    for (const x of [v].flat()) if (x) q.append(k, x)
  }
  return searchInMode(q.toString(), readMode(search))
}
