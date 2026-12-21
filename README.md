# Jithub for DeepSeek Harness

> **像逛应用商店一样逛 GitHub。** 把开源桌面软件做成一家可以慢慢逛的店，直接开在 DeepSeek Harness 里。

## 这个项目主要做什么

**Jithub for DeepSeek Harness 是一个 DSH 插件，把 GitHub 上值得一试的开源桌面应用整理成应用商店，让「找工具」变成「逛商店」。**

打开 DSH 左侧栏的 **Jithub**，你可以：

- 从 **404 款桌面应用**的内置目录开始逛，每款都有中文简介、分类、GitHub 星标与 Windows 安装包入口；
- 按 **13 个分类**发现工具，或查看热门排行与最近更新；
- 打开应用详情，实时读取 GitHub 上的最新 Release、项目说明与截图，按设备系统挑选安装包；
- 内置目录不够逛时，直接搜索 **整个 GitHub 的公开仓库**；
- 把感兴趣的项目收藏到本机浏览器。

一句话总结：**它负责帮你发现、了解并找到开源软件的官方安装包；真正的下载由 GitHub 官方 Release 页面完成。**

它**不是**一个安装器，不会替用户执行下载来的程序，也不会修改 GitHub 上的 Star、Issue 或仓库内容。

### English overview

**Jithub for DeepSeek Harness** is a community DSH plugin that turns GitHub discovery into a storefront inside the DeepSeek Harness sidebar. It bundles a snapshot of 404 open-source desktop apps with Chinese summaries and categories, shows live release metadata and download links from GitHub, supports searching public GitHub repositories, and keeps favorites in browser local storage. Downloads are always handed off to official GitHub release links; the plugin does not install binaries or write to GitHub.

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

## 能做什么

- **发现**：每日精选轮播、13 个分类入口、GitHub 星标热门排行、近期活跃项目。
- **全部应用**：内置 **404 款**开源桌面应用，每款都有中文简介；可按分类筛选，按星标、更新时间或名称排序。
- **实时详情**：打开应用详情时，从 GitHub 读取最新的仓库星标、Forks、最近更新与最新正式 Release，并展示项目介绍、Topics、项目截图和更新说明。
- **安装包选择**：按 Windows / macOS / Linux / Android / iOS 归类安装包；对 Windows 优先推荐 x64 安装程序，显示文件大小、下载次数与可用的 SHA-256 校验值。点击下载只在浏览器打开 GitHub 官方链接，不自动执行或安装。
- **探索 GitHub**：内置目录不够逛时，直接搜索整个 GitHub 的公开仓库（按星标排序），实时发现更多开源项目。
- **我的收藏**：点卡片上的爱心即可收藏，保存在本机浏览器 `localStorage`，不上传、不占用 GitHub 星标。
- **搜索**：顶部搜索框支持 `Ctrl + K`（macOS 为 `⌘ K`）聚焦，可在精选目录内即时过滤；按 Enter 直接跳到 GitHub 实时搜索。

## 安装与打开

在 DeepSeek Harness 中通过插件管理安装本仓库或对应发布包，启用后按提示重启一次。仓库根目录就是可安装的插件包，`package.json` 已声明 `dsh.bundle`，Host 与 Client 都是纯 JavaScript，**无需编译或安装运行时依赖**。

重启后，在 DSH 左侧栏点击 **Jithub**（蓝色购物袋图标）即可进入应用商店。

> 首次安装或更新插件后，如果 DSH 提示需要重启，请重启 DeepSeek Harness 让 Host 路由与 Client 页面生效。

## 它是怎么工作的

- **Host（[index.js](index.js)）**：注册三个只读 HTTP 路由：
  - `/jithub/api/catalog`：返回随插件打包的应用目录快照；
  - `/jithub/api/repo`：读取公开仓库信息与最新正式 Release；
  - `/jithub/api/search`：搜索公开 GitHub 仓库（按星标排序）。
