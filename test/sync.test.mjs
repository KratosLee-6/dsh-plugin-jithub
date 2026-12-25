import assert from 'node:assert/strict'
import test from 'node:test'
import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { buildCatalog, mapDownloads, parseArgs } from '../scripts/sync-upstream.mjs'

const run = promisify(execFile)
const script = fileURLToPath(new URL('../scripts/sync-upstream.mjs', import.meta.url))

function app(fullName, overrides = {}) {
  const title = fullName.split('/')[1]
  return {
    fullName, owner: fullName.split('/')[0], name: title, title,
    summary: '用来做示例的中文工具', localCategory: 'productivity',
    description: 'demo', stars: 100, forks: 10, license: 'MIT', language: 'TypeScript',
    version: 'v1.0.0', pushedAt: '2026-12-20T00:00:00Z', homepage: '',
    url: `https://github.com/${fullName}`, avatar: 'https://avatars.githubusercontent.com/u/1?v=4',
    topics: ['demo'],
    downloads: { windows: { url: `https://github.com/${fullName}/releases/download/v1.0.0/${title}.exe`, name: `${title}.exe`, size: 1000, digest: 'sha256:aa', file: true } },
    ...overrides,
  }
}

function noDownloads() {
  const { downloads, ...rest } = app('unused/unused')
  return rest
}

function sources(overrides = {}) {
  return {
    catalog: { generatedAt: '2026-12-17T00:00:00Z', apps: [] },
    windows: { generatedAt: '2026-12-18T00:00:00Z', apps: [] },
    practical: [],
    github: [],
    summaries: {},
    ...overrides,
  }
}

test('merge keeps Windows-ready sources, access-only GitHub picks, and drops duplicates', () => {
  const base = app('base/win', { stars: 500 })
  const catalogOnly = app('base/mac', { stars: 400, downloads: { macos: { url: 'https://github.com/base/mac/releases/download/v1/mac.dmg', name: 'mac.dmg', size: 10, digest: null, file: true } } })
  const practical = app('prac/win', { stars: 300, localCategory: 'media' })
  const practicalMac = app('prac/mac', { stars: 200, downloads: { macos: { url: 'https://github.com/prac/mac/releases/download/v1/mac.dmg', name: 'mac.dmg', size: 10, digest: null, file: true } } })
  const access = { ...noDownloads(), fullName: 'gh/access', owner: 'gh', name: 'access', title: 'Access', summary: '可以直接在 GitHub 查看的工具', localCategory: 'developer', stars: 800, github: true, access: '命令行工具', url: 'https://github.com/gh/access' }
  const ghDownload = app('gh/download', { stars: 700, github: true })
  const duplicate = app('base/win', { stars: 500, github: true })
  const webCatalog = { ...noDownloads(), fullName: 'base/web', owner: 'base', name: 'web', title: 'Web', summary: '只能通过 GitHub 访问的自托管服务', localCategory: 'servers', stars: 350, downloads: { web: { url: 'https://github.com/base/web', name: 'web', size: 1 } } }
  const webFromGithub = { ...noDownloads(), fullName: 'base/web', owner: 'base', name: 'web', title: 'Web', summary: '只能通过 GitHub 访问的自托管服务', localCategory: 'servers', stars: 350, github: true, access: '自托管服务', url: 'https://github.com/base/web' }
  const result = buildCatalog({
    sources: sources({
      catalog: { generatedAt: '2026-12-17T00:00:00Z', apps: [base, catalogOnly, webCatalog] },
      practical: [practical, practicalMac],
      github: [access, ghDownload, duplicate, webFromGithub],
    }),
    upstream: { ref: 'v-test', commit: 'abc123' },
    now: '2026-12-26T00:00:00.000Z',
  })
  assert.deepEqual(result.apps.map((a) => a.id), ['gh/access', 'gh/download', 'base/win', 'base/web', 'prac/win'])
  assert.deepEqual(result.meta.sourceCounts, { catalog: 1, 'windows-curated': 0, practical: 1, github: 3, accessOnly: 2 })
  assert.equal(result.meta.total, 5)
  assert.equal(result.duplicates, 1)
  assert.equal(result.apps.find((a) => a.id === 'gh/access').access, '命令行工具')
  assert.equal(result.apps.find((a) => a.id === 'base/web').access, '自托管服务')
  assert.equal(result.apps.find((a) => a.id === 'base/win').access, undefined)
})

test('existing curated Chinese title, summary and categories win while volatile fields refresh', () => {
  const existing = { apps: [{ ...app('base/win'), title: '手写标题', summary: '手写的中文简介', categories: ['other'], stars: 1, version: 'old' }] }
  const fresh = app('base/win', { title: 'Upstream Name', summary: '上游的新简介', stars: 999, version: 'v2.0.0', localCategory: 'media', icon: 'https://example.invalid/icon.png', screenshots: ['https://example.invalid/1.png'] })
  const result = buildCatalog({ existing, sources: sources({ catalog: { generatedAt: 'now', apps: [fresh] } }) })
  const merged = result.apps[0]
  assert.equal(merged.title, '手写标题')
  assert.equal(merged.summary, '手写的中文简介')
  assert.deepEqual(merged.categories, ['other'])
  assert.equal(merged.stars, 999)
  assert.equal(merged.version, 'v2.0.0')
  assert.equal(merged.origin, 'catalog')
  assert.equal(merged.icon, 'https://example.invalid/icon.png')
  assert.deepEqual(merged.screenshots, ['https://example.invalid/1.png'])
})

