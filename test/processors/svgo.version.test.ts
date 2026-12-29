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
  // svgo 3 exports no version.
  it.each([undefined, '3.9.9'])('rejects version %s', (version) => {
    installed.version = version

    expect(() => svgo()).toThrow(new Error(MESSAGE))
  })

  it.each(['4.0.0', '10.2.0'])('accepts version %s', (version) => {
    installed.version = version

    expect(() => svgo()).not.toThrow()
  })
})
