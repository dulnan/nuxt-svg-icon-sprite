<template>
  <div>
    <div class="flex flex-wrap gap-4">
      <figure
        v-for="symbol in symbols"
        :key="symbol"
        class="p-4 border border-gray-200"
        @click="current = symbol"
      >
        <SpriteSymbol :name="symbol" width="128" height="128" />
        <figcaption class="text-center font-semibold">{{ symbol }}</figcaption>
      </figure>
    </div>

    <!-- Test reactivity. -->
    <div class="size-[128px]">
      <SpriteSymbol
        :name="current"
        width="128"
        height="128"
        class="text-green-600"
        fill="currentColor"
      />
    </div>

    <!-- Test inlining. -->
    <div class="size-[128px]">
      <SpriteSymbolInline
        :name="current"
        width="128"
        height="128"
        class="text-green-600"
        fill="currentColor"
      />
    </div>

    {{ current }}
  </div>
</template>

<script setup lang="ts">
import type { Ref } from 'vue'
import { useSpriteData, ref } from '#imports'
import type { NuxtSvgSpriteSymbol } from '#nuxt-svg-icon-sprite/runtime'

const { symbols } = useSpriteData()

const current: Ref<NuxtSvgSpriteSymbol> = ref('account')
</script>
