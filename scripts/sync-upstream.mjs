#!/usr/bin/env node
/**
 * Rebuild `data/apps.json` from upstream Jithub data.
 *
 * Upstream (Jensen-AI-dot/Jithub, MIT) publishes several datasets. This plugin
 * bundles the Windows-ready part of them:
 *   - data/catalog.json        Windows-downloadable catalog entries (253)
 *   - data/windows.json        curated Windows app list from GetFoss/Scoop (151)
 *   - data/practical.json      practical-software picks, Windows ones only (260)
 *   - data/github.json         GitHub project picks: Windows downloads or
 *                              browse-only `access` projects (93)
 *   - src/summaries.json       short Chinese descriptions, used as a fallback
 *
 * Existing records keep their curated `title`, `summary` and `categories`
 * (those include 47 hand-written Chinese summaries that upstream does not
 * publish); every other field is refreshed from upstream.
 *
 * Usage:
 *   node scripts/sync-upstream.mjs                         # fetch upstream main
 *   node scripts/sync-upstream.mjs --ref v0.6.0 --commit <sha>
 *   node scripts/sync-upstream.mjs --source <mirror-dir>    # offline mirror
 *   node scripts/sync-upstream.mjs --dry-run               # preview only
 *
 * A mirror directory has the same layout as the upstream repository, e.g.
 * data/catalog.json, data/windows.json, data/practical.json, data/github.json
 * and optionally src/summaries.json.
 */
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const CATEGORY_IDS = [
  'ai', 'developer', 'media', 'productivity', 'privacy', 'system',
  'servers', 'network', 'communication', 'graphics', 'reading', 'games', 'other',
]

const CATEGORY_SET = new Set(CATEGORY_IDS)
const PLATFORMS = new Set(['windows', 'macos', 'linux', 'android', 'ios'])
const CJK = /[\u4e00-\u9fff]/
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_REPO = 'Jensen-AI-dot/Jithub'
const REQUIRED_FILES = [
  'data/catalog.json',
  'data/windows.json',
  'data/practical.json',
  'data/github.json',
]
const OPTIONAL_FILES = ['src/summaries.json']

const HELP = `Sync the bundled Jithub catalog from upstream Jithub data.

Options:
  --source <dir>     Read upstream files from a local mirror instead of the network
  --repo <owner/repo> Upstream repository (default: ${DEFAULT_REPO})
  --ref <ref>        Upstream branch, tag or commit (default: main)
  --commit <sha>     Upstream commit recorded in meta.upstream (optional)
  --out <file>       Output file (default: data/apps.json in this repository)
  --overrides <file> Optional JSON overrides (default: data/overrides.json if present)
  --dry-run          Build and report, but do not write the output file
  --force            Write even when the app list is unchanged (refreshes metadata)
  --help             Show this help
`

function asText(value) {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function count(value) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
}

function uniqueCategories(values) {
  const out = []
  for (const value of Array.isArray(values) ? values : []) {
    if (CATEGORY_SET.has(value) && !out.includes(value)) out.push(value)
  }
  return out
}

/** Keep only the download fields the plugin's client understands. */
export function mapDownloads(raw) {
  const out = {}
  for (const [platform, download] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if (!PLATFORMS.has(platform) || !download || typeof download !== 'object') continue
    const url = asText(download.url)
    if (!url) continue
    out[platform] = {
      url,
      name: asText(download.name) || '下载文件',
      size: count(download.size),
      digest: asText(download.digest) || null,
    }
  }
  return out
}

function validateApp(app) {
  const fail = (message) => { throw new Error(`${app.fullName || app.id}: ${message}`) }
  if (!REPO.test(app.fullName)) fail('invalid fullName')
  if (app.id !== app.fullName.toLowerCase()) fail('id must equal the lowercased fullName')
  if (!app.title || app.title.length > 80) fail('title must be 1-80 characters')
  if (!app.summary || !CJK.test(app.summary)) fail('summary must contain Chinese text')
  if (!app.categories.length) fail('at least one known category is required')
  if (!Number.isFinite(app.stars) || app.stars < 0) fail('stars must be a non-negative number')
  if (!app.url.startsWith('https://github.com/')) fail('url must be a GitHub URL')
  if (!app.downloads.windows && !app.access) fail('needs a Windows download or an access note')
  for (const [platform, download] of Object.entries(app.downloads)) {
    if (!download.url.startsWith('https://github.com/')) fail(`${platform} download must use github.com`)
    if (!download.name || !(download.size > 0)) fail(`${platform} download needs a name and size`)
  }
}

