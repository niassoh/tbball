import { expect, test } from 'vitest'
import { CORP, DEF, GUESSED, HLIFT, LIFT, MIN, TEAM, TOV, WHO, careers, jerseyFor, logoTeam, mainTeam, peaksBy, rankIn, siteFinder, teamText, turn } from './peaks.js'

const row = (who, year, min, lift, def, tov = 10, real = null) => [who, year, 'CHI', min, lift, lift - def, def, real, 5, 20, 1, 5, 15, tov, 0, 0, 0, 25, 80, 0]
const by = careers([row(0, 1991, 3000, 7, 1), row(0, 1992, 3000, 8, 0.5), row(0, 1995, 600, 9, 3), row(1, 2004, 2900, 7.2, 2.9), row(2, 1999, 500, 6, 6)])

test('each player once, at his best season over the floor in the stat sorted by', () => {
  expect(peaksBy(by, HLIFT, 1000).list.map(p => [p.who, p.peak[1], p.rank])).toEqual([[0, 1992, 1], [1, 2004, 2]])
  expect(peaksBy(by, DEF, 1000).list.map(p => [p.who, p.peak[1]])).toEqual([[1, 2004], [0, 1991]])
})
test('one with no season over the floor is found apart, at his best', () => {
  expect(peaksBy(by, HLIFT, 1000).low.map(p => [p.who, p.rank])).toEqual([[2, undefined]])
})
test('a decade starts with the season that ends in its first year', () => {
  const two = careers([row(0, 2009, 3000, 9, 2), row(0, 2010, 3000, 8.7, 2), row(1, 2020, 3000, 9, 0), row(1, 2019, 3000, 6.6, 0)])
  expect(peaksBy(two, HLIFT, 1000, { decade: 2010 }).list.map(p => [p.who, p.peak[1], p.rank])).toEqual([[0, 2010, 1], [1, 2019, 2]])
})
test('a run: the best seasons in a row, averaged by minutes, its CORP added up', () => {
  const runs = careers([row(0, 2001, 1000, 2, 0, 10, 3), row(0, 2002, 3000, 4, 0), row(0, 2003, 1000, 8, 0), row(1, 2001, 2000, 5, 0), row(1, 2002, 2000, 5, 0), row(1, 2003, 2000, 5, 0)])
  const { list, pools } = peaksBy(runs, HLIFT, 1000, { len: 3 })
  expect(list.map(p => [p.who, p.recs.map(r => r[1]), +p.peak[HLIFT].toFixed(2)])).toEqual([[1, [2001, 2002, 2003], 5], [0, [2001, 2002, 2003], 4.4]])
  expect([list[1].peak[CORP], list[1].peak[LIFT], list[1].top[1]]).toEqual([15, null, 2003])
  expect(list.map(p => rankIn(pools.get(p.span), p.peak, HLIFT))).toEqual([1, 2])
})
test('a run passes over the years he missed or was under the minutes', () => {
  const gaps = careers([row(0, 2001, 1000, 2, 0), row(0, 2002, 1000, 6, 0), row(0, 2004, 400, 1, 0), row(0, 2005, 1000, 7, 0), row(0, 2006, 1000, 8, 0)])
  expect(peaksBy(gaps, HLIFT, 1000, { len: 3 }).list.map(p => [p.recs.map(r => r[1]), p.peak[HLIFT]])).toEqual([[[2002, 2005, 2006], 7]])
})
test('a run or career Ben has worked out shows his, one he has not the average', () => {
  const gaps = careers([row(0, 2001, 1000, 6, 0), row(0, 2003, 1000, 6, 0), row(0, 2004, 50, 0, 0), row(0, 2005, 1000, 6, 0), row(0, 2009, 1000, 9, 0)])
  const ready = new Map([[0, [[0, 2001, 2007, 6.5, 5, 1.5, 0], [0, 2001, 2005, 7, 5, 2, 0], [0, 2003, 2009, 9.9, 9, .9, 0], [0, 2000, 2010, 1, 1, 0, 0], [0, 2001, 2009, 5, 4, 1, 1]]]])
  const top = o => peaksBy(gaps, HLIFT, 200, { ready, ...o }).list[0].peak.slice(HLIFT, DEF + 1)
  expect(top({ len: 3 })).toEqual([9.9, 9, .9])
  expect(top({ len: 3, decade: 2000 })).toEqual([9.9, 9, .9])
  ready.get(0).splice(2, 1)
  expect(top({ len: 3 })).toEqual([7, 5, 2])
  expect(top({ len: 3, ready: undefined })).toEqual([7, 7, 0])
  expect(top({ len: 0, career: 1 })).toEqual([5, 4, 1])
})
test('the ABA: its teams marked, those gone with it under its ball', () => {
  expect(['KEN', 'INA', 'NYA/SAA', 'KEN CHI', 'CHI', 'LAC/CLE'].map(teamText)).toEqual(['KEN · ABA', 'IND · ABA', 'NYA/SAS · ABA', 'KEN CHI · ABA/NBA', 'CHI', 'LAC/CLE'])
  expect(['KEN', 'INA', 'NYA/SAA'].map(logoTeam)).toEqual(['ABA', 'IND', 'NJN'])
})
test('a career: every season, by minutes, over its own floor', () => {
  const all = careers([row(0, 2001, 1000, 2, 0), row(0, 2003, 3000, 4, 0), row(1, 2001, 900, 9, 0)])
  const { list, low } = peaksBy(all, HLIFT, 1000, { len: 0, career: 4000 })
  expect(list.map(p => [p.who, p.peak[HLIFT], p.peak[MIN], p.peak[CORP]])).toEqual([[0, 3.5, 4000, 10]])
  expect(low.map(p => p.who)).toEqual([1])
})
test('turnovers: the fewest are the best', () => {
  const tov = careers([row(0, 2001, 2000, 2, 0, 12), row(0, 2002, 2000, 2, 0, 9), row(1, 2001, 2000, 2, 0, 8)])
  expect(peaksBy(tov, TOV, 1000).list.map(p => [p.who, p.peak[TOV]])).toEqual([[1, 8], [0, 9]])
})
test('a career holds every season, under the floor too', () => {
  expect(by.get(0).map(r => r[WHO])).toHaveLength(3)
  expect(by.get(0)[0]).toHaveLength(GUESSED + 1)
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
test('several seasons show the team of most of his minutes', () => {
  const recs = (...xs) => xs.map(([team, min]) => { const r = []; r[TEAM] = team; r[MIN] = min; return r })
  expect(mainTeam(recs(['MIL', 3000], ['LAL', 2000], ['LAL', 1500]))).toBe('LAL')
  expect(mainTeam(recs(['LAC/CLE', 2000], ['CLE', 500]))).toBe('CLE')
  expect(mainTeam(recs(['LAC/CLE', 2000]))).toBe('LAC')
  expect(mainTeam(recs(['BUF', 3000], ['NYK', 1000]))).toBe(null)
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
