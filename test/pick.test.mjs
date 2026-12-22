import assert from 'node:assert/strict'
import test from 'node:test'
import { Readable } from 'node:stream'
import { createJithubRoutes } from '../index.js'

const NEED = '帮我找一款远程控制另一台电脑的免费工具'
const GOOD_BRIEF = [
  'Brief("给远程办公挑工具", "优先考虑免费开源、能稳定连接的候选。")',
  'Pick("rustdesk/rustdesk", "最贴合", "支持自建服务的远程桌面，适合保护连接隐私。")',
  'Pick("1remote/1remote", "多协议备选", "集中管理多种远程会话，方便比较后选用。")',
  'Note("安装前请核对最新版本和官方发布来源。")',
  '',
].join('\n')

function fakeRequest(body, { method = 'POST', headers = {}, url = '/jithub/api/pick' } = {}) {
  const raw = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)
  const req = Readable.from(raw ? [Buffer.from(raw)] : [])
  req.method = method
  req.url = url
  req.headers = {
    host: '127.0.0.1:60877',
    origin: 'http://127.0.0.1:60877',
    'content-type': 'application/json',
    ...headers,
  }
  return req
}

function fakeResponse() {
  const res = {
    statusCode: 0, headersSent: false, writableEnded: false, destroyed: false, headers: {}, chunks: [],
    setHeader(key, value) { this.headers[key.toLowerCase()] = String(value) },
    flushHeaders() { this.headersSent = true },
    write(chunk) { if (this.writableEnded) return false; this.headersSent = true; this.chunks.push(String(chunk)); return true },
    end(chunk) { if (chunk !== undefined) { this.headersSent = true; this.chunks.push(String(chunk)) } this.headersSent = true; this.writableEnded = true },
    on() { return this }, off() { return this },
  }
  return res
}

function eventsOf(res) {
  return res.chunks.join('').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => JSON.parse(line))
}

function pickRoute(deps) {
  const routes = createJithubRoutes(undefined, deps)
  return routes.find((r) => r.path === '/jithub/api/pick')
}

function textLlm(text, { finish = { kind: 'stop' }, prepared = false, seen = [] } = {}) {
  const stream = (options) => {
    seen.push(options)
    return (async function* () {
      if (text) yield { type: 'text-delta', index: 0, text }
      yield { type: 'finish', reason: finish }
    })()
  }
  const llm = {
    stream,
  }
  if (prepared) {
    llm.prepareCall = async (config, signal, configure) => {
      const controls = { ...(config.reasoningEffort !== undefined ? { reasoningEffort: config.reasoningEffort } : {}), maxTokens: config.maxTokens }
      const resolved = { ...config, ...(configure ? configure(controls, { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } }) : controls) }
      return { config: resolved, stream }
    }
  }
  return llm
}

const selection = { provider: 'test-provider', model: 'test-model', reasoningEffort: 'high' }

test('POST /jithub/api/pick streams validated components and a done event', async () => {
  const seen = []
  const llm = textLlm(GOOD_BRIEF, { seen })
  const route = pickRoute({ getLlm: () => llm, getSelection: () => selection })
  const res = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), res)
  assert.equal(res.statusCode, 200)
  assert.match(res.headers['content-type'], /application\/x-ndjson/)
  assert.equal(res.headers['cache-control'], 'no-store')
  const events = eventsOf(res)
  assert.equal(events[0].type, 'start')
  assert.equal(events[0].model, 'test-model')
  assert.equal(events[0].provider, 'test-provider')
  assert.ok(events[0].candidates.includes('rustdesk/rustdesk'))
  assert.equal(events[0].candidateCount, 26)
  const components = events.filter((e) => e.type === 'component').map((e) => e.component)
  assert.deepEqual(components.map((c) => c.type), ['Brief', 'Pick', 'Pick', 'Note'])
  assert.equal(components[0].title, '给远程办公挑工具')
  assert.equal(components[1].id, 'rustdesk/rustdesk')
  assert.equal(events.at(-1).type, 'done')
  assert.equal(events.at(-1).picks, 2)
  assert.equal(events.at(-1).notes, 1)
  assert.equal(events.at(-1).truncated, false)
  assert.equal(seen.length, 1)
  assert.equal(seen[0].provider, 'test-provider')
  assert.equal(seen[0].model, 'test-model')
  assert.ok(seen[0].messages.length === 1)
  assert.ok(seen[0].system.includes('Brief('))
  assert.ok(seen[0].maxTokens > 0)
})