/**
 * Build a plugin catalog from upstream datasets plus the previously bundled
 * catalog (used to preserve hand-curated Chinese titles, summaries and groups).
 */
export function buildCatalog({ existing = null, sources, upstream = {}, overrides = {}, now = new Date().toISOString() }) {
  const prior = new Map((Array.isArray(existing?.apps) ? existing.apps : []).map((app) => [app.id || asText(app.fullName).toLowerCase(), app]))
  const summaries = sources?.summaries && typeof sources.summaries === 'object' ? sources.summaries : {}
  const candidates = [
    ['catalog', sources?.catalog?.apps],
    ['windows-curated', sources?.windows?.apps],
    ['practical', sources?.practical],
    ['github', sources?.github],
  ]
  const apps = []
  const skipped = []
  const seen = new Set()
  let duplicates = 0
  const counts = { catalog: 0, 'windows-curated': 0, practical: 0, github: 0 }

  for (const [origin, list] of candidates) {
    if (!Array.isArray(list)) continue
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue
      const fullName = asText(raw.fullName)
      const id = fullName.toLowerCase()
      if (!REPO.test(fullName)) { skipped.push({ id: id || '(missing)', reason: 'invalid fullName' }); continue }
      if (seen.has(id)) { duplicates++; continue }
      const hasWindowsDownload = !!(raw.downloads && raw.downloads.windows && asText(raw.downloads.windows.url))
      const isAccessProject = raw.github === true && !!asText(raw.access)
      // Match upstream's Windows view: catalog/practical/windows need a
      // Windows package, github picks may also be browse-only.
      if (origin !== 'github' && !hasWindowsDownload) continue
      if (origin === 'github' && !hasWindowsDownload && !isAccessProject) continue

      const prev = prior.get(id) || {}
      const override = (overrides && (overrides[id] || overrides[fullName])) || {}
      const title = (asText(override.title) || asText(prev.title) || asText(raw.title) || asText(raw.name)).slice(0, 80)
      const summary = asText(override.summary) || asText(prev.summary) || asText(raw.summary) || asText(summaries[id]) || asText(summaries[fullName])
      let categories = uniqueCategories(override.categories)
      if (!categories.length) categories = uniqueCategories(prev.categories)
      if (!categories.length) categories = uniqueCategories(raw.localCategory ? [raw.localCategory] : raw.categories)
      if (!title) { skipped.push({ id, reason: 'missing title' }); continue }
      if (!summary) { skipped.push({ id, reason: 'missing Chinese summary' }); continue }
      if (!CJK.test(summary)) { skipped.push({ id, reason: 'summary is not Chinese' }); continue }
      if (!categories.length) { skipped.push({ id, reason: 'missing known category' }); continue }

      const downloads = mapDownloads(raw.downloads)
      const app = {
        id,
        fullName,
        owner: asText(raw.owner) || fullName.split('/')[0],
        name: asText(raw.name) || fullName.split('/')[1],
        title,
        summary,
        description: asText(raw.description) || asText(prev.description) || asText(raw.summary) || '',
        categories,
        stars: count(raw.stars ?? prev.stars),
        forks: count(raw.forks ?? prev.forks),
        license: asText(raw.license) || asText(prev.license) || '',
        language: asText(raw.language) || asText(prev.language) || '',
        version: asText(raw.version) || asText(prev.version) || '',
        pushedAt: asText(raw.pushedAt) || asText(prev.pushedAt) || '',
        homepage: typeof raw.homepage === 'string' && raw.homepage.trim() ? raw.homepage.trim() : asText(prev.homepage) || '',
        url: asText(raw.url) || asText(prev.url) || `https://github.com/${fullName}`,
        avatar: asText(raw.avatar) || asText(prev.avatar) || '',
        icon: asText(raw.icon) || asText(prev.icon) || '',
        screenshots: Array.isArray(raw.screenshots)
          ? raw.screenshots.filter((item) => typeof item === 'string' && item)
          : Array.isArray(prev.screenshots) ? prev.screenshots : [],
        downloads,
        topics: Array.isArray(raw.topics)
          ? raw.topics.filter((item) => typeof item === 'string' && item).slice(0, 30)
          : Array.isArray(prev.topics) ? prev.topics : [],
        origin,
      }
      if (isAccessProject && !hasWindowsDownload) app.access = asText(raw.access)
      validateApp(app)
      seen.add(id)
      apps.push(app)
      counts[origin]++
    }
  }

  apps.sort((a, b) => b.stars - a.stars || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const accessOnly = apps.filter((app) => !app.downloads.windows).length
  const meta = {
    title: 'Jithub',
    platform: 'windows',
    snapshotAt: now,
    upstream: {
      repository: asText(upstream.repository) || DEFAULT_REPO,
      ref: asText(upstream.ref) || '',
      commit: asText(upstream.commit) || '',
    },
    catalogSnapshotAt: asText(sources?.catalog?.generatedAt) || asText(existing?.meta?.catalogSnapshotAt) || '',
    curatedSnapshotAt: asText(sources?.windows?.generatedAt) || asText(existing?.meta?.curatedSnapshotAt) || '',
    sourceCounts: { ...counts, accessOnly },
    total: apps.length,
    source: 'Adapted from Jithub (Jensen-AI-dot/Jithub, MIT). Catalog data originated from GetFoss and Scoop; practical-software lists and GitHub project picks come from later upstream data releases.',
  }
  return { schemaVersion: 1, meta, apps, skipped: dedupeSkipped(skipped), duplicates }
}

