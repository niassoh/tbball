// Career Trajectories: every player's seasons across the season boards (lib/board.js's
// documents, one per season), as one store the page charts any stat of, by season, age or
// year of career, or against another stat. A row is a season on the board (800+ minutes,
// a playoff run in the playoffs); a season under the floor is a gap.
import { ageIn } from './age.js'
import { singleYear } from './board.js'
import { quantile } from './leaderboard.js'
import { SHOT_VOLUME } from './span.js'

// The year a season ends, as the site writes seasons ('04 for 2003-04).
const yearOf = season => Number(season.slice(0, 4)) + 1

// The documents (any order) as careers. Values and percentiles are each season's own (the
// rolling tracking windows swapped for single seasons, singleYear), in the latest
// document's label order: an older document is read by label name, a stat it lacks null,
// so boards with fewer stats (the historical ones, later) join as they are. Ages are from
// the birth date alone (Feb 1 of the season, uncapped by today, so the season in progress
// reads like the rest): the boards' own `age` is missing for some and another player's for
// a merged name; a career with an age outside 17–45 loses its ages. A player already on the
// first board began before it: his year of career is unknown (`censored`). A row keeps the
// season's offensive role and, traded that season ('2 TM'), the teams he played for.
export const careersOf = docs => {
  const sorted = [...docs].sort((a, b) => (a.season < b.season ? -1 : 1)).map(singleYear)
  const meta = sorted[sorted.length - 1]
  const labels = meta.labels
  const first = sorted[0].season
  const bySlug = new Map()
  const players = []
  for (const doc of sorted) {
    const same = doc.labels.length === labels.length && doc.labels.every((l, k) => l === labels[k])
    const at = same ? null : labels.map(l => { const k = doc.labels.indexOf(l); return k < 0 ? null : k })
    const pick = xs => (same ? xs : at.map(k => (k === null ? null : xs[k] ?? null)))
    for (const p of doc.players) {
      let pl = bySlug.get(p.slug)
      if (!pl) {
        pl = { i: players.length, slug: p.slug, rows: [] }
        bySlug.set(p.slug, pl)
        players.push(pl)
      }
      Object.assign(pl, { name: p.name, headshot: p.headshot, headshotVersion: p.headshotVersion, team: p.team })
      if (p.born) pl.born = p.born
      pl.rows.push({ season: doc.season, year: yearOf(doc.season), team: p.team, teams: p.teams || null, role: p.role || null, mp: p.mp, v: pick(p.v), p: pick(p.p) })
    }
  }
  const rows = []
  for (const pl of players) {
    pl.born = pl.born || null
    pl.censored = pl.rows[0].season === first
    const firstYear = pl.rows[0].year
    const ages = pl.rows.map(r => (pl.born ? Math.floor(ageIn(pl.born, r.season, Infinity)) : null))
    const sane = ages.every(a => a === null || (a >= 17 && a <= 45))
    pl.rows.forEach((r, k) => {
      r.age = sane ? ages[k] : null
      r.cy = pl.censored ? null : r.year - firstYear + 1
      rows.push(r)
    })
  }
  // Each stat's first season with a value.
  const since = labels.map(() => null)
  for (const r of rows) r.v.forEach((x, k) => { if (x !== null && x !== undefined && (since[k] === null || r.season < since[k])) since[k] = r.season })
  const stats = Object.fromEntries(labels.map((l, k) => [l, { ...meta.stats[l], since: since[k] }]))
  return { type: meta.type, seasons: sorted.map(d => d.season), labels, groups: meta.groups, stats, players, bySlug, rows }
}

// A row's place on a time axis.
export const TIME = { season: r => r.year, age: r => r.age, career: r => r.cy }

// Rows averaged as the profile averages a span (lib/span.js spanMean): values weighted by
// minutes, a shooting stat's by minutes times its attempt rate; percentiles by minutes.
const spanOf = (rows, k, vk) => {
  let sv = 0
  let wv = 0
  let sp = 0
  let wp = 0
  for (const r of rows) {
    const x = r.v[k]
    if (x === null || x === undefined || !r.mp) continue
    const shots = vk < 0 ? 1 : r.v[vk]
    if (shots) {
      sv += x * r.mp * shots
      wv += r.mp * shots
    }
    if (r.p[k] !== null && r.p[k] !== undefined) {
      sp += r.p[k] * r.mp
      wp += r.mp
    }
  }
  return { v: wv ? sv / wv : null, p: wp ? Math.round(sp / wp) : null }
}

