// The Leaderboard's board: rows built from one or more season documents (thinking-bball
// lib/profile.js leaderboard, leaderboardDelta), in the documents' shape (`labels`,
// `stats`, `groups`, and players with values `v` and percentiles `p` in label order),
// each row with an `id` (his slug, or slug|season when a player has a row per season)
// and the `season` it stands for (the span's last, for a combined row).
import { fmt } from './format.js'
import { quantile } from './leaderboard.js'
import { SHOT_VOLUME, liftOver } from './span.js'
import { mainRole } from './role.js'

// A value's percentile among a pool: the share of the pool strictly worse, as the stats
// sheet and thinking-bball lib/percentile.js count it.
export const percentileOf = (value, pool, lowerBetter = false) => {
  const nums = pool.filter(v => v !== null)
  if (!nums.length || value === null) return null
  const worse = nums.filter(v => (lowerBetter ? v > value : v < value)).length
  return Math.round((worse / nums.length) * 100)
}

// The Player group: each row's age (the site's own, in the season: lib/age.js liveAges),
// listed height in inches (`ht`), salary in dollars and that as a share of the season's
// salary cap (`capPct`) as stats, for the chart's axes only
// (`axesOnly`: not one of the table's tabs); their percentiles are a style's (neither end
// is better).
const PLAYER = [
  ['Age', p => p.age, { dec: 1, neutral: true }],
  ['Height', p => p.ht, { dec: 0, neutral: true, feet: true }],
  ['Salary', p => p.salary, { dec: 0, neutral: true, money: true, desc: 'His salary that season' }],
  ['Salary % Cap', p => p.capPct, { dec: 1, neutral: true, pct: true, desc: "His salary as a share of that season's salary cap" }]
]
export const withPlayer = doc => {
  if (doc.labels.includes('Height')) return doc
  // Age is a stat of the file's Team category on the season boards: there once, then.
  const own = PLAYER.filter(([l]) => !doc.labels.includes(l))
  const names = own.map(([l]) => l)
  const vals = doc.players.map(p => own.map(([, get]) => get(p) ?? null))
  // Sorted once and counted by halving (countBelow, as ranked): runs make thousands of rows.
  const pools = own.map((_, k) => Float64Array.from(vals.map(v => v[k]).filter(v => v !== null)).sort())
  const pct = (v, k) => (v === null || !pools[k].length ? null : Math.round((countBelow(pools[k], v, true) / pools[k].length) * 100))
  return {
    ...doc,
    labels: [...doc.labels, ...names],
    stats: { ...doc.stats, ...Object.fromEntries(own.map(([l, , st]) => [l, st])) },
    groups: [...doc.groups, { id: 'player', name: 'Player', stats: names, axesOnly: true }],
    players: doc.players.map((p, i) => ({ ...p, v: [...p.v, ...vals[i]], p: [...p.p, ...vals[i].map(pct)] }))
  }
}

// A regular season's document with its rolling-window shooting stats (the sheet's 3yr)
// replaced by that season alone (the document's hidden `1yr` columns), values and
// percentiles, for views over many seasons, whose windows would overlap. A stat with no
// single season on file keeps its window.
export const singleYear = doc => {
  const at = new Map(doc.labels.map((l, k) => [l, k]))
  const swaps = doc.labels.map((l, k) => [k, at.get(`1yr ${l}`)]).filter(([, j]) => j !== undefined)
  if (!swaps.length) return doc
  const stats = { ...doc.stats }
  for (const [k] of swaps) stats[doc.labels[k]] = { ...stats[doc.labels[k]], years: null }
  const swap = xs => {
    const out = [...xs]
    for (const [k, j] of swaps) out[k] = xs[j]
    return out
  }
  return { ...doc, stats, players: doc.players.map(p => ({ ...p, v: swap(p.v), p: swap(p.p) })) }
}

