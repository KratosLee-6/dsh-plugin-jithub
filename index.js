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
import {
  NEED_MAX,
  PICK_SYSTEM_PROMPT,
  buildPickMessages,
  createBriefParser,
  describePickFailure,
  normalizeNeed,
  rankApps,
} from './lib/brief.js'

export const name = 'jithub'
export const inject = ['webServer']

const HERE = dirname(fileURLToPath(import.meta.url))
const CATALOG_TEXT = readFileSync(join(HERE, 'data', 'apps.json'), 'utf8')
const CATALOG = JSON.parse(CATALOG_TEXT)
const REPO_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+$/
const CACHE_TTL_MS = 5 * 60 * 1000
const SEARCH_PAGE_SIZE = 24
// GitHub repository search only exposes the first 1000 results.
const SEARCH_PAGE_LIMIT = Math.ceil(1000 / SEARCH_PAGE_SIZE)
const PICK_CANDIDATES = 26
const PICK_MAX_TOKENS = 1600
const PICK_WINDOW_MS = 60 * 1000
const PICK_MAX_PER_WINDOW = 5
const PICK_MAX_BODY_BYTES = 8192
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

function headerValue(req, name) {
  const headers = (req && req.headers) || {}
  if (typeof headers.get === 'function') return headers.get(name) || ''
  const wanted = name.toLowerCase()
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === wanted) {
      const value = headers[key]
      return Array.isArray(value) ? String(value[0] || '') : String(value || '')
    }
  }
  return ''
}

function sameOriginRequest(req) {
  const origin = headerValue(req, 'origin')
  if (!origin) return true
  if (headerValue(req, 'sec-fetch-site').toLowerCase() === 'cross-site') return false
  try {
    const originHost = new URL(origin).host
    return [headerValue(req, 'host'), headerValue(req, 'x-forwarded-host')].filter(Boolean).includes(originHost)
  } catch {
    return false
  }
}

class PickRequestError extends Error {
  constructor(message, status, code) {
    super(message)
    this.name = 'PickRequestError'
    this.status = status
    this.code = code
  }
}

async function readJsonBody(req, maxBytes = PICK_MAX_BODY_BYTES) {
  const chunks = []
  let size = 0
  const add = (chunk) => {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buf.length
    if (size > maxBytes) throw new PickRequestError('请求内容过大', 413, 'too_large')
    chunks.push(buf)
  }
  if (req.body !== undefined) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body) && !(req.body instanceof Uint8Array)) {
      throw new PickRequestError('请求体必须是 JSON', 400, 'bad_body')
    }
    add(req.body || '')
  } else if (typeof req[Symbol.asyncIterator] === 'function') {
    for await (const chunk of req) add(chunk)
  } else {
    throw new PickRequestError('无法读取请求内容', 400, 'bad_body')
  }
  if (size === 0) throw new PickRequestError('请求内容为空', 400, 'bad_body')
  let parsed
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new PickRequestError('请求内容不是有效的 JSON', 400, 'bad_json') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new PickRequestError('请求体必须是 JSON 对象', 400, 'bad_body')
  return parsed
}

function pickHttpStatus(code) {
  const c = String(code || '').toUpperCase()
  if (c === 'NO_MODEL' || c === 'NO_ADAPTER' || c === 'MISSING_CREDENTIAL' || c === 'INVALID_CREDENTIAL' || c === 'AUTH') return 503
  return 502
}

function writeStreamEvent(res, event) {
  if (res.writableEnded || res.destroyed) return false
  try { res.write(JSON.stringify(event) + '\n'); return true } catch { return false }
}

/**
 * Open the model stream with the least reasoning effort advertised by the
 * selected model and a small output cap. Prepared calls keep the exact model
 * capability and adapter generation from preparation through dispatch.
 */
