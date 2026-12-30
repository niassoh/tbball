import { expect, test } from 'vitest'
import { DEF, LIFT, WHO, careers, jerseyFor, logoTeam, peaksBy, siteFinder, turn } from './peaks.js'

const row = (who, year, min, lift, def) => [who, year, 'CHI', min, lift, lift - def, def]
const by = careers([row(0, 1991, 3000, 7, 1), row(0, 1992, 3000, 8, 0.5), row(0, 1995, 400, 9, 3), row(1, 2004, 2900, 7.2, 2.9), row(2, 1999, 500, 6, 6)])

test('each player once, at his best season over the floor in the stat sorted by', () => {
  expect(peaksBy(by, LIFT, 1000).map(p => [p.who, p.peak[1], p.rank])).toEqual([[0, 1992, 1], [1, 2004, 2]])
  expect(peaksBy(by, DEF, 1000).map(p => [p.who, p.peak[1]])).toEqual([[1, 2004], [0, 1991]])
})
test('a decade: each player at his best season in it, wherever his best of all came', () => {
  const two = careers([row(0, 2009, 700, 8.7, 2), row(0, 2018, 900, 6.7, 1), row(1, 2016, 800, 6.6, 0), row(2, 2009, 800, 7, 1)])
  expect(peaksBy(two, LIFT, 300, 2010).map(p => [p.who, p.peak[1], p.rank])).toEqual([[0, 2018, 1], [1, 2016, 2]])
})
test('a career holds every season, under the floor too', () => {
  expect(by.get(0).map(r => r[WHO])).toHaveLength(3)
})
test('the site player is the one whose years meet, across spellings', () => {
  const find = siteFinder([{ slug: 'glen-rice', name: 'Glen Rice', seasons: ['1996–97', '2003–04'] }, { slug: 'glen-rice-jr', name: 'Glen Rice Jr.', seasons: ['2013–14', '2014–15'] }, { slug: 'nikola-jokic', name: 'Nikola Jokić', seasons: ['2015–16', '2026–27'] }])
  expect(find('Glen Rice', 1990, 2004).slug).toBe('glen-rice')
  expect(find('Glen Rice', 2014, 2015).slug).toBe('glen-rice-jr')
  expect(find('Nikola Jokic', 2016, 2026).slug).toBe('nikola-jokic')
  expect(find('Larry Bird', 1980, 1992)).toBeUndefined()
})
test('logos: a traded season its first team, a team with none, none', () => {
  expect([logoTeam('LAC/CLE'), logoTeam('KCK'), logoTeam('BUF')]).toEqual(['LAC', 'SAC', null])
})
test('a jersey by the year he wore it, where a team has had two of his', () => {
  const eras = { CLE: [['CLE.2003', 2010], ['CLE']] }
  const layers = { ids: ['CLE.2003', 'MIA', 'CLE'], current: 'PHI' }
  expect([2010, 2018].map(y => jerseyFor(eras, layers, 'CLE', y))).toEqual(['CLE.2003', 'CLE'])
  expect(jerseyFor(eras, layers, 'MIA', 2013)).toBe('MIA')
})
test('the faces: a step down the list moves each one place on, past those without a picture', () => {
  const at = (k, has = () => true) => Object.fromEntries(turn(['a', 'b', 'c', 'd', 'e'], k, has).map(([p, spot]) => [spot, p]))
  expect(at(0)).toEqual({ 0: 'a', '-1': 'b', 1: 'c', '-2': 'd' })
  expect(at(1)).toEqual({ 0: 'b', '-1': 'c', '-2': 'd', 1: 'a' })
  expect(at(2)).toEqual({ 0: 'c', '-1': 'd', '-2': 'e', 1: 'b', 2: 'a' })
  expect(at(2, p => p !== 'b' && p !== 'c')).toEqual({ '-1': 'd', '-2': 'e', 1: 'a' })
})