// Each player-season in the documents its own row, ranked as its season ranked it.
export const eachSeason = docs => {
  const meta = docs[docs.length - 1]
  const many = docs.length > 1
  const players = docs.flatMap(d => d.players.map(p => ({ ...p, id: many ? `${p.slug}|${d.season}` : p.slug, season: d.season })))
  return { ...meta, many, players }
}

// Of rows ranked best first, each player's (or team's, `keyOf`) first: his peak in the stat
// they're ranked by. One `fits` (the team or role picked) comes before a better one that doesn't.
export const peakRows = (best, keyOf, fits = () => true) => {
  const top = new Map()
  for (const row of best) {
    const had = top.get(keyOf(row))
    if (!had || (!fits(had) && fits(row))) top.set(keyOf(row), row)
  }
  return [...top.values()]
}

// One player's seasons (`entries`: [{ doc, p }]) as one: games and minutes summed, every
// stat averaged as the profile averages a span (lib/span.js spanMean): weighted by
// minutes, a shooting stat by minutes times its attempt rate that season (LIFT from the
// model's own run on the span, where there is one: liftOver), a season
// without the stat (or its attempt rate) left out. Lonestar's columns (`stats`, thinking-bball
// lib/profile.js LONESTAR_COLUMNS): a side by its own minutes (`weight`), its minutes
// added up (`sum`), and a change taken again from the combined sides (`diff`).
// A document's label positions, found once (eras average thousands of rows).
const POSITIONS = new WeakMap()
const positionsOf = doc => {
  if (!POSITIONS.has(doc)) POSITIONS.set(doc, new Map(doc.labels.map((l, k) => [l, k])))
  return POSITIONS.get(doc)
}
// Where each of `labels` sits in a document, and its volume stat (SHOT_VOLUME, or a side's
// `weight`), -1 for none: looked up once per document and label list, not per row.
const COLUMNS = new WeakMap()
const columnsOf = (doc, labels, stats) => {
  if (!COLUMNS.has(doc)) COLUMNS.set(doc, new WeakMap())
  const byLabels = COLUMNS.get(doc)
  if (!byLabels.has(labels)) {
    const at = positionsOf(doc)
    const col = labels.map(l => at.get(l) ?? -1)
    const vol = labels.map(l => {
      const volume = SHOT_VOLUME[l] || (stats[l] || {}).weight
      return volume ? at.get(volume) ?? -1 : null
    })
    byLabels.set(labels, { col, vol })
  }
  return byLabels.get(labels)
}

// A row's minutes by team: a season's own, a season he was traded in by its `splits` (without
// them, evenly between its teams); a combined row's summed.
export const stintsOf = p => p.stints || (p.splits ? Object.fromEntries(p.splits.map(s => [s.team, s.mp || 0])) : p.teams ? Object.fromEntries(p.teams.map(t => [t, (p.mp || 0) / p.teams.length])) : { [p.team]: p.mp || 0 })
const addStints = (m, s) => Object.entries(s).reduce((a, [t, mp]) => ({ ...a, [t]: (a[t] || 0) + mp }), m)

