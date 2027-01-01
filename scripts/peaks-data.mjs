// Ben's historical LIFT file (every player season since 1954-55, the ABA's too, regular season
// and playoffs) as the Historical page reads it, with when each team wore which jersey, for the
// portraits: node scripts/peaks-data.mjs <the csv> <thinking-bball>/data
// writes src/data/peaks.json. The NBA ids of those NBA.com has a photo of are in
// peaks-photos.json (peaks-photos.py).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const table = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  .map(l => [...l.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map(m => m[1] ?? m[2]))
const [head, ...lines] = table(process.argv[2])
const at = Object.fromEntries(head.map((h, i) => [h, i]))
if (lines.some(l => l.length !== head.length)) throw new Error('A line has more or fewer values than the header')
const num = (l, k, dec) => (l[at[k]] === '' ? null : +Number(l[at[k]]).toFixed(dec))
// The same team under two codes in the file: the site's.
const CODE = { PHL: 'PHI', GOS: 'GSW', SAN: 'SAS', UTH: 'UTA' }
// In the page's order (lib/peaks.js RATES), and the minutes a season needs to be in the page.
const RATES = ['pts_per75', 'ts_rel', 'orb_pct', 'drb_pct', 'tov_pct', 'orb_pct_rel', 'drb_pct_rel', 'tov_pct_rel']
const LEAST = { regular: 500, playoffs: 100 }

// Which of the stats are the file's estimates, as bits in RATES' order (a rate less the league's
// is as good as the rate).
const estimates = l => RATES.reduce((m, k, i) => m | (l[at[k]] !== '' && l[at[`${k.replace('_rel', '')}_estimated`]] === '1' ? 1 << i : 0), 0)

const players = []
const index = new Map()
// Each team's jerseys in order, with the year each was last worn (none: still is).
const jerseys = Object.fromEntries(Object.entries(JSON.parse(readFileSync(`${process.argv[3]}/jersey-palettes.json`, 'utf8')).teams)
  .map(([team, eras]) => [team, eras.map(e => (e.to ? [e.id, Number(e.to.slice(0, 4)) + 1] : [e.id]))]))
const hasPhoto = JSON.parse(readFileSync(new URL('peaks-photos.json', import.meta.url), 'utf8'))
const photos = {}
const indexOf = l => {
  const id = l[at.pid]
  if (!index.has(id)) { index.set(id, players.length); if (hasPhoto[id]) photos[players.length] = hasPhoto[id]; players.push(l[at.player]) }
  return index.get(id)
}
const ends = season => Number(season.slice(0, 4)) + 1
const values = l => ['hlift', 'hlift_offense', 'hlift_defense'].map(k => num(l, k, 2))
const out = { players, jerseys, photos, ready: {} }
for (const [kind, games] of [['regular', 'regular season'], ['playoffs', 'playoffs']]) {
  const of = lines.filter(l => l[at.season_type] === games && l[at.hlift] !== '')
  // One who was in both leagues in a season has a row for each: the one he played more in.
  const seasons = new Map()
  for (const l of of.filter(l => l[at.length] === '1yr' && Number(l[at.minutes]) >= LEAST[kind])) {
    const key = `${l[at.pid]} ${l[at.season]}`
    if (!seasons.has(key) || Number(l[at.minutes]) > Number(seasons.get(key)[at.minutes])) seasons.set(key, l)
  }
  out[kind] = [...seasons.values()].map(l => [indexOf(l), Number(l[at.year]), l[at.teams].split('/').map(t => CODE[t] || t).join('/'), Number(l[at.minutes]),
    ...values(l), num(l, 'real_lift', 2), num(l, 'corp', 2), ...RATES.map(k => num(l, k, 1)), num(l, 'age', 0), num(l, 'games', 0), estimates(l)])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
  // His hLIFT over several seasons as Ben works it out, first and last: every career, and the
  // playoffs' stretches of 3, 5 and 7 years, which aren't an average of the years.
  const has = new Set(out[kind].map(r => r[0]))
  out.ready[kind] = of.filter(l => l[at.length] !== '1yr' && has.has(index.get(l[at.pid])))
    .map(l => [index.get(l[at.pid]), ends(l[at.first_season]), ends(l[at.last_season]), ...values(l), l[at.length] === 'career' ? 1 : 0])
}
mkdirSync('src/data', { recursive: true })
writeFileSync('src/data/peaks.json', JSON.stringify(out))
console.log(players.length, 'players,', out.regular.length, 'regular,', out.playoffs.length, 'playoff seasons,', out.ready.playoffs.length, 'playoff stretches and careers')
