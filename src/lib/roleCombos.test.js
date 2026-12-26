import { describe, expect, it } from 'vitest'
import { comboLeague, comboName, lanesOf, liftOf, roleView, spotsOf } from './roleCombos.js'
import { statsOf } from './unitsView.js'

const five = (ids, minutes, scored, allowed, poss = 100) => ({ ids: ids.split(''), row: [minutes * 60, poss, poss, scored, allowed], counts: [scored, 1, allowed, 1] })
const player = (id, role, lift = 1) => ({ id, name: `P ${id}`, role, lift })
// The export's packed file; the first two fives have the same roles, so share a mix.
const doc = ([first, second, ...rest]) => {
  const players = [player('A', 'Primary Creator (Dual) + Spacer', 5), player('B', 'Rim Finisher + Board-Man'), player('C', 'Rim Finisher'), player('D', 'Spot-Up Shooter'), player('E', 'Spot-Up Shooter + Spacer'), player('F', 'Spot-Up Shooter', 3), player('X', null, null)]
  const at = ({ ids, row }, mix) => [...ids.map(id => players.findIndex(p => p.id === id)), ...row, mix]
  return {
    season: '2026-27', fields: ['Points', 'FG2M'], players,
    mixes: [first.counts.map((v, i) => v + second.counts[i]), ...rest.map(f => f.counts)],
    lineups: [at(first, 0), at(second, 0), ...rest.map((f, i) => at(f, i + 1))]
  }
}
const base = { total: { offPoss: 1000, defPoss: 1000, lgOff: 110000, lgDef: 110000 } }
const COMBO = 'Primary Creator|Spot-Up Shooter|Spot-Up Shooter|Spot-Up Shooter|Rim Finisher'
// B's five (+20) and C's (0) differ only at the rim; X has no role.
const view = roleView(base, doc([five('ABDEF', 30, 120, 100), five('ACDEF', 10, 100, 100), five('AXDEF', 10, 90, 100)]))

describe('roleCombos', () => {
  it('sums the lineups of one mix of roles, tags and kinds dropped', () => {
    expect(view.units[5].map(u => u.key)).toEqual([COMBO])
    const u = view.units[5][0]
    expect([u.seconds / 60, u.offPoss, u.t[0], u.o[0]]).toEqual([40, 200, 220, 200])
    expect(comboName(u.ids)).toBe('Primary · 3 Spot-Up · Rim')
    expect(statsOf({ ...u, t: Array(22).fill(0).with(0, 220), o: Array(22).fill(0).with(0, 200) }, ['Points']).net).toBeCloseTo(10)
    expect(view.covered).toBeCloseTo(0.8)
  })
  it('counts a lineup once for a pair it holds several times, and a player without a role in none', () => {
    const pair = view.units[2].find(u => u.key === 'Spot-Up Shooter|Spot-Up Shooter')
    expect(pair.seconds / 60).toBe(50)
    expect(view.units[2].find(u => u.key === 'Primary Creator|Rim Finisher').seconds / 60).toBe(40)
  })
  it('splits a lane by player, and to one player’s lineups', () => {
    const lanes = lanesOf(view, COMBO)
    expect(lanes.map(l => [l.role, l.n, l.players.map(p => p.id)])).toEqual([['Primary Creator', 1, ['A']], ['Spot-Up Shooter', 3, ['D', 'E', 'F']], ['Rim Finisher', 1, ['B', 'C']]])
    // A lane's players fill its spots for all the combo's minutes.
    for (const l of lanes) expect(l.players.reduce((a, p) => a + p.with.minutes, 0)).toBeCloseTo(l.n * 40)
    const [b] = lanes[2].players
    expect(b.with.net).toBeCloseTo(20)
    expect(lanesOf(view, COMBO, 'C')[2].players.map(p => p.id)).toEqual(['C'])
  })
  it('fills a row for each spot, a player over two only where he doesn’t fit', () => {
    const lane = (n, ...minutes) => ({ n, players: minutes.map((m, i) => ({ id: i, with: { minutes: m } })) })
    const shape = l => spotsOf(l).map(r => r.map(x => [x.p.id, x.minutes, x.rest]))
    expect(shape(lane(2, 100, 60, 40))).toEqual([[[0, 100, false]], [[1, 60, false], [2, 40, false]]])
    expect(shape(lane(2, 70, 70, 60))).toEqual([[[0, 70, false], [2, 30, false]], [[1, 70, false], [2, 30, true]]])
  })
  it('adds the five’s LIFT over the combo’s minutes', () => expect(liftOf(view, COMBO)).toBeCloseTo(11))
  it('finds the combo across the league', () => expect(comboLeague([view, view], 5, COMBO)).toMatchObject({ teams: 2, minutes: 80, net: expect.closeTo(10) }))
})
