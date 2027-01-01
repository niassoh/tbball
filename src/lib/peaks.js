import { jerseyIn } from './jersey.js'

// The PEAKS page's data (src/data/peaks.json, scripts/peaks-data.mjs): each season a row of
// these. HLIFT is Ben's historical LIFT, LIFT the published one (regular seasons since 1996-97),
// the R's a rate less the league's; GUESSED, bits over RATES: the ones not in the box scores
// of the time.
export const [WHO, YEAR, TEAM, MIN, HLIFT, OFF, DEF, LIFT, CORP, PTS, RTS, ORB, DRB, TOV, RORB, RDRB, RTOV, AGE, GP, GUESSED] = Array.from({ length: 20 }, (_, i) => i)
export const RATES = [PTS, RTS, ORB, DRB, TOV, RORB, RDRB, RTOV]
export const LESS = new Set([TOV, RTOV])
// The minutes a season, and a career, need to be ranked (Ben's to settle).
export const FLOOR = { regular: 1000, playoffs: 200 }
export const CAREER = { regular: 8000, playoffs: 1500 }

// Every player's seasons, in order.
export const careers = rows => {
  const by = new Map()
  for (const r of rows) {
    if (!by.has(r[WHO])) by.set(r[WHO], [])
    by.get(r[WHO]).push(r)
  }
  return by
}

const inDecade = (r, decade) => decade === null || Math.floor(r[YEAR] / 10) * 10 === decade

// Several seasons as one row: the average by minutes. A stat any of them lacks has none, and
// CORP adds up. `ready`, where Ben has worked out his hLIFT over just these, has that instead.
const average = (recs, ready) => {
  const row = [...recs[recs.length - 1]]
  const minutes = recs.reduce((s, r) => s + r[MIN], 0)
  row[TEAM] = [...new Set(recs.flatMap(r => r[TEAM].split('/')))].join(' ')
  row[MIN] = minutes
  for (let i = HLIFT; i <= RTOV; i++) row[i] = recs.some(r => r[i] === null) ? null : recs.reduce((s, r) => s + r[i] * (i === CORP ? 1 : r[MIN] / minutes), 0)
  if (ready) [row[HLIFT], row[OFF], row[DEF]] = ready.slice(3, 6)
  row[GUESSED] = recs.reduce((m, r) => m | r[GUESSED], 0)
  return row
}

// Of a player's ready-made values ([who, first year, last, hLIFT, offense, defense, career]), the
// tightest that has all of `recs` and none of his other seasons; for a career his career's (1
// at the end), which takes in the years too short for the page.
const readyFor = (ready, seasons, recs, career) => {
  const [from, to] = [recs[0][YEAR], recs[recs.length - 1][YEAR]]
  return ready.filter(([, a, b]) => a <= from && b >= to && seasons.filter(r => r[YEAR] >= a && r[YEAR] <= b).length === recs.length)
    .sort((p, q) => (career ? q[6] - p[6] : 0) || p[2] - p[1] - (q[2] - q[1]))[0]
}

// Each player once, best first in `stat`: his best season, his best `len` seasons running (of
// those over the minutes: a year he missed or barely played is passed over, not the end of a
// run), or (`len` 0) all his seasons. `peak` is the row shown, `recs` its seasons, `top` the best of those.
// `low`: the players with none over the minutes. `pools`: what each is ranked among, by `span`:
// the season's players, the runs from the same season on, or the careers. `decade` (1990) keeps
// the seasons that ended in it (1989-90 to 1998-99). `ready`: each player's ready-made values.
export const peaksBy = (by, stat, floor, { len = 1, decade = null, career = 0, ready = new Map() } = {}) => {
  const better = (a, b) => a[stat] !== null && (!b || b[stat] === null || (LESS.has(stat) ? a[stat] < b[stat] : a[stat] > b[stat]))
  const best = rows => rows.reduce((top, r) => (better(r, top) ? r : top), null)
  const pools = new Map()
  const list = []
  const low = []
  for (const [who, seasons] of by) {
    const had = seasons.filter(r => inDecade(r, decade))
    const ok = had.filter(r => r[MIN] >= floor)
    const made = (ready.get(who) || [])
    let all = []
    let under = null
    if (len === 0) {
      const one = had.length && { span: 'career', recs: had, peak: average(had, readyFor(made, seasons, had, true)) }
      if (one && one.peak[MIN] >= career) all = [one]
      else if (one) under = one
    } else {
      for (let i = 0; i + len <= ok.length; i++) {
        const recs = ok.slice(i, i + len)
        all.push({ span: recs[0][YEAR], recs, peak: len === 1 ? recs[0] : average(recs, readyFor(made, seasons.filter(r => r[MIN] >= floor), recs)) })
      }
      const r = len === 1 && !ok.length && best(had)
      if (r) under = { span: r[YEAR], recs: [r], peak: r }
    }
    for (const { span, peak } of all) pools.set(span, [...(pools.get(span) || []), peak])
    const peak = best(all.map(a => a.peak))
    const one = peak ? all.find(a => a.peak === peak) : under
    if (one && one.peak[stat] !== null) (peak ? list : low).push({ who, seasons, ...one, top: best(one.recs) })
  }
  list.sort((a, b) => (LESS.has(stat) ? 1 : -1) * (a.peak[stat] - b.peak[stat]))
  return { list: list.map((p, i) => ({ ...p, rank: i + 1 })), low, pools }
}

// Where a row's stat stands in its pool, 1 the highest.
export const rankIn = (pool, r, i) => 1 + pool.filter(o => o[i] !== null && o[i] > r[i]).length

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
const LOGO = { KCK: 'SAC', NOJ: 'UTA', BUF: null, SDC: null, INA: 'IND', DNA: 'DEN', DNR: 'DEN', SAA: 'SAS', NYA: 'NJN' }
// The ABA's teams, by the file's codes (none is an NBA team's): those gone with it share the ball.
const ABA = new Set('ANA CAR DLC DNA DNR FLO HSM INA KEN LAS MMF MMP MMS MMT MNM MNP NJA NOB NYA OAK PTC PTP SAA SDA SDS SSL TEX UTS VIR WSA'.split(' '))
const SHORT = { INA: 'IND', DNA: 'DEN', DNR: 'DEN', SAA: 'SAS' }
export const teamCode = t => SHORT[t] || t
// A row's teams as they're read, the ABA's marked.
export const teamText = team => {
  const teams = team.split(/[/ ]/)
  const aba = teams.filter(t => ABA.has(t)).length
  return `${[...new Set(teams.map(teamCode))].join(team.includes('/') ? '/' : ' ')}${!aba ? '' : aba === teams.length ? ' · ABA' : ' · ABA/NBA'}`
}
export const logoTeam = team => {
  const t = team.split('/')[0]
  return t in LOGO ? LOGO[t] : ABA.has(t) ? 'ABA' : t
}
// The one for several seasons: the team he played the most minutes for in them, a traded
// season's split evenly between its teams (the file doesn't say).
export const mainTeam = recs => {
  const minutes = new Map()
  for (const r of recs) {
    const teams = r[TEAM].split('/')
    for (const t of teams) {
      const k = logoTeam(t) || t
      minutes.set(k, (minutes.get(k) || 0) + r[MIN] / teams.length)
    }
  }
  return logoTeam([...minutes].reduce((a, b) => (b[1] > a[1] ? b : a))[0])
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
