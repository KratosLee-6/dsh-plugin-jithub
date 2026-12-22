# 更新记录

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
