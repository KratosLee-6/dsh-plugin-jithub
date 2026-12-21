# Jithub for DeepSeek Harness

**像逛应用商店一样逛 GitHub。** Jithub 把开源桌面应用整理成一座装在 DeepSeek Harness 里的应用商店：发现值得一试的项目、按分类浏览、看中文简介与截图，再挑一个适合当前系统的安装包，跳转到 GitHub 官方 Release 下载。

本插件是 [Jensen-AI-dot/Jithub](https://github.com/Jensen-AI-dot/Jithub) 的 DSH 移植版，沿用其 MIT 许可下的应用目录思路与整理成果，界面与 Host 桥接为 DSH 重新实现。

## 能做什么

- **发现**：每日精选轮播、13 个分类入口、GitHub 星标热门排行、近期活跃项目。
- **全部应用**：内置 **404 款** 开源桌面应用（Windows 可安装），每款都有中文简介；可按分类筛选，按星标、更新时间或名称排序。
- **实时详情**：打开应用详情时，从 GitHub 读取最新的仓库星标、Forks、最近更新与最新正式 Release，并展示项目介绍、Topics、项目截图和更新说明。
- **安装包选择**：按 Windows / macOS / Linux / Android / iOS 归类安装包；对 Windows 优先推荐 x64 安装程序，显示文件大小、下载次数与可用的 SHA-256 校验值。点击下载只在默认浏览器打开 GitHub 官方链接，不自动执行或安装。
- **探索 GitHub**：内置目录不够逛时，直接搜索整个 GitHub 公共仓库（按星标排序），实时发现更多开源项目。
- **我的收藏**：点卡片上的爱心即可收藏，保存在本机浏览器 `localStorage`，不上传、不占用 GitHub 星标。
- **搜索**：顶部搜索框支持 `Ctrl + K`（macOS 为 `⌘ K`）聚焦，可在精选目录内即时过滤；按 Enter 直接跳到 GitHub 实时搜索。

## 在哪里打开

安装并启用插件后，在 DSH 左侧栏点击 **Jithub**（购物袋图标）即可进入主页面。首次安装或更新本包后，如果 DSH 提示需要重启，请重启一次 DeepSeek Harness 让 Host 路由与 Client 页面生效。页面里的应用截图、图标和头像来自项目作者在 GitHub 上公开的资源；若图片加载失败，会回退为按分类着色的应用首字图标。

## 数据与网络

- 应用目录是随插件打包的快照（2026-12-18 整理），因此离线也能发现、分类、搜索和查看目录内的下载信息。
- 「探索 GitHub」「最新发布」「实时 Stars」会访问 GitHub REST API。Host 端优先调用本机已登录的 `gh` CLI（速率额度更高），未安装或未登录时回退到公开 API。全部请求只读，不读取或输出任何令牌。
- GitHub 提供的目录数据来自 [GetFoss](https://github.com/Setups-Works/getfoss) 与 [Scoop](https://scoop.sh/)；详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- Host 只注册以下只读路由：`/jithub/api/catalog`、`/jithub/api/repo`、`/jithub/api/search`。插件不下载文件、不写入系统目录、不修改 GitHub 上的任何内容。

## 局限

- 内置目录以 Windows 桌面应用为主；其它系统的项目可以通过「探索 GitHub」找到。
- 目录快照里的星标数和版本号是整理时数据，详情页会实时刷新；无 GitHub 网络时实时区会提示失败，但快照内容仍可浏览。
- 不提供应用安装、卸载、更新或镜像下载；真实下载在浏览器里由 GitHub 官方页面完成，请自行核对来源与校验值。
- 应用图标、截图、README 内容归各自作者所有，部分项目可能删改资源导致图片回退或说明为英文原文。

## 开发与验证

本包无构建步骤、无第三方运行时依赖，Host 为纯 ESM，Client 为 DSH `window.__ModuleLoader__` 懒加载模块。

```powershell
cd dsh-plugin-jithub
npm test
npm run check
```

本地开发时在 DSH 的「插件 → 添加」中选择本目录，或使用插件管理工具安装本地 bundle。

## 许可

- 插件代码：MIT，见 [LICENSE](LICENSE)。
- Jithub 上游代码与整理数据：MIT，见 [LICENSE-JITHUB.txt](LICENSE-JITHUB.txt) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
