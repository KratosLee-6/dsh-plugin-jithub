import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CANDIDATE_LIMIT,
  NEED_MAX,
  PICK_SYSTEM_PROMPT,
  buildPickMessages,
  createBriefParser,
  describePickFailure,
  normalizeNeed,
  parseBriefLine,
  rankApps,
  toCandidate,
} from '../lib/brief.js'
import { __test } from '../index.js'

const { CATALOG } = __test
const APPS = CATALOG.apps
const allowed = new Set(APPS.map((a) => a.id))

test('normalizeNeed trims, removes control characters and caps input', () => {
  assert.equal(normalizeNeed('  想找\t一款\n笔记软件  '), '想找 一款 笔记软件')
  assert.equal(normalizeNeed(null), '')
  assert.equal(normalizeNeed('x'.repeat(500)).length, NEED_MAX)
})

test('local retrieval finds relevant apps for common Chinese needs', () => {
  const cases = [
    ['想找一款免费开源的录屏工具，用来录课程视频，Windows 电脑，希望操作简单。', ['obsproject/obs-studio', 'sharex/sharex']],
    ['想要一个本地优先、支持 Markdown 的笔记或知识管理工具。', ['siyuan-note/siyuan']],
    ['想在同一局域网里给手机和电脑互传文件，不要靠聊天软件。', ['localsend/localsend']],
    ['想找一款开源密码管理器，数据保存在本地。', ['keepassxreboot/keepassxc']],
    ['帮我找远程控制另一台电脑的免费工具', ['rustdesk/rustdesk']],
    ['本地运行大模型的工具', ['ollama/ollama']],
    ['有没有免费的视频剪辑软件，带字幕功能', ['mltframework/shotcut', 'subtitleedit/subtitleedit']],
  ]
  for (const [need, expected] of cases) {
    const result = rankApps(need, APPS, CANDIDATE_LIMIT)
    assert.equal(result.length, CANDIDATE_LIMIT, need)
    assert.equal(new Set(result.map((a) => a.id)).size, result.length)
    const ids = result.map((a) => a.id)
    for (const id of expected) assert.ok(ids.includes(id), `${need} should include ${id}; got ${ids.slice(0, 8).join(', ')}`)
  }
})

test('negated clauses do not drag in the rejected category', () => {
  const result = rankApps('想在同一局域网里给手机和电脑互传文件，不要靠聊天软件。', APPS, 10)
  assert.ok(result.slice(0, 8).some((a) => a.id === 'localsend/localsend'))
  assert.ok(!result.slice(0, 8).some((a) => (a.categories || []).includes('communication')))
})

