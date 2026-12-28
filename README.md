# Jithub for DeepSeek Harness

<img src="assets/icon-512.png" width="84" height="84" alt="Jithub 图标" align="right">

[![awesome-dsh-plugin](https://img.shields.io/badge/awesome--dsh--plugin-listed-4D6BFE?style=flat-square)](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
[![GitHub release](https://img.shields.io/github/v/release/KratosLee-6/dsh-plugin-jithub?style=flat-square)](https://github.com/KratosLee-6/dsh-plugin-jithub/releases)
[![license: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

> **像逛应用商店一样逛 GitHub。** 把开源桌面软件做成一家可以慢慢逛的店，直接开在 DeepSeek Harness 里。

## 这个项目主要做什么

**Jithub for DeepSeek Harness 是一个 DSH 插件，把 GitHub 上值得一试的开源桌面应用整理成应用商店，让「找工具」变成「逛商店」。**

打开 DSH 左侧栏的 **Jithub**，你可以：

- 从 **760+ 款开源桌面应用与 GitHub 项目**的内置目录开始逛（v0.3.0 快照 764 款，之后每日同步持续更新），全部提供中文简介与分类；其中 **690+ 款**附带 Windows 安装包入口，其余条目以源码/GitHub 项目形式收录，可直接查看详情、README 与最新 Release；
- 按 **13 个分类**发现工具，或查看热门排行与最近更新；
- 打开应用详情，实时读取 GitHub 上的最新 Release、项目说明与截图，按设备系统挑选安装包；
- 内置目录不够逛时，直接搜索 **整个 GitHub 的公开仓库**；
- 不知道选什么时，在 **AI 选品** 里说出需求，由 DSH 默认模型从目录中挑选应用，流式生成一份带推荐理由的受控界面选品单；
- 把感兴趣的项目收藏到本机浏览器。

一句话总结：**它负责帮你发现、了解并找到开源软件的官方安装包；真正的下载由 GitHub 官方 Release 页面完成。**

它**不是**一个安装器，不会替用户执行下载来的程序，也不会修改 GitHub 上的 Star、Issue 或仓库内容。

### English overview

**Jithub for DeepSeek Harness** is a community DSH plugin that turns GitHub discovery into a storefront inside the DeepSeek Harness sidebar. It bundles an auto-synced snapshot of 760+ open-source desktop apps and GitHub projects with Chinese summaries and categories (764 in the v0.3.0 snapshot; 690+ carry curated Windows installers and the rest are browse-only GitHub picks). It shows live release metadata and download links from GitHub, supports searching public GitHub repositories, and keeps favorites in browser local storage. An OpenUI-inspired **picking board** also lets you describe a need and streams a validated 1–3 app shortlist from your DSH default model. Downloads are always handed off to official GitHub release links; the plugin does not install binaries or write to GitHub.

## 致敬 Jithub

这个项目是在向 **[Jensen-AI-dot/Jithub](https://github.com/Jensen-AI-dot/Jithub)** 致敬的基础上做出来的。

上游 Jithub 把散落在 GitHub 各处的开源桌面软件收集、分类，配上中文简介、图标、截图和安装包选择，做成一座真正可以「逛」的桌面应用商店。它让我们看到：GitHub 不只是存放代码的地方，也可以是普通人发现好软件的入口；开源工具也值得被认真介绍、被轻松找到。

> 上游 Jithub 使用 Rust、Tauri 与 React 构建，采用 MIT 许可。它的产品思路、应用目录整理与内容组织方式，是这一 DSH 版本的重要基础。

本仓库是一个**独立的 DSH 移植与改编版本**，不是上游官方项目，也没有复用上游桌面端二进制或界面代码。我们感谢上游作者与贡献者：

- **Jensen-AI-dot** 与 Jithub 项目贡献者
- **Nitheesh Rajendran** 与 **Setups Works**（见上游 MIT 版权声明）
- [GetFoss](https://github.com/Setups-Works/getfoss) 与 [Scoop](https://scoop.sh/) 的整理与维护者

同时感谢 GitHub 上每一位认真维护开源软件的作者，以及 DeepSeek Harness 社区。如果你喜欢「像逛应用商店一样逛 GitHub」的想法，也请去给上游 [Jithub](https://github.com/Jensen-AI-dot/Jithub) 点一个 Star。

更完整的来源与许可说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSE-JITHUB.txt](LICENSE-JITHUB.txt)。

## 灵感来自 OpenUI

选品台的交互借鉴了 **[thesysdev/openui](https://github.com/thesysdev/openui)**（OpenUI，MIT）的生成式 UI 思路——感谢 OpenUI 社区把「让模型生成界面」这件事讲得足够清楚。

我们借鉴的是它的设计原则，而不是把整套框架塞进插件：

- **组件库驱动 → 受控输出**：对应到 Jithub 的 `Brief`（选品单标题与总览）、`Pick`（应用 id、特点标签、推荐理由）、`Note`（限制或建议）。模型只能调用这三种组件，不能输出任意 HTML、脚本或样式。
- **流式解析**：模型边输出，Host 边按行解析并校验；合法的组件立即以类型化 JSON 发给 Client 渲染，用户不用等整份回答结束。
- **生成与执行分离**：模型只负责「选出哪些应用、为什么推荐」；查看详情、收藏、打开官方下载都是本地已有能力，不再调用模型。
- **应用 id 白名单**：模型只能从本地检索出的 26 款候选里挑，越界或重复的 id 会被丢弃。

这是一套为 Jithub 写的轻量实现（[lib/brief.js](lib/brief.js)），**没有内置 OpenUI 运行时，也不依赖 OpenUI 的任何 npm 包**；它不是 OpenUI Lang 的兼容实现。若你正在构建需要任意组件生成、交互绑定或图表库的完整生成式 UI，建议直接使用 [OpenUI](https://github.com/thesysdev/openui)。

## 界面打磨参考

这一版的按钮焦点、触控区域、扁平分层、深浅主题对比与表单错误恢复，参考了 **[nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)**（UI UX Pro Max，MIT）的设计规则，并用它的本地检索脚本核对了「开发者工具 / 开源应用商店」场景下的布局、配色与交互建议。

它在这里是**设计阶段的参考工具**，不是运行时依赖，也没有把它的数据或代码打包进插件。Jithub 的界面仍以 DSH 自己的主题变量为准，不引入外部字体或新的图标库。我们特别采纳了这些检查项：表单提交按钮不提前禁用、错误贴近输入框并给出下一步；加载时保留布局并让读屏器知道状态变化；可点击区域与键盘焦点清晰可见；深色模式避免纯黑硬阴影；减少动效偏好下停用过渡与骨架动画。

## 能做什么

- **发现**：每日精选轮播、13 个分类入口、GitHub 星标热门排行、近期活跃项目。
- **全部应用**：内置 **760+ 款**开源桌面应用与 GitHub 项目（v0.3.0 快照为 764 款，之后每日同步持续更新），全部有中文简介与分类；其中 690+ 款附带 Windows 安装包，其余为仅 GitHub 项目（如开发框架、命令行工具、自托管服务），可直接浏览仓库与最新 Release。可按分类筛选，按星标、更新时间或名称排序。
- **实时详情**：打开应用详情时，从 GitHub 读取最新的仓库星标、Forks、最近更新与最新正式 Release，并展示项目介绍、Topics、项目截图和更新说明。
- **安装包选择**：按 Windows / macOS / Linux / Android / iOS 归类安装包；对 Windows 优先推荐 x64 安装程序，显示文件大小、下载次数与可用的 SHA-256 校验值。点击下载只在浏览器打开 GitHub 官方链接，不自动执行或安装。
- **探索 GitHub**：内置目录不够逛时，直接搜索整个 GitHub 的公开仓库（按星标排序），实时发现更多开源项目。
- **AI 选品**：在「灵感选品台」输入自然语言需求，DSH 默认模型从内置目录的候选中选出 1–3 款应用并说明理由；选品单流式生成、可随时停止，出错时展示本地检索到的候选。选中的卡片可直接查看详情或收藏，不自动安装。
- **我的收藏**：点卡片上的爱心即可收藏，保存在本机浏览器 `localStorage`，不上传、不占用 GitHub 星标。
- **搜索**：顶部搜索框支持 `Ctrl + K`（macOS 为 `⌘ K`）聚焦，可在精选目录内即时过滤；按 Enter 直接跳到 GitHub 实时搜索。

## 安装与打开

在 DeepSeek Harness 中通过插件管理安装本仓库或对应发布包，启用后按提示重启一次。仓库根目录就是可安装的插件包，`package.json` 已声明 `dsh.bundle`，Host 与 Client 都是纯 JavaScript，**无需编译或安装运行时依赖**。

> 兼容性：当前版本 `0.3.1` 要求 DSH `^0.4.0-rc.1`，已在 DSH `0.4.0-rc.1` 上完成安装与运行验证。

重启后，在 DSH 左侧栏点击 **Jithub**（蓝色购物袋图标）即可进入应用商店。

> 首次安装或更新插件后，如果 DSH 提示需要重启，请重启 DeepSeek Harness 让 Host 路由与 Client 页面生效。

## 它是怎么工作的

- **Host（[index.js](index.js)）**：注册三个只读 HTTP 路由和一个按需生成路由：
  - `/jithub/api/catalog`：返回随插件打包的应用目录快照；
  - `/jithub/api/repo`：读取公开仓库信息与最新正式 Release；
  - `/jithub/api/search`：搜索公开 GitHub 仓库（按星标排序）；
  - `POST /jithub/api/pick`：校验需求、本地检索候选、调用 DSH 默认模型并流式返回经过校验的 `Brief` / `Pick` / `Note` 组件（仅在你点击「生成选品单」时触发）。
- **Brief 引擎（[lib/brief.js](lib/brief.js)）**：确定性候选检索、受控组件解析与流式校验；Node 内置测试覆盖了它和生成路由。它只是受 OpenUI 启发的轻量实现，不是 OpenUI 运行时。
- **Client（[client.js](client.js)）**：通过 DSH 的 `window.__ModuleLoader__` 懒加载，向 `main` 注册主页面、向 `sidebar.panellist` 注册侧栏入口。界面只使用 DSH 的主题颜色变量，应用图标与分类装饰色属于展示素材。
- **数据（[data/apps.json](data/apps.json)）**：由上游 Jithub v0.6.0 的 `catalog` / `windows` / `practical` / `github` 数据合并而成，v0.3.0 快照共 764 款（`catalog` 253、`windows-curated` 151、`practical` 260、`github` 100），其中 70 款为仅 GitHub 项目；此后由每日同步持续增长。包含中文简介、分类、星标、截图/图标（新来源以头像回退）与官方下载信息。目录快照可离线浏览；实时功能需要网络。

### 数据与网络边界

- 应用目录是随插件打包的快照，因此离线也能发现、分类、搜索和查看目录内的下载信息。
- 「探索 GitHub」「最新发布」「实时 Stars」会访问 GitHub REST API。Host 端优先调用本机已登录的 `gh` CLI（速率额度更高），未安装、未登录或调用失败时回退到公开 API。全部请求只读，不读取或输出任何令牌。
- 实时接口只展示**公开仓库**，拒绝 `is:private` / `is:internal` 这类范围条件；搜索最多翻到 GitHub 公开开放的翻页上限。
- 「AI 选品」只在用户提交后，通过 DSH 的 `ctx.llm` 调用**当前 DSH 默认模型**（不新增 API Key、不读取也不发送 GitHub 令牌）。发送给模型的是你的需求文本与最多 26 条候选摘要（名称、中文简介、分类、星标、语言、许可、更新日期、Topics）；不会发送你的收藏或浏览器存储。生成可能消耗该模型的额度，界面会明确提示，且不会在后台自动调用。
- 生成路由只接受同源 JSON 请求，需求必须是 2–280 字的文本；每个 Host 进程同一时刻只生成一份、每分钟最多 5 次。可随时停止，客户端会中止请求并让 Host 取消模型流。Host 按本次检索出的 26 条候选白名单校验应用 id；Client 再确认 id 属于内置目录，最多展示 3 张卡片，并对每段文字限长。格式不合约定的回答不会作为界面渲染。
- 如果 DSH 没有可用的默认模型，会提示到「设置 → 模型」配置；如果模型在流式输出前准备失败、输出失败或格式不合约定，界面会给出错误说明，并列出这次本地检索到的前 4 个候选供继续浏览，不需要再次调用模型。停止后马上重新生成时，客户端会自动重试短暂的「上一份还在收尾」提示。
- 目录数据部分来自 [GetFoss](https://github.com/Setups-Works/getfoss) 与 [Scoop](https://scoop.sh/)；详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 收藏仅保存在浏览器的 `localStorage`，不上传，也不会同步到其他设备。
- 插件不下载文件、不写入系统目录、不修改 GitHub 上的任何内容；所有外部打开动作都由用户主动点击，下载走 GitHub 官方 Release。

## 与上游 Jithub 的关系

| | 上游 Jithub | 本仓库 |
| --- | --- | --- |
| 形态 | 独立桌面应用（Rust / Tauri / React） | DeepSeek Harness 侧栏插件（Host ESM + Web Client） |
| 定位 | 浏览、发现并管理开源桌面软件 | 在 DSH 中提供发现、搜索、详情与官方下载入口 |
| 数据 | 自建应用目录与整理流程 | 沿用 MIT 许可下的目录与整理成果，随插件附带快照并每日自动同步上游数据 |
| 行为 | 上游桌面端功能以该项目为准 | 不自动安装或管理下载任务，只跳转官方链接 |

两者不是同一个项目，也没有官方隶属关系。上游问题请反馈给 [Jensen-AI-dot/Jithub](https://github.com/Jensen-AI-dot/Jithub)；这个 DSH 改编版的问题欢迎提到本仓库的 Issues。

## 自动同步上游数据

插件不要求每个使用者联网拉取目录；数据维护采用「上游更新一次，CI 同步一次」的方式，兼顾离线可用与低维护成本：

- **同步脚本（[scripts/sync-upstream.mjs](scripts/sync-upstream.mjs)）**：从上游 `Jensen-AI-dot/Jithub` 读取 `data/catalog.json`、`data/windows.json`、`data/practical.json`、`data/github.json`（以及中文简介回退 `src/summaries.json`），筛选 Windows 可下载的应用和 GitHub 项目，合并成 `data/apps.json`。
- **保留已有中文资料**：已有条目的 `title`、`summary`、`categories` 优先沿用（包含上游没有收录的 47 条手写中文简介）；`stars`、版本、下载地址、Topics、截图等动态字段用上游数据刷新。新增应用直接使用上游提供的中文标题、简介和分类。
- **自动校验**：同步时校验仓库名、中文简介、分类、GitHub 官方下载链接等；缺少中文简介或分类的新条目会被跳过并在日志中列出。你可以在 `data/overrides.json` 里按 `owner/repo` 补充 `title` / `summary` / `categories` 后再同步。
- **GitHub Actions（[sync-upstream.yml](.github/workflows/sync-upstream.yml)）**：每天 UTC 03:23 自动运行，也可在 Actions 页或执行 `gh workflow run sync-upstream.yml` 手动触发。先同步，再跑全部测试；**只有测试通过且 `data/apps.json` 真的变化时**才由 `github-actions[bot]` 自动提交到 `main`。同步失败不会改动主分支；版本号与 Release 仍由维护者手动发布。
- **CI（[ci.yml](.github/workflows/ci.yml)）**：每次 push / PR 都会运行 `npm test` 与 `npm run check`。

本地手动同步：

```powershell
# 从上游 main 拉取（需要能访问 GitHub；raw.githubusercontent.com / jsDelivr 自动回退）
npm run sync:data
# 只预览，不写文件
node scripts/sync-upstream.mjs --dry-run
# 离线镜像（目录结构与上游仓库一致）
node scripts/sync-upstream.mjs --source D:\path\to\mirror --ref v0.6.0 --commit <sha>
```

同步范围是「Windows 可用的应用与 GitHub 项目」；上游桌面版的 HelloGitHub 月刊（914 个另外的归类项目）、软件库管理、下载中心、README 翻译等不在自动同步范围内。

## 收录与发布

- 2026-12-22：[KratosLee-6/dsh-plugin-jithub](https://github.com/KratosLee-6/dsh-plugin-jithub) 经审核合并进社区精选目录 **[awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)** 的 `ui` 分类（[PR #25317](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25317)）。
- 可安装版本以 [GitHub Releases](https://github.com/KratosLee-6/dsh-plugin-jithub/releases) 的 `v0.3.1` 为准；也可以直接使用仓库根目录作为插件包。

## 已知边界

- 内置目录以 Windows 桌面应用为主；其它系统的项目可以通过「探索 GitHub」找到。70 款仅 GitHub 项目没有随目录附带 Windows 安装包，打开详情时会实时读取最新 Release，若仍没有可用附件，会明确提示并提供源码/Releases 链接。
- 目录快照里的星标数和版本号是整理时数据，详情页会实时刷新；无 GitHub 网络时实时区会提示失败，但快照内容仍可浏览。
- 自动同步每天检查一次上游数据，因此新上架的应用最多可能滞后约 24 小时；同步脚本只跟随上游 `main` 的四份应用数据文件，不纳入 HelloGitHub 月刊和其它桌面端专属内容。
- 不提供应用安装、卸载、更新或镜像下载；真实下载由 GitHub 官方页面完成，请自行核对来源与校验值。
- 应用图标、截图、README 内容归各自作者所有，部分项目可能删改资源导致图片回退或说明为英文原文。
- 实时搜索受 GitHub 速率与结果上限约束；超出上限时界面会明确提示已到可翻页的终点。
- 「AI 选品」只从内置 760+ 款应用/项目的快照里挑选，不搜索实时 GitHub 结果；本地候选检索基于中英文意图词与文本匹配，可能漏掉相关应用。模型的推荐理由与注意事项是生成的建议，可能不准确，请以应用详情、官方文档和 Release 为准；生成依赖 DSH 默认模型的可用性、额度和速度。
- 选品台的受控语言仅支持 `Brief` / `Pick` / `Note`，不是完整的 OpenUI Lang，不能生成图表、任意表单或新交互。若模型不遵循格式，会提示重试或换一个默认模型。

## 开发与验证

本包无构建步骤、无第三方运行时依赖，Host 为纯 ESM，Client 为 DSH `window.__ModuleLoader__` 懒加载模块。

```powershell
git clone https://github.com/KratosLee-6/dsh-plugin-jithub.git
cd dsh-plugin-jithub
npm test
npm run check
```

本地开发时在 DSH 的「插件 → 添加」中选择本目录，或使用插件管理工具安装本地 bundle。测试覆盖目录完整性、输入校验、GitHub 返回映射、只读路由与注册清理；Brief 测试覆盖中文需求检索、受控组件解析、流式分片、越界 id 过滤、并发/频控、请求校验和错误映射；同步测试覆盖四源合并、去重、中文保留、分类校验、`overrides` 与幂等 CLI。界面在无头 Chrome 中接入 DSH 的真实浅色/深色主题变量，对发现页、选品台的空白校验、分片流式生成、收藏、进入详情再返回，以及 1280 px / 390 px 两种宽度做了冒烟检查；选品台数据由本地 mock 提供，未连接真实模型。

DSH `0.4.0-rc.1` 适配验证：在隔离的临时 profile 中安装并启动 Web 实例，确认插件通过版本兼容检查、侧栏 `Jithub` 可打开、764 款目录卡片与详情页实时 GitHub 数据正常；AI 选品在无模型凭据时显示可恢复的错误提示与本地候选。该隔离环境未配置凭据，因此没有验证真实模型生成。

## 许可

- 本插件原创代码：MIT，见 [LICENSE](LICENSE)。
- Jithub 上游代码与整理数据：MIT，见 [LICENSE-JITHUB.txt](LICENSE-JITHUB.txt) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 生成式选品台的设计灵感来自 [thesysdev/openui](https://github.com/thesysdev/openui)（MIT）；本仓库未内置或依赖 OpenUI 的代码。
- 界面打磨参考 [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)（MIT）；本仓库未打包其代码或数据。
- 目录中提及的应用名称、图标、截图与商标归各自权利人所有。
