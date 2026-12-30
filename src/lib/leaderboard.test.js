import { describe, expect, test } from 'vitest'
import { MIN, axisOf, boardNames, median, pctlOf, quadrantOf, quantile, radiusOf, ranked, trendOf, valueOf } from './leaderboard.js'

const doc = {
  labels: ['BPM', 'cTOV%'],
  stats: { BPM: {}, 'cTOV%': { lowerBetter: true } }
}
const P = (slug, bpm, tov) => ({ slug, v: [bpm, tov], p: [50, 50] })
const players = [P('a', 1.5, 12), P('b', null, 9), P('c', 6.2, null), P('d', -2, 14)]

describe('leaderboard', () => {
  test('a player’s value and percentile by stat', () => {
    expect(valueOf(doc, players[0], 'cTOV%')).toBe(12)
    expect(valueOf(doc, players[1], 'BPM')).toBe(null)
    expect(pctlOf(doc, players[0], 'BPM')).toBe(50)
  })

  test('best first, lower first where lower is better, no value last', () => {
    expect(ranked(doc, players, 'BPM').map(p => p.slug)).toEqual(['c', 'a', 'd', 'b'])
    expect(ranked(doc, players, 'BPM', true).map(p => p.slug)).toEqual(['d', 'a', 'c', 'b'])
    expect(ranked(doc, players, 'cTOV%').map(p => p.slug)).toEqual(['b', 'a', 'd', 'c'])
  })

  test('minutes sort as a stat does, most first, none last', () => {
    const rows = [['a', 900], ['b', null], ['c', 1200], ['d', 40]].map(([slug, mp]) => ({ slug, mp, v: [], p: [] }))
    expect(ranked(doc, rows, MIN).map(p => p.slug)).toEqual(['c', 'a', 'd', 'b'])
    expect(ranked(doc, rows, MIN, true).map(p => p.slug)).toEqual(['d', 'a', 'c', 'b'])
    expect(valueOf(doc, rows[0], MIN)).toBe(900)
  })

  test('names by their initial, whole where two players would share it', () => {
    const on = names => [...boardNames(names.map(name => ({ slug: name, name }))).values()]
    expect(on(['Ausar Thompson', 'Amen Thompson', 'Nikola Jokić', 'Walter Clayton Jr.', 'Nene'])).toEqual(['Ausar Thompson', 'Amen Thompson', 'N. Jokić', 'W. Clayton Jr.', 'Nene'])
    // One player's several seasons don't clash with each other.
    expect([...boardNames([{ slug: 'a', name: 'Seth Curry' }, { slug: 'a', name: 'Seth Curry' }]).values()]).toEqual(['S. Curry'])
  })

  test('median of the values there are', () => {
    expect(median([3, null, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([null])).toBe(null)
  })

  test('quadrants read each axis the way its stat is good', () => {
    expect(quadrantOf(5, 5, 0, 0, false, false)).toBe('both')
    expect(quadrantOf(-1, -1, 0, 0, false, false)).toBe('neither')
    expect(quadrantOf(5, -1, 0, 0, false, false)).toBe('split')
    // A low turnover rate is the good side.
    expect(quadrantOf(5, 9, 0, 12, false, true)).toBe('both')
    expect(quadrantOf(0, 12, 0, 12, false, true)).toBe('both')
  })

  test('quantiles of the values there are', () => {
    expect(quantile([4, 1, null, 3, 2, 5], 0.5)).toBe(3)
    expect(quantile([1, 2, 3, 4, 5], 0.25)).toBe(2)
    expect(quantile([0, 10], 0.99)).toBeCloseTo(9.9)
    expect(quantile([null], 0.5)).toBe(null)
  })

  test('a scatter axis: the median at its middle, every player inside, a long tail on a square root', () => {
    // A spread-out stat around 0: linear, the median in the middle, the ends inside.
    const evenVals = [-6, -3, -1, 0, 1, 2, 5]
    const even = axisOf(evenVals)
    expect(even.root).toBe(false)
    expect(even.pos(0)).toBe(0.5)
    for (const v of evenVals) expect(even.pos(v) > 0 && even.pos(v) < 1).toBe(true)
    // Drives: most players low, one far out. On a square root, the median still in the
    // middle; nobody on an edge, and the low end not below zero.
    const drivesVals = [1, 2, 3, 4, 4, 5, 6, 25]
    const drives = axisOf(drivesVals)
    expect(drives.root).toBe(true)
    expect(drives.pos(4)).toBe(0.5)
    expect(drives.lo).toBeGreaterThanOrEqual(0)
    for (const v of drivesVals) expect(drives.pos(v) > 0 && drives.pos(v) < 1).toBe(true)
    // The lowest and highest sit just inside their ends: no empty side.
    expect(drives.pos(1)).toBeLessThan(0.05)
    expect(drives.pos(25)).toBeGreaterThan(0.95)
    // Lower is better: reversed.
    expect(axisOf(evenVals, true).pos(5)).toBeLessThan(0.5)
  })

  test('dots grow by area with minutes', () => {
    expect(radiusOf(0, 3000)).toBe(3)
    expect(radiusOf(3000, 3000)).toBe(11)
    expect(radiusOf(750, 3000)).toBe(7)
    // From the fewest minutes in the pool, not from none.
    expect(radiusOf(800, 3000, 2, 11, 800)).toBe(2)
    expect(radiusOf(3000, 3000, 2, 11, 800)).toBe(11)
  })
})

describe('trendOf', () => {
  test('the least-squares line and its r', () => {
    const t = trendOf([{ vx: 0, vy: 1 }, { vx: 1, vy: 3 }, { vx: 2, vy: 5 }])
    expect(t.f(4)).toBeCloseTo(9)
    expect(t.r).toBeCloseTo(1)
    // y = 0, 2, 1, 3 on x = 0–3: slope 0.8, through the means (1.5, 1.5); r = 0.8.
    const u = trendOf([{ vx: 0, vy: 0 }, { vx: 1, vy: 2 }, { vx: 2, vy: 1 }, { vx: 3, vy: 3 }])
    expect(u.f(1.5)).toBeCloseTo(1.5)
    expect(u.f(2.5)).toBeCloseTo(2.3)
    expect(u.r).toBeCloseTo(0.8)
    expect(trendOf([{ vx: 0, vy: 3 }, { vx: 1, vy: 1 }]).r).toBeCloseTo(-1)
  })
  test('no line under two points or without a spread of x', () => {
    expect(trendOf([])).toBe(null)
    expect(trendOf([{ vx: 1, vy: 2 }])).toBe(null)
    expect(trendOf([{ vx: 1, vy: 0 }, { vx: 1, vy: 5 }])).toBe(null)
  })
})
