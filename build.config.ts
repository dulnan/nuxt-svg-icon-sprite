import { defineBuildConfig } from 'unbuild'

export default defineBuildConfig({
  entries: ['./src/processors.ts', './src/processors/svgo.ts'],
})
