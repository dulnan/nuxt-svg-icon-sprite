import { describe, it, expect } from 'vitest'
import { parse } from 'node-html-parser'
import type { Config } from 'svgo'
import type { Processor, ProcessorContext } from '~/src/build/types'
import { svgo } from '~/src/processors/svgo'
import { removeSizes } from '~/src/processors/removeSizes'

const NS = 'xmlns="http://www.w3.org/2000/svg"'

const GRADIENT_ICON = `<svg ${NS} viewBox="0 0 24 24"><title>Box</title><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"/><stop offset="1" stop-color="#f00"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" fill="url(#paint0_linear)"/></svg>`

/**
 * Runs the processors like SpriteSymbol does and returns the markup as the
 * parser serializes it. Not formatted, so the assertions see every character.
 */
function run(
  markup: string,
  processors: Processor[],
  ctx: ProcessorContext = { id: 'box', filePath: '/icons/box.svg' },
): string {
  const svg = parse(markup).querySelector('svg')
  if (!svg) {
    throw new Error('The test markup has no <svg>.')
  }
  for (const processor of processors) {
    void processor(svg, ctx)
  }
  return svg.toString()
}

describe('svgo', () => {
  it('optimizes the markup of the symbol', () => {
    expect(
      run(
        `<svg ${NS} width="24" height="24" viewBox="0 0 24 24"><g></g><g><path d="M 1.00000 1.00000 L 23.00000 1.00000 L 23.00000 23.00000 L 1.00000 23.00000 Z"/></g></svg>`,
        [svgo()],
      ),
    ).toBe(
      `<svg ${NS} width="24" height="24" viewBox="0 0 24 24"><path d="M1 1h22v22H1Z"></path></svg>`,
    )
  })

  it('keeps the ID of a gradient and an ID that only ARIA references', () => {
    expect(
      run(
        `<svg ${NS} viewBox="0 0 24 24" aria-labelledby="box-title"><title id="box-title">Box</title><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"/><stop offset="1" stop-color="#f00"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" fill="url(#paint0_linear)"/></svg>`,
        [svgo()],
      ),
    ).toBe(
      `<svg ${NS} aria-labelledby="box-title" viewBox="0 0 24 24"><title id="box-title">Box</title><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"></stop><stop offset="1" stop-color="red"></stop></linearGradient></defs><path fill="url(#paint0_linear)" d="M2 2h20v20H2z"></path></svg>`,
    )
  })

  it('keeps a fill, a stroke and a role that match the SVG defaults', () => {
    expect(
      run(
        `<svg ${NS} role="img" viewBox="0 0 24 24"><path fill="#000" stroke="none" d="M1 1h22v22H1z"/></svg>`,
        [svgo()],
      ),
    ).toBe(
      `<svg ${NS} role="img" viewBox="0 0 24 24"><path fill="#000" stroke="none" d="M1 1h22v22H1z"></path></svg>`,
    )
  })

  it('applies a style that svgo moves to the root element', () => {
    expect(
      run(
        `<svg ${NS} viewBox="0 0 24 24"><style>svg{fill:none}</style><path stroke="#f00" d="M1 1h22v22H1z"/></svg>`,
        [svgo()],
      ),
    ).toBe(
      `<svg ${NS} style="fill:none" viewBox="0 0 24 24"><path stroke="red" d="M1 1h22v22H1z"></path></svg>`,
    )
  })

  it('keeps the content after an element that svgo leaves empty', () => {
    expect(
      run(
        `<svg ${NS} viewBox="0 0 24 24"><title>Box</title><style></style><path d="M1 1h22v22H1z"/></svg>`,
        [svgo({ plugins: ['removeTitle'] })],
      ),
    ).toBe(
      `<svg ${NS} viewBox="0 0 24 24"><style></style><path d="M1 1h22v22H1z"></path></svg>`,
    )
  })

  it('does not write short tags when the config asks for them', () => {
    expect(
      run(
        `<svg ${NS} viewBox="0 0 24 24"><style></style><path d="M1 1h22v22H1z"/></svg>`,
        [svgo({ plugins: [], js2svg: { useShortTags: true } })],
      ),
    ).toBe(
      `<svg ${NS} viewBox="0 0 24 24"><style></style><path d="M1 1h22v22H1z"></path></svg>`,
    )
  })

  it('handles an empty attribute after another processor changed the element', () => {
    expect(
      run(
        `<svg ${NS} class="" width="24" height="24" viewBox="0 0 24 24"><path d="M1 1h22v22H1z"/></svg>`,
        [removeSizes(), svgo()],
      ),
    ).toBe(
      `<svg ${NS} viewBox="0 0 24 24"><path d="M1 1h22v22H1z"></path></svg>`,
    )
  })

  it('handles an attribute without a value', () => {
    expect(
      run(
        `<svg ${NS} viewBox="0 0 24 24"><path data-keep-color fill="red" d="M1 1h22v22H1z"/></svg>`,
        [svgo()],
      ),
    ).toBe(
      `<svg ${NS} viewBox="0 0 24 24"><path fill="red" d="M1 1h22v22H1z"></path></svg>`,
    )
  })

  it('keeps a double quote inside a single-quoted attribute value', () => {
    expect(
      run(
        `<svg ${NS} viewBox="0 0 24 24"><text x="1" y="12" font-family='"Open Sans", sans-serif'>Hi</text></svg>`,
        [svgo()],
      ),
    ).toBe(
      `<svg ${NS} viewBox="0 0 24 24"><text x="1" y="12" font-family="&quot;Open Sans&quot;, sans-serif">Hi</text></svg>`,
    )
  })

  describe('plugins', () => {
    it('keeps the IDs when the config lists "preset-default" itself', () => {
      expect(
        run(GRADIENT_ICON, [
          svgo({ plugins: ['preset-default', 'removeTitle'] }),
        ]),
      ).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"></stop><stop offset="1" stop-color="red"></stop></linearGradient></defs><path fill="url(#paint0_linear)" d="M2 2h20v20H2z"></path></svg>`,
      )
    })

    it('keeps the defaults when "plugins" is undefined', () => {
      expect(run(GRADIENT_ICON, [svgo({ plugins: undefined })])).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><title>Box</title><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"></stop><stop offset="1" stop-color="red"></stop></linearGradient></defs><path fill="url(#paint0_linear)" d="M2 2h20v20H2z"></path></svg>`,
      )
    })

    it('lets the config turn an override back on', () => {
      expect(
        run(GRADIENT_ICON, [
          svgo({
            plugins: [
              {
                name: 'preset-default',
                // An object turns the plugin on with its own defaults.
                params: { overrides: { cleanupIds: {} } },
              },
            ],
          }),
        ]),
      ).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><title>Box</title><defs><linearGradient id="a"><stop stop-color="#ff0"></stop><stop offset="1" stop-color="red"></stop></linearGradient></defs><path fill="url(#a)" d="M2 2h20v20H2z"></path></svg>`,
      )
    })

    it('gives "prefixIds" the file name of the symbol, not a shared path', () => {
      // A config shared with other tools, as loaded from svgo.config.js.
      const shared: Config = {
        datauri: 'base64',
        path: '/other/shared.svg',
        plugins: ['preset-default', 'prefixIds'],
      }

      expect(
        run(GRADIENT_ICON, [svgo(shared)], {
          id: 'arrow-left',
          filePath: '/icons/arrow-left.svg',
        }),
      ).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><title>Box</title><defs><linearGradient id="arrow-left_svg__paint0_linear"><stop stop-color="#ff0"></stop><stop offset="1" stop-color="red"></stop></linearGradient></defs><path fill="url(#arrow-left_svg__paint0_linear)" d="M2 2h20v20H2z"></path></svg>`,
      )
    })
  })

  it('passes other options on to svgo', () => {
    expect(
      run(
        `<svg ${NS} viewBox="0 0 24 24"><path d="M1.23456 1.23456h10.98765v10.98765H1.23456z"/></svg>`,
        [svgo({ floatPrecision: 1 })],
      ),
    ).toBe(
      `<svg ${NS} viewBox="0 0 24 24"><path d="M1.2 1.2h11v11h-11z"></path></svg>`,
    )
  })

  it('refuses to run on a whole sprite', () => {
    // "processSprite" calls a processor without a file path. svgo would
    // remove every symbol of the sprite.
    expect(() =>
      run(
        `<svg ${NS}><defs><symbol id="box" viewBox="0 0 24 24"><path d="M1 1h22v22H1z"/></symbol></defs></svg>`,
        [svgo()],
        { id: 'default' },
      ),
    ).toThrow(
      new Error(
        '[nuxt-svg-icon-sprite] svgo() is a processor for symbols. Use it in "processSpriteSymbol", not in "processSprite".',
      ),
    )
  })

  it('reports why svgo rejects a file, without a position', () => {
    // The position would point into the serialized markup, not into the file.
    expect(() =>
      run(
        `<svg ${NS} viewBox="0 0 24 24"><text x="1" y="12">Fish & Chips</text></svg>`,
        [svgo()],
      ),
    ).toThrow(
      new Error(
        'svgo could not parse the SVG: Invalid character in entity name',
      ),
    )
  })
})
