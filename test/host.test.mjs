import assert from 'node:assert/strict'
import test from 'node:test'
import {
  __test,
  GitHubError,
  createJithubRoutes,
  liveSearch,
  mapRelease,
  mapRepo,
  normalizeRepo,
  normalizeSearchQuery,
} from '../index.js'
import { apply } from '../index.js'

const { CATALOG } = __test

test('bundled catalog is complete, unique, localized and points only at official GitHub downloads', () => {
  assert.equal(CATALOG.schemaVersion, 1)
  assert.ok(CATALOG.apps.length >= 764, `catalog shrank to ${CATALOG.apps.length}; upstream sync should only add apps`)
  assert.equal(CATALOG.meta.total, CATALOG.apps.length)
  assert.equal(CATALOG.meta.sourceCounts.accessOnly, CATALOG.apps.filter((a) => !a.downloads.windows).length)
  assert.equal(new Set(CATALOG.apps.map((a) => a.id)).size, CATALOG.apps.length)
  for (const app of CATALOG.apps) {
    assert.match(app.fullName, /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/)
    assert.equal(app.id, app.fullName.toLowerCase())
    assert.ok(app.title && app.title.length <= 80)
    assert.match(app.summary, /[\u4e00-\u9fff]/)
    assert.ok(app.categories.length >= 1)
    assert.ok(app.stars >= 0)
    assert.ok(app.url.startsWith('https://github.com/'))
    // Windows-ready apps either carry an official Windows package or a GitHub
    // "access" note for browse-only projects (e.g. libraries and web services).
    assert.ok(app.downloads.windows || app.access, `missing Windows download or access note for ${app.fullName}`)
    for (const download of Object.values(app.downloads)) {
      assert.match(download.url, /^https:\/\/github\.com\//)
      assert.ok(download.name.length > 0 && download.size > 0)
    }
  }
  const priorities = ['developer', 'ai', 'productivity', 'system', 'network', 'media']
  for (const category of priorities) assert.ok(CATALOG.apps.filter((a) => a.categories.includes(category)).length >= 10, category)
  assert.ok(CATALOG.apps.some((a) => a.fullName === 'rustdesk/rustdesk'))
  assert.ok(CATALOG.apps.some((a) => a.fullName === 'localsend/localsend'))
  assert.ok(CATALOG.apps.some((a) => a.origin === 'practical'))
  assert.ok(CATALOG.apps.some((a) => a.origin === 'github' && a.access && !a.downloads.windows))
})

test('normalizeRepo accepts canonical forms and rejects unsafe or malformed values', () => {
  assert.equal(normalizeRepo('KratosLee-6/doc-workbench'), 'KratosLee-6/doc-workbench')
  assert.equal(normalizeRepo('https://github.com/rustdesk/rustdesk.git'), 'rustdesk/rustdesk')
  assert.equal(normalizeRepo('rustdesk/rustdesk/'), 'rustdesk/rustdesk')
  for (const bad of ['', 'rustdesk', 'a/b/c', '../a/b', 'a/b?x=1', 'a/b;rm -rf /', 'a//b', '--help/x']) {
    assert.equal(normalizeRepo(bad), null, bad)
  }
})

test('normalizeSearchQuery trims, collapses whitespace and bounds input', () => {
  assert.equal(normalizeSearchQuery('  markdown\t editor  '), 'markdown editor')
  assert.equal(normalizeSearchQuery('a\u0000b\nc'), 'a b c')
  assert.equal(normalizeSearchQuery('x'.repeat(300)).length, 160)
  assert.equal(normalizeSearchQuery('   '), '')
})

test('search rejects private-only qualifiers before touching GitHub', async () => {
  await assert.rejects(() => liveSearch('is:private secrets'), (error) => error instanceof GitHubError && error.code === 'public_only' && error.status === 400)
  await assert.rejects(() => liveSearch('is:INTERNAL tokens'), (error) => error instanceof GitHubError && error.code === 'public_only')
  await assert.rejects(() => liveSearch('   '), (error) => error instanceof GitHubError && error.code === 'empty_query')
})

test('mapRepo and mapRelease keep a safe, bounded shape', () => {
  const repo = mapRepo({
    full_name: 'rustdesk/rustdesk', name: 'rustdesk', owner: { login: 'rustdesk', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' },
    description: 'Remote desktop', stargazers_count: 100, forks_count: 12, open_issues_count: 5, language: 'Rust',
    license: { spdx_id: 'AGPL-3.0', name: 'GNU AGPL v3' }, pushed_at: '2026-12-18T00:00:00Z',
    homepage: 'http://insecure.example', html_url: 'https://github.com/rustdesk/rustdesk', topics: ['remote-desktop', 42],
    default_branch: 'master',
  })
  assert.equal(repo.id, 'rustdesk/rustdesk')
  assert.equal(repo.stars, 100)
  assert.equal(repo.license, 'AGPL-3.0')
  assert.equal(repo.homepage, '')
  assert.equal(repo.url, 'https://github.com/rustdesk/rustdesk')
  assert.deepEqual(repo.topics, ['remote-desktop'])
  assert.throws(() => mapRepo({ full_name: 'bad' }), GitHubError)

  const release = mapRelease({
    tag_name: 'v1.0.0', name: 'One', html_url: 'https://github.com/a/b/releases/tag/v1.0.0', body: 'x'.repeat(9000),
    assets: [
      { name: 'good.exe', size: 10, download_count: 3, browser_download_url: 'https://github.com/a/b/releases/download/v1/good.exe', digest: 'sha256:abc' },
      { name: 'bad.exe', browser_download_url: 'javascript:alert(1)' },
      { name: 'evil', browser_download_url: 'http://github.com/a/b/x.exe' },
    ],
  })
  assert.equal(release.tag, 'v1.0.0')
  assert.equal(release.body.length, 6000)
  assert.equal(release.assets.length, 1)
  assert.equal(release.assets[0].digest, 'sha256:abc')
  assert.equal(mapRelease(null), null)
})

function harness() {
  const routes = new Map()
  let disposed = 0
  const ctx = {
    webServer: { register(route) { routes.set(route.path, route); return () => { disposed++; routes.delete(route.path) } } },
    effect(fn) { this.cleanup = fn() },
  }
  return { ctx, routes, disposed: () => disposed, get cleanup() { return ctx.cleanup } }
}

function invoke(route, url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const headers = {}
    const res = {
      headersSent: false, statusCode: 0, body: '',
      setHeader(key, value) { headers[key.toLowerCase()] = value },
      end(body) { this.headersSent = true; this.body = String(body || ''); resolve({ status: this.statusCode, headers, body: this.body }) },
    }
    try { Promise.resolve(route.handler({ method, url }, res)).catch(reject) } catch (error) { reject(error) }
  })
}

