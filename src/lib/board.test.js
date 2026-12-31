import { describe, expect, test } from 'vitest'
import { fmt } from './format.js'
import { behind, bestEras, combined, combinedDelta, eachSeason, eras, peakRows, percentileOf, qualified, rowOn, seasonChange, seasonsBefore, singleYear, stintsOf, teamBoard, withPlayer, withWas } from './board.js'
import { ranked } from './leaderboard.js'

// Two seasons' documents: BPM, and C&S 3% weighted by C&S 3s/36.
const labels = ['BPM', 'C&S 3%', 'C&S 3s/36']
const stats = { BPM: { dec: 1 }, 'C&S 3%': { dec: 1 }, 'C&S 3s/36': { dec: 1 } }
const P = (slug, mp, v, extra = {}) => ({ slug, name: slug.toUpperCase(), team: 'BOS', mp, gp: 10, v, p: v.map(() => 50), ...extra })
const doc = (season, players, type = 'regular') => ({ season, type, labels, stats, groups: [], players })
const s1 = doc('2023-24', [P('a', 1000, [2, 40, 1]), P('b', 2000, [0, 30, 4])])
const s2 = doc('2024-25', [P('a', 3000, [6, 30, 3]), P('c', 500, [-1, null, 0])])

describe('board', () => {
  test('by team, players average by their minutes there, a shooting stat by its attempts too', () => {
    const b = teamBoard(s1, [...s1.players, P('d', 1000, [6, 50, 5], { team: '2 TM', teams: ['BOS', 'LAC'], splits: [{ team: 'BOS', gp: 3, mp: 250 }, { team: 'LAC', gp: 7, mp: 750 }] })])
    const [bos, lac] = ['BOS', 'LAC'].map(t => b.players.find(p => p.id === t))
    expect([bos.gp, bos.mp, lac.gp, lac.mp]).toEqual([3, 3250, 1, 750])
    expect(bos.v[0]).toBeCloseTo((2 * 1000 + 6 * 250) / 3250)
    expect(bos.v[1]).toBeCloseTo((40 * 1000 + 30 * 8000 + 50 * 1250) / 10250)
    expect([lac.v[0], lac.p[0], bos.p[0]]).toEqual([6, 50, 0])
    expect(lac.members.map(p => [p.slug, p.gp, p.mp])).toEqual([['d', 7, 750]])
  })
  test('a peak is each player’s best season in the ranked stat, another stat’s another season', () => {
    const b = eachSeason([s1, s2])
    const peak = (l, fits) => peakRows(ranked(b, b.players, l), p => p.slug, fits).map(p => p.id)
    expect(peak('BPM')).toEqual(['a|2024-25', 'b|2023-24', 'c|2024-25'])
    expect(peak('C&S 3%')).toEqual(['a|2023-24', 'b|2023-24', 'c|2024-25'])
    expect(peak('BPM', p => p.season === '2023-24')).toEqual(['a|2023-24', 'b|2023-24', 'c|2024-25'])
  })

  test('a run’s LIFT is the model’s for its years; without one, averaged by minutes', () => {
    const L = (season, players) => ({ season, type: 'playoffs', labels: ['LIFT', 'BPM'], stats: { LIFT: { dec: 1 }, BPM: { dec: 1 } }, groups: [], players })
    const docs = [L('2021-22', [P('a', 100, [2, 2]), P('b', 100, [2, 2])]), L('2023-24', [P('a', 300, [6, 6], { liftSpans: [null, [9, 6, 3]] }), P('b', 300, [6, 6])])]
    const v = d => Object.fromEntries(d.players.map(p => [p.slug, p.v]))
    expect(v(combined(docs))).toEqual({ a: [9, 5], b: [5, 5] })
    expect(v(eras(docs, 2))).toEqual({ a: [9, 5], b: [5, 5] })
  })

  test('rowOn: a traded player with one team alone, a season or a span', () => {
    const cut = [{ team: 'BOS', gp: 4, mp: 400, v: [1, 30, 1], p: [10, 20, 30] }, { team: 'LAC', gp: 6, mp: 600, v: [5, 50, 2], p: [90, 80, 70] }]
    const docs = [doc('2023-24', [P('a', 1000, [3, 40, 2], { team: '2 TM', teams: ['BOS', 'LAC'], splits: cut }), P('b', 900, [2, 30, 2])]), doc('2024-25', [P('a', 1400, [7, 40, 2], { team: 'LAC' }), P('b', 900, [2, 30, 2])])]
    const one = eachSeason(docs.slice(0, 1))
    const row = rowOn(one, docs, new Map(), one.players[0], 'BOS')
    expect([row.team, row.gp, row.mp, row.v, row.p, row.teams]).toEqual(['BOS', 4, 400, [1, 30, 1], [10, 20, 30], undefined])
    const span = combined(docs)
    const a = span.players.find(p => p.slug === 'a')
    // With LAC: its part of the first season, and all of the second.
    const lac = rowOn(span, docs, new Map(), a, 'LAC')
    expect([lac.mp, lac.gp, lac.v[0], lac.p[0], lac.seasons]).toEqual([2000, 16, 6.4, 100, ['2023-24', '2024-25']])
    expect(rowOn(span, docs, new Map(), a, 'BOS').v[0]).toBe(1)
    expect(rowOn(span, docs, new Map(), a, 'MIA')).toBe(null)
    expect(stintsOf(docs[0].players[0])).toEqual({ BOS: 400, LAC: 600 })
  })

  test('percentiles count the share strictly worse, as the sheet does', () => {
    expect(percentileOf(3, [1, 2, 3, 4])).toBe(50)
    expect(percentileOf(1, [1, 2, 3, 4], true)).toBe(75)
    expect(percentileOf(null, [1, 2])).toBe(null)
  })

  test('withPlayer: age, height, salary and its share of the cap as a Player group for the chart axes, with their own percentiles', () => {
    const d = withPlayer(doc('2024-25', [P('a', 1000, [1, 30, 2], { age: 24.5, ht: 80, salary: 30e6, capPct: 21.3 }), P('b', 900, [0, 30, 2], { age: 31, ht: null })]))
    expect(d.labels.slice(-4)).toEqual(['Age', 'Height', 'Salary', 'Salary % Cap'])
    expect(d.groups.at(-1)).toEqual({ id: 'player', name: 'Player', stats: ['Age', 'Height', 'Salary', 'Salary % Cap'], axesOnly: true })
    expect(d.players[0].v.slice(-4)).toEqual([24.5, 80, 30e6, 21.3])
    expect(d.players[1].v.slice(-3)).toEqual([null, null, null])
    expect(d.players[1].p.at(-4)).toBe(50)
    expect(fmt(d.stats['Salary % Cap'], 21.3)).toBe('21.3%')
    expect(d.stats.Height.feet).toBe(true)
    expect(d.stats.Salary.money).toBe(true)
    // Once only.
    expect(withPlayer(d).labels.length).toBe(d.labels.length)
  })

  test('withPlayer: a board with Age among its own stats keeps that one', () => {
    const d = withPlayer({ season: '2024-25', type: 'regular', labels: ['Age'], stats: { Age: { dec: 1 } }, groups: [{ id: 'team', name: 'Team', stats: ['Age'] }], players: [{ slug: 'a', mp: 1, v: [25], p: [50], age: 25.1, ht: 80 }] })
    expect(d.labels).toEqual(['Age', 'Height', 'Salary', 'Salary % Cap'])
    expect(d.groups.at(-1).stats).toEqual(['Height', 'Salary', 'Salary % Cap'])
    expect(d.players[0].v).toEqual([25, 80, null, null])
  })

  test('CORP adds up over seasons, in a span and in runs', () => {
    const at = (season, v, mp) => ({ season, type: 'regular', labels: ['CORP'], stats: { CORP: { dec: 1, sum: true } }, groups: [], players: [{ slug: 'a', name: 'A', team: 'BOS', mp, v: [v], p: [50] }] })
    const docs = [at('2023-24', 10, 1000), at('2024-25', 20, 3000), at('2025-26', null, 400)]
    expect(combined(docs).players[0].v[0]).toBe(30)
    expect(eras(docs, 2).players.map(p => p.v[0])).toEqual([30, 20])
  })

  test('each season: a row per player-season, ids telling them apart', () => {
    const b = eachSeason([s1, s2])
    expect(b.players.map(p => p.id)).toEqual(['a|2023-24', 'b|2023-24', 'a|2024-25', 'c|2024-25'])
    expect(b.many).toBe(true)
    expect(eachSeason([s2]).players.map(p => p.id)).toEqual(['a', 'c'])
  })

  test('eras: a row for each run of n of a player\'s seasons, averaged as combined, ranked among them all', () => {
    const s3 = doc('2025-26', [P('a', 2000, [4, 20, 2])])
    const b = eras([s1, s2, s3], 2)
    expect(b.players.map(p => p.id)).toEqual(['a|2023-24..2024-25', 'a|2024-25..2025-26'])
    const [first, second] = b.players
    expect(first.era).toEqual(['2023-24', '2024-25'])
    expect(first.season).toBe('2024-25')
    // The first run is the combined span's: BPM (2·1000 + 6·3000) / 4000.
    expect(first.v[0]).toBe(5)
    // The second: (6·3000 + 4·2000) / 5000.
    expect(second.v[0]).toBe(5.2)
    expect(second.p[0]).toBe(50)
    expect(b.eras).toBe(2)
    expect(eras([s1, s2, s3], 4).players).toEqual([])
    // The chart's one dot for him: his era with the best BPM and C&S 3% percentiles.
    const best = bestEras(b, 'BPM', 'C&S 3%')
    expect(best.players.map(p => p.id)).toEqual([second.p[1] + second.p[0] > first.p[1] + first.p[0] ? second.id : first.id])
  })

  test('combined: minutes-weighted, shooting by minutes times attempts, ranked among the combined', () => {
    const b = combined([s1, s2])
    const a = b.players.find(p => p.slug === 'a')
    // BPM by minutes: (2·1000 + 6·3000) / 4000.
    expect(a.v[0]).toBe(5)
    // C&S 3% by minutes × attempt rate: (40·1000·1 + 30·3000·3) / (1000 + 9000).
    expect(a.v[1]).toBe(31)
    expect(a.mp).toBe(4000)
    expect(a.gp).toBe(20)
    expect(a.seasons).toEqual(['2023-24', '2024-25'])
    // c took no catch-and-shoot threes: no C&S 3%.
    expect(b.players.find(p => p.slug === 'c').v[1]).toBe(null)
    // Ranked among the three combined players: a's BPM is the best.
    expect(a.p[0]).toBe(67)
  })

  test('combined: Lonestar sides by their own minutes, minutes added up, the change from the combined sides', () => {
    const ls = ['Net Δ', 'Net on', 'Net off', 'Min on', 'Min off']
    const lsStats = {
      'Net Δ': { dec: 1, diff: ['Net off', 'Net on'] },
      'Net on': { dec: 1, weight: 'Min on' },
      'Net off': { dec: 1, weight: 'Min off' },
      'Min on': { dec: 0, sum: true },
      'Min off': { dec: 0, sum: true }
    }
    const lsDoc = (season, v, mp) => ({ season, type: 'regular', labels: ls, stats: lsStats, groups: [], players: [P('a', mp, v)] })
    const [a] = combined([lsDoc('2023-24', [-2, 4, 2, 600, 200], 2000), lsDoc('2024-25', [4, 0, 4, 200, 600], 2500)]).players
    // On: (4·600 + 0·200) / 800; off: (2·200 + 4·600) / 800; the change 3.5 − 3, not the
    // minutes-weighted mean of -2 and 4.
    expect(a.v.slice(1)).toEqual([3, 3.5, 800, 800])
    expect(a.v[0]).toBe(0.5)
  })

  test('combined: Lonestar\'s stars, each team\'s same stars as one, their seasons joined', () => {
    const kd = { name: 'Kevin Durant', slug: 'kevin-durant' }
    const klay = { name: 'Klay Thompson', slug: 'klay-thompson' }
    const season = (s, stars) => doc(s, [P('a', 2000, [1, 30, 1], { stars })])
    const [a] = combined([
      season('2016-17', { 'lonestar-duo': [{ team: 'GSW', seasons: ['2016-17'], stars: [kd, klay] }] }),
      season('2017-18', { 'lonestar-duo': [{ team: 'GSW', seasons: ['2017-18'], stars: [kd, klay] }] }),
      season('2018-19', {})
    ]).players
    expect(a.stars['lonestar-duo'].map(x => [x.team, x.seasons])).toEqual([['GSW', ['2016-17', '2017-18']]])
  })

  test('combined: his age is the plain mean of his seasons\' ages, in the Age stat too', () => {
    // 25.4 over 1,000 minutes and 26.4 over 3,000: 25.9, not the minutes-weighted 26.15.
    const aged = (season, age, mp) => withPlayer(doc(season, [P('a', mp, [1, 30, 1], { age })]))
    const row = combined([aged('2023-24', 25.4, 1000), aged('2024-25', 26.4, 3000)]).players[0]
    expect(row.age).toBeCloseTo(25.9, 9)
    expect(row.v[labels.length]).toBeCloseTo(25.9, 9)
  })

  test('combined delta: his playoffs against his regular seasons in the same seasons', () => {
    const po1 = doc('2023-24', [P('a', 200, [4, 50, 2])], 'playoffs')
    const po2 = doc('2024-25', [P('b', 100, [1, 20, 1])], 'playoffs')
    const d = combinedDelta([po1, po2], [s1, s2])
    expect(d.type).toBe('delta')
    // a made the playoffs in 2023-24 only: against his 2023-24 regular season (BPM 2).
    expect(d.players.find(p => p.slug === 'a').v[0]).toBe(2)
    // b's 2024-25 run, but he has no 2024-25 regular season: not compared.
    expect(d.players.find(p => p.slug === 'b')).toBe(undefined)
    expect(d.stats.BPM.relative).toBe(true)
  })

  test('season change: each stat less the season before, for those qualified in both, ranked among the changes', () => {
    const at = (season, players) => ({ season, type: 'regular', labels: ['BPM', 'C&S 3%', '1yr C&S 3%', 'Age'], stats: { BPM: { dec: 1 }, 'C&S 3%': { dec: 1, years: 3 }, '1yr C&S 3%': { dec: 1 }, Age: { dec: 1, neutral: true } }, groups: [], players })
    const before = at('2023-24', [P('a', 2000, [1, 30, 20, 24], { lit: [0] }), P('b', 2000, [5, 35, 35, 30]), P('c', 100, [0, 40, 40, 22]), P('e', 1500, [2, null, null, 27])])
    const now = at('2024-25', [P('a', 2500, [4, 36, 40, 25], { lit: [0] }), P('b', 1800, [3, 37, 37, 31]), P('c', 2000, [9, 40, 40, 23]), P('d', 2000, [7, 30, 30, 21]), P('e', 1500, [6, 35, 35, 28])])
    const d = seasonChange(now, before, 1)
    // d had no season before: not listed.
    expect(d.players.map(p => p.id)).toEqual(['a', 'b', 'c', 'e'])
    const a = d.players[0]
    // BPM 4 less 1; C&S 3% his 1yr 40 less 20 (the 3yr windows would overlap); age his own.
    expect(a.v).toEqual([3, 20, 20, 25])
    expect(a.against).toEqual(['2023-24', '2023-24'])
    expect(a.mp).toBe(2500)
    expect(a.lit).toBe(undefined)
    expect(d.players[3].v[1]).toBe(null)
    expect(d.players.map(p => p.p[0])).toEqual([25, 0, 75, 50])
    expect(d.stats.BPM.relative).toBe(true)
    expect(d.stats['C&S 3%'].years).toBe(null)
    expect(d.stats.Age.relative).toBe(undefined)
    expect(d.type).toBe('delta')
    // At the top half by minutes, c (100 minutes before) qualifies only now and b only before.
    expect(seasonChange(now, before, 0.5).players.map(p => p.id)).toEqual(['a'])
  })

  test('behind a change: the two values, signed as the stat is, window stats season against season', () => {
    const at = (season, players) => ({ season, type: 'regular', labels: ['BPM', 'C&S 3%', '1yr C&S 3%', 'Age'], stats: { BPM: { dec: 1, relative: true }, 'C&S 3%': { dec: 1, years: 3 }, '1yr C&S 3%': { dec: 1 }, Age: { dec: 1, neutral: true } }, groups: [], players })
    const before = at('2023-24', [P('a', 2000, [-1, 30, 20, 24])])
    const now = at('2024-25', [P('a', 2500, [4, 36, 40, 25])])
    const d = seasonChange(now, before, 1)
    expect(behind(d, d.players[0], 'BPM')).toEqual(['−1.0', '+4.0'])
    expect(behind(d, d.players[0], 'C&S 3%')).toEqual(['20.0', '40.0'])
    expect(behind(d, d.players[0], 'Age')).toBe(null)
    // One season's playoffs less its regular season, subtracted before it gets here.
    const po = withWas({ ...now, type: 'delta', players: [P('a', 300, [2, 5, 5, 25])] }, before)
    expect(behind(po, po.players[0], 'BPM')).toEqual(['−1.0', '+1.0'])
    expect(behind(po, po.players[0], 'C&S 3%')).toEqual(['20.0', '25.0'])
    const span = combinedDelta([{ ...now, type: 'playoffs' }], [{ ...before, season: '2024-25' }])
    expect(behind(span, span.players[0], 'BPM')).toEqual(['−1.0', '+4.0'])
  })

  test('season change: a combined span against the seasons before it, set against his own there', () => {
    const d = seasonChange(combined([s2]), combined([s1]), 1)
    expect(d.players.map(p => p.id)).toEqual(['a'])
    expect(d.players[0].v[0]).toBe(4)
    expect(d.combined).toBe(true)
  })

  test('seasons before: n of them, none while there are fewer, none before the first', () => {
    const list = ['2021-22', '2022-23', '2023-24', '2024-25']
    expect(seasonsBefore(list, '2024-25', 1)).toEqual(['2023-24'])
    expect(seasonsBefore(list, '2023-24', 2)).toEqual(['2021-22', '2022-23'])
    expect(seasonsBefore(list, '2022-23', 3)).toEqual([])
    expect(seasonsBefore(list, '2021-22', 1)).toEqual([])
  })

  test('single year: a window stat takes its season-alone column, values and percentiles', () => {
    const d = {
      season: '2023-24',
      labels: ['BPM', 'C&S 3%', 'Def FGA Diff%', '1yr C&S 3%'],
      stats: { BPM: { years: null }, 'C&S 3%': { years: 3 }, 'Def FGA Diff%': { years: 2 }, '1yr C&S 3%': { years: null, hidden: true } },
      players: [{ slug: 'a', v: [2, 38, -3, 41], p: [60, 70, 80, 90] }]
    }
    const one = singleYear(d)
    expect(one.players[0].v).toEqual([2, 41, -3, 41])
    expect(one.players[0].p).toEqual([60, 90, 80, 90])
    expect(one.stats['C&S 3%'].years).toBe(null)
    // No single season on file: keeps its window.
    expect(one.stats['Def FGA Diff%'].years).toBe(2)
    // The document itself is untouched (the page caches it).
    expect(d.players[0].v[1]).toBe(38)
    expect(d.stats['C&S 3%'].years).toBe(3)
    // A playoffs document has no window columns: as it was.
    expect(singleYear(s1)).toBe(s1)
  })

  test('qualifiers keep the top share of the minutes', () => {
    const rows = [100, 200, 300, 400].map(mp => ({ mp }))
    expect(qualified(rows, 1)).toHaveLength(4)
    expect(qualified(rows, 0.5).map(r => r.mp)).toEqual([300, 400])
    expect(qualified(rows, 0.25).map(r => r.mp)).toEqual([400])
  })

  test('combined: a player who moved keeps his minutes with each team', () => {
    const [a] = combined([doc('2023-24', [P('a', 1000, [2, 40, 1], { team: 'BOS' })]), doc('2024-25', [P('a', 3000, [6, 30, 3], { team: 'LAL' })]), doc('2025-26', [P('a', 500, [1, 30, 1], { team: 'BOS' })])]).players
    expect(a.team).toBe('2 TM')
    expect(a.stints).toEqual({ BOS: 1500, LAL: 3000 })
    // A season he was traded in: its minutes split between its teams.
    const [c] = combined([doc('2024-25', [P('a', 1800, [2, 40, 1], { team: '2 TM', teams: ['DAL', 'LAL'] })]), doc('2025-26', [P('a', 2000, [6, 30, 3], { team: 'LAL' })])]).players
    expect(c.stints).toEqual({ DAL: 900, LAL: 2900 })
    const [b] = combined([s1, doc('2024-25', [P('a', 3000, [6, 30, 3])])]).players
    expect(b.stints).toBeUndefined()
    expect(stintsOf(P('a', 1200, [], { team: '3 TM', teams: ['A', 'B', 'C'] }))).toEqual({ A: 400, B: 400, C: 400 })
  })
})
