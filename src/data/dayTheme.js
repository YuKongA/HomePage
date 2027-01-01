// Continuous 24-hour theme palette: smoothly shifts hue & warmth across the day
// while keeping luminance strictly in high-contrast dark or light bands (never muddy mid-grey).

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

const lerp = (a, b, t) => a + (b - a) * t
const lerpRgb = (a, b, t) => [
  Math.round(lerp(a[0], b[0], t)),
  Math.round(lerp(a[1], b[1], t)),
  Math.round(lerp(a[2], b[2], t)),
]

const toHex = ([r, g, b]) =>
  `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`

const toRgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`

// The navigation sits over the sky, whose brightness changes well before
// the light/dark switch for the controls. Keep the static sky edge in sync.
export function sampleSkyStyle(hour) {
  const daylight = smoothstep(6.25, 8.5, hour) * (1 - smoothstep(16.25, 18.25, hour))
  const night = 1 - smoothstep(4.5, 6.25, hour) + smoothstep(18.75, 20.5, hour)
  const dawn = hour < 12 ? 1 - daylight - night : 0
  const twilight = hour < 12 ? [66, 103, 172] : [65, 69, 128]
  const sky = lerpRgb(lerpRgb(twilight, [40, 123, 215], daylight), [8, 14, 41], night)
  const shade = 0.66 + 0.34 * daylight - 0.36 * night
  const twilightInk = lerpRgb([255, 229, 186], [255, 242, 214], dawn)
  const heroInk = lerpRgb(lerpRgb(twilightInk, [255, 254, 248], daylight), [214, 232, 255], night)
  const heroTagline = lerpRgb([255, 255, 255], [232, 241, 255], night)
  const heroLink = lerpRgb([255, 240, 200], [189, 217, 255], night)
  return {
    '--nav-shade': shade.toFixed(4),
    '--bay-sky': toHex(sky),
    '--hero-ink': toHex(heroInk),
    '--hero-tagline': toHex(heroTagline),
    '--hero-link': toHex(heroLink),
  }
}

// Dark-band keyframes (17:20 -> 07:00): twilight plum -> midnight navy -> pre-dawn indigo-rose
const DARK_TWILIGHT = {
  bg: [23, 20, 40],      // #171428
  card: [33, 28, 53],    // #211c35
  nav: [27, 23, 46],
}

const DARK_MIDNIGHT = {
  bg: [10, 16, 32],      // #0a1020
  card: [17, 26, 46],    // #111a2e
  nav: [18, 26, 46],
}

const DARK_DAWN = {
  bg: [25, 21, 41],      // #191529
  card: [35, 29, 55],    // #231d37
  nav: [29, 24, 48],
}

// Light-band keyframes (07:00 -> 17:20): morning ivory -> midday cool sky -> golden afternoon cream
const LIGHT_MORNING = {
  bg: [237, 233, 228],   // #ede9e4
  card: [255, 255, 255], // #ffffff
  nav: [255, 252, 249],
}

const LIGHT_MIDDAY = {
  bg: [235, 239, 246],   // #ebeff6
  card: [255, 255, 255], // #ffffff
  nav: [252, 253, 255],
}

const LIGHT_AFTERNOON = {
  bg: [238, 233, 225],   // #eee9e1
  card: [255, 255, 255], // #ffffff
  nav: [255, 252, 248],
}

export function isLightHour(hour) {
  const h = ((hour % 24) + 24) % 24
  return h >= 7.0 && h < 17.35
}

export function sampleDayTheme(hour) {
  const h = ((hour % 24) + 24) % 24
  const light = isLightHour(h)

  if (light) {
    // 07:00 -> 10:00 morning to midday; 14:30 -> 17:20 midday to warm golden afternoon
    const toMidday = smoothstep(7.0, 9.75, h)
    const toAfternoon = smoothstep(14.5, 17.35, h)
    let bg = lerpRgb(LIGHT_MORNING.bg, LIGHT_MIDDAY.bg, toMidday)
    let card = lerpRgb(LIGHT_MORNING.card, LIGHT_MIDDAY.card, toMidday)
    let nav = lerpRgb(LIGHT_MORNING.nav, LIGHT_MIDDAY.nav, toMidday)

    if (toAfternoon > 0) {
      bg = lerpRgb(bg, LIGHT_AFTERNOON.bg, toAfternoon)
      card = lerpRgb(card, LIGHT_AFTERNOON.card, toAfternoon)
      nav = lerpRgb(nav, LIGHT_AFTERNOON.nav, toAfternoon)
    }

    return {
      isLight: true,
      bgPage: toHex(bg),
      surfaceCard: toHex(card),
      surfaceNav: toRgba(nav, 0.66),
    }
  }

  // Dark band: 17:20 -> 20:30 twilight to midnight; 04:30 -> 07:00 midnight to pre-dawn
  let bg = DARK_MIDNIGHT.bg
  let card = DARK_MIDNIGHT.card
  let nav = DARK_MIDNIGHT.nav

  if (h >= 17.35 && h < 20.75) {
    const t = smoothstep(17.75, 20.6, h)
    bg = lerpRgb(DARK_TWILIGHT.bg, DARK_MIDNIGHT.bg, t)
    card = lerpRgb(DARK_TWILIGHT.card, DARK_MIDNIGHT.card, t)
    nav = lerpRgb(DARK_TWILIGHT.nav, DARK_MIDNIGHT.nav, t)
  } else if (h >= 4.25 && h < 7.0) {
    const t = smoothstep(4.5, 6.75, h)
    bg = lerpRgb(DARK_MIDNIGHT.bg, DARK_DAWN.bg, t)
    card = lerpRgb(DARK_MIDNIGHT.card, DARK_DAWN.card, t)
    nav = lerpRgb(DARK_MIDNIGHT.nav, DARK_DAWN.nav, t)
  }

  return {
    isLight: false,
    bgPage: toHex(bg),
    surfaceCard: toHex(card),
    surfaceNav: toRgba(nav, 0.56),
  }
}
