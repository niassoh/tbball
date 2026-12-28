import { expect, test } from 'vitest'
import { unpackPeople } from './people.js'

test('unpackPeople: the lineups get their teammates back; a whole document is left alone', () => {
  const [a, b] = [{ name: 'A', slug: 'a' }, { name: 'B', slug: null }]
  expect(unpackPeople({ x: { mates: [0, 1], people: { 7: 1 } }, y: [{ mates: [0] }, { mates: null }], people: [a, b] }))
    .toEqual({ x: { mates: [a, b], people: { 7: b } }, y: [{ mates: [a] }, { mates: null }] })
  const whole = { x: { mates: [a] } }
  expect(unpackPeople(whole)).toEqual({ x: { mates: [a] } })
  expect(unpackPeople(null)).toBe(null)
})
