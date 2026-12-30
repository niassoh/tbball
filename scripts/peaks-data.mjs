// Ben's historical LIFT file (every player season since 1964-65, regular season and
// playoffs) as the PEAKS page reads it, with when each team wore which jersey, for the portraits:
// node scripts/peaks-data.mjs <the csv> <thinking-bball>/data/jersey-palettes.json
// writes src/data/peaks.json and the rest of each season's stats, for the row opened
// (peaks-more.json: the same seasons in the same order), with the NBA ids of those NBA.com has a photo of
// (peaks-photos.json, from peaks-photos.py). Only players with a season over the page's floor are kept.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { FLOOR, MORE } from '../src/lib/peaks.js'

const [head, ...lines] = readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  .map(l => [...l.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map(m => m[1] ?? m[2]))
const at = Object.fromEntries(head.map((h, i) => [h, i]))
if (lines.some(l => l.length !== head.length)) throw new Error('A line has more or fewer values than the header')
const num = (l, k, dec) => (l[at[k]] === '' ? null : +Number(l[at[k]]).toFixed(dec))
// The same team under two codes in the file: the site's.
const CODE = { PHL: 'PHI', GOS: 'GSW', SAN: 'SAS', UTH: 'UTA' }
const RATES = ['Pts_per75', 'rTS_pct', 'REB_per75', 'AST_per75']

// Which of the stats are the file's estimates, as bits in the keys' order.
const estimates = (l, keys) => keys.reduce((m, k, i) => m | (l[at[k]] !== '' && (l[at[`${k}_source`]] ?? 'recorded') !== 'recorded' ? 1 << i : 0), 0)

const players = []
const index = new Map()
// Each team's jerseys in order, with the year each was last worn (none: still is).
const jerseys = Object.fromEntries(Object.entries(JSON.parse(readFileSync(process.argv[3], 'utf8')).teams)
  .map(([team, eras]) => [team, eras.map(e => (e.to ? [e.id, Number(e.to.slice(0, 4)) + 1] : [e.id]))]))
const hasPhoto = JSON.parse(readFileSync(new URL('peaks-photos.json', import.meta.url), 'utf8'))
const photos = {}
const out = { players, jerseys, photos }
const more = {}
for (const [kind, games] of [['regular', 'regular season'], ['playoffs', 'playoffs']]) {
  const rows = lines.filter(l => l[at.games] === games && l[at.hLIFT] !== '')
  const kept = new Set(rows.filter(l => Number(l[at.Min]) >= FLOOR[kind]).map(l => l[at.player_id]))
  out[kind] = rows.filter(l => kept.has(l[at.player_id])).map(l => {
    const id = l[at.player_id]
    if (!index.has(id)) { index.set(id, players.length); if (hasPhoto[id]) photos[players.length] = hasPhoto[id]; players.push(l[at.player]) }
    const guessed = estimates(l, RATES)
    // The file's playoff rows repeat the regular season's CORP: not theirs, so left out.
    const row = [index.get(id), Number(l[at.season].slice(0, 4)) + 1, l[at.team].split('/').map(t => CODE[t] || t).join('/'), Number(l[at.Min]),
      num(l, 'hLIFT', 2), num(l, 'hLIFT_Off', 2), num(l, 'hLIFT_Def', 2), kind === 'regular' ? num(l, 'CORP', 1) : null, ...RATES.map(k => num(l, k, 1))]
    return [guessed ? [...row, guessed] : row, [...MORE.map(([k]) => num(l, k, k === 'G' ? 0 : 1)), estimates(l, MORE.map(([k]) => k))]]
  }).sort(([a], [b]) => a[0] - b[0] || a[1] - b[1])
  more[kind] = out[kind].map(([, m]) => m)
  out[kind] = out[kind].map(([r]) => r)
}
mkdirSync('src/data', { recursive: true })
writeFileSync('src/data/peaks.json', JSON.stringify(out))
writeFileSync('src/data/peaks-more.json', JSON.stringify(more))
console.log(players.length, 'players,', out.regular.length, 'regular,', out.playoffs.length, 'playoff seasons')
