import { describe, it, expect } from 'vitest'
import type { Nuxt } from 'nuxt/schema'
import { ModuleHelper } from '~/src/build/ModuleHelper'
import type { ModuleOptions } from '~/src/build/types'

/**
 * Create the helper for a Nuxt app in /project with the given sprites.
 */
function createHelper(sprites: ModuleOptions['sprites']): ModuleHelper {
  const nuxt = {
    options: {
      dev: false,
      rootDir: '/project',
      srcDir: '/project/app',
      buildDir: '/project/.nuxt',
      dir: { app: '/project/app' },
      app: { baseURL: '/', buildAssetsDir: '/_nuxt/' },
      _layers: [{ config: { rootDir: '/project', srcDir: '/project/app' } }],
    },
  } as unknown as Nuxt

  return new ModuleHelper(nuxt, 'file:///module/src/module.ts', { sprites })
}

describe('ModuleHelper', () => {
  describe('sprites', () => {
    it('creates the default sprite from ./assets/symbols when no sprite is configured', () => {
      const helper = createHelper({})

      expect(helper.options.sprites).toEqual({
        default: {
          importPatterns: ['/project/assets/symbols/*.svg'],
        },
      })
    })

    it('creates no default sprite when only other sprites are configured', () => {
      const helper = createHelper({
        social: {
          importPatterns: ['./assets/social/*.svg'],
        },
      })

      expect(helper.options.sprites).toEqual({
        social: {
          importPatterns: ['/project/assets/social/*.svg'],
        },
      })
    })

    it('keeps a configured default sprite', () => {
      const helper = createHelper({
        default: {
          importPatterns: ['./assets/icons/**/*.svg'],
        },
      })

      expect(helper.options.sprites).toEqual({
        default: {
          importPatterns: ['/project/assets/icons/**/*.svg'],
        },
      })
    })
  })
})
