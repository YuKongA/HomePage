<template>
  <span class="tabular-number">
    <span class="tabular-number-visual" aria-hidden="true">
      <span
        v-for="(ch, i) in chars"
        :key="i"
        :class="ch >= '0' && ch <= '9' ? 'tabular-digit' : ch === ':' ? 'tabular-colon' : undefined"
      >{{ ch }}</span>
    </span>
    <span class="tabular-sr-only">{{ value }}</span>
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  value: { type: String, required: true },
})

const chars = computed(() => [...props.value])
</script>

<style scoped>
.tabular-number {
  position: relative;
}

.tabular-number,
.tabular-number-visual {
  display: inline-flex;
  align-items: baseline;
}

.tabular-digit {
  width: 1ch;
  text-align: center;
}

.tabular-colon {
  width: 0.45ch;
  text-align: center;
}

.tabular-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
