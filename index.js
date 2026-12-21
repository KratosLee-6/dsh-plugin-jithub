/**
 * Jithub for DeepSeek Harness — Host half.
 *
 * Serves the bundled app-store catalog and a small read-only gateway to live
 * GitHub data. The browser never receives credentials: authenticated reads
 * use the local `gh` CLI when it is available and fall back to public REST.
 */
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'jithub'
export const inject = ['webServer']

const HERE = dirname(fileURLToPath(import.meta.url))
const CATALOG_TEXT = readFileSync(join(HERE, 'data', 'apps.json'), 'utf8')
const REPO_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+$/
const CACHE_TTL_MS = 5 * 60 * 1000
const SEARCH_PAGE_SIZE = 24
// GitHub repository search only exposes the first 1000 results.
const SEARCH_PAGE_LIMIT = Math.ceil(1000 / SEARCH_PAGE_SIZE)
const repoCache = new Map()

export class GitHubError extends Error {
  constructor(message, status = 0, code = 'github_error') {
    super(message)
    this.name = 'GitHubError'
    this.status = status
    this.code = code
  }
}

export function normalizeRepo(value) {
  const raw = String(value || '').trim().replace(/^https:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '')
  if (!REPO_RE.test(raw) || raw.length > 200 || raw.includes('..')) return null
  return raw
}

export function normalizeSearchQuery(value) {
  const q = String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)
  return q
}

const httpsUrl = (value) => typeof value === 'string' && /^https:\/\//i.test(value) ? value : ''

export function mapRepo(repo) {
  const fullName = normalizeRepo(repo.full_name || '')
  if (!fullName) throw new GitHubError('GitHub 返回了无效的仓库标识', 502, 'bad_upstream')
  const license = repo.license && repo.license.spdx_id && repo.license.spdx_id !== 'NOASSERTION'
    ? repo.license.spdx_id
    : (repo.license && repo.license.name) || ''
  return {
    id: fullName.toLowerCase(),
    fullName,
    owner: (repo.owner && repo.owner.login) || fullName.split('/')[0],
    name: repo.name || fullName.split('/')[1],
    title: repo.name || fullName.split('/')[1],
    summary: repo.description || '',
    description: repo.description || '',
    categories: [],
    stars: Number(repo.stargazers_count) || 0,
    forks: Number(repo.forks_count) || 0,
    openIssues: Number(repo.open_issues_count) || 0,
    language: repo.language || '',
    license: String(license),
    version: '',
    pushedAt: repo.pushed_at || '',
    homepage: httpsUrl(repo.homepage),
    url: `https://github.com/${fullName}`,
    avatar: httpsUrl(repo.owner && repo.owner.avatar_url),
    icon: '',
    screenshots: [],
    downloads: {},
    topics: Array.isArray(repo.topics) ? repo.topics.filter((t) => typeof t === 'string').slice(0, 24) : [],
    archived: repo.archived === true,
    defaultBranch: repo.default_branch || '',
    live: true,
  }
}

export function mapRelease(release) {
  if (!release || typeof release !== 'object') return null
  const assets = Array.isArray(release.assets) ? release.assets : []
  return {
    tag: String(release.tag_name || ''),
    name: String(release.name || ''),
    publishedAt: release.published_at || release.created_at || '',
    url: httpsUrl(release.html_url) || '',
    body: String(release.body || '').slice(0, 6000),
    prerelease: release.prerelease === true,
    assets: assets
      .filter((a) => a && typeof a.name === 'string' && /^https:\/\/github\.com\//i.test(String(a.browser_download_url || '')))
      .map((a) => ({
        name: a.name,
        size: Number(a.size) || 0,
        downloadCount: Number(a.download_count) || 0,
        url: a.browser_download_url,
        contentType: a.content_type || '',
        digest: typeof a.digest === 'string' ? a.digest : null,
      })),
  }
}

function runGh(args, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    execFile('gh', args, { encoding: 'utf8', timeout: timeoutMs, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        error.stdoutText = String(stdout || '')
        error.stderrText = String(stderr || '')
        reject(error)
      } else {
        resolve(String(stdout || ''))
      }
    })
  })
}