const combineOne = (entries, labels, stats = {}) => {
  const last = entries[entries.length - 1].p
  // His age over the seasons: the plain mean of theirs (25 to 28 reads 26.5), in the Age
  // stat too, not weighted by minutes as the other stats are.
  const ages = entries.map(({ p }) => p.age).filter(a => a !== null && a !== undefined)
  const age = ages.length ? ages.reduce((a, b) => a + b, 0) / ages.length : null
  const teams = [...new Set(entries.flatMap(({ p }) => p.teams || [p.team]).filter(t => !/TM$/.test(t)))]
  const at = entries.map(({ doc }) => columnsOf(doc, labels, stats))
  const years = entries.map(({ doc, p }) => ({ year: Number(doc.season.slice(0, 4)), liftSpans: p.liftSpans }))
  const v = labels.map((l, j) => {
    const lift = liftOver(l, years)
    if (lift !== null) return lift
    const { weight: by, sum: added } = stats[l] || {}
    let sum = 0
    let weight = 0
    entries.forEach(({ p }, i) => {
      const k = at[i].col[j]
      const x = k === -1 ? null : p.v[k]
      if (x === null || !p.mp) return
      const vk = at[i].vol[j]
      const shots = vk === null ? 1 : p.v[vk] ?? null
      if (!shots) return
      const w = by ? shots : p.mp * shots
      sum += added ? x : x * w
      weight += w
    })
    return !weight ? null : added ? sum : sum / weight
  })
  labels.forEach((l, k) => {
    const pair = stats[l] && stats[l].diff
    if (!pair) return
    const [a, b] = pair.map(x => v[labels.indexOf(x)])
    v[k] = a === null || b === null ? null : a - b
  })
  if (labels.includes('Age')) v[labels.indexOf('Age')] = age
  // Lonestar's stars over his seasons: each team's same stars as one, their seasons joined.
  const stars = {}
  for (const { p } of entries) {
    for (const [gid, parts] of Object.entries(p.stars || {})) {
      const into = (stars[gid] = stars[gid] || [])
      for (const pt of parts) {
        const key = `${pt.team}|${pt.stars.map(t => t.name).join()}`
        const held = into.find(x => x.key === key)
        if (held) held.seasons = [...new Set([...held.seasons, ...pt.seasons])].sort()
        else into.push({ ...pt, key })
      }
    }
  }
  return {
    slug: last.slug,
    id: last.slug,
    name: last.name,
    team: teams.length > 1 ? `${teams.length} TM` : teams[0] || last.team,
    // A player who moved: his minutes with each team (the Leaderboard chart's TEAMS).
    ...(teams.length > 1 ? { teams, stints: entries.reduce((m, { p }) => addStints(m, stintsOf(p)), {}) } : {}),
    pos: last.pos,
    role: mainRole(entries.map(({ p }) => p)),
    age,
    gp: entries.reduce((a, { p }) => a + (p.gp || 0), 0),
    mp: entries.reduce((a, { p }) => a + (p.mp || 0), 0),
    headshot: last.headshot,
    headshotVersion: last.headshotVersion,
    seasons: entries.map(({ doc }) => doc.season),
    ...(Object.keys(stars).length ? { stars } : {}),
    v
  }
}

// The board by team (the Leaderboard's TEAMS): each team's row its players' averaged, by their
// minutes there, a shooting stat by its attempts as well (SHOT_VOLUME; not on a board of
// changes, whose attempts are changes too), Lonestar's minutes added up and its changes taken
// from the averaged sides. A player who moved counts for each of his teams, at his values over
// all of them. Percentiles are among the teams, `gp` is how many players a team has here, and
// `members` are their rows, with their minutes there.
export const teamBoard = (doc, players) => {
  const by = new Map()
  for (const p of players) {
    for (const [team, mp] of Object.entries(stintsOf(p))) {
      if (!/^[A-Z]{3}$/.test(team)) continue
      const split = (p.splits || []).find(s => s.team === team)
      by.set(team, [...(by.get(team) || []), { ...p, mp, gp: split ? split.gp : p.gp, share: p.mp ? mp / p.mp : 0 }])
    }
  }
  const { labels, stats } = doc
  const changes = !!doc.change || doc.type === 'delta'
  const { vol } = columnsOf(doc, labels, stats)
  const mean = (rows, of, weigh) => {
    let sum = 0
    let weight = 0
    for (const p of rows) {
      const x = of(p)
      const w = weigh(p)
      if (x === null || x === undefined || !w) continue
      sum += x * w
      weight += w
    }
    return weight ? sum / weight : null
  }
  const rows = [...by].map(([team, members]) => {
    const v = labels.map((l, k) => {
      const of = p => p.v[k]
      if (changes || vol[k] === null) {
        if (changes || !stats[l].sum) return mean(members, of, p => p.mp)
        const there = members.filter(p => of(p) !== null)
        return there.length ? there.reduce((a, p) => a + of(p) * p.share, 0) : null
      }
      return mean(members, of, p => (stats[l].weight ? p.share : p.mp) * (p.v[vol[k]] || 0))
    })
    if (!changes) {
      labels.forEach((l, k) => {
        if (!stats[l].diff) return
        const [a, b] = stats[l].diff.map(x => v[labels.indexOf(x)])
        v[k] = a === null || b === null ? null : a - b
      })
    }
    return { id: team, slug: team, name: team, team, members, age: mean(members, p => p.age, p => p.mp), gp: new Set(members.map(p => p.slug)).size, mp: Math.round(members.reduce((a, p) => a + p.mp, 0)), v, p: [] }
  })
  return { ...doc, many: false, eras: undefined, players: ranked(labels, stats, rows) }
}