test('prepared calls use least reasoning effort while keeping the live default route', async () => {
  const seen = []
  const llm = textLlm(GOOD_BRIEF.split('\n')[0] + '\nPick("rustdesk/rustdesk", "推荐", "支持自建服务。")\n', { prepared: true, seen })
  const route = pickRoute({ getLlm: () => llm, getSelection: () => selection })
  const res = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), res)
  assert.equal(res.statusCode, 200)
  assert.equal(eventsOf(res).at(-1).type, 'done')
  assert.equal(seen.length, 1)
  assert.equal(seen[0].reasoningEffort, 'low')
  assert.equal(seen[0].provider, 'test-provider')
  assert.equal(seen[0].model, 'test-model')
  assert.equal(seen[0].maxTokens, 1600)
})

test('unknown app ids in model output never reach the client', async () => {
  const text = 'Brief("标题", "说明")\nPick("evil/not-a-candidate", "恶意", "不应出现")\nPick("rustdesk/rustdesk", "推荐", "可保留")\nNote("提示")\n'
  const route = pickRoute({ getLlm: () => textLlm(text), getSelection: () => selection })
  const res = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), res)
  const components = eventsOf(res).filter((e) => e.type === 'component').map((e) => e.component)
  assert.deepEqual(components.filter((c) => c.type === 'Pick').map((c) => c.id), ['rustdesk/rustdesk'])
  assert.equal(eventsOf(res).at(-1).type, 'done')
})

test('non-conforming model output returns a structured stream error, not HTML', async () => {
  const route = pickRoute({ getLlm: () => textLlm('抱歉，我无法按这个格式回答。'), getSelection: () => selection })
  const res = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), res)
  const events = eventsOf(res)
  assert.equal(events[0].type, 'start')
  assert.equal(events.at(-1).type, 'error')
  assert.equal(events.at(-1).code, 'bad_format')
  assert.ok(!events.some((e) => e.type === 'component'))
  assert.equal(res.headers['x-content-type-options'], 'nosniff')
})

test('model finish errors map to friendly messages', async () => {
  const route = pickRoute({ getLlm: () => textLlm('', { finish: { kind: 'error', failure: { code: 'RATE_LIMIT', message: 'slow down' } } }), getSelection: () => selection })
  const res = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), res)
  const last = eventsOf(res).at(-1)
  assert.equal(last.type, 'error')
  assert.equal(last.code, 'rate_limit')
  assert.match(last.message, /限流/)
})

test('missing default model or selection is a clean 503 before streaming', async () => {
  for (const deps of [
    { getLlm: () => undefined, getSelection: () => selection },
    { getLlm: () => textLlm(''), getSelection: () => undefined },
    { getLlm: () => textLlm(''), getSelection: () => ({ provider: '', model: '' }) },
  ]) {
    const res = fakeResponse()
    await pickRoute(deps).handler(fakeRequest({ need: NEED }), res)
    assert.equal(res.statusCode, 503)
    assert.match(res.headers['content-type'], /application\/json/)
    const body = JSON.parse(res.chunks.join(''))
    assert.equal(body.ok, false)
    assert.equal(body.code, 'no_model')
    assert.match(body.error, /设置 → 模型/)
    assert.equal(res.writableEnded, true)
  }
})

