<template>
  <span class="m-icon" :style="iconStyle">
    <svg :viewBox="`0 0 ${icon.vw} ${icon.vh}`" fill="none" aria-hidden="true">
      <path :d="icon.d" :transform="`matrix(1 0 0 -1 0 ${icon.vh})`" fill="currentColor" />
    </svg>
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  icon: { type: Object, required: true },
  size: { type: Number, default: 24 },
})

const iconStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
}))
</script>
