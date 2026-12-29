import * as svgoLib from 'svgo'
import type { Config, PluginConfig } from 'svgo'
import { parse, NodeType } from 'node-html-parser'
import type { HTMLElement, Node, TextNode } from 'node-html-parser'
import { defineProcessor } from './defineProcessor'

/**
 * The svgo config, without the options that do not apply to a symbol.
 */
export type SvgoProcessorConfig = Omit<Config, 'datauri' | 'path'>

type PresetDefault = Extract<PluginConfig, { name: 'preset-default' }>

const PREFIX = '[nuxt-svg-icon-sprite]'

/**
 * Overrides for svgo's default preset that keep a symbol intact in a sprite.
 */
const PRESET_OVERRIDES: NonNullable<PresetDefault['params']>['overrides'] = {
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
function withSafePreset(plugins?: PluginConfig[]): PluginConfig[] {
  if (!plugins) {
    return [{ name: 'preset-default', params: { overrides: PRESET_OVERRIDES } }]
  }

  return plugins.map((plugin) => {
    const preset: PresetDefault | null =
      plugin === 'preset-default'
        ? { name: 'preset-default' }
        : isPresetDefault(plugin)
          ? plugin
          : null

    if (!preset) {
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
  if (node.nodeType === NodeType.TEXT_NODE) {
    return (node as TextNode).rawText
  }

  if (node.nodeType !== NodeType.ELEMENT_NODE) {
    return ''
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

/**
 * svgo is an optional peer dependency that accepts any version, because a
 * stricter range makes npm fail or change projects that have svgo 3. The
 * supported version is checked here. svgo 3 has no VERSION export.
 */
function assertSupportedVersion(lib: { VERSION?: unknown }) {
  const major =
    typeof lib.VERSION === 'string' ? Number.parseInt(lib.VERSION, 10) : 0

  if (!(major >= 4)) {
    throw new Error(
      `${PREFIX} The svgo() processor needs svgo 4 or newer. Install it in your project: npm install -D svgo`,
    )
  }
}

function optimize(markup: string, config: Config): string {
  try {
    return svgoLib.optimize(markup, config).data
  } catch (error) {
    // The position svgo reports is in the serialized markup, not in the file.
    if (error instanceof Error && 'reason' in error) {
      throw new Error(`svgo could not parse the SVG: ${error.reason}`, {
        cause: error,
      })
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
  assertSupportedVersion(svgoLib)

  // Also drops "datauri" and "path" when they come from untyped config.
  const { datauri: _datauri, path: _path, ...rest } = (options || {}) as Config

  const config: Config = {
    multipass: true,
    ...rest,
    plugins: withSafePreset(rest.plugins),
    // A short tag like <style/> is read as an open tag by node-html-parser,
    // which then takes the rest of the symbol as its content.
    js2svg: { ...rest.js2svg, useShortTags: false },
  }

  return (svg, ctx) => {
    if (!ctx.filePath) {
      throw new Error(
        `${PREFIX} svgo() is a processor for symbols. Use it in "processSpriteSymbol", not in "processSprite".`,
      )
    }

    // The path gives plugins such as "prefixIds" a prefix per file.
    const markup = optimize(toXml(svg), { ...config, path: ctx.filePath })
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