test('candidates without Chinese metadata or a known category are skipped, overrides can rescue them', () => {
  const english = app('new/english', { summary: 'English only summary', localCategory: 'productivity' })
  const uncategorised = app('new/unknown', { localCategory: 'mystery' })
  const kept = app('new/kept')
  const first = buildCatalog({ sources: sources({ practical: [english, uncategorised, kept] }) })
  assert.deepEqual(first.apps.map((a) => a.id), ['new/kept'])
  assert.deepEqual(first.skipped.map((item) => item.reason).sort(), ['missing known category', 'summary is not Chinese'])

  const rescued = buildCatalog({
    sources: sources({ practical: [english, uncategorised, kept] }),
    overrides: {
      'new/english': { title: '英文工具', summary: '手动补写的中文简介', categories: ['productivity'] },
      'new/unknown': { title: '未知分组工具', summary: '手动补写的中文简介', categories: ['system'] },
    },
  })
  assert.deepEqual(rescued.apps.map((a) => a.id).sort(), ['new/english', 'new/kept', 'new/unknown'])
  assert.deepEqual(rescued.apps.find((a) => a.id === 'new/english').categories, ['productivity'])
  assert.equal(rescued.skipped.length, 0)
})

test('summaries.json is a fallback for new catalog entries and download mapping drops unsupported platforms', () => {
  const raw = app('cat/entry', { title: 'Entry', summary: undefined })
  const result = buildCatalog({
    existing: { apps: [{ ...app('old/only'), origin: 'catalog', categories: ['productivity'] }] },
    sources: sources({ catalog: { generatedAt: 'now', apps: [raw] }, summaries: { 'cat/entry': '来自摘要文件的中文简介' } }),
  })
  assert.deepEqual(result.apps[0].categories, ['productivity'])
  assert.equal(result.apps[0].summary, '来自摘要文件的中文简介')
  const mapped = mapDownloads({
    windows: { url: 'https://github.com/a/b/x.exe', name: 'x.exe', size: 3, digest: 'sha256:aa', file: true },
    macos: { url: 'https://github.com/a/b/x.dmg', name: 'x.dmg', size: 2 },
    macosIntel: { url: 'https://github.com/a/b/x-intel.dmg', name: 'x-intel.dmg', size: 2 },
    web: { url: 'https://example.com/web', name: 'web', size: 1 },
    linux: null,
  })
  assert.deepEqual(Object.keys(mapped), ['windows', 'macos'])
  assert.deepEqual(mapped.windows, { url: 'https://github.com/a/b/x.exe', name: 'x.exe', size: 3, digest: 'sha256:aa' })
  assert.equal(mapped.macos.digest, null)
})

test('parseArgs reads sync options and rejects unknown or incomplete arguments', () => {
  const args = parseArgs(['--source', 'mirror', '--ref', 'v0.6.0', '--commit', 'abc', '--out', 'x.json', '--dry-run', '--force'])
  assert.equal(args.source, 'mirror')
  assert.equal(args.ref, 'v0.6.0')
  assert.equal(args.commit, 'abc')
  assert.equal(args.out, 'x.json')
  assert.equal(args.dryRun, true)
  assert.equal(args.force, true)
  assert.throws(() => parseArgs(['--nope']), /unknown argument/)
  assert.throws(() => parseArgs(['--ref', '--force']), /missing value/)
})

test('CLI syncs from a mirror, stays idempotent on the second run, and supports dry runs', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'jithub-sync-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const mirror = path.join(dir, 'mirror')
  await mkdir(path.join(mirror, 'data'), { recursive: true })
  const out = path.join(dir, 'apps.json')
  const fixture = app('mirror/app', { stars: 10 })
  await writeFile(path.join(mirror, 'data', 'catalog.json'), JSON.stringify({ generatedAt: '2026-12-17T00:00:00Z', apps: [fixture] }))
  await writeFile(path.join(mirror, 'data', 'windows.json'), JSON.stringify({ generatedAt: '2026-12-18T00:00:00Z', apps: [] }))
  await writeFile(path.join(mirror, 'data', 'practical.json'), '[]')
  await writeFile(path.join(mirror, 'data', 'github.json'), '[]')
  const common = ['--source', mirror, '--ref', 'v-test', '--commit', 'abc123', '--out', out, '--overrides', path.join(dir, 'missing-overrides.json')]
  const dry = await run(process.execPath, [script, ...common, '--dry-run'])
  assert.match(dry.stdout, /Dry run: would write/)
  await assert.rejects(() => readFile(out, 'utf8'))
  const first = await run(process.execPath, [script, ...common])
  assert.match(first.stdout, /Apps: 1 /)
  const saved = JSON.parse(await readFile(out, 'utf8'))
  assert.equal(saved.meta.total, 1)
  assert.equal(saved.meta.upstream.ref, 'v-test')
  assert.equal(saved.meta.upstream.commit, 'abc123')
  assert.equal(saved.apps[0].id, 'mirror/app')
  const second = await run(process.execPath, [script, ...common])
  assert.match(second.stdout, /already up to date/)
})
