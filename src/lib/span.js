// Averages over a run of seasons (the stat tables' drag-to-average span, and the
// career row). Each season counts by its minutes; shooting percentages count by
// shots instead (the volume stat's per-75 / per-36 rate times minutes), as the
// API does for league averages, so a 40-attempt season doesn't weigh like a
// 400-attempt one. rTS% has no attempt count, so it uses points (Pts / 75), the
// closest volume; Def FGA Diff% uses the rim shots he defended.
export const SHOT_VOLUME = {
  'Rim FG%': 'Rim FGA',
  'Midrange FG%': 'Midrange FGA',
  'FT%': 'FTA / 75',
  'Drives TS%': 'Drives / 36',
  'Wide Open 3%': 'Wide Open 3s/36',
  'Pullup 3%': 'Pullup 3s/36',
  'C&S 3%': 'C&S 3s/36',
  'rTS%': 'Pts / 75',
  'Def FGA Diff%': 'Def FGA <6ft /36'
}

// LIFT over a run of seasons is Ben's model run on the whole run, not his seasons averaged:
// each season carries it (`liftSpans`, thinking-bball lib/profile.js) for the 2, 3, …
// calendar years ending there. `rows`: the run's seasons in order, each { year, liftSpans }.
// Null for another stat, one season, or a run without it (every regular season, for now),
// which average like the rest.
const LIFTS = ['LIFT', 'Off LIFT', 'Def LIFT']
export const liftOver = (label, rows) => {
  const k = LIFTS.indexOf(label)
  if (k < 0 || rows.length < 2) return null
  const last = rows[rows.length - 1]
  return last.liftSpans?.[last.year - rows[0].year - 1]?.[k] ?? null
}

// Mean of `label` over seasons from..to (inclusive), or null when no season in the
// span has both a value and a weight. A stat marked minutesOnly (Year to Year's
// percentile changes) is weighted by minutes even if it's a shooting stat.
export const spanMean = (profile, label, from, to) => {
  const stat = profile.stats[label]
  const volume = !stat.minutesOnly && SHOT_VOLUME[label] && profile.stats[SHOT_VOLUME[label]]
  const lift = liftOver(label, profile.seasons.slice(from, to + 1).filter((s, i) => stat.vals[from + i] && s.mp).map(s => ({ year: Number(s.label.slice(0, 4)), liftSpans: s.liftSpans })))
  if (lift !== null) return lift
  // CORP (`sum`) adds up: each season's title odds are its own.
  if (stat.sum && !stat.minutesOnly) {
    const held = stat.vals.slice(from, to + 1).filter(v => v && v.n !== null)
    return held.length ? held.reduce((a, v) => a + v.n, 0) : null
  }
  let sum = 0
  let weight = 0
  for (let i = from; i <= to; i++) {
    const v = stat.vals[i]
    // His age is the plain mean of his seasons', as on the Leaderboard (lib/board.js).
    const mp = profile.seasons[i].mp && (label === 'Age' ? 1 : profile.seasons[i].mp)
    if (!v || v.n === null || !mp) continue
    // A shooting season with no attempt rate can't be weighted by shots, so it's left out.
    const shots = volume ? volume.vals[i] && volume.vals[i].n : 1
    if (!shots) continue
    sum += v.n * mp * shots
    weight += mp * shots
  }
  return weight ? sum / weight : null
}

// Minutes-weighted mean percentile of `label` over seasons from..to (rounded), or null
// when no season in the span has one: the span and career rows in percentile view, and
// a rolling average's dot colour.
export const spanPctl = (profile, label, from, to) => {
  const vals = profile.stats[label].vals
  let sum = 0
  let weight = 0
  for (let i = from; i <= to; i++) {
    const v = vals[i]
    const mp = profile.seasons[i].mp
    if (v && v.p !== null && mp) {
      sum += v.p * mp
      weight += mp
    }
  }
  return weight ? Math.round(sum / weight) : null
}

// "2017–19" for 2016–17 through 2018–19: the years the seasons end, as the site writes spans.
export const spanLabel = (seasons, from, to) => `${Number(seasons[from].label.slice(0, 4)) + 1}–${seasons[to].label.slice(-2)}`

// The stat as an n-season rolling average, for the chart: each season averages itself
// and the n-1 before it with spanMean (so shooting stays attempts-weighted), the league
// line likewise, and the dot colour is the window's minutes-weighted percentile.
export const rollingStat = (profile, label, n) => {
  const st = profile.stats[label]
  const seasons = profile.seasons
  // A total ends on a season that has the stat: CORP has none until its season ends, and a
  // window onto it would add up one season fewer.
  const open = i => i < n - 1 || (st.sum && !st.vals[i])
  return {
    ...st,
    // No league distribution of a rolling average, so the hover card skips its histogram.
    derived: true,
    vals: seasons.map((_, i) => {
      if (open(i)) return null
      const value = spanMean(profile, label, i - n + 1, i)
      if (value === null) return null
      return { n: value, p: spanPctl(profile, label, i - n + 1, i) ?? 50, detail: `${n}-YR ${st.sum ? 'TOTAL' : 'AVG'} · ${spanLabel(seasons, i - n + 1, i)}` }
    }),
    lg: seasons.map((_, i) => {
      if (open(i)) return null
      const xs = st.lg.slice(i - n + 1, i + 1).filter(x => x !== null && x !== undefined)
      return xs.length ? xs.reduce((a, b) => a + b, 0) / (st.sum ? 1 : xs.length) : null
    })
  }
}

// The span's team, or "N TM" when it covers more than one (like the career row).
export const spanTeams = (seasons, from, to) => {
  const teams = new Set(seasons.slice(from, to + 1).flatMap(s => (s.teams && s.teams.length ? s.teams : [s.tm])))
  return teams.size > 1 ? `${teams.size} TM` : [...teams][0]
}
