import { describe, expect, test } from 'vitest'
import { rollingStat, spanMean, spanLabel, spanPctl, spanTeams } from './span.js'

const seasons = (mps, tms = []) => mps.map((mp, i) => ({ label: `${2016 + i}–${String(17 + i).padStart(2, '0')}`, mp, tm: tms[i] || 'BOS' }))
const stat = vals => ({ vals: vals.map(n => (n === null ? null : { n, p: 50 })) })

describe('span averages', () => {
  test('most stats are weighted by minutes', () => {
    const p = { seasons: seasons([1000, 3000]), stats: { BPM: stat([2, 6]) } }
    expect(spanMean(p, 'BPM', 0, 1)).toBe(5)
  })

  test('shooting percentages are weighted by attempts, not minutes', () => {
    // Same minutes, but 1 rim attempt per 36 the first season and 9 the second.
    const p = { seasons: seasons([2000, 2000]), stats: { 'Rim FG%': stat([50, 70]), 'Rim FGA': stat([1, 9]) } }
    expect(spanMean(p, 'Rim FG%', 0, 1)).toBe(68)
  })

  test('only seasons inside the span count', () => {
    const p = { seasons: seasons([1000, 1000, 1000]), stats: { BPM: stat([1, 2, 9]) } }
    expect(spanMean(p, 'BPM', 0, 1)).toBe(1.5)
  })

  test('seasons without a value, or a shooting season without attempts, are left out', () => {
    const p = { seasons: seasons([1000, 1000, 1000]), stats: { BPM: stat([2, null, 4]), 'FT%': stat([80, 90, 70]), 'FTA / 75': stat([5, null, 5]) } }
    expect(spanMean(p, 'BPM', 0, 2)).toBe(3)
    expect(spanMean(p, 'FT%', 0, 2)).toBe(75)
  })

  test('no usable season gives null', () => {
    const p = { seasons: seasons([1000, 1000]), stats: { BPM: stat([null, null]) } }
    expect(spanMean(p, 'BPM', 0, 1)).toBe(null)
  })

  test('LIFT over a run is the model’s own for the years it covers, else averaged like the rest', () => {
    // 2017, 2019 and 2020: he missed 2018, so 2017–20 is the four years ending in 2020.
    const s = seasons([400, 0, 600, 600]).map((x, i) => (i === 3 ? { ...x, liftSpans: [[7.7, 5, 2.7], null, [8.8, 6, 2.8]] } : x))
    const p = { seasons: s, stats: { LIFT: stat([1, null, 2, 3]), 'Off LIFT': stat([1, null, 1, 1]), BPM: stat([1, null, 1, 1]) } }
    expect(spanMean(p, 'LIFT', 0, 3)).toBe(8.8)
    expect(spanMean(p, 'LIFT', 1, 3)).toBe(7.7)
    expect(spanMean(p, 'Off LIFT', 0, 3)).toBe(6)
    expect(spanMean(p, 'LIFT', 3, 3)).toBe(3)
    expect(spanMean(p, 'LIFT', 0, 2)).toBe(1.6)
    expect(spanMean(p, 'BPM', 0, 3)).toBe(1)
  })

  test('CORP adds up over a span, a rolling window and its league line', () => {
    const p = { seasons: seasons([1000, 3000, 2000]), stats: { CORP: { ...stat([5, 20, null]), sum: true, lg: [1, 2, null] } } }
    expect(spanMean(p, 'CORP', 0, 2)).toBe(25)
    expect(spanMean(p, 'CORP', 2, 2)).toBe(null)
    const r = rollingStat(p, 'CORP', 2)
    expect([r.vals[1].n, r.vals[1].detail, r.lg[1]]).toEqual([25, '2-YR TOTAL · 2017–18', 3])
    // No total for a season without one yet.
    expect([r.vals[2], r.lg[2]]).toEqual([null, null])
  })

  test('his age over a span is the plain mean of his seasons’', () => {
    const p = { seasons: seasons([1000, 3000]), stats: { Age: stat([25, 26]) } }
    expect(spanMean(p, 'Age', 0, 1)).toBe(25.5)
  })

  test('label and teams', () => {
    const s = seasons([1, 1, 1], ['BOS', 'BOS', 'PHI'])
    expect(spanLabel(s, 0, 2)).toBe('2017–19')
    expect(spanTeams(s, 0, 1)).toBe('BOS')
    expect(spanTeams(s, 0, 2)).toBe('2 TM')
  })
})

describe('rolling averages', () => {
  test('each season averages itself and the n-1 before it, minutes-weighted', () => {
    const p = { seasons: seasons([1000, 1000, 2000, 1000]), stats: { BPM: { ...stat([2, 4, 7, 1]), lg: [0, 0, 0, 0] } } }
    const r = rollingStat(p, 'BPM', 2)
    expect(r.vals.map(v => v && v.n)).toEqual([null, 3, 6, 5])
    expect(r.vals[3].detail).toBe('2-YR AVG · 2019–20')
    expect(r.derived).toBe(true)
  })

  test('shooting stays attempts-weighted inside each window', () => {
    const p = { seasons: seasons([2000, 2000]), stats: { 'Rim FG%': { ...stat([50, 70]), lg: [60, 64] }, 'Rim FGA': stat([1, 9]) } }
    const r = rollingStat(p, 'Rim FG%', 2)
    expect(r.vals[1].n).toBe(68)
    expect(r.lg).toEqual([null, 62])
  })

  test('the dot colour is the window percentile, minutes-weighted', () => {
    const p = { seasons: seasons([1000, 3000]), stats: { BPM: { vals: [{ n: 1, p: 20 }, { n: 2, p: 60 }], lg: [0, 0] } } }
    expect(rollingStat(p, 'BPM', 2).vals[1].p).toBe(50)
  })

  test('averages percentiles over a span by minutes', () => {
    const p = {
      seasons: [{ mp: 1000 }, { mp: 3000 }, { mp: 2000 }],
      stats: { BPM: { vals: [{ n: 1, p: 40 }, { n: 4, p: 80 }, null] } }
    }
    expect(spanPctl(p, 'BPM', 0, 1)).toBe(70)
    expect(spanPctl(p, 'BPM', 2, 2)).toBe(null)
  })
})