// How many of an ascending list sit below v (strict), or at or below it.
const countBelow = (sorted, v, strict) => {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (strict ? sorted[mid] < v : sorted[mid] <= v) lo = mid + 1
    else hi = mid
  }
  return lo
}

// Each row's percentile in every stat among the rows (the way the stat helps; a style
// stat as is): percentileOf's share strictly worse, counted on each stat's sorted values
// (eras run to thousands of rows).
const ranked = (labels, stats, players) => {
  labels.forEach((l, k) => {
    const pool = Float64Array.from(players.map(p => p.v[k]).filter(v => v !== null)).sort()
    const lower = !!stats[l].lowerBetter
    for (const p of players) {
      const v = p.v[k]
      const worse = v === null ? null : lower ? pool.length - countBelow(pool, v, false) : countBelow(pool, v, true)
      p.p[k] = worse === null || !pool.length ? null : Math.round((worse / pool.length) * 100)
    }
  })
  return players
}

const bySlug = docs => {
  const out = new Map()
  for (const doc of docs) for (const p of doc.players) out.set(p.slug, [...(out.get(p.slug) || []), { doc, p }])
  return out
}

// One row per player over the documents' seasons, ranked among the combined rows. A
// combined Footprint swing is his seasons' swings averaged; whether it clears the noise
// can't be told from them, so it carries no mark.
export const combined = docs => {
  const meta = docs[docs.length - 1]
  const players = [...bySlug(docs).values()].map(entries => ({ ...combineOne(entries, meta.labels, meta.stats), season: meta.season, p: [] }))
  return { ...meta, combined: true, players: ranked(meta.labels, meta.stats, players) }
}

// Every player's eras of `n` seasons: each run of n of his seasons in a row on the board
// (`docs` in season order; a season he spent under the minutes floor isn't on it, so a run
// can stretch past n years), one row apiece (`era`: its first and last season), averaged
// as a combined span is, ranked among all of them.
export const eras = (docs, n) => {
  const meta = docs[docs.length - 1]
  const players = []
  for (const entries of bySlug(docs).values()) {
    for (let i = 0; i + n <= entries.length; i++) {
      const run = entries.slice(i, i + n)
      const era = [run[0].doc.season, run[n - 1].doc.season]
      const row = combineOne(run, meta.labels, meta.stats)
      players.push({ ...row, id: `${row.slug}|${era.join('..')}`, season: era[1], era, p: [] })
    }
  }
  return { ...meta, combined: true, eras: n, players: ranked(meta.labels, meta.stats, players) }
}

