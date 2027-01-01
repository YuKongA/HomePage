import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { isLightHour, sampleDayTheme, sampleSkyStyle } from '../data/dayTheme.js'

const DEFAULT_BRIGHTNESS = 82
const CYCLE_DURATION = 40000
const DEFAULT_ACCENT = '#3482ff'

const getBrowserHour = () => {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

export function useDayCycle() {
  const initialHour = getBrowserHour()
  const sceneHour = ref(initialHour)
  const skyStyle = computed(() => sampleSkyStyle(sceneHour.value))
  const isCycling = ref(false)
  const isLiveTime = ref(true)

  const atmosphere = computed(() => {
    const h = ((sceneHour.value % 24) + 24) % 24
    if (isLightHour(h)) return 'day'
    if (h < 5 || h >= 19.5) return 'night'
    return h < 7 ? 'dawn' : 'dusk'
  })

  const defaultBrightness = computed(() => (isLightHour(sceneHour.value) ? 0 : DEFAULT_BRIGHTNESS))
  let lastLitBrightness = DEFAULT_BRIGHTNESS
  const lighthouseBrightness = ref(defaultBrightness.value)
  const accentColor = ref(DEFAULT_ACCENT)

  let lastTheme = null
  let cycleRaf = 0
  let cycleStart = 0
  let cycleVisible = false
  let clockTimer = 0

  const applyDynamicThemeForHour = (hour) => {
    const theme = sampleDayTheme(hour)
    const rootEl = document.documentElement
    const rootStyle = rootEl.style

    if (lastTheme?.isLight !== theme.isLight) {
      const crossedBoundary = !!lastTheme
      rootEl.classList.toggle('m-theme-dark', !theme.isLight)
      if (crossedBoundary) {
        lighthouseBrightness.value = theme.isLight ? 0 : lastLitBrightness
      }
    }

    if (lastTheme?.bgPage !== theme.bgPage) rootStyle.setProperty('--bg-page', theme.bgPage)
    if (lastTheme?.surfaceCard !== theme.surfaceCard) rootStyle.setProperty('--surface-card', theme.surfaceCard)
    if (lastTheme?.surfaceNav !== theme.surfaceNav) rootStyle.setProperty('--surface-nav', theme.surfaceNav)
    lastTheme = theme
  }

  const stopCycle = () => {
    isCycling.value = false
    if (cycleRaf) {
      cancelAnimationFrame(cycleRaf)
      cycleRaf = 0
    }
  }

  // Anchor the 40 s tour to elapsed time, including time spent off screen.
  const tickCycle = (now) => {
    sceneHour.value = (Math.max(0, now - cycleStart) % CYCLE_DURATION) * 24 / CYCLE_DURATION
    cycleRaf = requestAnimationFrame(tickCycle)
  }

  const setCycleVisible = (visible) => {
    cycleVisible = visible
    if (!visible) {
      cancelAnimationFrame(cycleRaf)
      cycleRaf = 0
    } else if (isCycling.value && !cycleRaf) {
      tickCycle(performance.now())
    }
  }

  const startCycle = () => {
    isLiveTime.value = false
    isCycling.value = true
    cycleStart = performance.now() - (sceneHour.value * CYCLE_DURATION) / 24
    if (cycleVisible) cycleRaf = requestAnimationFrame(tickCycle)
  }

  const toggleCycle = () => {
    if (isCycling.value) stopCycle()
    else startCycle()
  }

  const onScrubHour = (nextHour) => {
    isLiveTime.value = false
    if (isCycling.value) stopCycle()
    sceneHour.value = nextHour
  }

  const resetToCurrentTime = () => {
    stopCycle()
    isLiveTime.value = true
    sceneHour.value = getBrowserHour()
    lighthouseBrightness.value = isLightHour(sceneHour.value) ? 0 : lastLitBrightness
    applyDynamicThemeForHour(sceneHour.value)
  }

  const setBrightness = (val) => {
    lighthouseBrightness.value = val
    if (val > 0) lastLitBrightness = val
  }

  const resetBrightness = () => {
    const target = defaultBrightness.value
    lighthouseBrightness.value = target
    if (target > 0) lastLitBrightness = target
  }

  const setAccentColor = (hex) => {
    if (accentColor.value === hex) return
    accentColor.value = hex
    const rootStyle = document.documentElement.style
    if (hex === DEFAULT_ACCENT) {
      rootStyle.removeProperty('--accent')
      rootStyle.removeProperty('--m-color-primary')
    } else {
      rootStyle.setProperty('--accent', hex)
      rootStyle.setProperty('--m-color-primary', hex)
    }
  }

  // The sky interpolates continuously; page colours need only minute precision.
  watch(() => Math.floor(sceneHour.value * 60), (minute) => applyDynamicThemeForHour(minute / 60))

  // At zero scroll Safari may extend only the document background.
  const iosWebKit = CSS.supports('-webkit-touch-callout', 'none')
  if (iosWebKit) {
    const rootStyle = document.documentElement.style
    watch(() => skyStyle.value['--bay-sky'], (color) => rootStyle.setProperty('--bay-sky', color), { immediate: true })
    watch(() => skyStyle.value['--nav-shade'], (shade) => rootStyle.setProperty('--nav-shade', shade), { immediate: true })
  }

  onMounted(() => {
    applyDynamicThemeForHour(sceneHour.value)
    clockTimer = window.setInterval(() => {
      if (isLiveTime.value && !isCycling.value) {
        sceneHour.value = getBrowserHour()
      }
    }, 30000)
  })

  onBeforeUnmount(() => {
    stopCycle()
    if (clockTimer) clearInterval(clockTimer)
  })

  return {
    sceneHour,
    skyStyle,
    atmosphere,
    isCycling,
    isLiveTime,
    lighthouseBrightness,
    defaultBrightness,
    accentColor,
    iosWebKit,
    setCycleVisible,
    toggleCycle,
    onScrubHour,
    resetToCurrentTime,
    setBrightness,
    resetBrightness,
    setAccentColor,
  }
}
