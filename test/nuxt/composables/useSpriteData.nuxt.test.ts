import { describe, it, expect, vi } from 'vitest'
import { useSpriteData } from '~/src/runtime/composables/useSpriteData'

// The generated symbol list: two symbols in the default sprite and one in a
// sprite named "dashboard".
vi.mock('#nuxt-svg-icon-sprite/runtime', () => ({
  allSymbolNames: ['home', 'user', 'dashboard/billing'],
  spritePaths: {},
}))

describe('useSpriteData', () => {
  describe('validSymbol', () => {
    it('returns a symbol of the default sprite', () => {
      const { validSymbol } = useSpriteData()

      expect(validSymbol('user', 'home')).toBe('user')
    })

    it('returns a prefixed symbol of another sprite', () => {
      const { validSymbol } = useSpriteData()

      expect(validSymbol('dashboard/billing', 'home')).toBe('dashboard/billing')
    })

    it.each(['does-not-exist', 'User', 'use', 'dashboard', 'billing', ''])(
      'returns the fallback for the unknown name "%s"',
      (name) => {
        const { validSymbol } = useSpriteData()

        expect(validSymbol(name, 'home')).toBe('home')
      },
    )

    it.each([undefined, null, 42, true, {}, ['user']])(
      'returns the fallback for the non-string value %j',
      (value) => {
        const { validSymbol } = useSpriteData()

        expect(validSymbol(value, 'home')).toBe('home')
      },
    )
  })
})