function ghFailure(error) {
  if (!error) return new GitHubError('GitHub 请求失败', 0)
  const text = `${error.stderrText || ''}\n${error.stdoutText || ''}`.trim()
  const status = Number((text.match(/HTTP (\d{3})/) || [])[1]) || 0
  if (error.killed || error.code === 'ETIMEDOUT' || /timed? out/i.test(text)) {
    return new GitHubError('连接 GitHub 超时，请稍后重试', 0, 'timeout')
  }
  if (status === 404) return new GitHubError('GitHub 上找不到这个仓库，或当前账号无权访问', 404, 'not_found')
  if (status === 429 || (status === 403 && /rate limit|secondary rate|too many requests/i.test(text))) {
    return new GitHubError('GitHub API 请求达到限额，请稍后再试', 429, 'rate_limited')
  }
  if (status === 401) return new GitHubError('GitHub 登录状态无效，请重新登录 gh 后重试', 401, 'unauthorized')
  if (status === 403) return new GitHubError('GitHub 拒绝了这次只读请求（可能触发了访问限制）', 403, 'forbidden')
  const lastLine = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).pop() || ''
  return new GitHubError(lastLine ? `GitHub 请求失败：${lastLine.slice(0, 180)}` : 'GitHub 请求失败', status, 'github_error')
}

async function publicGet(path) {
  let res
  try {
    res = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'jithub-dsh' },
      signal: AbortSignal.timeout(15000),
    })
  } catch (error) {
    throw new GitHubError(`无法连接 GitHub：${String((error && error.message) || error).slice(0, 120)}`, 0, 'network')
  }
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = null }
  if (!res.ok) {
    const message = data && data.message ? String(data.message) : `HTTP ${res.status}`
    if (res.status === 404) throw new GitHubError('GitHub 上找不到这个仓库，或当前账号无权访问', 404, 'not_found')
    if ((res.status === 403 || res.status === 429) && /rate limit|secondary rate|too many/i.test(message)) {
      throw new GitHubError('GitHub API 请求达到限额，请稍后再试', 429, 'rate_limited')
    }
    throw new GitHubError(`GitHub 请求失败：${message.slice(0, 180)}`, res.status, 'github_error')
  }
  return data
}

/** Read-only GitHub REST call. Prefer authenticated gh CLI, fall back to public REST. */
export async function githubGet(path) {
  try {
    const stdout = await runGh(['api', '--method', 'GET', path])
    try { return JSON.parse(stdout) } catch { throw new GitHubError('GitHub 返回了无法解析的数据', 502, 'bad_upstream') }
  } catch (error) {
    if (error instanceof GitHubError) throw error
    const mapped = ghFailure(error)
    // Missing gh, logged-out gh and transient CLI transport failures can still be served publicly.
    if (mapped.status === 0 || mapped.status === 401) {
      try { return await publicGet(path) } catch (publicError) { if (publicError instanceof GitHubError) throw publicError; throw mapped }
    }
    throw mapped
  }
}

const cacheGet = (key) => {
  const hit = repoCache.get(key)
  if (hit && hit.expiresAt > Date.now()) return hit.value
  if (hit) repoCache.delete(key)
  return null
}
const cacheSet = (key, value) => {
  if (repoCache.size > 120) repoCache.clear()
  repoCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
}

