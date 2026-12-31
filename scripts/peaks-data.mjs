// Ben's historical LIFT file (every player season since 1964-65, regular season and
// playoffs) as the PEAKS page reads it, with when each team wore which jersey, for the portraits:
// node scripts/peaks-data.mjs <the csv> <format_all_seasons csv> <thinking-bball>/data
// writes src/data/peaks.json. The second file has the published LIFT, by name and season; ages
// are from the data's birthdates. The NBA ids of those NBA.com has a photo of are in
// peaks-photos.json (peaks-photos.py).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { plain } from '../src/lib/peaks.js'

const table = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  .map(l => [...l.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map(m => m[1] ?? m[2]))
const [head, ...lines] = table(process.argv[2])
const at = Object.fromEntries(head.map((h, i) => [h, i]))
if (lines.some(l => l.length !== head.length)) throw new Error('A line has more or fewer values than the header')
const num = (l, k, dec) => (l[at[k]] === '' ? null : +Number(l[at[k]]).toFixed(dec))
// The same team under two codes in the file: the site's.
const CODE = { PHL: 'PHI', GOS: 'GSW', SAN: 'SAS', UTH: 'UTA' }
// In the page's order (lib/peaks.js RATES), and the minutes a season needs to be in the page.
const RATES = ['Pts_per75', 'rTS_pct', 'ORB_pct', 'DRB_pct', 'TOV_pct', 'rORB_pct', 'rDRB_pct', 'rTOV_pct']
const LEAST = { regular: 500, playoffs: 100 }

const [has, ...published] = table(process.argv[3])
const col = Object.fromEntries(has.map((h, i) => [h, i]))
const lifts = new Map()
for (const l of published) {
  const key = `${l[col.Season]} ${plain(l[col.Player])}`
  lifts.set(key, [...(lifts.get(key) || []), { min: Number(l[col.MP]), lift: l[col.LIFT] }])
}
// Of two players of one name, the one with his minutes (the 1990s' are of fewer games).
const liftOf = l => {
  const [one] = (lifts.get(`${l[at.season]} ${plain(l[at.player])}`) || []).map(o => ({ ...o, off: Math.abs(o.min - Number(l[at.Min])) })).sort((a, b) => a.off - b.off)
  return one && one.lift !== '' && one.off < Number(l[at.Min]) / 4 ? Number(one.lift) : null
}

// His age on February 1 of the season, as Basketball-Reference has it.
const { born } = JSON.parse(readFileSync(`${process.argv[4]}/birthdates.json`, 'utf8'))
const ageOf = (id, year) => (born[id] ? year - Number(born[id].slice(0, 4)) - (born[id].slice(5) > '02-01' ? 1 : 0) : null)

// Which of the stats are the file's estimates, as bits in the keys' order.
const estimates = (l, keys) => keys.reduce((m, k, i) => m | (l[at[k]] !== '' && (l[at[`${k}_source`]] ?? 'recorded') !== 'recorded' ? 1 << i : 0), 0)

const players = []
const index = new Map()
// Each team's jerseys in order, with the year each was last worn (none: still is).
const jerseys = Object.fromEntries(Object.entries(JSON.parse(readFileSync(`${process.argv[4]}/jersey-palettes.json`, 'utf8')).teams)
  .map(([team, eras]) => [team, eras.map(e => (e.to ? [e.id, Number(e.to.slice(0, 4)) + 1] : [e.id]))]))
const hasPhoto = JSON.parse(readFileSync(new URL('peaks-photos.json', import.meta.url), 'utf8'))
const photos = {}
const out = { players, jerseys, photos }
for (const [kind, games] of [['regular', 'regular season'], ['playoffs', 'playoffs']]) {
  const rows = lines.filter(l => l[at.games] === games && l[at.hLIFT] !== '' && Number(l[at.Min]) >= LEAST[kind])
  out[kind] = rows.map(l => {
    const id = l[at.player_id]
    if (!index.has(id)) { index.set(id, players.length); if (hasPhoto[id]) photos[players.length] = hasPhoto[id]; players.push(l[at.player]) }
    const year = Number(l[at.season].slice(0, 4)) + 1
    // The file's playoff rows repeat the regular season's CORP: not theirs, so left out.
    return [index.get(id), year, l[at.team].split('/').map(t => CODE[t] || t).join('/'), Number(l[at.Min]),
      num(l, 'hLIFT', 2), num(l, 'hLIFT_Off', 2), num(l, 'hLIFT_Def', 2), kind === 'regular' ? liftOf(l) : null, kind === 'regular' ? num(l, 'CORP', 1) : null,
      ...RATES.map(k => num(l, k, 1)), ageOf(id, year), num(l, 'G', 0), estimates(l, RATES)]
  }).sort((a, b) => a[0] - b[0] || a[1] - b[1])
}
mkdirSync('src/data', { recursive: true })
writeFileSync('src/data/peaks.json', JSON.stringify(out))
console.log(players.length, 'players,', out.regular.length, 'regular,', out.playoffs.length, 'playoff seasons')
const since = out.regular.filter(r => r[1] >= 1997)
console.log(since.filter(r => r[7] !== null).length, 'of', since.length, 'since 1996-97 with a LIFT;', out.regular.filter(r => r[17] !== null).length, 'of', out.regular.length, 'with an age')
