import { createApp } from 'vue'
import 'miuix-vue/style.css'
import './main.css'
import App from './App.vue'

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
