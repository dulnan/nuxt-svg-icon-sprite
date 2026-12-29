import { describe, it, expect, vi } from 'vitest'
import { promises as fs } from 'node:fs'
import { SpriteSymbol } from '~/src/build/SpriteSymbol'

// Only the file read is mocked: these tests run the real node-html-parser.
vi.mock('node:fs', () => ({
  promises: {
    readFile: vi.fn(),
  },
}))

describe('SpriteSymbol with the real parser', () => {
  // A self-closing <title/> is valid SVG. node-html-parser 9.0.16 and later
  // read it as an open tag and swallow everything after it, which leaves the
  // symbol empty. That is why the dependency stays on 7.x. Update it once
  // this test passes on the new version:
  // https://github.com/taoqf/node-html-parser/issues/358
  it('keeps the content after a self-closing <title/>', async () => {
    vi.mocked(fs.readFile).mockResolvedValue(
      Buffer.from(
        '<svg viewBox="0 0 24 24"><title/><path d="M1 1h22v22H1z"/></svg>',
      ),
    )

    const symbol = new SpriteSymbol('/icons/box.svg', {})

    expect(await symbol.getProcessed()).toEqual({
      attributes: { viewBox: '0 0 24 24', id: 'box' },
      symbolDom: '<title></title><path d="M1 1h22v22H1z"></path>',
    })
  })
})
