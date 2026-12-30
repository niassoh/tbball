import { jerseyIn } from './jersey.js'

// The PEAKS page's data (src/data/peaks.json, scripts/peaks-data.mjs): each season a row,
// [player, year it ended, team, minutes, hLIFT, offense, defense, PTS/75, rTS%, REB/75, AST/75, estimated bits].
export const [WHO, YEAR, TEAM, MIN, LIFT, OFF, DEF, PTS, RTS, REB, AST, GUESSED] = Array.from({ length: 12 }, (_, i) => i)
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

// Each player once, by his best qualified season in `stat`, best first; `decade` (1990) keeps
// those whose best came in it, ranked among themselves.
export const peaksBy = (by, stat, floor, decade = null) => [...by]
  .map(([who, seasons]) => ({ who, seasons, peak: seasons.reduce((top, r) => (r[MIN] >= floor && r[stat] !== null && (!top || r[stat] > top[stat]) ? r : top), null) }))
  .filter(p => p.peak && (decade === null || Math.floor(p.peak[YEAR] / 10) * 10 === decade))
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
