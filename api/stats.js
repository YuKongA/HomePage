const GITHUB_USER = 'YuKongA'

const STAR_REPOS = [
  'compose-miuix-ui/miuix',
  'YuKongA/HQ-ICON',
  'YuKongA/Updater-KMP',
  'YuKongA/Mishka',
  'compose-miuix-ui/miuix-skills',
  'YuKongA/Font_Weight_Test-KMP',
  'YuKongA/oplus-connect',
  'YuKongA/payload_extract_gui',
  'YuKongA/miuix-vue',
  'tiann/KernelSU',
  'LSPosed/LSPrivilege',
  'ReChronoRain/HyperCeiler',
]

const COMMIT_REPOS = [
  'tiann/KernelSU',
  'LSPosed/LSPrivilege',
  'ReChronoRain/HyperCeiler',
]

const UPSTREAM_TIMEOUT_MS = 5000

function buildHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'YuKongA-HomePage-Stats',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function fetchStarsGraphQL(repos, token) {
  const fields = repos
    .map((full, idx) => {
      const [owner, name] = full.split('/')
      return `r${idx}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { stargazerCount }`
    })
    .join('\n')

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: {
      ...buildHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: `query { ${fields} }` }),
  })
  if (!res.ok) throw new Error(`GraphQL HTTP ${res.status}`)

  const json = await res.json()
  const stars = {}
  if (json?.data) {
    repos.forEach((full, idx) => {
      const count = json.data[`r${idx}`]?.stargazerCount
      if (typeof count === 'number') stars[full] = count
    })
  }
  if (Object.keys(stars).length === 0) {
    throw new Error('GraphQL returned no star counts')
  }
  return stars
}

async function fetchStarsREST(repos, headers) {
  const stars = {}
  const results = await Promise.allSettled(
    repos.map(async (full) => {
      const res = await fetch(`https://api.github.com/repos/${full}`, {
        headers,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      })
      if (!res.ok) return null
      const data = await res.json()
      return typeof data?.stargazers_count === 'number' ? [full, data.stargazers_count] : null
    })
  )
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value) {
      stars[r.value[0]] = r.value[1]
    }
  }
  return stars
}

async function fetchCommitCounts(repos, author, headers) {
  const commits = {}
  const results = await Promise.allSettled(
    repos.map(async (full) => {
      const url = `https://api.github.com/repos/${full}/commits?author=${encodeURIComponent(author)}&per_page=1`
      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      })
      if (!res.ok) return null

      const link = res.headers.get('link')
      if (link) {
        const match = link.match(/[?&]page=(\d+)>;\s*rel="last"/)
        if (match) return [full, Number(match[1])]
      }

      const data = await res.json()
      if (Array.isArray(data)) return [full, data.length]
      return null
    })
  )
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value && r.value[1] > 0) {
      commits[r.value[0]] = r.value[1]
    }
  }
  return commits
}

export default async function handler(req, res) {
  if (req.method === 'HEAD') {
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600')
    return res.status(200).end()
  }
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET, HEAD')
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''
  const authHeaders = buildHeaders(token)
  const anonHeaders = buildHeaders('')

  let stars = {}
  let commits = {}

  try {
    const starsPromise = token
      ? fetchStarsGraphQL(STAR_REPOS, token).catch(() => fetchStarsREST(STAR_REPOS, anonHeaders))
      : fetchStarsREST(STAR_REPOS, anonHeaders)
    const commitsPromise = fetchCommitCounts(COMMIT_REPOS, GITHUB_USER, authHeaders).then((resMap) =>
      token && Object.keys(resMap).length === 0
        ? fetchCommitCounts(COMMIT_REPOS, GITHUB_USER, anonHeaders)
        : resMap
    )

    ;[stars, commits] = await Promise.all([starsPromise, commitsPromise])
  } catch {
    // Fall through with whatever partial data succeeded
  }

  const hasData = Object.keys(stars).length > 0 || Object.keys(commits).length > 0
  res.setHeader(
    'Cache-Control',
    hasData
      ? 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'
      : 'public, max-age=30, s-maxage=60'
  )

  return res.status(200).json({
    stars,
    commits,
    updatedAt: new Date().toISOString(),
  })
}