test('model preparation failure before streaming still returns local candidate fallback', async () => {
  const llm = {
    async prepareCall() { throw Object.assign(new Error('no adapter for test-provider'), { code: 'NO_ADAPTER' }) },
    stream() { throw new Error('stream should not be reached') },
  }
  const route = pickRoute({ getLlm: () => llm, getSelection: () => selection })
  const res = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), res)
  assert.equal(res.statusCode, 503)
  const body = JSON.parse(res.chunks.join(''))
  assert.equal(body.ok, false)
  assert.equal(body.code, 'no_adapter')
  assert.match(body.error, /设置 → 模型/)
  assert.ok(Array.isArray(body.candidates) && body.candidates.length > 0 && body.candidates.length <= 4)
  assert.ok(body.candidates.includes('rustdesk/rustdesk'))
  assert.equal(res.writableEnded, true)
})

test('request validation: method, origin, content type, size and need bounds', async () => {
  const route = pickRoute({ getLlm: () => textLlm(GOOD_BRIEF), getSelection: () => selection })
  const cases = [
    [fakeRequest({ need: NEED }, { method: 'GET' }), 405, 'method_not_allowed'],
    [fakeRequest({ need: NEED }, { headers: { origin: 'https://evil.example' } }), 403, 'bad_origin'],
    [fakeRequest({ need: NEED }, { headers: { 'content-type': 'text/plain' } }), 415, 'bad_content_type'],
    [fakeRequest({ need: ' ' }), 400, 'empty_need'],
    [fakeRequest({ need: {} }), 400, 'bad_need'],
    [fakeRequest({ need: 42 }), 400, 'bad_need'],
    [fakeRequest({}), 400, 'bad_need'],
    [fakeRequest({ need: '字'.repeat(300) }), 400, 'need_too_long'],
    [fakeRequest({ need: NEED }, { headers: { 'content-length': '10000' } }), 413, 'too_large'],
    [fakeRequest('{not json'), 400, 'bad_json'],
  ]
  for (const [req, status, code] of cases) {
    const res = fakeResponse()
    await route.handler(req, res)
    assert.equal(res.statusCode, status, code)
    assert.equal(JSON.parse(res.chunks.join('')).code, code)
  }
})

test('a second request is rejected while the first is still generating, then concurrency is released', async () => {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  let startedResolve
  const started = new Promise((resolve) => { startedResolve = resolve })
  const llm = {
    stream() {
      return (async function* () {
        startedResolve()
        await gate
        yield { type: 'text-delta', index: 0, text: 'Brief("标题", "说明")\nPick("rustdesk/rustdesk", "推荐", "支持自建服务。")\n' }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  const route = pickRoute({ getLlm: () => llm, getSelection: () => selection })
  const res1 = fakeResponse()
  const first = route.handler(fakeRequest({ need: NEED }), res1)
  await started
  const res2 = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), res2)
  assert.equal(res2.statusCode, 429)
  assert.equal(JSON.parse(res2.chunks.join('')).code, 'pick_busy')
  release()
  await first
  assert.equal(res1.statusCode, 200)
  assert.equal(eventsOf(res1).at(-1).type, 'done')
  const res3 = fakeResponse()
  llm.stream = () => (async function* () { yield { type: 'text-delta', index: 0, text: 'Brief("标题2", "说明")\nPick("rustdesk/rustdesk", "推荐", "支持自建服务。")\n' }; yield { type: 'finish', reason: { kind: 'stop' } } })()
  await route.handler(fakeRequest({ need: NEED }), res3)
  assert.notEqual(res3.statusCode, 429)
})

test('rate limit allows five generations per minute per process', async () => {
  let now = 1_000_000
  const llm = textLlm('Brief("标题", "说明")\nPick("rustdesk/rustdesk", "推荐", "支持自建服务。")\n')
  const route = pickRoute({ getLlm: () => llm, getSelection: () => selection, now: () => now })
  for (let i = 0; i < 5; i++) {
    const res = fakeResponse()
    await route.handler(fakeRequest({ need: NEED }), res)
    assert.equal(res.statusCode, 200)
  }
  const blocked = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), blocked)
  assert.equal(blocked.statusCode, 429)
  assert.equal(JSON.parse(blocked.chunks.join('')).code, 'pick_rate_limited')
  now += 61_000
  const after = fakeResponse()
  await route.handler(fakeRequest({ need: NEED }), after)
  assert.equal(after.statusCode, 200)
})
