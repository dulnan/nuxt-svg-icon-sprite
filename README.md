# Nuxt SVG Icon Sprite

An easy and performant way to use SVG icons in your Nuxt 4 app.

Automatically creates
[SVG `<symbol>` sprites](https://www.sitepoint.com/use-svg-image-sprites/)
during the build and provides components and composables to use these icons.

- Aggregate all SVG files into one or more sprite files
- Reduce bundle size and SSR-rendered page size
- Full HMR support
- Provides `<SpriteSymbol>` component to render `<svg>` with `<use>`
- Provides `<SpriteSymbolInline>` component to inline the SVG
- Loads the sprite.svg from URL (/\_nuxt/sprite.svg)
- TypeScript type checking for available symbols

## Install

```bash
npm install --save nuxt-svg-icon-sprite
```

```typescript
export default defineNuxtConfig({
  modules: ['nuxt-svg-icon-sprite'],

  svgIconSprite: {
    sprites: {
      default: {
        importPatterns: ['./assets/icons/**/*.svg'],
      },
    },
  },
})
```

## Usage

Place the icons in the folder defined in `nuxt.config.ts`, in this example
`./assets/icons`. Relative patterns are resolved from the Nuxt root directory,
where `nuxt.config.ts` is located, not from `app/`. The name of the SVG file
determines the symbol name.

If no sprite is configured, the module creates the `default` sprite from
`./assets/symbols/*.svg`. As soon as a sprite is configured, in your config or
in a layer, only the configured sprites are created.

**NOTE: Each symbol in a sprite must have a unique name!**

So, if you have a file in `./assets/icons/user.svg`, the sprite will contain a
`<symbol>` with the id `user`.

You can now use the symbol with the provided component:

```vue
<SpriteSymbol name="user" />
```

This will render the following markup:

```html
<svg>
  <use href="/_nuxt/sprite.svg#user"></use>
</svg>
```

The symbol is referenced from the sprite via URL.

## Multiple Sprites

If you have a lot of icons, it might make sense to split them into separate
sprites.

A typical example would be to have SVGs that appear on every page (navbar, logo,
footer, etc.) in the "default" sprite and put page-specific SVGs in separate
sprites.

To create an additional sprite, just define a new property on the `sprites`
config object:

```typescript
export default defineNuxtConfig({
  modules: ['nuxt-svg-icon-sprite'],

  svgIconSprite: {
    sprites: {
      default: {
        importPatterns: ['./assets/icons/**/*.svg'],
      },
      dashboard: {
        importPatterns: ['./assets/icons-dashboard/**/*.svg'],
      },
    },
  },
})
```

Assuming you have this file `~/assets/icons-dashboard/billing.svg`, you can
reference it like this:

```vue
<SpriteSymbol name="dashboard/billing" />
```

The symbol name is prefixed by the name of the sprite (e.g., the key used in the
`sprites` config). The `default` sprite is always unprefixed. It is optional: a
config that only defines other sprites creates no `default` sprite.

## `<SpriteSymbol>` component

In addition to the `name` prop, you can optionally pass the `noWrapper` prop to
only render the `<use>` tag:

```vue
<SpriteSymbol name="dashboard/billing" :no-wrapper="true" />
```

This will render the following markup:

```html
<use href="/_nuxt/sprite-dashboard.svg#billing"></use>
```

This is useful if you want to render multiple symbols in one `<svg>` tag.

You may also use the `<SpriteSymbolInline />` component to render the SVG
content directly instead of rendering the `<use>` tag. In a production build the
browser only loads the markup of the symbols that are inlined, not the entire
sprite.

```vue
<SpriteSymbolInline name="search" />
```

This will render the contents of the SVG file as-is, without any wrapper.

## `useSpriteData()` composable

Get information about the generated sprites and their symbols during runtime.

Useful if you want to render a list of all symbols in a style guide:

```vue
<template>
  <SpriteSymbol v-for="symbol in symbols" :key="symbol" :name="symbol" />
</template>

<script setup lang="ts">
const { symbols } = useSpriteData()
</script>
```

For a name from an API, use `validSymbol` with a known fallback. Both the
fallback and the result are checked against your generated symbols.

```ts
const { validSymbol } = useSpriteData()
const icon = validSymbol(response.icon, 'user')
```

`spritePaths` contains the URL of every generated sprite, keyed by the name of
the sprite:

```ts
const { spritePaths } = useSpriteData()
// In a production build:
// { default: '/_nuxt/nuxt-svg-icon-sprite/sprite-default.[hash].svg' }
```

## Processing SVG Files

By default, the collected SVG symbols are used as-is, including any attributes
such as `width` or `height`. You can optionally provide processors to alter the
parsed SVG before it is added to the sprite.

The module exports a few processors you can use:

```typescript
import { removeSizes, forceCurrentColor } from 'nuxt-svg-icon-sprite/processors'

export default defineNuxtConfig({
  modules: ['nuxt-svg-icon-sprite'],

  svgIconSprite: {
    sprites: {
      default: {
        importPatterns: ['./assets/icons/**/*.svg'],
        processSpriteSymbol: [removeSizes(), forceCurrentColor()],
      },
    },
  },
})
```

### removeSizes()

This processor will remove `width` and `height` attributes on the `<svg>` tag.

### forceCurrentColor()

This processor will replace all `fill` and `stroke` attribute values with
`currentColor`. If you still want to keep some stroke or fill attributes, you
can add a `data-keep-color` attribute on them - those will then be skipped.

### cssPrefix() (Experimental)

Prefixes all IDs and classes in a SVG, including `<style>` selectors. Note that
it does not prefix other selectors (e.g. `path {}`) - these will be shared for
all symbols in the sprite!

### removeTags()

Removes the given tags. For example, to remove all `<title>` tags from the SVG:

```typescript
import { removeTags } from 'nuxt-svg-icon-sprite/processors'

export default defineNuxtConfig({
  modules: ['nuxt-svg-icon-sprite'],

  svgIconSprite: {
    sprites: {
      default: {
        importPatterns: ['./assets/icons/**/*.svg'],
        processSpriteSymbol: [removeTags({ tags: ['title'] })],
      },
    },
  },
})
```

### svgo()

Optimizes every symbol with [SVGO](https://svgo.dev). SVGO is not installed with
this module. Install version 4 or newer in your project:

```sh
npm install -D svgo
```

The processor has its own import path:

```typescript
import { removeSizes, forceCurrentColor } from 'nuxt-svg-icon-sprite/processors'
import { svgo } from 'nuxt-svg-icon-sprite/processors/svgo'

export default defineNuxtConfig({
  modules: ['nuxt-svg-icon-sprite'],

  svgIconSprite: {
    sprites: {
      default: {
        importPatterns: ['./assets/icons/**/*.svg'],
        processSpriteSymbol: [removeSizes(), forceCurrentColor(), svgo()],
      },
    },
  },
})
```

Add `svgo()` as the last processor: SVGO removes empty attributes, including the
`data-keep-color` marker of `forceCurrentColor()`.

`svgo()` accepts an [SVGO configuration](https://svgo.dev/docs/configuration/).
Without one it uses `multipass: true` and `preset-default`. Three plugins of the
preset are changed, because a symbol shares the sprite with other symbols and
inherits the styles of the page:

- `cleanupIds` is off. It renames the IDs of every file to `a`, `b` and so on,
  which then collide in the sprite, and it removes IDs that are only referenced
  by ARIA attributes such as `aria-labelledby`.
- `removeUnknownsAndDefaults` keeps attributes with a default value and `role`,
  and `removeUselessStrokeAndFill` is off. Without `fill="#000"` or
  `stroke="none"` on a shape, the CSS of the page decides its color.

The same changes apply to `preset-default` in your own `plugins`. An override
you set for one of the three plugins replaces ours. This config keeps all three:

```typescript
svgo({
  floatPrecision: 2,
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          // Keep <rect>, <circle> and other shapes as they are.
          convertShapeToPath: false,
        },
      },
    },
  ],
})
```

Good to know:

- `svgo()` only works in `processSpriteSymbol`. It throws in `processSprite`,
  because SVGO removes the symbols of a sprite.
- SVGO only knows the file it optimizes. It removes what nothing in that file
  uses: a gradient that only another symbol references, elements with
  `display="none"`, and CSS rules for classes outside the file, such as
  `.dark .icon`. If you rely on these, set the overrides
  `removeHiddenElems: false` and `minifyStyles: { usage: false }`.
- For the same reason SVGO assumes a shape has no stroke when only the CSS of
  the page sets one. It then removes zero-length path segments, which draw a dot
  with a round line cap. Set the stroke in the file, for example
  `stroke="currentColor"`.
- The `prefixIds` plugin gets the ID of the symbol as prefix:
  `arrow-left__gradient`. It does not update ARIA references such as
  `aria-labelledby`.
- SVGO needs well-formed XML. A file it can not parse is left out of the sprite,
  with a warning that names the file. Examples are an unescaped `&` or `<`,
  `xlink:href` without `xmlns:xlink`, and entities declared in a DOCTYPE, as
  older Illustrator exports have them.
- The options `datauri` and `path` are ignored, and `js2svg.useShortTags` is
  always `false`.

### Custom Processors

You can also provide your own processors as inline methods:

```typescript
import { removeSizes, forceCurrentColor } from 'nuxt-svg-icon-sprite/processors'

export default defineNuxtConfig({
  modules: ['nuxt-svg-icon-sprite'],

  svgIconSprite: {
    sprites: {
      default: {
        importPatterns: ['./assets/icons/**/*.svg'],
        processSpriteSymbol: [
          (svg) => {
            // Removes all <title> tags.
            const titles = svg.querySelectorAll('title')
            titles.forEach((title) => title.remove())
          },
        ],
      },
    },
  },
})
```

## Full Module Options

```typescript
import type { HTMLElement } from 'node-html-parser'

export default defineNuxtConfig({
  modules: ['nuxt-svg-icon-sprite'],

  svgIconSprite: {
    sprites: {
      default: {
        importPatterns: ['./assets/icons/**/*.svg'],

        // Directly provide symbol SVG by path.
        // These are added after the auto imports defined in
        // `importPatterns`.
        symbolFiles: {
          email: '~/node_modules/some_package/assets/icons/email.svg',
        },

        processSpriteSymbol(svg: HTMLElement) {
          // Executed for each sprite symbol.

          // Remove width and height attributes from the SVG.
          svg.removeAttribute('width')
          svg.removeAttribute('height')

          // Use 'currentColor' for all fills and strokes.
          const elements = svg.querySelectorAll('*')
          const attributes = ['stroke', 'fill']
          elements.forEach((el) => {
            attributes.forEach((name) => {
              const value = el.getAttribute(name)
              if (value) {
                el.setAttribute(name, 'currentColor')
              }
            })
          })
        },
        processSprite(sprite, ctx) {
          // Executed for each sprite right before it's saved.
          // To optimize with SVGO, use the svgo() processor in
          // processSpriteSymbol.
          // Markup contains:
          // <svg>
          //   <symbol id="user">...</symbol>
          //   <symbol id="foobar">...</symbol>
          // </svg>
          // You can directly manipulate the `sprite` object.
        },
      },
    },
  },
})
```

The options are the same for each key in `sprites`.
