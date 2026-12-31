import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { setThemeMode } from 'miuix-vue'
import { isLightHour, sampleDayTheme, sampleSkyStyle } from '../data/dayTheme.js'

export const DEFAULT_BRIGHTNESS = 82
const CYCLE_DURATION = 40000

const getBrowserHour = () => {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

export function useDayCycle(onVisibilitySync) {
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

  const lighthouseLit = ref(!isLightHour(initialHour))
  const lighthouseBrightness = ref(DEFAULT_BRIGHTNESS)
  const accentColor = ref(sampleDayTheme(initialHour).accent)

  let hasManualAccent = false
  let lastTheme = null
  let cycleRaf = 0
  let cycleStart = 0
  let sceneVisible = false
  let clockTimer = 0

  const applyAccentCss = (hex) => {
    const rootStyle = document.documentElement.style
    if (accentColor.value === hex && rootStyle.getPropertyValue('--accent') === hex) return
    accentColor.value = hex
    rootStyle.setProperty('--accent', hex)
    rootStyle.setProperty('--m-color-primary', hex)
    rootStyle.setProperty('--m-color-primary-variant', hex)
    rootStyle.setProperty('--m-color-primary-container', hex)
  }

  const applyDynamicThemeForHour = (hour) => {
    const theme = sampleDayTheme(hour)
    const rootEl = document.documentElement
    const rootStyle = rootEl.style

    if (lastTheme?.isLight !== theme.isLight) {
      const crossedBoundary = !!lastTheme
      setThemeMode(theme.isLight ? 'light' : 'dark')
      rootEl.classList.toggle('m-theme-dark', !theme.isLight)
      if (crossedBoundary) {
        lighthouseLit.value = !theme.isLight
        if (!theme.isLight && lighthouseBrightness.value === 0) {
          lighthouseBrightness.value = DEFAULT_BRIGHTNESS
        }
      }
    }

    if (lastTheme?.bgPage !== theme.bgPage) rootStyle.setProperty('--bg-page', theme.bgPage)
    if (lastTheme?.surfaceCard !== theme.surfaceCard) rootStyle.setProperty('--surface-card', theme.surfaceCard)
    if (lastTheme?.surfaceNav !== theme.surfaceNav) rootStyle.setProperty('--surface-nav', theme.surfaceNav)
    if (!hasManualAccent && (!lastTheme || theme.accent !== accentColor.value)) {
      applyAccentCss(theme.accent)
    }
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

  const setSceneVisible = (visible) => {
    sceneVisible = visible
    onVisibilitySync?.(visible)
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
    if (sceneVisible) cycleRaf = requestAnimationFrame(tickCycle)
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
    hasManualAccent = false
    sceneHour.value = getBrowserHour()
    lighthouseLit.value = !isLightHour(sceneHour.value)
    if (lighthouseLit.value && lighthouseBrightness.value === 0) {
      lighthouseBrightness.value = DEFAULT_BRIGHTNESS
    }
    applyDynamicThemeForHour(sceneHour.value)
  }

  const resetBrightness = () => {
    lighthouseBrightness.value = DEFAULT_BRIGHTNESS
    if (!lighthouseLit.value) lighthouseLit.value = true
  }

  const setAccentColor = (hex) => {
    hasManualAccent = true
    applyAccentCss(hex)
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
    lighthouseLit,
    lighthouseBrightness,
    accentColor,
    iosWebKit,
    setSceneVisible,
    toggleCycle,
    onScrubHour,
    resetToCurrentTime,
    resetBrightness,
    setAccentColor,
  }
}