// A stat for each player's rows (`players`, every player's by default): `{ v, p }`, lined
// up with his rows. Smoothed (`smooth` 3), each season averages itself with his seasons a
// year either side (centred, so a peak stays in its year); a season without the stat stays
// empty rather than borrowing a neighbour's.
export const column = (store, label, smooth = 1, players = store.players) => {
  const k = store.labels.indexOf(label)
  const vk = SHOT_VOLUME[label] ? store.labels.indexOf(SHOT_VOLUME[label]) : -1
  const half = (smooth - 1) / 2
  return players.map(pl => {
    if (k < 0) return { v: pl.rows.map(() => null), p: pl.rows.map(() => null) }
    if (smooth <= 1) return { v: pl.rows.map(r => r.v[k] ?? null), p: pl.rows.map(r => r.p[k] ?? null) }
    const out = pl.rows.map(r => (r.v[k] === null || r.v[k] === undefined ? { v: null, p: null } : spanOf(pl.rows.filter(o => Math.abs(o.year - r.year) <= half), k, vk)))
    return { v: out.map(o => o.v), p: out.map(o => o.p) }
  })
}

// The league's spread at each x (`points`: [x, y], x whole): its 10th, 50th and 90th
// percentiles where at least `least` seasons fall.
export const envelope = (points, least = 20) => {
  const bins = new Map()
  for (const [x, y] of points) {
    if (x === null || y === null) continue
    if (!bins.has(x)) bins.set(x, [])
    bins.get(x).push(y)
  }
  return [...bins].filter(([, ys]) => ys.length >= least).sort((a, b) => a[0] - b[0])
    .map(([x, ys]) => ({ x, n: ys.length, lo: quantile(ys, 0.1), mid: quantile(ys, 0.5), hi: quantile(ys, 0.9) }))
}

// A player's peak in a stat (his best season by percentile, more minutes breaking a tie),
// his best run of three seasons with it (by mean percentile; a season off the board between
// them doesn't break it, as the Leaderboard's runs), and which seasons were 90th or better
// (null without a percentile). Single seasons, whatever the chart's smoothing.
export const peakOf = (store, player, label) => {
  const k = store.labels.indexOf(label)
  const vk = SHOT_VOLUME[label] ? store.labels.indexOf(SHOT_VOLUME[label]) : -1
  const rows = player.rows
  const pc = r => (k < 0 ? null : r.p[k] ?? null)
  let peak = null
  rows.forEach((r, i) => {
    if (pc(r) === null) return
    if (peak === null || pc(r) > pc(rows[peak]) || (pc(r) === pc(rows[peak]) && (r.mp || 0) > (rows[peak].mp || 0))) peak = i
  })
  const with_ = rows.map((r, i) => i).filter(i => pc(rows[i]) !== null)
  let run = null
  for (let j = 0; j + 3 <= with_.length; j++) {
    const span = spanOf(with_.slice(j, j + 3).map(i => rows[i]), k, vk)
    if (span.p !== null && (!run || span.p > run.p)) run = { from: with_[j], to: with_[j + 2], ...span }
  }
  return { peak, run, elite: rows.map(r => (pc(r) === null ? null : pc(r) >= 90)) }
}

// A career's shape in a stat (`pk`, its peakOf): when he peaked, how high his prime ran, how
// long he lasted, whether he's still rising. The Careers explorer browses by them. A career
// begun before the first board (`censored`) may have peaked before it, so is never a late
// peak; an early one holds (anything before was earlier still).
export const SHAPES = [
  ['early', 'Early peak', 'His best season at 24 or younger'],
  ['late', 'Late peak', 'His best season at 30 or older, in a career begun on the boards'],
  ['elite', 'Elite prime', 'His best three seasons in a row average the 90th percentile or better'],
  ['long', 'Longevity', '15 seasons or more on the boards'],
  ['rising', 'Rising', 'His best season is the latest one']
]
export const shapesOf = (store, pl, pk) => {
  const out = new Set()
  const rows = pl.rows
  const top = pk.peak === null ? null : rows[pk.peak]
  if (top && top.age !== null && top.age <= 24) out.add('early')
  if (top && top.age !== null && top.age >= 30 && !pl.censored) out.add('late')
  if (pk.run && pk.run.p >= 90) out.add('elite')
  if (rows.length >= 15) out.add('long')
  if (top && rows.length > 1 && pk.peak === rows.length - 1 && top.season === store.seasons[store.seasons.length - 1]) out.add('rising')
  return out
}

