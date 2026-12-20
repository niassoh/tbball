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
})