function dedupeSkipped(skipped) {
  const seen = new Set()
  return skipped.filter((item) => {
    const key = `${item.id}:${item.reason}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function parseArgs(argv = []) {
  const args = { source: '', repo: DEFAULT_REPO, ref: 'main', commit: '', out: path.join(ROOT, 'data', 'apps.json'), overrides: '', dryRun: false, force: false, help: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') { args.help = true; continue }
    if (arg === '--dry-run') { args.dryRun = true; continue }
    if (arg === '--force') { args.force = true; continue }
    const key = { '--source': 'source', '--repo': 'repo', '--ref': 'ref', '--commit': 'commit', '--out': 'out', '--overrides': 'overrides' }[arg]
    if (key) {
      const value = argv[++i]
      if (value === undefined || value.startsWith('--')) throw new Error(`missing value for ${arg}`)
      args[key] = value
      continue
    }
    throw new Error(`unknown argument: ${arg}`)
  }
  return args
}

async function readJson(file) {
  let text
  try { text = await readFile(file, 'utf8') } catch (error) {
    if (error && error.code === 'ENOENT') return { missing: true, value: null }
    throw new Error(`cannot read ${file}: ${error.message}`)
  }
  try { return { missing: false, value: JSON.parse(text), text } } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`)
  }
}

async function loadMirror(dir) {
  const out = {}
  for (const rel of REQUIRED_FILES) {
    const { value } = await readJson(path.join(dir, rel))
    if (value === null) throw new Error(`mirror is missing ${rel}`)
    out[rel] = value
  }
  for (const rel of OPTIONAL_FILES) {
    const { value } = await readJson(path.join(dir, rel))
    if (value !== null) out[rel] = value
  }
  return {
    catalog: out['data/catalog.json'],
    windows: out['data/windows.json'],
    practical: out['data/practical.json'],
    github: out['data/github.json'],
    summaries: out['src/summaries.json'] || {},
  }
}

function sourceUrls(repo, ref, file) {
  return [
    `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(ref)}/${file}`,
    `https://fastly.jsdelivr.net/gh/${repo}@${encodeURIComponent(ref)}/${file}`,
    `https://cdn.jsdelivr.net/gh/${repo}@${encodeURIComponent(ref)}/${file}`,
  ]
}

async function fetchJson(url, timeoutMs = 30000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'application/json', 'user-agent': 'dsh-plugin-jithub-upstream-sync' },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const text = await response.text()
    try { return JSON.parse(text) } catch { throw new Error('response is not JSON') }
  } finally {
    clearTimeout(timer)
  }
}

