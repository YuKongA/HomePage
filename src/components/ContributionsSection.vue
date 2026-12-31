<template>
  <section id="contributions" class="section-block section-deferred">
    <div class="container">
      <header class="section-head contrib-head">
        <h2 class="section-title">{{ copy.title }}</h2>
        <a
          class="action-link more-link"
          :href="copy.moreHref"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="copy.moreLabel"
        >
          {{ copy.more }}
          <AppIcon :icon="ChevronForward" weight="medium" :size="14" />
        </a>
      </header>

      <div class="surface-card contrib-list">
        <a
          v-for="item in copy.items"
          :key="item.href"
          :href="item.href"
          target="_blank"
          rel="noopener noreferrer"
          class="surface-link contrib-row"
        >
          <img class="app-icon" :src="item.icon" width="48" height="48" loading="lazy" decoding="async" alt="" />
          <div class="contrib-title">
            <h3>{{ item.name }}</h3>
            <span>{{ item.role }}</span>
          </div>
          <p>{{ item.desc }}</p>
          <span class="commit-count">
            <strong>{{ item.commits }}</strong>
            {{ copy.commitUnit(item.commits) }}
          </span>
          <ExternalArrow />
        </a>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ChevronForward } from '../data/uiIcons.js'
import AppIcon from './AppIcon.vue'
import ExternalArrow from './ExternalArrow.vue'

defineProps({ copy: { type: Object, required: true } })
</script>

<style scoped>
.contrib-head {
  max-width: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.contrib-head .more-link {
  position: relative;
  top: 3px;
}

.contrib-list {
  --inset: 24px;
  --gap: 18px;
  --icon: 48px;
}

.contrib-row {
  position: relative;
  display: grid;
  grid-template-columns: var(--icon) minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 4px var(--gap);
  padding: 20px var(--inset);
}

.contrib-row:first-child {
  border-start-start-radius: inherit;
  border-start-end-radius: inherit;
}

.contrib-row:last-child {
  border-end-start-radius: inherit;
  border-end-end-radius: inherit;
}

.contrib-row + .contrib-row::before {
  content: '';
  position: absolute;
  inset-block-start: 0;
  inset-inline: calc(var(--inset) + var(--icon) + var(--gap)) var(--inset);
  height: 1px;
  background: var(--border-subtle);
}

.app-icon {
  grid-area: 1 / 1 / 3;
  width: var(--icon);
  height: var(--icon);
}

.external-arrow {
  grid-area: 1 / 4 / 3;
}

.contrib-title {
  grid-column: 2;
  overflow-wrap: anywhere;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 12px;
}

.contrib-title h3 {
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
}

.contrib-title span, .commit-count {
  font-size: var(--fs-meta);
  color: var(--text-secondary);
}

.contrib-row p {
  grid-area: 2 / 2;
  color: var(--text-secondary);
}

.commit-count {
  grid-area: 1 / 3 / 3;
  text-align: end;
}

.commit-count strong {
  display: block;
  color: var(--text-primary);
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  line-height: 1.3;
}

@media (max-width: 680px) {
  .contrib-head .more-link {
    top: 2px;
  }
  .contrib-list {
    --inset: 16px;
    --gap: 12px;
    --icon: 40px;
  }

  .contrib-row {
    grid-template-columns: var(--icon) minmax(0, 1fr) auto;
    padding-block: 16px;
    row-gap: 10px;
  }

  .app-icon, .commit-count {
    grid-row: 1;
  }

  .contrib-title {
    flex-direction: column;
  }

  .contrib-row p {
    grid-column: 1 / 3;
    font-size: 0.875rem;
  }

  .external-arrow {
    grid-area: 2 / 3;
    justify-self: end;
  }

  .contrib-row + .contrib-row::before {
    inset-inline-start: var(--inset);
  }

  .commit-count strong {
    font-size: var(--fs-title);
  }
}
</style>
