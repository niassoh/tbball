import { describe, expect, it } from 'vitest'
import { agesParam, filtersParam, readAges, readFilters, readShare, readSpan, searchOf, spanParam } from './view.js'

const SHARES = [1, 0.75, 0.5, 0.25, 0.1]

describe('a board’s view in its URL', () => {
  it('reads back what it writes', () => {
    for (const s of [{ from: '2024-25', to: '2024-25' }, { from: '1999-00', to: '2024-25' }]) expect(readSpan(spanParam(s))).toEqual(s)
    for (const a of [{ from: 25, to: 25 }, { from: 25, to: 29 }]) expect(readAges(agesParam(a), [25, 26, 27, 28, 29])).toEqual(a)
    for (const s of SHARES) expect(readShare(String(s * 100), SHARES)).toBe(s)
    const filters = { 'rTS%': 0.25, 'PS +/-: on': 0.5 }
    const q = new URLSearchParams(searchOf('', { top: filtersParam(filters) }))
    expect(readFilters(q.getAll('top'), SHARES)).toEqual(filters)
  })

  it('reads nothing from what it can’t', () => {
    for (const t of [null, '', 'last', '2024', '2024-25..']) expect(readSpan(t)).toBe(null)
    for (const t of [null, 'x', '12', '25-90']) expect(readAges(t, [25, 26])).toBe(null)
    expect(readShare('33', SHARES)).toBe(null)
    expect(readFilters(['ScoreVal', 'ScoreVal:33', ':25'], SHARES)).toEqual({})
  })

  it('puts a backwards range the right way round', () => {
    expect(readSpan('2024-25..2020-21')).toEqual({ from: '2020-21', to: '2024-25' })
  })

  it('sets and drops the view’s params, keeping the mode and the rest', () => {
    expect(searchOf('?team=BOS&playoffs&other=1', { team: null, sort: 'LIFT', reverse: false })).toBe('?other=1&sort=LIFT&playoffs')
    expect(searchOf('?team=BOS', { team: undefined })).toBe('')
  })
})
