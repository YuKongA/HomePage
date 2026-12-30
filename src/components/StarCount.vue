<template>
  <span class="star-count" :aria-label="`${count} stars`">
    <MiuixIcon :icon="Favorites" weight="medium" :size="13" class="star-count-icon" />
    <span>{{ count }}</span>
  </span>
</template>

<script setup>
import { MiuixIcon } from 'miuix-vue'
import { Favorites } from 'miuix-vue/icons'

defineProps({
  count: { type: String, required: true },
})
</script>

<style scoped>
.star-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  font-size: var(--fs-meta);
  font-weight: 500;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.star-count-icon {
  color: var(--text-muted);
}
</style>
