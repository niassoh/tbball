import { describe, expect, test } from 'vitest'
import doc from './glossaryDoc.json'

describe('glossary doc', () => {
  // The values are read by hand off Ben's strip images; the line he draws through every
  // strip (.81) sits at their middle, so a misread value that moves the middle shows here.
  test('the stability strips’ line is the middle of the values read off them', () => {
    const v = [...doc.stability.all].sort((a, b) => a - b)
    expect(v).toHaveLength(105)
    expect(v[(v.length - 1) / 2]).toBe(doc.stability.mark)
  })

  // A mention links to the season the text means: the year Ben gives (a season by the year
  // it ends), else, in the entries, the season his numbers come from.
  test('player mentions carry the season their text means', () => {
    const flat = n => (typeof n === 'string' ? n : n[0] === 'player' ? n[2] : n.slice(1).map(flat).join(''))
    const units = b => (b[0] === 'ul' ? b[1] : b[0] === 'table' ? [b[1], ...b[2]].flat() : b[0] === 'strip' ? [] : [b.slice(1)])
    const mentions = blocks => {
      const out = []
      const walk = (n, text) => {
        if (!Array.isArray(n)) return
        if (n[0] === 'player') out.push({ slug: n[1], season: n[3], text })
        else n.slice(1).forEach(k => walk(k, text))
      }
      for (const u of blocks.flatMap(units)) u.forEach(n => walk(n, u.map(flat).join('')))
      return out
    }
    const lift = mentions(doc.sections.find(s => s.id === 'lift-how-it-works').blocks)
    expect(lift.find(m => m.slug === 'stephen-curry' && m.text.includes('Curry’s 2016')).season).toBe('2015-16')
    expect(lift.find(m => m.slug === 'kevin-durant').season).toBe('2009-10')
    const entries = mentions(doc.sections.flatMap(s => s.entries).flatMap(e => e.blocks))
    expect(entries.length).toBeGreaterThan(100)
    expect(entries.every(m => m.season === '2025-26')).toBe(true)
  })
})
