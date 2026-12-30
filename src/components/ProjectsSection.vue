<template>
  <section id="projects" class="section-block">
    <div class="container">
      <header class="section-head">
        <h2 class="section-title">{{ copy.title }}</h2>
      </header>

      <div class="projects-grid">
        <article
          v-for="item in copy.items"
          :key="item.id"
          class="surface-card project-card"
          :class="{ 'project-card--featured': item.featured }"
        >
          <div class="project-top">
            <span class="project-meta">{{ item.tag }}</span>
            <StarCount :count="item.stars" />
          </div>

          <div class="project-body">
            <h3>
              <a
                :href="item.live || item.repo"
                target="_blank"
                rel="noopener noreferrer"
                class="project-primary-link"
              >
                {{ item.name }}
              </a>
            </h3>
            <p>{{ item.desc }}</p>
          </div>

          <div class="project-foot">
            <a
              v-if="item.live"
              :href="item.repo"
              target="_blank"
              rel="noopener noreferrer"
              class="project-source-link"
            >
              {{ copy.viewRepo }}
            </a>
            <MiuixIcon :icon="ChevronForward" weight="medium" :size="15" class="row-chevron" />
          </div>
        </article>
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
.projects-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px;
}

.project-card {
  position: relative;
  grid-column: span 2;
  padding: 22px 24px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
}

.project-card--featured {
  grid-column: span 3;
}

@media (hover: hover) and (pointer: fine) {
  .project-card:hover {
    border-color: var(--border-hover);
  }

  .project-card:hover .row-chevron {
    color: var(--text-primary);
    transform: translateX(2px);
  }
}

.project-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.project-meta {
  font-size: var(--fs-meta);
  color: var(--text-muted);
}

.project-body {
  flex: 1;
}

.project-body h3 {
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
  color: var(--text-primary);
}

.project-primary-link {
  color: inherit;
}

.project-primary-link::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
}

.project-body p {
  margin-top: 6px;
  font-size: var(--fs-body);
  color: var(--text-secondary);
  line-height: 1.6;
}

.project-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.project-foot > .row-chevron:only-child {
  margin-left: auto;
}

.project-source-link {
  position: relative;
  z-index: 2;
  font-size: var(--fs-meta);
  font-weight: 500;
  color: var(--text-muted);
  transition: color 0.18s ease;
}

.project-source-link:hover {
  color: var(--text-primary);
}

@media (max-width: 960px) {
  .project-card,
  .project-card--featured {
    grid-column: span 3;
  }
}

@media (max-width: 640px) {
  .project-card,
  .project-card--featured {
    grid-column: span 6;
  }
}
</style>