async function fetchFile(repo, ref, file, optional = false) {
  const errors = []
  for (const url of sourceUrls(repo, ref, file)) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try { return await fetchJson(url) } catch (error) {
        errors.push(`${url} attempt ${attempt}: ${error.message}`)
      }
    }
  }
  if (optional) return null
  throw new Error(`could not fetch ${file} from ${repo}@${ref}\n${errors.slice(-3).join('\n')}`)
}

async function loadNetwork({ repo, ref }) {
  const out = {}
  for (const rel of REQUIRED_FILES) out[rel] = await fetchFile(repo, ref, rel)
  for (const rel of OPTIONAL_FILES) out[rel] = await fetchFile(repo, ref, rel, true)
  return {
    catalog: out['data/catalog.json'],
    windows: out['data/windows.json'],
    practical: out['data/practical.json'],
    github: out['data/github.json'],
    summaries: out['src/summaries.json'] || {},
  }
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16)
}

async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv)
  if (args.help) { process.stdout.write(HELP); return 0 }
  const outFile = path.resolve(args.out)
  const existing = (await readJson(outFile)).value
  const sources = args.source ? await loadMirror(path.resolve(args.source)) : await loadNetwork({ repo: args.repo, ref: args.ref })
  if (sources.catalog?.apps === undefined || !Array.isArray(sources.catalog.apps)) throw new Error('upstream catalog.json has no apps array')
  if (!Array.isArray(sources.practical)) throw new Error('upstream practical.json is not an array')
  if (!Array.isArray(sources.github)) throw new Error('upstream github.json is not an array')
  const overridesFile = args.overrides || path.join(ROOT, 'data', 'overrides.json')
  const overrides = (await readJson(overridesFile)).value || {}
  const next = buildCatalog({
    existing, sources, overrides,
    upstream: { repository: args.repo, ref: args.ref, commit: args.commit },
    now: new Date().toISOString(),
  })
  const unchanged = !!existing
    && existing.schemaVersion === next.schemaVersion
    && JSON.stringify(existing.apps) === JSON.stringify(next.apps)
    && !!existing.meta?.sourceCounts
    && !!existing.meta?.upstream?.repository
  if (unchanged && !args.force) {
    console.log(`Catalog is already up to date: ${next.apps.length} apps, ${next.meta.sourceCounts.accessOnly} access-only.`)
    if (next.skipped.length) console.warn(`Skipped ${next.skipped.length}: ${next.skipped.map((s) => `${s.id} (${s.reason})`).join(', ')}`)
    return 0
  }
  if (next.skipped.length) {
    console.warn(`Skipped ${next.skipped.length} upstream candidate(s) without usable Chinese metadata:`)
    for (const item of next.skipped) console.warn(`  - ${item.id}: ${item.reason}`)
    console.warn('Add title/summary/categories under data/overrides.json to include them.')
  }
  const text = JSON.stringify(next) + '\n'
  if (args.dryRun) {
    console.log(`Dry run: would write ${Buffer.byteLength(text)} bytes to ${outFile}`)
  } else {
    await writeFile(outFile, text, 'utf8')
    console.log(`Wrote ${outFile}`)
  }
  console.log(`Apps: ${next.meta.total} (catalog ${next.meta.sourceCounts.catalog}, windows-curated ${next.meta.sourceCounts['windows-curated']}, practical ${next.meta.sourceCounts.practical}, github ${next.meta.sourceCounts.github}; access-only ${next.meta.sourceCounts.accessOnly})`)
  console.log(`Upstream: ${args.repo}@${args.ref}${args.commit ? ` (${args.commit.slice(0, 12)})` : ''}; snapshot ${next.meta.snapshotAt}`)
  console.log(`Source digests: ${Object.entries({ catalog: sources.catalog, windows: sources.windows, practical: sources.practical, github: sources.github }).map(([name, value]) => `${name}=${digest(value)}`).join(' ')}`)
  return 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code }).catch((error) => {
    console.error(`sync-upstream failed: ${error.message}`)
    process.exitCode = 1
  })
}
