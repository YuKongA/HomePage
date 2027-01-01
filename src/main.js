import { createApp } from 'vue'
import './main.css'
import App from './App.vue'

// Start fetching the lighthouse renderer chunk in parallel with app mount on GPU-capable clients.
if (navigator.gpu || window.WebGL2RenderingContext) {
  import('./components/lighthouse/scene.js').catch(() => {})
}

// Only display focus rings during actual keyboard navigation, never on mouse/touch clicks
const root = document.documentElement
window.addEventListener(
  'keydown',
  (e) => {
    if (
      e.key === 'Tab' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight'
    ) {
      root.classList.add('is-keyboard-nav')
    }
  },
  true
)
window.addEventListener(
  'pointerdown',
  () => {
    root.classList.remove('is-keyboard-nav')
  },
  true
)

createApp(App).mount('#app')
