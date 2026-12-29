import type { NuxtSvgSpriteSymbol } from '#nuxt-svg-icon-sprite/runtime'
import { spritePaths, allSymbolNames } from '#nuxt-svg-icon-sprite/runtime'

type SpriteData = {
  /**
   * All symbol names.
   */
  symbols: Readonly<NuxtSvgSpriteSymbol[]>

  /**
   * Resolve an untrusted symbol name or use a known fallback.
   */
  validSymbol: (
    value: unknown,
    fallback: NuxtSvgSpriteSymbol,
  ) => NuxtSvgSpriteSymbol

  /**
   * The absolute paths to the generated sprites.
   */
  spritePaths: Readonly<Record<string, string>>
}

/**
 * Use data about the generated sprite symbols.
 */
export function useSpriteData(): SpriteData {
  return {
    symbols: allSymbolNames,
    spritePaths,
    validSymbol(value, fallback) {
      return allSymbolNames.find((name) => name === value) ?? fallback
    },
  }
}