// Each player's percentile in every stat over his career, by minutes (so his prime counts
// most), null where he never had it: his game and its level in one line. Built once a store.
const profiles = new WeakMap()
const profilesOf = store => {
  if (!profiles.has(store)) {
    profiles.set(store, store.players.map(pl => store.labels.map((l, k) => {
      let s = 0
      let w = 0
      for (const r of pl.rows) if (r.mp && r.p[k] !== null && r.p[k] !== undefined) { s += r.p[k] * r.mp; w += r.mp }
      return w ? s / w : null
    })))
  }
  return profiles.get(store)
}

// The careers most like his, closest first: the smallest mean gap between profiles, over
// the stats both have (SHARED at least, so a career from before the tracking stats isn't
// matched on a handful of numbers).
const SHARED = 12
export const alikeOf = (store, pl, n = 24) => {
  const all = profilesOf(store)
  const mine = all[pl.i]
  return store.players.filter(o => o !== pl).map(o => {
    let gap = 0
    let m = 0
    all[o.i].forEach((b, k) => { if (b !== null && mine[k] !== null) { gap += Math.abs(b - mine[k]); m++ } })
    return [o, m >= SHARED ? gap / m : Infinity]
  }).filter(([, d]) => d < Infinity).sort((a, b) => a[1] - b[1]).slice(0, n).map(([o]) => o)
}

// Everyone who shared a team with him in a season on the boards, most seasons together
// first (a traded season counts each of its teams).
const stints = r => (r.teams || [r.team]).filter(t => t && !/TM$/.test(t)).map(t => `${r.season} ${t}`)
export const teammatesOf = (store, pl) => {
  const his = new Set(pl.rows.flatMap(stints))
  return store.players.filter(o => o !== pl)
    .map(o => [o, o.rows.filter(r => stints(r).some(s => his.has(s))).length])
    .filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([o]) => o)
}

// A raw axis's values: the league's middle 98%, so a handful of extreme seasons don't
// squeeze every career into the middle of the frame (they run off its edge instead).
export const middle98 = vs => {
  const lo = quantile(vs, 0.01)
  const hi = quantile(vs, 0.99)
  return vs.filter(v => v >= lo && v <= hi)
}

// The years a time chart spans: the shown players' (`mine`; the league's when there are
// none), eight at least, never past the league's own (no age 18 when no one on the boards
// was 18), edge to edge.
export const domainOf = (mine, league) => {
  const xs = mine.length ? mine : league
  if (!xs.length) return [0, 1]
  const lo = Math.min(...league)
  const hi = Math.max(...league)
  let d0 = Math.max(lo, Math.min(...xs))
  let d1 = Math.min(hi, Math.max(...xs))
  if (d1 - d0 < 8) {
    d1 = Math.min(hi, d0 + 8)
    d0 = Math.max(lo, d1 - 8)
  }
  return [d0, d1]
}

// A line drawn up to `t` along x (its points' xs, in order): where its head is. On the
// segment it's crossing, `f` of the way from point j - 1 to point j; past its last point,
// that point (`done`); before its first, nowhere (null).
export const headAt = (xs, t) => {
  if (!xs.length || t < xs[0]) return null
  const j = xs.findIndex(a => a > t)
  return j < 0 ? { j: xs.length - 1, f: 0, done: true } : { j, f: (t - xs[j - 1]) / (xs[j] - xs[j - 1]), done: false }
}

// Where a percentile sits on a percentile axis (0–1): partly the even scale and partly a
// normal curve's, so the ends open up (the 98th to the 99th is a longer step than the
// 54th to the 55th) without the middle collapsing. `normalQ` is the normal's quantile
// (Acklam's rational approximation, good to about 1e-9); the curve is clipped at the
// 0.5th and 99.5th percentiles.
const A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
const B = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
const C = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
const D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
export const normalQ = q => {
  if (q < 0.02425) {
    const t = Math.sqrt(-2 * Math.log(q))
    return (((((C[0] * t + C[1]) * t + C[2]) * t + C[3]) * t + C[4]) * t + C[5]) / ((((D[0] * t + D[1]) * t + D[2]) * t + D[3]) * t + 1)
  }
  if (q > 1 - 0.02425) return -normalQ(1 - q)
  const u = q - 0.5
  const r = u * u
  return ((((((A[0] * r + A[1]) * r + A[2]) * r + A[3]) * r + A[4]) * r + A[5]) * u) / (((((B[0] * r + B[1]) * r + B[2]) * r + B[3]) * r + B[4]) * r + 1)
}
const CURVE = 0.6
const EDGE_Z = normalQ(0.995)
export const pctlPos = p => {
  const q = Math.max(0.005, Math.min(0.995, p / 100))
  return (1 - CURVE) * (p / 100) + CURVE * (0.5 + normalQ(q) / (2 * EDGE_Z))
}
