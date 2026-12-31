<template>
  <section id="projects" class="section-block section-deferred">
    <div class="container">
      <header class="section-head">
        <h2 class="section-title">{{ copy.title }}</h2>
      </header>

      <div class="projects-grid">
        <article
          v-for="item in copy.items"
          :key="item.id"
          class="surface-card project-card"
          :class="{ featured: item.featured }"
        >
          <div v-if="item.featured" class="project-preview" aria-hidden="true">
            <IconPickerPreview v-if="item.id === 'hq-icon'" />
            <div v-else-if="item.id === 'updater-kmp'" class="update-preview">
              <img class="app-icon" :src="item.icon" width="44" height="44" loading="lazy" decoding="async" alt="" />
              <div>
                <strong>HyperOS 4.0</strong>
                <span class="update-progress"></span>
              </div>
            </div>
            <div v-else class="network-preview">
              <svg viewBox="0 0 240 104" fill="none" stroke="currentColor" stroke-width="1.6">
                <path d="M18 52H92M148 52H222M48 18H64L92 46V58L64 86H48M192 18H176L148 46V58L176 86H192" />
                <g fill="var(--surface-card)">
                  <circle cx="18" cy="52" r="5" /><circle cx="222" cy="52" r="5" />
                  <circle cx="48" cy="18" r="4" /><circle cx="192" cy="18" r="4" />
                  <circle cx="48" cy="86" r="4" /><circle cx="192" cy="86" r="4" />
                </g>
              </svg>
              <img class="app-icon" :src="item.icon" width="64" height="64" loading="lazy" decoding="async" alt="" />
            </div>
          </div>

          <div class="project-top">
            <img v-if="!item.featured || item.id === 'mishka'" class="app-icon" :src="item.icon" width="42" height="42" loading="lazy" decoding="async" alt="" />
            <div class="project-identity">
              <h3>
                <a
                  :href="item.live || item.repo"
                  class="surface-link project-primary"
                  target="_blank"
                  rel="noopener noreferrer"
                  :aria-label="`${item.name} · ${item.live ? copy.open : 'GitHub'}`"
                >{{ item.name }}</a>
              </h3>
              <span class="project-meta">{{ item.tag }}</span>
            </div>
          </div>

          <p class="project-desc">{{ item.desc }}</p>

          <div class="project-foot">
            <StarCount :count="item.stars" />
            <a
              v-if="item.live"
              :href="item.repo"
              class="action-link project-source"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="`${copy.viewRepo} · ${item.name}`"
            >{{ copy.viewRepo }}</a>
            <span class="project-destination" aria-hidden="true">
              {{ item.live ? copy.open : 'GitHub' }}
              <ExternalArrow />
            </span>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup>
import ExternalArrow from './ExternalArrow.vue'
import IconPickerPreview from './IconPickerPreview.vue'
import StarCount from './StarCount.vue'

defineProps({ copy: { type: Object, required: true } })
</script>

<style scoped>
.projects-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.project-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 22px 14px;
}

.featured .project-top img {
  display: none;
}

.network-preview {
  display: grid;
  place-items: center;
  width: min(240px, 100%);
  color: color-mix(in srgb, var(--accent) 65%, var(--surface-card));
}

.network-preview > * {
  grid-area: 1 / 1;
}

.network-preview svg {
  width: 100%;
}

/* Keep the icon above the transformed connector layer during hover. */
.network-preview .app-icon {
  z-index: 1;
}

.project-preview {
  pointer-events: none;
  display: grid;
  place-items: center;
  height: 128px;
  margin-bottom: 4px;
  border-radius: var(--radius-inner);
  background: linear-gradient(120deg, color-mix(in srgb, var(--accent) 9%, transparent), var(--surface-subtle));
}

.project-preview:has(.update-preview) {
  background: color-mix(in srgb, #3482ff 12%, transparent);
}

.update-preview {
  display: flex;
  align-items: center;
  gap: 14px;
  width: min(230px, 90%);
  padding: 16px;
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-card);
}

.update-preview div {
  flex: 1;
}

.update-progress {
  display: block;
  height: 6px;
  margin-top: 7px;
  border-radius: var(--radius-pill);
  background: var(--surface-subtle-hover);
}

.update-progress::before {
  content: '';
  display: block;
  height: 100%;
  width: 62%;
  border-radius: inherit;
  background: var(--accent);
}

.project-top, .project-foot, .project-destination {
  display: flex;
  align-items: center;
  gap: 12px;
}

.project-identity {
  overflow-wrap: anywhere;
}

.project-meta, .project-foot {
  font-size: var(--fs-meta);
  color: var(--text-secondary);
}

.project-identity h3 {
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
}

.featured h3 {
  font-size: 1.1875rem;
}

.project-primary::after {
  content: '';
  position: absolute;
  z-index: 1;
  inset: 0;
  border-radius: var(--radius-card);
}

.project-desc {
  flex: 1;
  font-size: var(--fs-body);
  color: var(--text-secondary);
  overflow-wrap: anywhere;
}

.project-foot {
  min-height: 32px;
  flex-wrap: wrap;
}

.project-foot .star-count {
  margin-inline-end: auto;
}

.project-source {
  position: relative;
  z-index: 2;
  min-height: 32px;
  padding-inline: 6px;
}

.project-destination {
  gap: 5px;
  font-weight: 500;
}

.project-source + .project-destination {
  color: var(--link-ink);
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .update-progress::before, .network-preview svg {
    transition: transform 0.24s ease-out;
  }

  .project-card:has(.project-primary:hover) .icon-stack {
    --tile-shift: 5px;
    --frame-scale: 1.075;
  }

  .project-card:has(.project-primary:hover) .network-preview svg {
    transform: scale(1.06);
  }

  .update-progress::before {
    transform-origin: left;
  }

  .project-card:has(.project-primary:hover) .update-progress::before {
    transform: scaleX(1.4);
  }
}

@media (max-width: 960px) {
  .projects-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (min-width: 681px) and (max-width: 960px) {
  .project-preview:has(.network-preview) { display: none; }
  .featured .project-top img { display: block; }
  .project-top:has(img) h3 { font-size: var(--fs-title); }
}

@media (max-width: 680px) {
  .projects-grid { grid-template-columns: minmax(0, 1fr); }
  .project-card {
    padding: 18px 18px 12px;
  }

  .project-foot { gap: 6px; }
}
</style>
