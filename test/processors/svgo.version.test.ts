import { describe, it, expect, vi } from 'vitest'
import { svgo } from '~/src/processors/svgo'

/**
 * What the project has installed. Without a "lib" the lookup of svgo fails
 * with "resolveError".
 */
const installed = vi.hoisted(() => ({
  lib: undefined as { VERSION?: string } | undefined,
  resolveError: undefined as Error | undefined,
}))

function notFound() {
  return Object.assign(new Error("Cannot find module 'svgo'"), {
    code: 'MODULE_NOT_FOUND',
  })
}

vi.mock('node:module', () => ({
  createRequire: () =>
    Object.assign(() => ({ ...installed.lib, optimize: vi.fn() }), {
      resolve: () => {
        if (!installed.lib) {
          throw installed.resolveError
        }
        return '/node_modules/svgo/dist/svgo-node.cjs'
      },
    }),
}))

const MESSAGE =
  '[nuxt-svg-icon-sprite] The svgo() processor needs svgo 4 or newer. Install it in your project: npm install -D svgo'

describe('svgo and the installed version', () => {
  it('asks to install svgo when it is missing', () => {
    installed.lib = undefined
    installed.resolveError = notFound()

    expect(() => svgo()).toThrow(new Error(MESSAGE))
  })

  it('does not hide another error of the lookup', () => {
    installed.lib = undefined
    installed.resolveError = Object.assign(
      new Error('No "exports" main defined in /node_modules/svgo/package.json'),
      { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' },
    )

    expect(() => svgo()).toThrow(installed.resolveError)
  })

  // svgo 3 exports no version.
  it.each([undefined, '3.9.9'])('rejects version %s', (VERSION) => {
    installed.lib = { VERSION }

    expect(() => svgo()).toThrow(new Error(MESSAGE))
  })

  it.each(['4.0.0', '10.2.0'])('accepts version %s', (VERSION) => {
    installed.lib = { VERSION }

    expect(() => svgo()).not.toThrow()
  })
})
