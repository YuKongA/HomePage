export function formatStars(count) {
  if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) return null
  if (count < 1000) return String(Math.round(count))
  const k = (count / 1000).toFixed(1)
  return `${k.endsWith('.0') ? k.slice(0, -2) : k}k`
}

function extractRepoSlug(url) {
  if (typeof url !== 'string') return ''
  const match = url.match(/github\.com\/([^/]+\/[^/?#]+)/i)
  return match ? match[1].replace(/\.git$/i, '') : ''
}

export function mergeLiveStats(baseCopy, liveStats) {
  if (!liveStats) return baseCopy
  const starsMap = liveStats.stars || {}
  const commitsMap = liveStats.commits || {}

  const miuixStars = formatStars(starsMap['compose-miuix-ui/miuix'])
  const miuix = miuixStars ? { ...baseCopy.miuix, stars: miuixStars } : baseCopy.miuix

  const projects = {
    ...baseCopy.projects,
    items: baseCopy.projects.items.map((item) => {
      const slug = extractRepoSlug(item.repo)
      const nextStars = formatStars(starsMap[slug])
      return nextStars ? { ...item, stars: nextStars } : item
    }),
  }

  const contributions = {
    ...baseCopy.contributions,
    items: baseCopy.contributions.items.map((item) => {
      const commits = commitsMap[extractRepoSlug(item.href)]
      return Number.isSafeInteger(commits) && commits > 0 ? { ...item, commits } : item
    }),
  }

  return {
    ...baseCopy,
    miuix,
    projects,
    contributions,
  }
}

export async function fetchLiveStats() {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 6000)
  try {
    const res = await fetch('/api/stats', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    const type = res.headers.get('content-type') || ''
    if (!type.includes('application/json')) return null
    const data = await res.json()
    const hasStars = data?.stars && typeof data.stars === 'object'
    const hasCommits = data?.commits && typeof data.commits === 'object'
    if (!hasStars && !hasCommits) return null
    return data
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}