test('HTTP routes serve the catalog and enforce read-only, bounded live calls', async () => {
  const calls = []
  const routes = createJithubRoutes({
    async liveRepoDetails(repo) { calls.push(['repo', repo]); if (repo === 'missing/repo') throw new GitHubError('not found', 404, 'not_found'); return { ok: true, repo: { fullName: repo }, release: null } },
    async liveSearch(q, page) { calls.push(['search', q, page]); if (q === 'boom') throw new GitHubError('rate limited', 429, 'rate_limited'); return { ok: true, query: q, items: [], total: 0 } },
  })
  const byPath = Object.fromEntries(routes.map((r) => [r.path, r]))

  const catalog = await invoke(byPath['/jithub/api/catalog'], '/jithub/api/catalog')
  assert.equal(catalog.status, 200)
  assert.match(catalog.headers['content-type'], /application\/json/)
  assert.equal(catalog.headers['cache-control'], 'no-store')
  assert.equal(JSON.parse(catalog.body).apps.length, CATALOG.apps.length)
  assert.equal((await invoke(byPath['/jithub/api/catalog'], '/jithub/api/catalog', 'POST')).status, 405)

  const repo = await invoke(byPath['/jithub/api/repo'], '/jithub/api/repo?repo=rustdesk%2Frustdesk')
  assert.equal(repo.status, 200)
  assert.equal(JSON.parse(repo.body).repo.fullName, 'rustdesk/rustdesk')
  assert.equal((await invoke(byPath['/jithub/api/repo'], '/jithub/api/repo?repo=bad')).status, 400)
  assert.equal((await invoke(byPath['/jithub/api/repo'], '/jithub/api/repo?repo=missing%2Frepo')).status, 404)

  const search = await invoke(byPath['/jithub/api/search'], '/jithub/api/search?q=markdown%20editor&page=2')
  assert.equal(search.status, 200)
  assert.deepEqual(calls.at(-1), ['search', 'markdown editor', '2'])
  assert.equal((await invoke(byPath['/jithub/api/search'], '/jithub/api/search?q=%20')).status, 400)
  assert.equal((await invoke(byPath['/jithub/api/search'], '/jithub/api/search?q=boom')).status, 429)
})

test('apply registers four routes and its effect cleans them up', async () => {
  const h = harness()
  apply(h.ctx)
  assert.equal(h.routes.size, 4)
  assert.deepEqual([...h.routes.keys()].sort(), ['/jithub/api/catalog', '/jithub/api/pick', '/jithub/api/repo', '/jithub/api/search'])
  assert.equal(typeof h.cleanup, 'function')
  h.cleanup()
  assert.equal(h.routes.size, 0)
  assert.equal(h.disposed(), 4)
})