// Each player's best era for two stats (labels `x`, `y`): the one with the highest
// percentiles in both together (each read the way it helps), for the scatter, which would
// otherwise draw thousands of eras. Eras missing either stat are left out.
export const bestEras = (doc, x, y) => {
  const kx = doc.labels.indexOf(x)
  const ky = doc.labels.indexOf(y)
  const best = new Map()
  for (const p of doc.players) {
    const a = p.p[kx]
    const b = p.p[ky]
    if (a === null || a === undefined || b === null || b === undefined) continue
    const held = best.get(p.slug)
    if (!held || a + b > held.score) best.set(p.slug, { p, score: a + b })
  }
  return { ...doc, players: [...best.values()].map(b => b.p) }
}

// The two values behind a change, its earlier one first, as text (a Δ board's cell on hover):
// each row carries what it was (`was`), and what it is is that and the change. Signed as the
// stat itself is (`signed`), every change being. Null without them.
export const behind = (doc, row, label) => {
  const k = doc.labels.indexOf(label)
  const was = row.was ? row.was[k] : null
  const by = row.v[k]
  const { signed } = doc.stats[label]
  if (signed === undefined || was === null || was === undefined || by === null) return null
  const stat = { ...doc.stats[label], relative: signed }
  return [fmt(stat, was), fmt(stat, was + by)]
}

// A season's playoffs minus its regular season comes subtracted already: the regular season's
// values (`regular`, its document) put on its rows, for `behind`.
export const withWas = (doc, regular) => {
  const rs = singleYear(regular)
  const at = positionsOf(rs)
  const rows = new Map(rs.players.map(p => [p.slug, p]))
  return {
    ...doc,
    stats: Object.fromEntries(doc.labels.map(l => [l, rs.stats[l] && !KEPT.has(l) ? { ...doc.stats[l], signed: !!rs.stats[l].relative } : doc.stats[l]])),
    players: doc.players.map(p => (rows.has(p.slug) ? { ...p, was: doc.labels.map(l => rows.get(p.slug).v[at.get(l)] ?? null) } : p))
  }
}

// Playoffs minus regular season over a span, one row per playoff player: his combined
// playoffs against his combined regular seasons in the same seasons (the runs' own
// seasons), ranked among the changes; games and minutes are the playoffs'.
export const combinedDelta = (playoffDocs, regularDocs) => {
  const meta = playoffDocs[playoffDocs.length - 1]
  const reg = bySlug(regularDocs)
  const players = []
  for (const runs of bySlug(playoffDocs).values()) {
    const seasons = new Set(runs.map(({ doc }) => doc.season))
    const regular = (reg.get(runs[0].p.slug) || []).filter(({ doc }) => seasons.has(doc.season))
    if (!regular.length) continue
    const po = combineOne(runs, meta.labels)
    const rs = combineOne(regular, meta.labels)
    players.push({ ...po, season: meta.season, v: po.v.map((x, k) => (meta.labels[k] === 'Age' ? x : x === null || rs.v[k] === null ? null : x - rs.v[k])), was: rs.v, p: [] })
  }
  const last = regularDocs[regularDocs.length - 1]
  const stats = Object.fromEntries(meta.labels.map(l => [l, { ...meta.stats[l], relative: true, signed: l === 'Age' ? undefined : !!meta.stats[l].relative, years: last.stats[l] ? last.stats[l].years : null }]))
  return { ...meta, type: 'delta', combined: true, stats, players: ranked(meta.labels, stats, players) }
}

// The `n` seasons on file (`seasons`, in order) before `first`, or none while there aren't
// `n` of them: a span's Δ sets it against a run as long as itself, never a shorter one
// (Ben, 2026-12-20: a 10-season span first has one in 2006-07).
export const seasonsBefore = (seasons, first, n) => {
  const at = seasons.indexOf(first)
  return at < n ? [] : seasons.slice(at - n, at)
}