export async function liveRepoDetails(fullName) {
  const repo = normalizeRepo(fullName)
  if (!repo) throw new GitHubError('仓库地址格式应为 owner/name', 400, 'bad_repo')
  const cached = cacheGet('repo:' + repo.toLowerCase())
  if (cached) return cached
  const [owner, name] = repo.split('/')
  const apiRepo = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`
  const data = await githubGet(apiRepo)
  const mapped = mapRepo(data)
  if (data.private === true || (data.visibility && data.visibility !== 'public')) {
    throw new GitHubError('Jithub 只展示公开的开源仓库', 403, 'not_public')
  }
  let release = null
  let releaseError = null
  try {
    release = mapRelease(await githubGet(`${apiRepo}/releases/latest`))
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) releaseError = null
    else releaseError = error instanceof GitHubError ? error.message : '读取最新版本失败'
  }
  const value = { ok: true, repo: mapped, release, releaseError, fetchedAt: new Date().toISOString(), live: true }
  // A failed release lookup is transient partial data: never pin it in cache.
  if (!releaseError) cacheSet('repo:' + repo.toLowerCase(), value)
  return value
}

export async function liveSearch(query, page = 1) {
  const q = normalizeSearchQuery(query)
  if (!q) throw new GitHubError('请输入要搜索的项目、用途或技术关键词', 400, 'empty_query')
  if (/\bis:(?:private|internal)\b/i.test(q)) throw new GitHubError('这里只能搜索公开仓库，请去掉 is:private / is:internal 条件', 400, 'public_only')
  const current = Math.max(1, Math.min(SEARCH_PAGE_LIMIT, Math.floor(Number(page) || 1)))
  const fullQuery = `${q} archived:false fork:false is:public`
  const params = new URLSearchParams({ q: fullQuery, per_page: String(SEARCH_PAGE_SIZE), page: String(current), sort: 'stars', order: 'desc' })
  const cacheKey = `search:${fullQuery.toLowerCase()}:${current}`
  const cached = cacheGet(cacheKey)
  if (cached) return cached
  const data = await githubGet(`/search/repositories?${params.toString()}`)
  const total = Number(data.total_count) || 0
  const accessibleTotal = Math.min(total, 1000)
  const rawItems = Array.isArray(data.items) ? data.items : []
  const items = rawItems.map(mapRepo).filter((item) => !item.archived)
  const value = {
    ok: true,
    query: q,
    page: current,
    pageSize: SEARCH_PAGE_SIZE,
    total,
    accessibleTotal,
    capped: total > 1000,
    hasMore: current * SEARCH_PAGE_SIZE < accessibleTotal && rawItems.length > 0,
    incomplete: data.incomplete_results === true,
    items,
  }
  cacheSet(cacheKey, value)
  return value
}

function sendJson(res, status, payload) {
  if (res.headersSent) return
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(body)
}

function errorPayload(error) {
  if (error instanceof GitHubError) return { status: error.status >= 400 && error.status < 600 ? error.status : 502, body: { ok: false, error: error.message, code: error.code } }
  return { status: 500, body: { ok: false, error: 'Jithub 服务出现异常：' + String((error && error.message) || error).slice(0, 160), code: 'internal' } }
}

function guard(method) {
  if (method !== 'GET') return { status: 405, body: { ok: false, error: '只支持读取（GET）请求', code: 'method_not_allowed' } }
  return null
}

/**
 * Register the read-only routes and return a teardown function.
 * Exported separately so the contract can be unit-tested without a live Host.
 */
export function createJithubRoutes(github = { liveRepoDetails, liveSearch }) {
  return [
    {
      path: '/jithub/api/catalog',
      handler(req, res) {
        const blocked = guard(req.method)
        if (blocked) return sendJson(res, blocked.status, blocked.body)
        sendJson(res, 200, CATALOG_TEXT)
      },
    },
    {
      path: '/jithub/api/repo',
      async handler(req, res) {
        const blocked = guard(req.method)
        if (blocked) return sendJson(res, blocked.status, blocked.body)
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const repo = normalizeRepo(url.searchParams.get('repo'))
          if (!repo) return sendJson(res, 400, { ok: false, error: '仓库地址格式应为 owner/name', code: 'bad_repo' })
          sendJson(res, 200, await github.liveRepoDetails(repo))
        } catch (error) {
          const mapped = errorPayload(error)
          sendJson(res, mapped.status, mapped.body)
        }
      },
    },
    {
      path: '/jithub/api/search',
      async handler(req, res) {
        const blocked = guard(req.method)
        if (blocked) return sendJson(res, blocked.status, blocked.body)
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const q = normalizeSearchQuery(url.searchParams.get('q'))
          if (!q) return sendJson(res, 400, { ok: false, error: '请输入要搜索的项目、用途或技术关键词', code: 'empty_query' })
          sendJson(res, 200, await github.liveSearch(q, url.searchParams.get('page') || 1))
        } catch (error) {
          const mapped = errorPayload(error)
          sendJson(res, mapped.status, mapped.body)
        }
      },
    },
  ]
}

export function apply(ctx) {
  const disposers = []
  const teardown = () => {
    for (const dispose of disposers.splice(0).reverse()) {
      try { if (typeof dispose === 'function') dispose() } catch {}
    }
  }
  try {
    for (const route of createJithubRoutes()) {
      const dispose = ctx.webServer.register({ kind: 'exact', ...route })
      disposers.push(dispose)
    }
  } catch (error) {
    teardown()
    throw error
  }
  try { ctx.effect(() => teardown) } catch { ctx.on('dispose', teardown) }
}

export const __test = { CATALOG: JSON.parse(CATALOG_TEXT), createJithubRoutes, normalizeRepo, normalizeSearchQuery, mapRepo, mapRelease }
