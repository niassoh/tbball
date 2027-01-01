import { describe, expect, it } from 'vitest'
import { asset } from './static.js'

describe('static site paths', () => {
  it('addresses public files through the base path', () => {
    expect(asset('logos/DEN.png')).toBe(`${import.meta.env.BASE_URL}logos/DEN.png`)
  })
})
