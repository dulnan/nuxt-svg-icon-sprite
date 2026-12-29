import { describe, it, expect, vi } from 'vitest'
import { svgo } from '~/src/processors/svgo'

const installed = vi.hoisted(() => ({
  version: undefined as string | undefined,
}))

vi.mock('svgo', () => ({
  // svgo 3 has no VERSION export, so it reads as undefined on the namespace.
  get VERSION() {
    return installed.version
  },
  optimize: vi.fn(),
}))

const MESSAGE =
  '[nuxt-svg-icon-sprite] The svgo() processor needs svgo 4 or newer. Install it in your project: npm install -D svgo'

describe('svgo with an installed version', () => {
  it('rejects svgo 3, which exports no version', () => {
    installed.version = undefined

    expect(() => svgo()).toThrow(new Error(MESSAGE))
  })

  it('rejects a version below 4', () => {
    installed.version = '3.9.9'

    expect(() => svgo()).toThrow(new Error(MESSAGE))
  })

  it('accepts version 4', () => {
    installed.version = '4.0.0'

    expect(() => svgo()).not.toThrow()
  })

  it('accepts a version with two digits', () => {
    installed.version = '10.2.0'

    expect(() => svgo()).not.toThrow()
  })
})
