# 更新记录

## 0.3.1 — 2026-12-28

### DSH 0.4.0-rc.1 兼容适配

- `engines.dsh` 从 `^0.3.0-rc.4` 调整为 `^0.4.0-rc.1`，支持当前 DSH `0.4.0-rc.1`（npm `latest`），不再声明兼容 0.3.x。
- 对照 DSH `0.3.0-rc.5` 到 `0.4.0-rc.1` 的升级指南与实现，逐项核对插件使用的接口：`agentDefaultModel.currentSelection()`、`llm.prepareCall()` / `stream()`（`text-delta`、`finish.reason`）、`webServer.register()`、`ctx.slots.inject()` / `register()` 及 `dsh.client` 模块清单在 0.4.0-rc.1 中契约未变，因此无需改动业务代码。
- 适配前已在隔离 profile 复现旧版本被拒绝：`0.3.0` 因 `engines.dsh` 不满足 `0.4.0-rc.1` 被 `incompatible-version` 拦截；更新声明后安装成功，未使用版本豁免。

### 验证

- `npm test`：32 项 Node 测试全部通过；`npm run check` 通过。
- 在隔离的临时 DSH 环境中安装本地 bundle 并启动 `dsh web`（运行时 `0.4.0-rc.1`）：Web 启动成功，组合配置含 `jithub` 行；`/jithub/api/catalog` 返回 764 款应用，`/jithub/api/repo` 返回实时仓库信息与最新正式版。
- 无头 Chromium 实测：侧栏 `Jithub` 入口打开正常；全部应用渲染 764 张卡片；RustDesk 详情页读取到最新版本与 Release 安装包；AI 选品在隔离环境缺少模型凭据时正常显示错误说明、重试按钮与本地候选，页面无控制台错误或未捕获异常。隔离环境未配置凭据，真实模型生成未在此次验证。

## 0.3.0 — 2026-12-26

### 数据：接入上游 Jithub v0.6.0 的四份应用数据

- 内置目录从 **404 款增加到 764 款**：原有 `catalog` 253 款与 `windows-curated` 151 款保留，新增 `practical` 260 款与 `github` 100 款。按上游 Windows 视角合并，其中 **694 款**附带官方 Windows 安装包入口，**70 款**为仅 GitHub 项目（列出获取方式，详情页仍实时查找最新 Release）。新增的 360 款全部带中文标题、简介与分类。
- 原有 404 款的 `title`、`summary`、`categories` 保持不变（含 47 条上游没有的手写中文简介）；新条目的图标在缺省时回退到作者头像。
- 详情页对仅 GitHub 项目显示获取方式（如「命令行工具」「自托管服务」）；无现成安装包时提示查看源码或 Releases，而不再误称「下面展示目录快照」。仅 GitHub 项目在卡片上有「GitHub 项目」标签，收藏时保留该字段。

### 自动同步上游数据

- 新增 `scripts/sync-upstream.mjs`：从 `Jensen-AI-dot/Jithub` 的 `catalog/windows/practical/github` 数据源重建 `data/apps.json`。保留已有中文标题/简介/分类、刷新动态字段，校验中文简介、分类和 GitHub 官方下载链接；缺中文元数据的候选会跳过并提示，可用 `data/overrides.json` 补充。
- 新增每日定时工作流 `.github/workflows/sync-upstream.yml`：UTC 03:23 检查上游，先跑全部测试，仅在 `data/apps.json` 真的变化且测试通过后由 `github-actions[bot]` 自动提交到 `main`；支持 `workflow_dispatch` 手动触发，失败不改动主分支。新增 `ci.yml` 在 push/PR 时运行测试与语法检查。
- 同步脚本幂等：上游数据未变化时不会改写文件；上游元数据写入 `meta.upstream` 与 `meta.sourceCounts`。`npm run check` 一并检查同步脚本，`npm run sync:data` 可手动执行。

### 文档与兼容