// A regular season (or a combined span) against the one before it (`prev`): each player
// qualified (`top`) in both, each stat his change, ranked among the changes; a rolling-window
// stat sets season against season (singleYear), as consecutive windows overlap. His age and
// height stay his own, being no change; games, minutes and team are the later season's, and
// his Footprint marks and Lonestar stars, which a change doesn't carry, are left behind.
// `against`: the seasons he's set against ([first, last], his own in a combined span).
const KEPT = new Set(['Age', 'Height'])
export const seasonChange = (doc, prev, top) => {
  const now = singleYear(doc)
  const was = singleYear(prev)
  const at = positionsOf(was)
  const before = new Map(qualified(was.players, top).map(p => [p.slug, p]))
  const players = qualified(now.players, top).filter(p => before.has(p.slug)).map(p => {
    const b = before.get(p.slug)
    const v = now.labels.map((l, k) => {
      const then = b.v[at.get(l)] ?? null
      return KEPT.has(l) ? p.v[k] : p.v[k] === null || then === null ? null : p.v[k] - then
    })
    return { ...p, id: p.slug, against: b.seasons ? [b.seasons[0], b.seasons[b.seasons.length - 1]] : [was.season, was.season], lit: undefined, stars: undefined, v, was: now.labels.map(l => b.v[at.get(l)] ?? null), p: [] }
  })
  const stats = Object.fromEntries(now.labels.map(l => [l, KEPT.has(l) ? now.stats[l] : { ...now.stats[l], relative: true, signed: !!now.stats[l].relative }]))
  return { ...now, type: 'delta', change: true, stats, players: ranked(now.labels, stats, players) }
}

// A board's row with one team alone (`docs`: the board's seasons): a season he was traded in
// is his part of it there (`splits`, the sheet's stats only: no LIFT by team, no Footprint or
// Lonestar), a season elsewhere left out, a span averaged over what's left. `pools`: the
// board's sorted values by stat, against which a span's percentiles are taken again. Null
// without his numbers there.
const OWN = new Set(['Age', 'Height', 'Salary', 'Salary % Cap'])
const seasonOn = (doc, p, team) => {
  if (!p.teams) return p.team === team ? p : null
  const s = (p.splits || []).find(x => x.team === team)
  const fill = (xs, mine) => doc.labels.map((l, k) => (OWN.has(l) ? mine[k] : xs[k] ?? null))
  return s ? { ...p, team, gp: s.gp, mp: s.mp, v: fill(s.v, p.v), p: fill(s.p, p.p) } : null
}
export const rowOn = (board, docs, pools, row, team) => {
  const seasons = new Set(row.seasons || [row.season])
  const entries = docs.filter(d => seasons.has(d.season)).flatMap(doc => {
    const held = doc.players.find(p => p.slug === row.slug)
    const p = held && seasonOn(doc, held, team)
    return p ? [{ doc, p }] : []
  })
  if (!entries.length) return null
  const one = entries.length === 1 ? entries[0].p : combineOne(entries, board.labels, board.stats)
  const pct = (x, k) => {
    if (x === null || x === undefined) return null
    if (!pools.has(k)) pools.set(k, Float64Array.from(board.players.map(p => p.v[k]).filter(v => v !== null && v !== undefined)).sort())
    const pool = pools.get(k)
    const worse = board.stats[board.labels[k]].lowerBetter ? pool.length - countBelow(pool, x, false) : countBelow(pool, x, true)
    return pool.length ? Math.round((worse / pool.length) * 100) : null
  }
  return { ...row, team, teams: undefined, splits: undefined, stints: undefined, stars: undefined, lit: undefined, gp: one.gp, mp: one.mp, ...(row.seasons ? { seasons: entries.map(e => e.doc.season) } : {}), v: one.v, p: board.combined ? one.v.map(pct) : one.p }
}

// The rows at or above a share of the way up the minutes (`top`: 1 for all, 0.75, 0.5,
// 0.25 for the top three-quarters, half, quarter).
export const qualified = (rows, top) => {
  if (top >= 1) return rows
  const line = quantile(rows.map(p => p.mp), 1 - top)
  return rows.filter(p => p.mp !== null && p.mp >= line)
}
