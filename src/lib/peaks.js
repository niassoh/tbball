import { jerseyIn } from './jersey.js'

// The PEAKS page's data (src/data/peaks.json, scripts/peaks-data.mjs): each season a row,
// [player, year it ended, team, minutes, hLIFT, offense, defense, CORP, PTS/75, rTS%, REB/75, AST/75, estimated bits].
export const [WHO, YEAR, TEAM, MIN, LIFT, OFF, DEF, CORP, PTS, RTS, REB, AST, GUESSED] = Array.from({ length: 13 }, (_, i) => i)
// The rest of a season (src/data/peaks-more.json, a row for each of the above, then its estimated
// bits): the file's column, its name here and whether less of it is better.
export const MORE = [['G', 'Games'], ['TS_pct', 'TS%'], ['ORB_pct', 'ORB%'], ['DRB_pct', 'DRB%'], ['STL_per75', 'STL/75'], ['BLK_per75', 'BLK/75'], ['TOV_per75', 'TOV/75', true], ['TOV_pct', 'TOV%', true], ['PF_per75', 'PF/75', true]]
// A season's minutes to count as a peak, and to be on the chart.
export const FLOOR = { regular: 1000, playoffs: 300 }

// Every player's seasons, in order.
export const careers = rows => {
  const by = new Map()
  for (const r of rows) {
    if (!by.has(r[WHO])) by.set(r[WHO], [])
    by.get(r[WHO]).push(r)
  }
  return by
}

// Each player once, by his best qualified season in `stat`, best first; `decade` (1990) looks
// only at the seasons that began in it, as the Players page counts them (2009-10 is the 2000s').
export const peaksBy = (by, stat, floor, decade = null) => [...by]
  .map(([who, seasons]) => ({ who, seasons, peak: seasons.reduce((top, r) => (r[MIN] >= floor && r[stat] !== null && (decade === null || Math.floor((r[YEAR] - 1) / 10) * 10 === decade) && (!top || r[stat] > top[stat]) ? r : top), null) }))
  .filter(p => p.peak)
  .sort((a, b) => b.peak[stat] - a.peak[stat])
  .map((p, i) => ({ ...p, rank: i + 1 }))

// A name as it's matched: no accents, punctuation or Jr. (the file and the site differ on them).
export const plain = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, '').replace(/[^a-z]/g, '')

// The site's player of that name whose seasons there meet these (two players can share a
// name, father and son), one with a portrait first; undefined for one before the site's 1996-97.
export const siteFinder = players => {
  const by = new Map()
  for (const p of players) by.set(plain(p.name), [...(by.get(plain(p.name)) || []), p])
  return (name, from, to) => (by.get(plain(name)) || [])
    .filter(p => p.seasons && Number(p.seasons[0].slice(0, 4)) < to && Number(p.seasons[1].slice(0, 4)) + 1 >= from)
    .sort((a, b) => !!b.headshot - !!a.headshot)[0]
}

// The jersey he wore for a team that year, of those his portrait has (`eras`: the file's
// jerseys); without that one, jersey.js's guess.
export const jerseyFor = (eras, layers, team, year) => {
  const era = (eras[team] || []).find(([, last]) => !last || year <= last)
  return era && layers && [...layers.ids, layers.current].includes(era[0]) ? era[0] : jerseyIn(layers, team)
}

// The team whose logo and colour a season shows: a traded season's first, and today's team
// for codes the site has no logo of. Buffalo's and San Diego's have none: they weren't the Clippers yet.
const LOGO = { KCK: 'SAC', NOJ: 'UTA', BUF: null, SDC: null }
export const logoTeam = team => {
  const t = team.split('/')[0]
  return t in LOGO ? LOGO[t] : t
}

// Who's pictured with the k-th on the list in front, as [player, spot]: 0 in front, the next on
// the list to the left (-1), the last to the right (1), and one more each way out of sight, so
// a step along the list turns them all. The first has the third for his last.
const SPOTS = [-1, -2, 1, 2]
export const turn = (all, k, has) => {
  const from = (at, step, n) => {
    const out = []
    for (let j = at + step; all[j] && out.length < n; j += step) if (has(all[j])) out.push(all[j])
    return out
  }
  const next = from(k, 1, 3)
  const [last = next.splice(1, 1)[0], before] = from(k, -1, 2)
  return [[all[k], 0], ...[next[0], next[1], last, before].map((p, j) => [p, SPOTS[j]])].filter(([p]) => p && has(p))
}