- README / locale / THIRD_PARTY_NOTICES 更新为 764 款的数据口径与来源说明；新增「自动同步上游数据」章节。
- 已在 DSH `0.3.0-rc.5` 环境复核：插件仍为 `active`；兼容性无变化。

### 修复

- 修复在「全部应用」搜索时点击结果卡片不打开详情的问题：选中应用后优先展示详情，「返回应用商店」会回到原来的搜索结果；在详情页顶部重新输入搜索词会退出详情回到列表。

### 验证

- 32 项 Node 测试（`npm test`）：Brief 检索/解析/流式（9）、生成路由（10）、Host/目录（7）、上游同步（6）。
- 对上游 v0.6.0 数据（commit `189b9595dfcc`）实测同步：764 款、旧 404 款中文资料零变更、第二次运行判定已是最新；`npm run check` 通过。
- 无头 Chrome 接入同步后的 764 款真实目录数据（mock 实时接口与选品）：全部应用渲染 764 张卡片与 70 个「GitHub 项目」标签；AFFiNE 详情展示目录快照安装包，MarkItDown 详情显示「Python 工具」获取方式且不误报目录快照；搜索结果点击进入详情并返回、深色主题与 390 px 窄屏均通过，浏览器无报错。

## 社区收录（2026-12-22）

- Jithub for DeepSeek Harness 已通过审核并合并进 **[awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)** 的 `ui` 分类（[PR #25317](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25317)）。

## 0.2.0 — 2026-12-22

### 新增：灵感选品台（OpenUI-inspired）

- 在侧栏加入 **AI 选品** 页面：输入自然语言需求，由 DSH 当前默认模型从内置目录中挑选 1–3 款应用，流式生成 `Brief` / `Pick` / `Note` 受控选品单；可随时停止，出错时展示本地检索候选。
- 新增 `POST /jithub/api/pick`：同源 JSON 校验、需求必须是 2–280 字文本、每分钟最多 5 次、同进程同时只生成一份；Host 按候选白名单校验应用 id，Client 再次确认 id 属于内置目录并限制卡片/文字数量与长度。
- 新增本地候选检索与受控组件解析模块 `lib/brief.js`（无第三方依赖）；模型只能看到最多 26 条候选摘要，不能输出任意 HTML/脚本。
- 选品卡片支持查看详情、收藏与打开 GitHub 仓库；这些后续操作不再调用模型，也不会自动下载或安装。

### 界面与可访问性

- 以 DSH 主题变量统一扁平分层，移除结构面板的装饰性渐变与硬阴影，给应用展示素材保留自己的颜色。
- 选品输入框增加可见标签、就地错误提示与 `aria-invalid` / `aria-describedby`；读屏器可获知生成与结果状态。
- 精选轮播圆点扩大到 24×24 px 可点击区域；窄屏下导航自动换行，不再横向滚动，选中项保持在可见范围。
- 小号说明文字与标签提高字号，深色/浅色主题均使用 DSH 语义色；`prefers-reduced-motion` 下停用过渡、淡入与骨架动画。
- 模型在输出前准备失败时，错误响应也带上本地检索候选；停止后立刻重新生成时自动重试短暂的 `pick_busy`，不再直接显示「上一份还在生成」。常见超时、网络、空响应与重新登录错误改为中文说明。

### 打包与文档

- `package.json` 的 `files` 现包含 `lib/`，npm 包不会再漏掉生成引擎；`npm run check` 同时检查新模块。
- README 新增 OpenUI 借鉴说明、AI 选品数据边界、UI UX Pro Max 设计参考与已知限制；补充第三方致谢。

### 验证

- 26 项 Node 测试（`npm test`）：Brief 检索/解析/流式（9）、生成路由（10）、原有 Host/目录（7）。
- 无头 Chrome 界面冒烟：真实 DSH 浅色/深色主题变量，1280 px / 390 px，覆盖空白校验、分片流式生成、收藏、详情返回保留状态、`pick_busy` 自动重试与输出前失败的本地候选回退；选品响应为 mock，不代表真实模型调用。