test('candidate view is compact and drops internal fields', () => {
  const app = APPS.find((a) => a.id === 'rustdesk/rustdesk')
  const view = toCandidate(app)
  assert.deepEqual(Object.keys(view).sort(), ['category', 'id', 'language', 'license', 'stars', 'summary', 'title', 'topics', 'updated'])
  assert.equal(view.id, 'rustdesk/rustdesk')
  assert.ok(view.topics.length <= 6)
  const messages = buildPickMessages('我想远程控制电脑', [app])
  assert.equal(messages.length, 1)
  assert.equal(messages[0].role, 'user')
  assert.ok(messages[0].content[0].text.includes('远程控制电脑'))
  assert.ok(messages[0].content[0].text.includes('rustdesk/rustdesk'))
  assert.ok(!messages[0].content[0].text.includes('downloads'))
  assert.match(PICK_SYSTEM_PROMPT, /Brief\(/)
  assert.match(PICK_SYSTEM_PROMPT, /Pick\(/)
  assert.match(PICK_SYSTEM_PROMPT, /Note\(/)
})

const freshState = () => ({ brief: false, picks: new Set(), notes: 0, maxPicks: 3, maxNotes: 2 })

test('parseBriefLine accepts only the three controlled components', () => {
  const s = freshState()
  assert.deepEqual(parseBriefLine('Brief("今天的三款工具", "从内置目录里挑选的。")', allowed, s), { type: 'Brief', title: '今天的三款工具', subtitle: '从内置目录里挑选的。' })
  assert.deepEqual(parseBriefLine('Pick("rustdesk/rustdesk", "远程办公", "支持自建服务。")', allowed, s), { type: 'Pick', id: 'rustdesk/rustdesk', tag: '远程办公', reason: '支持自建服务。' })
  assert.deepEqual(parseBriefLine('Note("下载前请核对发布来源。")', allowed, s), { type: 'Note', text: '下载前请核对发布来源。' })
  assert.equal(parseBriefLine('Html("<img src=x onerror=alert(1)>")', allowed, s), null)
  assert.equal(parseBriefLine('Pick("evil/not-in-candidates", "推荐", "不存在")', allowed, s), null)
  assert.equal(parseBriefLine('Pick("rustdesk/rustdesk", "重复", "重复的 id")', allowed, s), null)
  assert.equal(parseBriefLine('```', allowed, s), null)
  assert.equal(parseBriefLine('这是解释文字，不是组件。', allowed, s), null)
  assert.equal(parseBriefLine('Pick("rustdesk/rustdesk", "缺参数")', allowed, s), null)
  assert.equal(parseBriefLine('Brief("第二条标题", "不允许")', allowed, s), null)
  const notes = freshState()
  assert.equal(parseBriefLine('Note("第一条提示")', allowed, notes) !== null, true)
  assert.equal(parseBriefLine('Note("第二条提示")', allowed, notes) !== null, true)
  assert.equal(parseBriefLine('Note("第三条提示")', allowed, notes), null)
})

test('parse handles escaped quotes, single quotes, bullets and trailing semicolons', () => {
  const s = freshState()
  const c = parseBriefLine(' - Pick("rustdesk/rustdesk", "远程", "支持 \\"自建\\" 服务器。");', allowed, s)
  assert.equal(c.type, 'Pick')
  assert.equal(c.reason, '支持 "自建" 服务器。')
  const c2 = parseBriefLine("Note('需要手动确认安装权限。')", allowed, s)
  assert.equal(c2.text, '需要手动确认安装权限。')
})

test('streaming parser emits components across arbitrary chunk splits', () => {
  const parser = createBriefParser(allowed)
  const chunks = [
    'Brief("给远程办公挑工具", "优先考虑免费开源的远程连接。")',
    '\nPick("rustdesk/rus',
    'tdesk", "远程", "支持自建服务器，跨平台使用。");\nNote("下载时请核对版本与校验值。")',
  ]
  const out = []
  out.push(...parser.push(chunks[0]))
  assert.equal(out.length, 0)
  out.push(...parser.push(chunks[1]))
  assert.equal(out.length, 1)
  assert.equal(out[0].type, 'Brief')
  out.push(...parser.push(chunks[2]))
  assert.equal(out.length, 2)
  assert.equal(out[1].type, 'Pick')
  assert.equal(out[1].id, 'rustdesk/rustdesk')
  out.push(...parser.finish())
  assert.equal(out.length, 3)
  assert.equal(out[2].type, 'Note')
  assert.deepEqual(parser.counts, { picks: 1, notes: 1, hasBrief: true })
})

test('streaming parser ignores noise, enforces caps and handles CRLF', () => {
  const parser = createBriefParser(allowed)
  const text = [
    '好的，这是选品单：', '```text', 'Brief("标题", "说明")', '```',
    'Pick("rustdesk/rustdesk", "推荐", "理由一")', 'Pick("rustdesk/rustdesk", "重复", "理由重复")',
    'Pick("localsend/localsend", "互传", "理由二")', 'Pick("sharex/sharex", "截图", "理由三")',
    'Pick("microsoft/powertoys", "第四", "超出数量")', 'Note("提示一")', 'Note("提示二")', 'Note("提示三")',
    'Unknown("...")',
  ].join('\r\n')
  const out = [...parser.push(text), ...parser.finish()]
  assert.equal(out.filter((c) => c.type === 'Brief').length, 1)
  assert.equal(out.filter((c) => c.type === 'Pick').length, 3)
  assert.equal(out.filter((c) => c.type === 'Note').length, 2)
  assert.ok(!out.some((c) => c.id === 'microsoft/powertoys'))
})

test('failure descriptions are friendly and bounded', () => {
  assert.match(describePickFailure({ code: 'RATE_LIMIT', message: 'slow down' }).message, /限流/)
  assert.match(describePickFailure({ code: 'MISSING_CREDENTIAL' }).message, /设置 → 模型/)
  assert.equal(describePickFailure({ code: 'NO_ADAPTER' }).code, 'no_adapter')
  assert.match(describePickFailure({ code: 'TIMEOUT', message: 'DeepSeek Messages stream idle timeout' }).message, /超时/)
  assert.match(describePickFailure({ code: 'TRANSPORT', message: 'socket hang up' }).message, /网络异常/)
  assert.match(describePickFailure({ code: 'STREAM_CLOSED' }).message, /连接中途断开/)
  assert.match(describePickFailure({ code: 'EMPTY_RESPONSE' }).message, /没有返回内容/)
  assert.match(describePickFailure({ code: 'ACCOUNT_SIGN_IN_REQUIRED' }).message, /重新登录/)
  const unknown = describePickFailure(new Error('x'.repeat(1000)))
  assert.ok(unknown.message.length < 240)
})