- **Client（[client.js](client.js)）**：通过 DSH 的 `window.__ModuleLoader__` 懒加载，向 `main` 注册主页面、向 `sidebar.panellist` 注册侧栏入口。界面只使用 DSH 的主题颜色变量，应用图标与分类装饰色属于展示素材。
- **数据（[data/apps.json](data/apps.json)）**：2026-12-18 整理的目录快照，共 404 款应用，包含中文简介、分类、星标、截图、图标与官方下载信息。目录快照可离线浏览；实时功能需要网络。

### 数据与网络边界

- 应用目录是随插件打包的快照，因此离线也能发现、分类、搜索和查看目录内的下载信息。
- 「探索 GitHub」「最新发布」「实时 Stars」会访问 GitHub REST API。Host 端优先调用本机已登录的 `gh` CLI（速率额度更高），未安装、未登录或调用失败时回退到公开 API。全部请求只读，不读取或输出任何令牌。
- 实时接口只展示**公开仓库**，拒绝 `is:private` / `is:internal` 这类范围条件；搜索最多翻到 GitHub 公开开放的翻页上限。
- 目录数据部分来自 [GetFoss](https://github.com/Setups-Works/getfoss) 与 [Scoop](https://scoop.sh/)；详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 收藏仅保存在浏览器的 `localStorage`，不上传，也不会同步到其他设备。
- 插件不下载文件、不写入系统目录、不修改 GitHub 上的任何内容；所有外部打开动作都由用户主动点击，下载走 GitHub 官方 Release。

## 与上游 Jithub 的关系

| | 上游 Jithub | 本仓库 |
| --- | --- | --- |
| 形态 | 独立桌面应用（Rust / Tauri / React） | DeepSeek Harness 侧栏插件（Host ESM + Web Client） |
| 定位 | 浏览、发现并管理开源桌面软件 | 在 DSH 中提供发现、搜索、详情与官方下载入口 |
| 数据 | 自建应用目录与整理流程 | 沿用 MIT 许可下的目录思路与部分整理成果，并附带快照 |
| 行为 | 上游桌面端功能以该项目为准 | 不自动安装或管理下载任务，只跳转官方链接 |

两者不是同一个项目，也没有官方隶属关系。上游问题请反馈给 [Jensen-AI-dot/Jithub](https://github.com/Jensen-AI-dot/Jithub)；这个 DSH 改编版的问题欢迎提到本仓库的 Issues。

## 已知边界

- 内置目录以 Windows 桌面应用为主；其它系统的项目可以通过「探索 GitHub」找到。
- 目录快照里的星标数和版本号是整理时数据，详情页会实时刷新；无 GitHub 网络时实时区会提示失败，但快照内容仍可浏览。
- 不提供应用安装、卸载、更新或镜像下载；真实下载由 GitHub 官方页面完成，请自行核对来源与校验值。
- 应用图标、截图、README 内容归各自作者所有，部分项目可能删改资源导致图片回退或说明为英文原文。
- 实时搜索受 GitHub 速率与结果上限约束；超出上限时界面会明确提示已到可翻页的终点。

## 开发与验证

本包无构建步骤、无第三方运行时依赖，Host 为纯 ESM，Client 为 DSH `window.__ModuleLoader__` 懒加载模块。

```powershell
git clone https://github.com/KratosLee-6/dsh-plugin-jithub.git
cd dsh-plugin-jithub
npm test
npm run check
```

本地开发时在 DSH 的「插件 → 添加」中选择本目录，或使用插件管理工具安装本地 bundle。测试覆盖目录完整性、输入校验、GitHub 返回映射、只读路由与注册清理；界面曾用 React Test Renderer 对发现、详情、收藏、搜索与分页流程做冒烟验证。

## 许可

- 本插件原创代码：MIT，见 [LICENSE](LICENSE)。
- Jithub 上游代码与整理数据：MIT，见 [LICENSE-JITHUB.txt](LICENSE-JITHUB.txt) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 目录中提及的应用名称、图标、截图与商标归各自权利人所有。
