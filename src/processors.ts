export { removeSizes } from './processors/removeSizes'
export { cssPrefix } from './processors/cssPrefix'
export { forceCurrentColor } from './processors/forceCurrentColor'
export { removeTags } from './processors/removeTags'
export { defineProcessor } from './processors/defineProcessor'

// The svgo() processor is not exported here: it imports svgo, an optional
// peer dependency, which would break this entry for projects without it.
// It is exported from 'nuxt-svg-icon-sprite/processors/svgo'.
