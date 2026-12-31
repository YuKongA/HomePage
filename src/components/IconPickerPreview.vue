<template>
  <svg class="icon-stack" viewBox="0 0 240 112" aria-hidden="true">
    <defs>
      <path id="hq-tile" d="M32 0C46 0 53 0 58.5 5.5S64 18 64 32 64 53 58.5 58.5 46 64 32 64 11 64 5.5 58.5 0 46 0 32 0 11 5.5 5.5 18 0 32 0Z" />
      <clipPath id="hq-crop"><use href="#hq-tile" /></clipPath>
      <linearGradient id="hq-edge" x2="0" y2="1">
        <stop stop-color="white" stop-opacity=".58" />
        <stop offset=".5" stop-color="white" stop-opacity=".08" />
        <stop offset="1" stop-color="#133766" stop-opacity=".19" />
      </linearGradient>
      <linearGradient id="hq-music" x2=".35" y2="1">
        <stop stop-color="#ff9586" />
        <stop offset=".55" stop-color="#fb536b" />
        <stop offset="1" stop-color="#df285c" />
      </linearGradient>
      <linearGradient id="hq-book" x2=".25" y2="1">
        <stop stop-color="#ffce59" />
        <stop offset="1" stop-color="#f3771c" />
      </linearGradient>
      <linearGradient id="hq-paper">
        <stop stop-color="white" />
        <stop offset=".78" stop-color="#fffbef" />
        <stop offset="1" stop-color="#ffdfaa" />
      </linearGradient>
      <linearGradient id="hq-sky" x2="0" y2="1">
        <stop stop-color="#2279f5" />
        <stop offset=".68" stop-color="#83e4ff" />
      </linearGradient>
      <linearGradient id="hq-ridge" x2=".15" y2="1">
        <stop stop-color="#fff" />
        <stop offset="1" stop-color="#83c7ff" />
      </linearGradient>
      <linearGradient id="hq-hills" x2=".3" y2="1">
        <stop stop-color="#3ca5ff" />
        <stop offset="1" stop-color="#163dc6" />
      </linearGradient>
      <g id="hq-page">
        <path fill="#ffc96d" d="M9 21Q19 17 32 24V52Q21 47 11 49Q9 49 9 47Z" />
        <path fill="#fff0cc" d="M11 18Q21 14 32 22V51Q23 45 11 46Z" />
        <path fill="url(#hq-paper)" d="M14 15Q14 13 16 13Q25 13 31.3 19V50Q25 43 15 43Q14 43 14 42Z" />
      </g>
    </defs>

    <g class="music-tile">
      <g transform="translate(12 29) rotate(-11 24 24) scale(.75)">
        <use href="#hq-tile" fill="url(#hq-music)" />
        <path fill="white" d="M23 21Q23 18 26 17.4L47 13Q50 12.4 50 15.3V39C50 44.7 46.6 48 40.8 48C33 48 32.4 38.8 40 36.9L45.6 35.6Q46.5 35.4 46.5 34.1V23.6L26.5 27.8V44C26.5 49.7 23 53 17.5 53C9.6 53 9 43.8 16.6 41.9L22 40.6Q23 40.4 23 39Z" />
        <use href="#hq-tile" class="rim" />
      </g>
    </g>
    <g class="book-tile">
      <g transform="translate(180 29) rotate(11 24 24) scale(.75)">
        <use href="#hq-tile" fill="url(#hq-book)" />
        <use href="#hq-page" />
        <use href="#hq-page" transform="translate(64 0) scale(-1 1)" />
        <use href="#hq-tile" class="rim" />
      </g>
    </g>
    <g transform="translate(88 19)">
      <g clip-path="url(#hq-crop)">
        <rect width="64" height="64" fill="url(#hq-sky)" />
        <circle cx="17" cy="18" r="7" fill="#fffbdc" />
        <path fill="url(#hq-ridge)" d="M0 42L15 28Q17 26 20 29L28 36 42 17Q45 13 48 17L64 36V64H0Z" />
        <path fill="#64aafa" d="M45 15.5Q47 15.5 48 17L64 36V53L46 40 49 35 42 29Z" />
        <path fill="#fff" d="M35 26.5L42 17Q45 13 48 17L55 25 49 22 46 26 42 22Z" />
        <path fill="url(#hq-hills)" d="M0 31C18 31 25 48 42 47Q55 47 64 42V64H0Z" />
        <path fill="url(#hq-hills)" d="M0 57C24 56 37 34 64 32V64H0Z" />
      </g>
      <use href="#hq-tile" class="rim" />
    </g>
    <path class="viewfinder" d="M80 26v-6q0-9 9-9h6m50 0h6q9 0 9 9v6M80 76v6q0 9 9 9h6" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" />
    <rect x="107" y="78" width="86" height="24" rx="12" fill="var(--surface-card)" stroke="var(--border-card)" />
    <text x="150" y="94" text-anchor="middle" font-size="12" font-weight="600" fill="currentColor">1024 × 1024</text>
  </svg>
</template>

<style scoped>
.icon-stack {
  width: min(240px, 100%);
}

.rim {
  fill: none;
  stroke: url(#hq-edge);
  stroke-width: 1.5px;
  clip-path: url(#hq-crop);
}

.viewfinder {
  transform-origin: 120px 51px;
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .music-tile, .book-tile, .viewfinder {
    transition: transform 0.24s ease-out;
  }

  .music-tile { transform: translateX(calc(-1 * var(--tile-shift, 0px))); }
  .book-tile { transform: translateX(var(--tile-shift, 0px)); }
  .viewfinder { transform: scale(var(--frame-scale, 1)); }
}
</style>
