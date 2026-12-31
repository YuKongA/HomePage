<template>
  <footer id="contact" class="site-footer">
    <div class="container footer-inner">
      <nav class="footer-links" aria-label="Contact links">
        <a
          v-for="link in copy.links"
          :key="link.href"
          :href="link.href"
          :target="link.href.startsWith('mailto:') ? undefined : '_blank'"
          :rel="link.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'"
          class="footer-link"
        >
          {{ link.label }}
        </a>
      </nav>

      <p class="footer-copyright">
        &copy; {{ currentYear }} YuKongA
      </p>
    </div>
  </footer>
</template>

<script setup>
defineProps({
  copy: { type: Object, required: true },
})

const currentYear = new Date().getFullYear()
</script>

<style scoped>
.site-footer {
  margin-top: 24px;
  padding: 28px 0 calc(28px + var(--safe-bottom));
  border-top: 1px solid var(--border-subtle);
}

.footer-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 24px;
}

.footer-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 22px;
}

.footer-link {
  font-size: var(--fs-meta);
  font-weight: 500;
  color: var(--text-secondary);
  transition: color 0.18s ease;
}

.footer-link:hover {
  color: var(--text-primary);
}

.footer-copyright {
  font-size: var(--fs-meta);
  color: var(--text-muted);
}

@media (max-width: 480px) {
  .footer-inner {
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
}
</style>
