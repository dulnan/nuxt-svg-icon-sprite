import { createRequire } from 'node:module'
import type * as Svgo from 'svgo'
import type { Config, PluginConfig, PresetDefaultOverrides } from 'svgo'
import { parse, NodeType } from 'node-html-parser'
import type { HTMLElement, Node } from 'node-html-parser'
import { defineProcessor } from './defineProcessor'

/**
 * The svgo config, without the options that do not apply to a symbol.
 */
type SvgoProcessorConfig = Omit<Config, 'datauri' | 'path'>

type PresetDefault = Extract<PluginConfig, { name: 'preset-default' }>

const ERROR_PREFIX = '[nuxt-svg-icon-sprite]'

/**
 * Overrides for svgo's default preset that keep a symbol intact in a sprite.
 */
const PRESET_OVERRIDES: PresetDefaultOverrides = {
  // svgo renames the IDs of every file to "a", "b" and so on, which collide
  // once the symbols share one sprite. It also removes IDs that are only
  // referenced by ARIA attributes.
  cleanupIds: false,
  // A symbol inherits the styles of the page through <use>, so an explicit
  // fill="#000", stroke="none" or role is not a default that can be dropped.
  removeUnknownsAndDefaults: { defaultAttrs: false, keepRoleAttr: true },
  removeUselessStrokeAndFill: false,
}

function isPresetDefault(plugin: PluginConfig): plugin is PresetDefault {
  return (
    !!plugin && typeof plugin === 'object' && plugin.name === 'preset-default'
  )
}

/**
 * Adds our overrides to every "preset-default" entry. Overrides set by the
 * user win.
 */
function withSafePreset(plugins: PluginConfig[]): PluginConfig[] {
  return plugins.map((plugin) => {
    const preset = plugin === 'preset-default' ? { name: plugin } : plugin

    if (!isPresetDefault(preset)) {
      return plugin
    }

    return {
      ...preset,
      params: {
        ...preset.params,
        overrides: { ...PRESET_OVERRIDES, ...preset.params?.overrides },
      },
    }
  })
}

/**
 * Serializes the element as well-formed XML.
 *
 * node-html-parser writes an empty attribute as a bare name (`<svg class>`)
 * after any attribute of that element was changed. svgo's parser rejects that.
 */
function toXml(node: Node): string {
  if (node.nodeType !== NodeType.ELEMENT_NODE) {
    return node.toString()
  }

  const element = node as HTMLElement
  const tag = element.rawTagName
  const attributes = Object.entries(element.rawAttributes)
    .map(
      ([name, value]) => ` ${name}="${(value ?? '').replace(/"/g, '&quot;')}"`,
    )
    .join('')
  const content = element.childNodes.map(toXml).join('')

  return `<${tag}${attributes}>${content}</${tag}>`
}

function isInstalled(require: NodeJS.Require): boolean {
  try {
    require.resolve('svgo')
    return true
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      error.code === 'MODULE_NOT_FOUND'
    ) {
      return false
    }
    throw error
  }
}

/**
 * Loads svgo when svgo() is called, not with an import. A project without
 * svgo then gets the message below. For a failed import, Nuxt tells the user
 * to report the missing package to the author of this module.
 *
 * svgo is an optional peer dependency that accepts any version, because a
 * stricter range makes npm fail or change projects that have svgo 3. The
 * supported version is checked here. svgo 3 has no VERSION export.
 */
function loadSvgo(): typeof Svgo {
  const require = createRequire(import.meta.url)
  const lib: typeof Svgo | undefined = isInstalled(require)
    ? require('svgo')
    : undefined

  if (!lib || !(Number.parseInt(String(lib.VERSION), 10) >= 4)) {
    throw new Error(
      `${ERROR_PREFIX} The svgo() processor needs svgo 4 or newer. Install it in your project: npm install -D svgo`,
    )
  }

  return lib
}

function optimize(lib: typeof Svgo, markup: string, config: Config): string {
  try {
    return lib.optimize(markup, config).data
  } catch (error) {
    if (error instanceof Error && 'reason' in error) {
      // Without the cause: its message has a position in the markup that was
      // serialized here, which does not match the file, and the logger prints
      // it.
      // eslint-disable-next-line preserve-caught-error
      throw new Error(`svgo could not parse the SVG: ${error.reason}`)
    }
    throw error
  }
}

/**
 * Optimizes the symbol with svgo.
 *
 * Should be the last processor. Accepts an svgo config; our overrides for
 * "preset-default" are kept unless the config sets the same override.
 */
export const svgo = defineProcessor<SvgoProcessorConfig>((options) => {
  const lib = loadSvgo()

  const config: Config = {
    multipass: true,
    ...options,
    // A data URI can not be parsed back into the symbol.
    datauri: undefined,
    plugins: withSafePreset(options?.plugins ?? ['preset-default']),
    // A short tag like <style/> is read as an open tag by node-html-parser,
    // which then takes the rest of the symbol as its content.
    js2svg: { ...options?.js2svg, useShortTags: false },
  }

  // svgo checks the plugins on every run. One run here makes a mistake in the
  // config fail when the config is loaded. Otherwise every symbol would be
  // left out with a warning and the build would pass with an empty sprite.
  try {
    lib.optimize(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>',
      config,
    )
  } catch (error) {
    throw new Error(
      `${ERROR_PREFIX} svgo() can not run with this config: ${error instanceof Error ? error.message : error}`,
      { cause: error },
    )
  }

  return (svg, ctx) => {
    if (!ctx.filePath) {
      throw new Error(
        `${ERROR_PREFIX} svgo() is a processor for symbols. Use it in "processSpriteSymbol", not in "processSprite".`,
      )
    }

    // svgo's "prefixIds" plugin builds its prefix from the file name. The ID
    // of the symbol is that name, made safe for IDs and CSS selectors: the
    // name of a file like "3d.svg" or "icon (1).svg" is not.
    const markup = optimize(lib, toXml(svg), { ...config, path: ctx.id })
    const optimized = parse(markup).querySelector('svg')

    if (!optimized) {
      throw new Error('svgo did not return an <svg> element.')
    }

    // Also the attributes: svgo moves a style such as "svg { fill: none }"
    // onto the root element.
    svg.setAttributes(optimized.rawAttributes)
    svg.set_content(optimized.childNodes)
  }
})
