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
          <AppIcon :icon="ChevronForward" :size="14" />
        </a>
      </header>

      <div class="contrib-grid">
        <a
          v-for="item in copy.items"
          :key="item.href"
          :href="item.href"
          target="_blank"
          rel="noopener noreferrer"
          class="surface-card surface-link contrib-card"
        >
          <div class="contrib-top">
            <img class="app-icon" :src="item.icon" width="42" height="42" loading="lazy" decoding="async" alt="" />
            <div class="contrib-identity">
              <h3>{{ item.name }}</h3>
              <span class="contrib-role">{{ item.role }}</span>
            </div>
          </div>

          <p class="contrib-desc">{{ item.desc }}</p>

          <div class="contrib-foot">
            <span class="commit-count">{{ item.commits }} {{ copy.commitUnit(item.commits) }}</span>
            <span class="contrib-destination" aria-hidden="true">
              GitHub
              <ExternalArrow />
            </span>
          </div>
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

.contrib-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.contrib-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 22px 14px;
}

.contrib-top, .contrib-foot, .contrib-destination {
  display: flex;
  align-items: center;
  gap: 12px;
}

.contrib-identity {
  overflow-wrap: anywhere;
}

.contrib-identity h3 {
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
}

.contrib-role, .contrib-foot {
  font-size: var(--fs-meta);
  color: var(--text-secondary);
}

.contrib-desc {
  flex: 1;
  font-size: var(--fs-body);
  color: var(--text-secondary);
  overflow-wrap: anywhere;
}

.contrib-foot {
  min-height: 32px;
  flex-wrap: wrap;
}

.commit-count {
  margin-inline-end: auto;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.contrib-destination {
  gap: 5px;
  font-weight: 500;
}

@media (max-width: 760px) {
  .contrib-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 680px) {
  .contrib-head .more-link {
    top: 2px;
  }

  .contrib-card {
    padding: 18px 18px 12px;
  }

  .contrib-foot {
    gap: 6px;
  }
}
</style>