async function openPickStream(llm, selection, messages, signal) {
  const base = {
    provider: selection.provider,
    model: selection.model,
    ...(selection.reasoningEffort !== undefined ? { reasoningEffort: selection.reasoningEffort } : {}),
    maxTokens: PICK_MAX_TOKENS,
  }
  if (typeof llm.prepareCall === 'function') {
    const prepared = await llm.prepareCall(base, signal, (controls, model) => {
      const next = { ...controls, maxTokens: PICK_MAX_TOKENS }
      const efforts = model && model.reasoning && Array.isArray(model.reasoning.efforts) ? model.reasoning.efforts : []
      if (efforts.length > 0 && efforts[0] && efforts[0].id !== undefined) next.reasoningEffort = efforts[0].id
      else if (efforts.length === 0) delete next.reasoningEffort
      return next
    })
    return prepared.stream({ ...prepared.config, system: PICK_SYSTEM_PROMPT, messages, signal })
  }
  return llm.stream({ ...base, system: PICK_SYSTEM_PROMPT, messages, signal })
}

/**
 * Register the Jithub routes. The catalog and GitHub gateway are read-only;
 * `POST /jithub/api/pick` is the only route that calls a model, only when the
 * user explicitly presses the generate button. `deps` exists for unit tests
 * and defaults to live DSH services supplied by `apply`.
 */
