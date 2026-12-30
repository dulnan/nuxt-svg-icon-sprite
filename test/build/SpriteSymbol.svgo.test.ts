import { describe, it, expect, vi, afterEach } from 'vitest'
import { promises as fs } from 'node:fs'
import { SpriteSymbol } from '~/src/build/SpriteSymbol'
import { logger } from '~/src/build/utils'
import { removeSizes } from '~/src/processors/removeSizes'
import { forceCurrentColor } from '~/src/processors/forceCurrentColor'
import { svgo } from '~/src/processors/svgo'

// Only the file read is mocked: these tests run the real parser and svgo.
vi.mock('node:fs', () => ({
  promises: {
    readFile: vi.fn(),
  },
}))

describe('SpriteSymbol with the svgo processor', () => {
  const config = {
    processSpriteSymbol: [removeSizes(), forceCurrentColor(), svgo()],
  }

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('optimizes a symbol after the other processors', async () => {
    vi.mocked(fs.readFile).mockResolvedValue(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" class="" width="24" height="24" viewBox="0 0 24 24" fill="none"><g><path stroke="#1a1a1a" stroke-width="2.00000" d="M 4.00000 12.00000 L 20.00000 12.00000"/><path data-keep-color fill="#ff0000" d="M 1.00000 1.00000 L 5.00000 1.00000 L 5.00000 5.00000 Z"/></g></svg>',
      ),
    )

    const symbol = new SpriteSymbol('/icons/box.svg', config)

    expect(await symbol.getProcessed()).toEqual({
      attributes: {
        xmlns: 'http://www.w3.org/2000/svg',
        fill: 'none',
        viewBox: '0 0 24 24',
        id: 'box',
      },
      symbolDom:
        '<path stroke="currentColor" stroke-width="2" d="M4 12h16"></path><path fill="red" d="M1 1h4v4Z"></path>',
    })
  })

  it('leaves out a symbol that svgo rejects and names the file', async () => {
    vi.mocked(fs.readFile).mockResolvedValue(
      Buffer.from(
        '<svg viewBox="0 0 24 24"><text x="1" y="12">Fish & Chips</text></svg>',
      ),
    )
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})

    const symbol = new SpriteSymbol('/icons/broken.svg', config)

    expect(await symbol.getProcessed()).toBeNull()
    expect(warn.mock.calls).toEqual([
      [
        'Failed to process SVG "/icons/broken.svg":',
        new Error(
          'svgo could not parse the SVG: Invalid character in entity name',
        ),
      ],
    ])
  })
})
