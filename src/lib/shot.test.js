import { describe, expect, test } from 'vitest'
import { unpackDots, versusLeague } from './shot.js'

describe('unpackDots', () => {
  test('reads the shots analysis/footprint/shot_bands.py packs, three characters a shot', () => {
    // As shot_bands.pack writes them: x 30, y 80 (tenths of a foot), made, short mid (band 1)
    // is "jDV"; behind the basket and wide (x -205, y -15), missed, a three (band 3) is "Lg7".
    expect(unpackDots('jDVLg7')).toEqual([[30, 80, 1, 1], [-205, -15, 0, 3]])
  })
})

describe('versusLeague', () => {
  const zones = { rim: { recent: { fga: 10, fgm: 6 }, rest: { fga: 30, fgm: 20 } } }
  const league = { rim: { fga: 1000, fgm: 600 } }
  const shots = [[0, 5, 1, 1, 0], [3, 2, 0, 0, 0]]
  test('the whole season, his window and the rest of it, against the league without him', () => {
    const d = versusLeague({ zones, league, shots }, true)
    expect(d.zones.rim).toEqual({ recent: { fga: 40, fgm: 26 }, rest: { fga: 960, fgm: 574 } })
    expect(d.shots.map(s => s[3])).toEqual([1, 1])
  })
  test('the season alone (a career view\'s), its own shots only', () => {
    const d = versusLeague({ zones, league, shots }, false)
    expect(d.zones.rim).toEqual({ recent: { fga: 10, fgm: 6 }, rest: { fga: 990, fgm: 594 } })
    expect(d.shots).toEqual([[0, 5, 1, 1, 0]])
  })
})
