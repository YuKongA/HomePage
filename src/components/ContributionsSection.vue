<template>
  <section id="contributions" class="section-block">
    <div class="container">
      <header class="section-head">
        <h2 class="section-title">{{ copy.title }}</h2>
      </header>

      <div class="surface-card contrib-list">
        <a
          v-for="item in copy.items"
          :key="item.name"
          :href="item.href"
          target="_blank"
          rel="noopener noreferrer"
          class="contrib-row"
        >
          <div class="contrib-main">
            <div class="contrib-title-line">
              <h3 class="contrib-name">{{ item.name }}</h3>
              <span class="contrib-role">{{ item.role }}</span>
            </div>
            <p class="contrib-desc">{{ item.desc }}</p>
          </div>

          <div class="contrib-trailing">
            <StarCount :count="item.stars" />
            <MiuixIcon :icon="ChevronForward" weight="medium" :size="15" class="row-chevron" />
          </div>
        </a>

        <a
          :href="copy.moreHref"
          target="_blank"
          rel="noopener noreferrer"
          class="contrib-row contrib-more"
        >
          <span>{{ copy.moreLabel }}</span>
          <MiuixIcon :icon="ChevronForward" weight="medium" :size="15" class="row-chevron" />
        </a>
      </div>
    </div>
  </section>
</template>

<script setup>
import { MiuixIcon } from 'miuix-vue'
import { ChevronForward } from 'miuix-vue/icons'
import StarCount from './StarCount.vue'

defineProps({
  copy: { type: Object, required: true },
})
</script>

<style scoped>
.contrib-list {
  overflow: hidden;
}

.contrib-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 18px 24px;
  border-top: 1px solid var(--border-subtle);
  transition: background-color 0.18s ease;
}

.contrib-row:first-child {
  border-top: 0;
}

.contrib-row:hover {
  background: var(--surface-subtle);
}

.contrib-row:hover .row-chevron {
  color: var(--text-primary);
  transform: translateX(2px);
}

.contrib-main {
  min-width: 0;
}

.contrib-title-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.contrib-name {
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
  color: var(--text-primary);
  word-break: break-word;
}

.contrib-role {
  font-size: var(--fs-meta);
  font-weight: 500;
  color: var(--text-muted);
}

.contrib-desc {
  margin-top: 4px;
  font-size: var(--fs-body);
  color: var(--text-secondary);
  line-height: 1.55;
}

.contrib-trailing {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.contrib-more {
  padding: 14px 24px;
  font-size: var(--fs-meta);
  font-weight: 500;
  color: var(--text-secondary);
}

.contrib-more:hover {
  color: var(--text-primary);
}

@media (max-width: 640px) {
  .contrib-row {
    align-items: flex-start;
    padding: 16px 20px;
  }

  .contrib-more {
    align-items: center;
    padding: 14px 20px;
  }

  .contrib-trailing {
    padding-top: 3px;
    gap: 8px;
  }
}
</style>
