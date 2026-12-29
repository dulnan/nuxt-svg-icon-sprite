import { describe, it, expect } from 'vitest'
import { parse } from 'node-html-parser'
import type { Config } from 'svgo'
import type { Processor, ProcessorContext } from '~/src/build/types'
import { svgo } from '~/src/processors/svgo'
import { removeSizes } from '~/src/processors/removeSizes'

const NS = 'xmlns="http://www.w3.org/2000/svg"'

const GRADIENT_ICON = `<svg ${NS} viewBox="0 0 24 24"><title>Box</title><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"/><stop offset="1" stop-color="#f00"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" fill="url(#paint0_linear)"/></svg>`

/**
 * Runs the processors on the parsed markup, with the context of a symbol, and
 * returns the markup as the parser serializes it. Not formatted, so the
 * assertions see every character.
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

    it('keeps the IDs when the config sets other params of "preset-default"', () => {
      expect(
        run(
          `<svg ${NS} viewBox="0 0 24 24"><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"/><stop offset="1" stop-color="#f00"/></linearGradient></defs><path fill="url(#paint0_linear)" d="M1.23456 1.23456h10.98765v10.98765H1.23456z"/></svg>`,
          [
            svgo({
              plugins: [
                { name: 'preset-default', params: { floatPrecision: 1 } },
              ],
            }),
          ],
        ),
      ).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><defs><linearGradient id="paint0_linear"><stop stop-color="#ff0"></stop><stop offset="1" stop-color="red"></stop></linearGradient></defs><path fill="url(#paint0_linear)" d="M1.2 1.2h11v11h-11z"></path></svg>`,
      )
    })

    it('gives "prefixIds" the ID of the symbol, not a shared path', () => {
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
        `<svg ${NS} viewBox="0 0 24 24"><title>Box</title><defs><linearGradient id="arrow-left__paint0_linear"><stop stop-color="#ff0"></stop><stop offset="1" stop-color="red"></stop></linearGradient></defs><path fill="url(#arrow-left__paint0_linear)" d="M2 2h20v20H2z"></path></svg>`,
      )
    })

    it('gives "prefixIds" a prefix that is valid in CSS for any file name', () => {
      // With the file name as prefix, the class would be "3d_svg__cls-1".
      // That is no valid selector, so svgo drops the style.
      expect(
        run(
          `<svg ${NS} viewBox="0 0 24 24"><style>.cls-1{fill:#e30613}</style><path class="cls-1" d="M1 1h10v10H1z"/><circle class="cls-1" cx="18" cy="18" r="4"/></svg>`,
          [svgo({ plugins: ['preset-default', 'prefixIds'] })],
          { id: 'id-3d', filePath: '/icons/3d.svg' },
        ),
      ).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><style>.id-3d__cls-1{fill:#e30613}</style><path d="M1 1h10v10H1z" class="id-3d__cls-1"></path><circle cx="18" cy="18" r="4" class="id-3d__cls-1"></circle></svg>`,
      )
    })

    it('rejects a config that svgo can not run, before any symbol', () => {
      // A config from a JavaScript file is not type-checked.
      const config = { plugins: ['preset-default', 'prefixIDs'] } as Config

      expect(() => svgo(config)).toThrow(
        new Error(
          '[nuxt-svg-icon-sprite] svgo() can not run with this config: Unknown builtin plugin "prefixIDs" specified.',
        ),
      )
    })
  })

  describe('multipass', () => {
    const TWO_RECTS = `<svg ${NS} viewBox="0 0 24 24"><g fill="red"><rect x="1" y="1" width="5" height="5"/><rect x="7" y="7" width="5" height="5"/></g></svg>`

    it('runs several passes by default', () => {
      expect(run(TWO_RECTS, [svgo()])).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><path fill="red" d="M1 1h5v5H1zm6 6h5v5H7z"></path></svg>`,
      )
    })

    it('runs one pass when the config turns it off', () => {
      expect(run(TWO_RECTS, [svgo({ multipass: false })])).toBe(
        `<svg ${NS} viewBox="0 0 24 24"><g fill="red"><path d="M1 1h5v5H1zM7 7h5v5H7z"></path></g></svg>`,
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
    // svgo's position points into the serialized markup, not into the file.
    // It is in the message of svgo's error, which the logger would print as
    // the cause.
    let error: unknown
    try {
      run(
        `<svg ${NS} viewBox="0 0 24 24"><text x="1" y="12">Fish & Chips</text></svg>`,
        [svgo()],
      )
    } catch (e) {
      error = e
    }

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe(
      'svgo could not parse the SVG: Invalid character in entity name',
    )
    expect((error as Error).cause).toBeUndefined()
  })

  it('reports when a plugin leaves no <svg>', () => {
    const removeEverything = {
      name: 'removeEverything',
      fn: () => ({
        root: {
          exit: (root: { children: unknown[] }) => {
            root.children = []
          },
        },
      }),
    }

    expect(() =>
      run(`<svg ${NS} viewBox="0 0 24 24"><path d="M1 1h22v22H1z"/></svg>`, [
        svgo({ plugins: [removeEverything] }),
      ]),
    ).toThrow(new Error('svgo did not return an <svg> element.'))
  })
})
