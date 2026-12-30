export { removeSizes } from './processors/removeSizes'
export { cssPrefix } from './processors/cssPrefix'
export { forceCurrentColor } from './processors/forceCurrentColor'
export { removeTags } from './processors/removeTags'
export { defineProcessor } from './processors/defineProcessor'

// The svgo() processor is not exported here, but from
// 'nuxt-svg-icon-sprite/processors/svgo': its types come from svgo, an
// optional peer dependency that the types of this entry must not need.
