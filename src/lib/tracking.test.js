import { expect, test } from 'vitest'
import { preTracking } from './tracking.js'

const seasons = ['2009-10', '2010-11', '2011-12', '2012-13', '2013-14'].map(season => ({ season }))
const since = n => ({ vals: seasons.map((_, i) => (i < n ? null : { n: 1, p: 50 })) })
const stats = { 'Rim FGA': since(0), 'Drives / 36': since(4), 'Drives TS%': since(4), 'Corner 3 Share': since(4), 'Time of Poss %': since(0) }
const labels = Object.keys(stats)

test('neighbouring tracked stats before 2013-14 are one block, named once', () => {
  const g = preTracking({ seasons, stats }, labels)
  expect(g.at(0, 1)).toMatchObject({ start: true, cols: 2, middle: false, last: false })
  expect(g.at(0, 2)).toEqual({ start: false })
  expect([0, 1, 2, 3].filter(i => g.at(i, 1).middle)).toEqual([2])
  expect(g.at(2, 1).lift).toBe(true)
  expect(g.at(3, 1).last).toBe(true)
  expect(g.at(4, 1)).toBe(null)
})

test('a stat that is only missing, or has earlier numbers, keeps its cells', () => {
  const g = preTracking({ seasons, stats }, labels)
  expect([0, 3, 4].map(c => g.at(0, c))).toEqual([null, null, null])
})

test('a season without playoffs parts the block', () => {
  const g = preTracking({ seasons: seasons.map((s, i) => (i === 1 ? { ...s, empty: true } : s)), stats }, labels)
  expect([0, 1, 2, 3].map(i => !!g.at(i, 1)?.middle)).toEqual([true, false, false, true])
})