export function createJithubRoutes(github = { liveRepoDetails, liveSearch }, deps = {}) {
  const getLlm = typeof deps.getLlm === 'function' ? deps.getLlm : () => undefined
  const getSelection = typeof deps.getSelection === 'function' ? deps.getSelection : () => undefined
  const now = typeof deps.now === 'function' ? deps.now : Date.now
  let pickActive = false
  const pickTimes = []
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
    {
      path: '/jithub/api/pick',
      async handler(req, res) {
        if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '只支持 POST（生成）请求', code: 'method_not_allowed' })
        if (!sameOriginRequest(req)) return sendJson(res, 403, { ok: false, error: '只接受来自 DSH 页面的同源请求', code: 'bad_origin' })
        if (!/^application\/json(?:\s*;|$)/i.test(headerValue(req, 'content-type'))) {
          return sendJson(res, 415, { ok: false, error: '请求内容必须是 JSON', code: 'bad_content_type' })
        }
        const length = Number(headerValue(req, 'content-length'))
        if (Number.isFinite(length) && length > PICK_MAX_BODY_BYTES) return sendJson(res, 413, { ok: false, error: '请求内容过大', code: 'too_large' })
        let body
        try { body = await readJsonBody(req) } catch (error) {
          if (error instanceof PickRequestError) return sendJson(res, error.status, { ok: false, error: error.message, code: error.code })
          return sendJson(res, 400, { ok: false, error: '无法读取请求内容', code: 'bad_body' })
        }
        if (typeof body.need !== 'string') return sendJson(res, 400, { ok: false, error: '请用文字说明你想找什么工具', code: 'bad_need' })
        const need = normalizeNeed(body.need)
        if (need.length < 2) return sendJson(res, 400, { ok: false, error: '请用一两句话说说你想找什么工具', code: 'empty_need' })
        if (String(body.need || '').trim().length > NEED_MAX) return sendJson(res, 400, { ok: false, error: `需求请控制在 ${NEED_MAX} 字以内`, code: 'need_too_long' })
        const llm = getLlm()
        let selection
        try { selection = getSelection() } catch { selection = undefined }
        if (!llm || typeof llm.stream !== 'function' || !selection || typeof selection.provider !== 'string' || typeof selection.model !== 'string' || !selection.provider || !selection.model) {
          return sendJson(res, 503, { ok: false, error: 'DSH 的默认模型还没有配置好。请先在「设置 → 模型」中选好默认模型，再回来生成选品单。', code: 'no_model' })
        }
        if (pickActive) return sendJson(res, 429, { ok: false, error: '上一份选品单还在生成中，请稍候，或先停止它再试。', code: 'pick_busy' })
        const t = now()
        while (pickTimes.length > 0 && t - pickTimes[0] > PICK_WINDOW_MS) pickTimes.shift()
        if (pickTimes.length >= PICK_MAX_PER_WINDOW) return sendJson(res, 429, { ok: false, error: '生成得有点频繁，请过一分钟再试。', code: 'pick_rate_limited' })
        const candidates = rankApps(need, CATALOG.apps, PICK_CANDIDATES)
        if (candidates.length === 0) return sendJson(res, 404, { ok: false, error: '应用目录暂时不可用', code: 'no_candidates' })
        const allowedIds = candidates.map((app) => app.id)
        const parser = createBriefParser(allowedIds)
        const abort = new AbortController()
        let clientClosed = false
        const onClose = () => { if (!res.writableEnded) { clientClosed = true; abort.abort() } }
        if (typeof res.on === 'function') res.on('close', onClose)
        pickActive = true
        pickTimes.push(t)
        let headersOpened = false
        try {
          const stream = await openPickStream(llm, selection, buildPickMessages(need, candidates), abort.signal)
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.setHeader('X-Content-Type-Options', 'nosniff')
          if (typeof res.flushHeaders === 'function') res.flushHeaders()
          headersOpened = true
          writeStreamEvent(res, {
            type: 'start', provider: selection.provider, model: selection.model,
            candidates: candidates.slice(0, 4).map((app) => app.id), candidateCount: candidates.length,
          })
          let sawText = false
          let finishKind = 'stop'
          let failure = null
          for await (const chunk of stream) {
            if (clientClosed) break
            if (!chunk || typeof chunk !== 'object') continue
            if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
              sawText = true
              for (const component of parser.push(chunk.text)) writeStreamEvent(res, { type: 'component', component })
            } else if (chunk.type === 'finish') {
              finishKind = (chunk.reason && chunk.reason.kind) || 'stop'
              failure = (chunk.reason && chunk.reason.failure) || null
            }
          }
          if (clientClosed) return
          for (const component of parser.finish()) writeStreamEvent(res, { type: 'component', component })
          if (finishKind === 'error' || finishKind === 'aborted') {
            const mapped = describePickFailure(failure || { code: finishKind.toUpperCase(), message: finishKind === 'aborted' ? 'aborted' : '' })
            writeStreamEvent(res, { type: 'error', code: mapped.code, message: mapped.message })
            return
          }
          const counts = parser.counts
          if (counts.picks === 0) {
            const truncated = finishKind === 'max-tokens'
            writeStreamEvent(res, {
              type: 'error', code: 'bad_format',
              message: truncated
                ? '模型回答达到长度上限，还没有形成可用的选品单。请重试一次。'
                : sawText
                  ? '模型没有按约定的受控组件格式给出可选应用。请重试，或在 DSH 设置中换一个默认模型。'
                  : '模型没有返回可读内容。请检查 DSH 的默认模型设置后再试。',
            })
            return
          }
          writeStreamEvent(res, { type: 'done', truncated: finishKind === 'max-tokens', picks: counts.picks, notes: counts.notes })
        } catch (error) {
          if (clientClosed) return
          const mapped = describePickFailure(error)
          if (!headersOpened) {
            // Model preparation can fail before `start`; send the same local candidates so
            // the board can still offer a useful fallback without another model call.
            sendJson(res, pickHttpStatus(mapped.code), {
              ok: false, error: mapped.message, code: mapped.code,
              candidates: candidates.slice(0, 4).map((app) => app.id),
            })
          }
          else writeStreamEvent(res, { type: 'error', ...mapped })
        } finally {
          pickActive = false
          if (typeof res.off === 'function') res.off('close', onClose)
          if (!res.writableEnded) { try { res.end() } catch {} }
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
    const service = (key) => { try { return typeof ctx.get === 'function' ? ctx.get(key) : undefined } catch { return undefined } }
    for (const route of createJithubRoutes(undefined, {
      getLlm: () => service('llm'),
      getSelection: () => { const model = service('agentDefaultModel'); return model && typeof model.currentSelection === 'function' ? model.currentSelection() : undefined },
    })) {
      const dispose = ctx.webServer.register({ kind: 'exact', ...route })
      disposers.push(dispose)
    }
  } catch (error) {
    teardown()
    throw error
  }
  try { ctx.effect(() => teardown) } catch { ctx.on('dispose', teardown) }
}

export const __test = { CATALOG, createJithubRoutes, normalizeRepo, normalizeSearchQuery, mapRepo, mapRelease }
