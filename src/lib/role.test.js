import { describe, expect, it } from 'vitest'
import { hasRole, mainRole, shortRole } from './role.js'

describe('role', () => {
  it('says the base role short, without its kind or tags', () => {
    expect(shortRole('Primary Creator (Dual) + Movement Shooter')).toBe('Pri Creator')
    expect(shortRole('Rim Finisher + Board-Man')).toBe('Rim Finisher')
    expect(shortRole(null)).toBe('—')
  })
  it('finds a part anywhere in the role, a tag too', () => {
    expect(hasRole('Primary Creator (Dual) + Movement Shooter', 'Movement Shooter')).toBe(true)
    expect(hasRole('Primary Creator (Dual) + Movement Shooter', 'Primary Creator')).toBe(true)
    expect(hasRole('Spot-Up Shooter + Spacer', 'Secondary Creator')).toBe(false)
    expect(hasRole(null, 'Spacer')).toBe(false)
  })
  it('gives a span the role he played the most minutes in', () => {
    expect(mainRole([{ role: 'Connector', mp: 900 }, { role: 'Spot-Up Shooter', mp: 700 }, { role: 'Spot-Up Shooter', mp: 600 }, { role: null, mp: 3000 }])).toBe('Spot-Up Shooter')
    expect(mainRole([{ role: null, mp: 100 }])).toBe(null)
  })
})
