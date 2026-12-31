<template>
  <span class="m-icon" :class="{ 'm-icon--no-tint': color === 'none' }" :style="iconStyle">
    <svg
      v-if="glyph"
      :viewBox="`0 0 ${glyph.vw} ${glyph.vh}`"
      fill="none"
      aria-hidden="true"
    >
      <path
        :d="glyph.d"
        :transform="`matrix(1 0 0 -1 0 ${glyph.vh})`"
        fill="currentColor"
        fill-rule="nonzero"
        clip-rule="nonzero"
      />
    </svg>
    <slot v-else />
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  size: { type: Number, default: 24 },
  color: { type: String, default: undefined },
  icon: { type: Object, default: null },
  weight: { type: String, default: 'regular' },
})

const iconStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  color: props.color && props.color !== 'none' ? props.color : undefined,
}))

const glyph = computed(() => {
  const src = props.icon
  return src ? ('regular' in src ? src[props.weight] : src) : null
})
</script>
