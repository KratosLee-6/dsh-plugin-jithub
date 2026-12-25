/**
 * Jithub for DeepSeek Harness — browser half.
 *
 * A storefront for open-source desktop apps: discover, browse by category,
 * search the curated catalog, explore live GitHub search, inspect release
 * assets and keep local favorites. The Host serves all network data.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-jithub',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const API = '/jithub/api'
    const FAVORITES_KEY = 'jithub.dsh.favorites.v1'
    const HERO_ROTATE_MS = 9000

    const CATEGORIES = [
      { id: 'all', label: '全部应用', icon: 'apps', blurb: '逛完整座应用商店', gradient: 'linear-gradient(145deg,#60a5fa,#4338ca)' },
      { id: 'ai', label: '人工智能', icon: 'sparkles', blurb: '本地模型、对话与知识助手', gradient: 'linear-gradient(145deg,#a78bfa,#6d28d9)' },
      { id: 'developer', label: '开发工具', icon: 'code', blurb: '编辑器、终端与 API 工具', gradient: 'linear-gradient(145deg,#60a5fa,#1d4ed8)' },
      { id: 'productivity', label: '效率办公', icon: 'note', blurb: '笔记、文档与任务管理', gradient: 'linear-gradient(145deg,#fbbf24,#d97706)' },
      { id: 'system', label: '系统工具', icon: 'monitor', blurb: '桌面增强、文件与系统维护', gradient: 'linear-gradient(145deg,#22d3ee,#0e7490)' },
      { id: 'media', label: '影音播放', icon: 'play', blurb: '播放器、录屏与音视频创作', gradient: 'linear-gradient(145deg,#fb7185,#be123c)' },
      { id: 'network', label: '网络传输', icon: 'globe', blurb: '传输、同步、下载与远程连接', gradient: 'linear-gradient(145deg,#34d399,#047857)' },
      { id: 'graphics', label: '图形设计', icon: 'image', blurb: '图片、设计与三维创作', gradient: 'linear-gradient(145deg,#f0abfc,#a21caf)' },
      { id: 'reading', label: '阅读学习', icon: 'book', blurb: '阅读器、辞典与知识工具', gradient: 'linear-gradient(145deg,#fdba74,#c2410c)' },
      { id: 'privacy', label: '安全隐私', icon: 'shield', blurb: '密码、代理与隐私保护', gradient: 'linear-gradient(145deg,#94a3b8,#334155)' },
      { id: 'servers', label: '服务器', icon: 'server', blurb: '自托管服务与运维面板', gradient: 'linear-gradient(145deg,#a3e635,#3f6212)' },
      { id: 'communication', label: '聊天通讯', icon: 'chat', blurb: '邮件、聊天与协作', gradient: 'linear-gradient(145deg,#38bdf8,#0369a1)' },
      { id: 'games', label: '游戏娱乐', icon: 'gamepad', blurb: '游戏工具与桌面娱乐', gradient: 'linear-gradient(145deg,#f472b6,#9d174d)' },
      { id: 'other', label: '其他应用', icon: 'box', blurb: '更多值得一试的开源项目', gradient: 'linear-gradient(145deg,#cbd5e1,#64748b)' },
    ]
    const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))
    const PLATFORM_LABELS = { windows: 'Windows', macos: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS', other: '其他文件' }
    const PLATFORM_ORDER = ['windows', 'macos', 'linux', 'android', 'ios', 'other']
    const FEATURED_IDS = ['rustdesk/rustdesk', 'lively-community/lively', 'microsoft/powertoys', 'localsend/localsend']
    const EXPLORE_SUGGESTIONS = ['markdown editor', 'music player', 'self-hosted', 'topic:windows-desktop', 'local-first', 'AI agent']
    const PICK_EXAMPLES = [
      '我想找一款免费开源的录屏工具，用来录课程视频，Windows 电脑，希望操作简单。',
      '想要一个本地优先、支持 Markdown 的笔记或知识管理工具，最好界面清爽。',
      '想在同一局域网里给手机和电脑互传文件，不要靠聊天软件。',
      '想找一款开源密码管理器，数据保存在本地，Windows 上能用。',
    ]

    const CSS = `
.jh-root{height:100%;overflow-y:auto;overflow-x:hidden;scroll-padding-top:128px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font:13px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
.jh-root *{box-sizing:border-box}
.jh-root button,.jh-root input{font-family:inherit}
.jh-root ::selection{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent)}
.jh-shell{min-height:100%;display:flex;flex-direction:column}
.jh-top{position:sticky;top:0;z-index:30;background:color-mix(in srgb,var(--dsw-alias-bg-base) 88%,transparent);backdrop-filter:blur(18px) saturate(1.2);border-bottom:1px solid var(--dsw-alias-border-l1)}
.jh-top-inner{max-width:1220px;margin:0 auto;padding:13px 28px 0;display:flex;align-items:center;gap:20px}
.jh-brand{display:inline-flex;align-items:center;gap:10px;border:0;background:transparent;color:inherit;cursor:pointer;padding:0;flex:none;text-align:left}
.jh-brand:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:4px;border-radius:9px}
.jh-brand-name{display:block;font-size:19px;line-height:1.1;font-weight:750;letter-spacing:-.03em}
.jh-brand-sub{display:block;margin-top:3px;font-size:11.5px;line-height:1.2;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.jh-search{flex:1;min-width:180px;max-width:560px;margin:0 auto;display:flex;align-items:center;gap:8px;height:40px;padding:0 11px 0 13px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);transition:border-color .16s,box-shadow .16s,background .16s}
.jh-search:hover{border-color:var(--dsw-alias-border-l2)}
.jh-search:focus-within{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent);background:var(--dsw-alias-bg-layer-2)}
.jh-search>svg{flex:none;color:var(--dsw-alias-label-secondary)}
.jh-search input{flex:1;min-width:0;height:100%;border:0;outline:0;background:transparent;color:var(--dsw-alias-label-primary);font-size:13.5px}
.jh-search input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.9}
.jh-kbd{flex:none;font-size:11.5px;line-height:1;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:3px 5px;background:var(--dsw-alias-bg-layer-2);white-space:nowrap}
.jh-search-clear{flex:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border:0;border-radius:99px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.jh-search-clear:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.jh-top-badge{display:inline-flex;align-items:center;gap:6px;flex:none;font-size:12px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.jh-live-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 18%,transparent)}
.jh-tabs{max-width:1220px;margin:0 auto;padding:0 28px;display:flex;align-items:center;flex-wrap:wrap;gap:2px}
.jh-tabs::-webkit-scrollbar{display:none}
.jh-tab{appearance:none;border:0;border-bottom:2px solid transparent;background:transparent;padding:11px 12px 10px;display:inline-flex;align-items:center;gap:7px;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:550;cursor:pointer;white-space:nowrap;transition:color .14s,border-color .14s}
.jh-tab:hover{color:var(--dsw-alias-label-primary)}
.jh-tab[aria-current="page"]{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-brand-primary);font-weight:650}
.jh-tab-count{font-size:11.5px;line-height:1;font-weight:600;padding:3px 6px;border-radius:99px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1)}
.jh-tab[aria-current="page"] .jh-tab-count{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent);color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 25%,transparent)}
.jh-progress{height:2px;width:100%;overflow:hidden;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);position:relative}
.jh-progress::after{content:"";position:absolute;top:0;bottom:0;left:-35%;width:35%;border-radius:99px;background:var(--dsw-alias-brand-primary);animation:jh-slide 1.15s cubic-bezier(.4,0,.2,1) infinite}
.jh-inline-progress{height:2px;border-radius:2px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;position:relative}
.jh-inline-progress::after{content:"";position:absolute;top:0;bottom:0;left:-35%;width:35%;border-radius:99px;background:var(--dsw-alias-brand-primary);animation:jh-slide 1.15s cubic-bezier(.4,0,.2,1) infinite}
.jh-page{flex:1;width:100%;max-width:1220px;margin:0 auto;padding:26px 28px 58px}
.jh-section{margin-top:34px}
.jh-section:first-child{margin-top:0}
.jh-section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:15px}
.jh-section-title{margin:0;font-size:19px;line-height:1.25;font-weight:700;letter-spacing:-.02em;display:flex;align-items:center;gap:8px}
.jh-section-title>svg{color:var(--dsw-alias-label-secondary)}
.jh-section-sub{margin:5px 0 0;font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.jh-link-btn{display:inline-flex;align-items:center;gap:4px;padding:4px 0;border:0;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}
.jh-link-btn:hover{color:var(--dsw-alias-label-primary)}
.jh-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:37px;padding:0 16px;border-radius:10px;border:1px solid transparent;font:inherit;font-size:13px;font-weight:600;line-height:1;white-space:nowrap;text-decoration:none;cursor:pointer;transition:background .15s,border-color .15s,color .15s,transform .12s,opacity .15s}
.jh-btn:active{transform:scale(.985)}
.jh-btn:focus-visible,.jh-link-btn:focus-visible,.jh-tab:focus-visible,.jh-cat:focus-visible,.jh-heart:focus-visible,.jh-chip-btn:focus-visible,.jh-thumb:focus-visible,.jh-plat:focus-visible,.jh-hero-dot:focus-visible,.jh-hero-toggle:focus-visible,.jh-card-open:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.jh-btn:disabled{opacity:.5;cursor:default}
.jh-btn-primary{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-color:var(--dsw-alias-label-primary)}
.jh-btn-primary:hover{opacity:.88}
.jh-btn-secondary{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}
.jh-btn-secondary:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.jh-btn-ghost{background:transparent;color:var(--dsw-alias-label-secondary)}
.jh-btn-ghost:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.jh-btn-sm{height:31px;padding:0 11px;font-size:12px;border-radius:8px}
.jh-btn-icon{width:32px;height:32px;padding:0;flex:none}
.jh-hero{position:relative;overflow:hidden;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(260px,.85fr);gap:26px;min-height:308px;padding:32px 36px;border-radius:24px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.jh-hero-copy{position:relative;z-index:1;min-width:0;align-self:center}
.jh-eyebrow{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent);color:var(--dsw-alias-brand-primary);font-size:12px;line-height:1;font-weight:650;letter-spacing:.02em}
.jh-hero-title-row{display:flex;align-items:center;gap:16px;margin:17px 0 11px}
.jh-hero-title{margin:0;font-size:38px;line-height:1.08;letter-spacing:-.035em;font-weight:760;overflow-wrap:anywhere}
.jh-hero-tagline{margin:8px 0 0;font-size:16px;line-height:1.55;font-weight:550;color:var(--dsw-alias-label-primary);max-width:540px}
.jh-hero-desc{margin:11px 0 0;max-width:570px;font-size:13px;line-height:1.68;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.jh-chip-row{display:flex;flex-wrap:wrap;gap:7px;margin-top:16px}
.jh-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:7px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5.5%,transparent);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.3;white-space:nowrap}
.jh-chip-brand{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent)}
.jh-chip-repo{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.jh-hero-actions{display:flex;align-items:center;flex-wrap:wrap;gap:9px;margin-top:22px}
.jh-hero-art{position:relative;z-index:1;min-width:0;display:flex;align-items:center;justify-content:center}
.jh-hero-shot{position:relative;width:100%;max-width:455px;border-radius:16px;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);transition:border-color .16s}
.jh-hero:hover .jh-hero-shot{border-color:var(--dsw-alias-border-l2)}
.jh-shot-bar{height:25px;display:flex;align-items:center;gap:5px;padding:0 10px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.jh-shot-dot{width:7px;height:7px;border-radius:50%;background:color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent)}
.jh-hero-shot>img{display:block;width:100%;aspect-ratio:16/9.6;object-fit:cover;object-position:top center;background:var(--dsw-alias-bg-layer-2)}
.jh-hero-orb{width:178px;height:178px;border-radius:42px;display:flex;align-items:center;justify-content:center;background:var(--jh-art-gradient,linear-gradient(145deg,#60a5fa,#4338ca))}
.jh-hero-orb .jh-appicon{box-shadow:none}
.jh-hero-dots{position:absolute;right:22px;bottom:5px;z-index:2;display:flex;align-items:center;gap:0}
.jh-hero-dot{width:24px;height:24px;padding:0;border:0;border-radius:99px;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.jh-hero-dot::before{content:"";width:6px;height:6px;border-radius:99px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 26%,transparent);transition:width .2s,background .2s}
.jh-hero-dot[aria-current="true"]::before{width:20px;background:var(--dsw-alias-label-primary)}
.jh-hero-toggle{width:24px;height:24px;padding:0;margin-right:2px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--dsw-alias-border-l1);border-radius:99px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 75%,transparent);color:var(--dsw-alias-label-secondary);cursor:pointer}
.jh-hero-toggle:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.jh-cat-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(156px,1fr));gap:10px}
.jh-cat{display:flex;align-items:center;gap:11px;min-width:0;padding:11px 12px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:inherit;cursor:pointer;text-align:left;transition:transform .16s,border-color .16s,background .16s}
.jh-cat:hover{transform:translateY(-1px);border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.jh-cat-icon{width:35px;height:35px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;flex:none;color:#fff;background:var(--jh-cat-gradient)}
.jh-cat-text{min-width:0}
.jh-cat-name{display:block;font-size:12.5px;line-height:1.3;font-weight:620;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.jh-cat-count{display:block;margin-top:2px;font-size:11.5px;line-height:1.2;color:var(--dsw-alias-label-secondary)}
.jh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:13px}
.jh-card{position:relative;display:flex;flex-direction:column;min-width:0;padding:0;border-radius:16px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);transition:border-color .16s,background .16s}
.jh-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}
.jh-card-open{appearance:none;width:100%;height:100%;display:flex;flex-direction:column;gap:11px;padding:15px;border:0;border-radius:inherit;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.jh-card-open:focus-visible{outline-offset:-2px}
.jh-card-top{display:flex;align-items:center;gap:11px;min-width:0;padding-right:28px}
.jh-card-head{flex:1;min-width:0}
.jh-card-title{margin:0;font-size:14.5px;line-height:1.3;font-weight:650;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.jh-card-sub{display:flex;align-items:center;gap:6px;margin-top:4px;min-width:0;font-size:12px;line-height:1.2;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.jh-card-sub-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);opacity:.75}
.jh-card-summary{margin:0;min-height:39px;font-size:12.5px;line-height:1.56;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.jh-card-foot{display:flex;align-items:center;gap:11px;margin-top:auto;min-width:0;font-size:12px;line-height:1.3;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden}
.jh-meta-item{display:inline-flex;align-items:center;gap:4px;flex:none}
.jh-meta-item.jh-meta-grow{min-width:0;flex:0 1 auto}
.jh-meta-item.jh-meta-right{margin-left:auto;min-width:0}
.jh-meta-ellipsis{overflow:hidden;text-overflow:ellipsis}
.jh-appicon{display:inline-flex;align-items:center;justify-content:center;flex:none;overflow:hidden;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);box-shadow:inset 0 0 0 1px color-mix(in srgb,#fff 6%,transparent)}
.jh-appicon img{display:block;width:76%;height:76%;object-fit:contain}
.jh-appicon.jh-appicon-avatar img{width:100%;height:100%;object-fit:cover}
.jh-appicon-fallback{color:#fff;font-weight:750;line-height:1;border:0;background:var(--jh-art-gradient,linear-gradient(145deg,#60a5fa,#4338ca));text-shadow:0 1px 2px rgba(0,0,0,.15);box-shadow:none}
.jh-heart{flex:none;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:0;border-radius:99px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background .15s,color .15s,transform .12s}
.jh-heart:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent);color:var(--dsw-alias-state-error-primary)}
.jh-heart:active{transform:scale(.88)}
.jh-heart[aria-pressed="true"]{color:var(--dsw-alias-state-error-primary)}
.jh-card-heart{position:absolute;top:12px;right:12px;z-index:2}
.jh-toolbar{display:flex;flex-direction:column;gap:14px;margin-bottom:17px}
.jh-toolbar-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.jh-chips{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.jh-chip-btn{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:99px;padding:5px 11px;font-size:12px;line-height:1.3;cursor:pointer;white-space:nowrap;transition:background .14s,color .14s,border-color .14s}
.jh-chip-btn:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.jh-chip-btn[aria-pressed="true"]{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-color:var(--dsw-alias-label-primary);font-weight:600}
.jh-select{appearance:none;height:33px;padding:0 30px 0 11px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer;outline:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 15px) 14px,calc(100% - 11px) 14px;background-size:4px 4px,4px 4px;background-repeat:no-repeat}
.jh-select:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.jh-result-line{font-size:12.5px;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:7px;flex-wrap:wrap;overflow-wrap:anywhere}
.jh-result-line strong{color:var(--dsw-alias-label-primary);font-weight:650}
.jh-view-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:19px;flex-wrap:wrap}
.jh-view-title{margin:0;font-size:26px;line-height:1.2;letter-spacing:-.03em;font-weight:740}
.jh-view-sub{margin:7px 0 0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.6;max-width:680px}
.jh-empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:62px 24px;border:1px dashed var(--dsw-alias-border-l2);border-radius:18px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 68%,transparent)}
.jh-empty-icon{display:flex;align-items:center;justify-content:center;width:54px;height:54px;border-radius:16px;margin-bottom:14px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1)}
.jh-empty h3{margin:0 0 6px;font-size:15.5px;font-weight:650;letter-spacing:-.01em}
.jh-empty p{margin:0 0 16px;max-width:460px;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:1.65}
.jh-error-box{display:flex;align-items:flex-start;gap:11px;padding:14px 16px;border-radius:13px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);font-size:12.5px;line-height:1.55}
.jh-error-box>svg{flex:none;margin-top:2px}
.jh-error-box strong{display:block;color:var(--dsw-alias-label-primary);font-weight:650;margin-bottom:2px}
.jh-warn-box{display:flex;align-items:flex-start;gap:8px;padding:10px 11px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:12px;line-height:1.55}
.jh-warn-box>svg{flex:none;margin-top:2px}
.jh-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;padding:74px 20px;color:var(--dsw-alias-label-secondary);font-size:12.5px}
.jh-spinner{width:22px;height:22px;border-radius:50%;border:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);border-top-color:var(--dsw-alias-brand-primary);animation:jh-spin .8s linear infinite}
.jh-explore-hero{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:17px 19px;border:1px solid var(--dsw-alias-border-l1);border-radius:17px;background:var(--dsw-alias-bg-layer-1);margin-bottom:20px}
.jh-explore-hero-icon{width:44px;height:44px;border-radius:13px;display:flex;align-items:center;justify-content:center;flex:none;color:#fff;background:linear-gradient(145deg,#38bdf8,#4338ca)}
.jh-explore-hero-copy{flex:1;min-width:190px}
.jh-explore-hero-copy h2{margin:0;font-size:15px;font-weight:650}
.jh-explore-hero-copy p{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55}
.jh-explore-form{display:flex;align-items:center;gap:8px;flex:1.2;min-width:260px}
.jh-input{flex:1;min-width:0;height:37px;padding:0 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none;transition:border-color .15s,box-shadow .15s}
.jh-input::placeholder{color:var(--dsw-alias-label-secondary)}
.jh-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.jh-suggestions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.jh-explore-foot{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:22px;flex-wrap:wrap}
.jh-detail-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:13px}
.jh-detail-hero{position:relative;overflow:hidden;display:flex;align-items:flex-start;gap:22px;padding:25px 27px;border:1px solid var(--dsw-alias-border-l1);border-radius:22px;background:var(--dsw-alias-bg-layer-1)}
.jh-detail-hero-copy{flex:1;min-width:0}
.jh-detail-title{margin:0;font-size:29px;line-height:1.15;letter-spacing:-.025em;font-weight:750;overflow-wrap:anywhere}
.jh-detail-tagline{margin:8px 0 0;font-size:15px;line-height:1.55;font-weight:520;color:var(--dsw-alias-label-primary);max-width:760px}
.jh-detail-desc{margin:10px 0 0;max-width:780px;font-size:13px;line-height:1.68;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.jh-detail-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:17px}
.jh-factbar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.jh-fact{padding:13px 16px;border-right:1px solid var(--dsw-alias-border-l1);min-width:0}
.jh-fact:last-child{border-right:0}
.jh-fact-label{display:flex;align-items:center;gap:5px;font-size:12px;line-height:1.3;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.jh-fact-value{margin-top:5px;font-size:15px;line-height:1.25;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.jh-detail-grid{display:grid;grid-template-columns:minmax(270px,326px) minmax(0,1fr);gap:17px;align-items:start;margin-top:17px}
.jh-download-card{position:sticky;top:116px}
.jh-panel{border:1px solid var(--dsw-alias-border-l1);border-radius:18px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;min-width:0}
.jh-panel-pad{padding:18px 19px}
.jh-panel-title{display:flex;align-items:center;gap:7px;margin:0;font-size:14px;line-height:1.3;font-weight:650;letter-spacing:-.01em}
.jh-panel-title>svg{color:var(--dsw-alias-label-secondary)}
.jh-panel-sub{margin:6px 0 0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.jh-download-status{display:flex;align-items:flex-start;gap:6px;margin-top:12px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.jh-download-status>svg{flex:none;margin-top:1px}
.jh-download-status.jh-ok{color:var(--dsw-alias-state-success-primary)}
.jh-download-status.jh-warn{color:var(--dsw-alias-state-warn-primary)}
.jh-download-status.jh-err{color:var(--dsw-alias-state-error-primary)}
.jh-platform-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-top:13px}
.jh-plat{appearance:none;display:inline-flex;align-items:center;gap:5px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);padding:5px 9px;font-size:12px;line-height:1.3;cursor:pointer}
.jh-plat:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.jh-plat[aria-pressed="true"]{background:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-weight:600}
.jh-asset-list{display:flex;flex-direction:column;gap:8px;margin-top:11px}
.jh-asset{padding:11px 12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);min-width:0}
.jh-asset.jh-recommended{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 42%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-1))}
.jh-asset-name{font-size:12px;line-height:1.5;font-weight:620;overflow-wrap:anywhere;word-break:break-word}
.jh-asset-meta{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:6px;font-size:11.5px;line-height:1.3;color:var(--dsw-alias-label-secondary)}
.jh-badge{display:inline-flex;align-items:center;padding:2px 6px;border-radius:5px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-size:12px;line-height:1.3;font-weight:650;letter-spacing:.01em;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.jh-badge-accent{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent)}
.jh-asset-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:9px}
.jh-asset-actions .jh-btn{height:29px;padding:0 10px;font-size:12px;border-radius:7px}
.jh-asset-actions .jh-btn-icon{width:29px;padding:0}
.jh-checksum{display:flex;align-items:center;gap:6px;min-width:0;margin-top:8px;color:var(--dsw-alias-label-secondary);font-size:11.5px}
.jh-checksum>span{flex:none;font-weight:600}
.jh-checksum code{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:2px 6px;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);font:11px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace}
.jh-download-tip{margin-top:11px;padding-top:11px;border-top:1px solid var(--dsw-alias-border-l1);font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.jh-download-tip a{color:var(--dsw-alias-label-primary)}
.jh-main-stack{display:flex;flex-direction:column;gap:15px;min-width:0}
.jh-gallery{border:1px solid var(--dsw-alias-border-l1);border-radius:18px;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.jh-gallery-main{position:relative;width:100%;aspect-ratio:16/9;max-height:445px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.jh-gallery-main img{display:block;width:100%;height:100%;object-fit:cover;object-position:top center}
.jh-gallery-thumbs{display:flex;gap:8px;padding:10px 11px;overflow-x:auto}
.jh-thumb{flex:none;width:92px;height:54px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-1);cursor:pointer;opacity:.64;transition:opacity .15s,border-color .15s}
.jh-thumb:hover{opacity:.9}
.jh-thumb[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);opacity:1}
.jh-thumb img{display:block;width:100%;height:100%;object-fit:cover;object-position:top center}
.jh-about-text{margin:11px 0 0;font-size:13px;line-height:1.78;color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow-wrap:anywhere}
.jh-subhead{margin:17px 0 0;font-size:12px;line-height:1.3;font-weight:650;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.jh-topics{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.jh-topic{padding:2px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55}
.jh-link-row{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin-top:15px}
.jh-text-link{display:inline-flex;align-items:center;gap:4px;color:var(--dsw-alias-label-primary);font-size:12px;text-decoration:none;padding:4px 0}
.jh-text-link:hover{text-decoration:underline;text-underline-offset:3px}
.jh-release-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.jh-release-body{margin:11px 0 0;max-height:260px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.7;color:var(--dsw-alias-label-secondary)}
.jh-pick-view{display:flex;flex-direction:column;gap:17px}
.jh-pick-view .jh-view-head{margin-bottom:0}
.jh-pick-composer{padding:20px 22px 17px;border-radius:21px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 32%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-1)}
.jh-pick-composer>*{position:relative;z-index:1}
.jh-pick-comp-head{display:flex;align-items:center;gap:10px}
.jh-pick-orb{width:36px;height:36px;border-radius:11px;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;background:linear-gradient(145deg,#60a5fa,#7c3aed)}
.jh-pick-comp-title{font-size:14px;font-weight:650;letter-spacing:-.01em;line-height:1.35}
.jh-pick-comp-sub{font-size:12px;color:var(--dsw-alias-label-secondary);margin-top:2px;line-height:1.5}
.jh-pick-need{display:block;width:100%;min-height:88px;margin-top:13px;resize:vertical;padding:12px 14px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:1.7;outline:none;transition:border-color .15s,box-shadow .15s}
.jh-pick-need::placeholder{color:var(--dsw-alias-label-secondary);opacity:.95}
.jh-pick-need:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.jh-pick-need:disabled{opacity:.65}
.jh-pick-need.jh-need-invalid{border-color:var(--dsw-alias-state-error-primary)}
.jh-field-error{display:flex;align-items:center;gap:6px;margin-top:8px;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.5}
.jh-field-error>svg{flex:none}
.jh-pick-comp-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:11px}
.jh-pick-model-note{display:inline-flex;align-items:center;gap:5px;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.jh-pick-count{font-variant-numeric:tabular-nums}
.jh-pick-actions{display:flex;align-items:center;gap:7px}
.jh-pick-examples{display:flex;flex-wrap:wrap;gap:7px;margin-top:14px}
.jh-pick-example{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 72%,transparent);color:var(--dsw-alias-label-secondary);border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;line-height:1.4;cursor:pointer;text-align:left;transition:border-color .15s,color .15s,background .15s}
.jh-pick-example:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.jh-pick-example:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.jh-pick-example:disabled{opacity:.55;cursor:default}
.jh-pick-note-line{display:flex;align-items:flex-start;gap:7px;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin-top:10px}
.jh-pick-note-line>svg{flex:none;margin-top:2px}
.jh-pick-how{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px;margin-top:2px}
.jh-pick-how-step{padding:14px 15px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 75%,transparent)}
.jh-pick-how-num{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 6px;border-radius:7px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);font-size:11.5px;line-height:1;font-weight:700}
.jh-pick-how-step h3{margin:9px 0 4px;font-size:12.5px;font-weight:650;line-height:1.4}
.jh-pick-how-step p{margin:0;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.jh-brief-wrap{display:flex;flex-direction:column;gap:13px}
.jh-brief{padding:25px 27px 22px;border-radius:23px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-1)}
.jh-brief>*{position:relative;z-index:1}
.jh-brief-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.jh-brief-eyebrow{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent);color:var(--dsw-alias-brand-primary);font-size:12px;line-height:1;font-weight:650;letter-spacing:.01em}
.jh-brief-model{font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.5;overflow-wrap:anywhere}
.jh-brief-title{margin:14px 0 0;font-size:30px;line-height:1.18;font-weight:750;letter-spacing:-.03em;overflow-wrap:anywhere}
.jh-brief-sub{margin:9px 0 0;max-width:790px;font-size:14px;line-height:1.72;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;white-space:pre-wrap}
.jh-brief-loading{display:inline-flex;align-items:center;gap:7px;margin-top:11px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.jh-brief-loading .jh-spinner{width:12px;height:12px;border-width:1.5px}
.jh-picks{display:flex;flex-direction:column;gap:10px;margin-top:20px}
.jh-pick-card{display:flex;gap:13px;min-width:0;padding:16px 17px;border-radius:16px;border:1px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-base) 46%,var(--dsw-alias-bg-layer-1));transition:border-color .16s,transform .16s}
.jh-pick-card:first-child{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}
.jh-pick-rank{flex:none;width:27px;padding-top:4px;font:700 11px/1.4 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.06em;color:var(--dsw-alias-brand-primary)}
.jh-pick-body{flex:1;min-width:0}
.jh-pick-head{display:flex;align-items:center;gap:10px;min-width:0}
.jh-pick-heading{flex:1;min-width:0;display:flex;align-items:center;flex-wrap:wrap;gap:7px 9px}
.jh-pick-name{margin:0;font-size:15px;line-height:1.35;font-weight:650;letter-spacing:-.01em;overflow-wrap:anywhere}
.jh-pick-tag{display:inline-flex;align-items:center;padding:3px 7px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent);color:var(--dsw-alias-brand-primary);font-size:11.5px;line-height:1.3;font-weight:650;white-space:nowrap}
.jh-pick-card .jh-heart{width:29px;height:29px}
.jh-pick-reason{margin:7px 0 0;font-size:13px;line-height:1.72;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;white-space:pre-wrap}
.jh-pick-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px 11px;margin-top:9px;font-size:12px;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.jh-pick-card-foot{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:11px}
.jh-pick-notes{display:flex;flex-direction:column;gap:7px;margin-top:15px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1)}
.jh-pick-note{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.jh-pick-note>svg{flex:none;margin-top:2px;color:var(--dsw-alias-brand-primary)}
.jh-brief-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:16px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.jh-skel{height:112px;border-radius:16px;border:1px solid var(--dsw-alias-border-l1);background:linear-gradient(100deg,var(--dsw-alias-bg-layer-1) 30%,var(--dsw-alias-bg-layer-2) 50%,var(--dsw-alias-bg-layer-1) 70%);background-size:200% 100%;animation:jh-shimmer 1.5s linear infinite}
.jh-pick-error{margin-top:2px}
.jh-pick-stopped{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.jh-pick-fallback{margin-top:16px}
.jh-pick-fallback h3{margin:0 0 4px;font-size:13.5px;font-weight:650}
.jh-pick-fallback p{margin:0 0 12px;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.jh-footer{width:100%;max-width:1220px;margin:0 auto;padding:0 28px 24px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.6}
.jh-footer-brand{display:inline-flex;align-items:center;gap:6px}
.jh-footer a{color:inherit;text-decoration:none}
.jh-footer a:hover{color:var(--dsw-alias-label-primary);text-decoration:underline}
.jh-fade{animation:jh-fade .24s ease both}
.jh-rotator{min-width:0}
.jh-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes jh-spin{to{transform:rotate(360deg)}}
@keyframes jh-slide{0%{left:-35%}100%{left:100%}}
@keyframes jh-fade{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@keyframes jh-shimmer{to{background-position:-200% 0}}
@media (hover:none){.jh-card:hover{transform:none}.jh-cat:hover{transform:none}}
@media (max-width:960px){
 .jh-top-badge{display:none}
 .jh-hero{grid-template-columns:minmax(0,1fr);padding:27px 26px 32px}
 .jh-hero-art{display:none}
 .jh-hero-dots{right:18px;bottom:5px}
 .jh-detail-grid{grid-template-columns:minmax(0,1fr)}
 .jh-download-card{position:static}
 .jh-factbar{grid-template-columns:repeat(2,minmax(0,1fr))}
 .jh-fact:nth-child(2){border-right:0}
 .jh-fact:nth-child(-n+2){border-bottom:1px solid var(--dsw-alias-border-l1)}
}
@media (max-width:680px){
 .jh-root{scroll-padding-top:180px}
 .jh-top-inner,.jh-tabs,.jh-page,.jh-footer{padding-left:16px;padding-right:16px}
 .jh-top-inner{gap:12px;flex-wrap:wrap;padding-bottom:9px}
 .jh-top-badge{display:none}
 .jh-search{order:3;flex-basis:100%;max-width:none;margin:0}
 .jh-kbd{display:none}
 .jh-brand-sub{display:none}
 .jh-tabs{padding-left:8px;padding-right:8px}
 .jh-page{padding-top:19px}
 .jh-hero{padding:23px 20px 30px;border-radius:19px}
 .jh-hero-title{font-size:31px}
 .jh-hero-tagline{font-size:14.5px}
 .jh-cat-grid{grid-template-columns:repeat(auto-fill,minmax(135px,1fr))}
 .jh-grid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
 .jh-detail-hero{flex-direction:column;gap:15px;padding:21px 19px}
 .jh-detail-title{font-size:25px}
 .jh-factbar{grid-template-columns:repeat(2,minmax(0,1fr))}
 .jh-view-title{font-size:23px}
 .jh-section-head{align-items:flex-start}
 .jh-pick-composer{padding:17px 16px 14px}
 .jh-pick-how{grid-template-columns:minmax(0,1fr)}
 .jh-brief{padding:19px 17px 18px;border-radius:19px}
 .jh-brief-title{font-size:24px}
 .jh-pick-card{padding:13px;gap:8px}
 .jh-pick-rank{width:21px}
 .jh-footer{padding-bottom:20px}
}
@media (prefers-reduced-motion:reduce){
 .jh-progress::after,.jh-inline-progress::after,.jh-spinner{animation-duration:2.4s}
 .jh-fade{animation:none}
 .jh-skel{animation:none}
 .jh-card,.jh-cat,.jh-hero-shot,.jh-btn,.jh-pick-card,.jh-hero-dot::before{transition:none}
}
`

    function Icon({ name, size = 18, filled = false, strokeWidth = 1.8, className }) {
      const common = {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, className,
        style: { display: 'inline-block', flex: 'none', verticalAlign: 'middle' },
      }
      const p = (d, extra) => h('path', { d, ...extra })
      switch (name) {
        case 'search': return h('svg', common, h('circle', { cx: 11, cy: 11, r: 7 }), p('m20 20-3.6-3.6'))
        case 'heart': return h('svg', { ...common, fill: filled ? 'currentColor' : 'none' }, p('M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z'))
        case 'star': return h('svg', { ...common, fill: 'currentColor', stroke: 'none' }, p('M12 2.8l2.8 5.7 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 2.9 1.1-6.3L2.9 9.4l6.3-.9z'))
        case 'sparkles': return h('svg', { ...common, fill: 'currentColor', stroke: 'none' }, p('m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z'), p('m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z'))
        case 'wand': return h('svg', common, p('m15 4 5 5'), p('M4 20 16.5 7.5'), p('M6 3.5v3'), p('M4.5 5h3'), p('M19 15.5v3'), p('M17.5 17h3'))
        case 'stop': return h('svg', { ...common, fill: 'currentColor', stroke: 'none' }, h('rect', { x: 6, y: 6, width: 12, height: 12, rx: 2.5 }))
        case 'lightbulb': return h('svg', common, p('M9 18h6'), p('M10 21h4'), p('M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1 1.4-1 2.5h-5c0-1.1-.2-1.9-1-2.5z'))
        case 'fork': return h('svg', common, h('circle', { cx: 6, cy: 5, r: 2 }), h('circle', { cx: 6, cy: 19, r: 2 }), h('circle', { cx: 18, cy: 7, r: 2 }), p('M6 7v10'), p('M6 15c0-3.3 4-4.5 8-4.5h4'))
        case 'external': return h('svg', common, p('M14 3h7v7'), p('M10 14 21 3'), p('M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5'))
        case 'arrowLeft': return h('svg', common, p('M19 12H5'), p('M12 19l-7-7 7-7'))
        case 'arrowRight': return h('svg', common, p('M5 12h14'), p('M12 5l7 7-7 7'))
        case 'chevronRight': return h('svg', common, p('m9 6 6 6-6 6'))
        case 'close': return h('svg', common, p('M18 6 6 18'), p('M6 6l12 12'))
        case 'refresh': return h('svg', common, p('M20 11a8 8 0 0 0-14.9-3'), p('M4 4v4h4'), p('M4 13a8 8 0 0 0 14.9 3'), p('M20 20v-4h-4'))
        case 'download': return h('svg', common, p('M12 3v12'), p('M7 10l5 5 5-5'), p('M5 21h14'))
        case 'copy': return h('svg', common, h('rect', { x: 9, y: 9, width: 11, height: 11, rx: 2 }), p('M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'))
        case 'check': return h('svg', common, p('M20 6 9 17l-5-5'))
        case 'clock': return h('svg', common, h('circle', { cx: 12, cy: 12, r: 9 }), p('M12 7v5l3 2'))
        case 'alert': return h('svg', common, p('M10.3 3.7 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0z'), p('M12 9v4'), p('M12 17h.01'))
        case 'info': return h('svg', common, h('circle', { cx: 12, cy: 12, r: 9 }), p('M12 11v5'), p('M12 8h.01'))
        case 'apps': return h('svg', common, h('rect', { x: 3, y: 3, width: 7, height: 7, rx: 1.7 }), h('rect', { x: 14, y: 3, width: 7, height: 7, rx: 1.7 }), h('rect', { x: 3, y: 14, width: 7, height: 7, rx: 1.7 }), h('rect', { x: 14, y: 14, width: 7, height: 7, rx: 1.7 }))
        case 'compass': return h('svg', common, h('circle', { cx: 12, cy: 12, r: 9 }), p('m15.5 8.5-2 5-5 2 2-5z'))
        case 'code': return h('svg', common, p('m8 8-4 4 4 4'), p('m16 8 4 4-4 4'), p('m13.5 5-3 14'))
        case 'play': return h('svg', common, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M10 8.5v7l6-3.5z', fill: 'currentColor', stroke: 'none' }))
        case 'pause': return h('svg', { ...common, fill: 'currentColor', stroke: 'none' }, h('rect', { x: 7, y: 5, width: 3.5, height: 14, rx: 1 }), h('rect', { x: 13.5, y: 5, width: 3.5, height: 14, rx: 1 }))
        case 'caretRight': return h('svg', { ...common, fill: 'currentColor', stroke: 'none' }, p('M8 5v14l11-7z'))
        case 'note': return h('svg', common, p('M6 3h9l4 4v14H6z'), p('M15 3v5h4'), p('M9 12h7'), p('M9 16h5'))
        case 'shield': return h('svg', common, p('M12 3 4 6v6c0 4.5 3.4 7.5 8 9 4.6-1.5 8-4.5 8-9V6l-8-3z'), p('m8.7 12 2.2 2.2 4.4-4.4'))
        case 'monitor': return h('svg', common, h('rect', { x: 2, y: 4, width: 20, height: 13, rx: 2 }), p('M8 21h8'), p('M12 17v4'))
        case 'globe': return h('svg', common, h('circle', { cx: 12, cy: 12, r: 9 }), p('M3 12h18'), p('M12 3a15 15 0 0 1 0 18'), p('M12 3a15 15 0 0 0 0 18'))
        case 'image': return h('svg', common, h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 2 }), h('circle', { cx: 8.5, cy: 9.5, r: 1.5 }), p('m21 16-5-5L5 20'))
        case 'book': return h('svg', common, p('M2 5h7a3 3 0 0 1 3 3v12a3 3 0 0 0-3-2H2z'), p('M22 5h-7a3 3 0 0 0-3 3v12a3 3 0 0 1 3-2h7z'))
        case 'server': return h('svg', common, h('rect', { x: 3, y: 4, width: 18, height: 7, rx: 2 }), h('rect', { x: 3, y: 13, width: 18, height: 7, rx: 2 }), p('M7 7.5h.01'), p('M7 16.5h.01'))
        case 'chat': return h('svg', common, p('M21 12a8 8 0 0 1-8 8H5l-2 2V12a9 9 0 1 1 18 0z'))
        case 'gamepad': return h('svg', common, p('M7 8h10a5 5 0 0 1 4.8 6.4l-.8 3.1a2.4 2.4 0 0 1-4.2 1L15 16H9l-1.8 2.5a2.4 2.4 0 0 1-4.2-1l-.8-3.1A5 5 0 0 1 7 8z'), p('M8 11v4'), p('M6 13h4'), p('M15.5 12h.01'), p('M17.5 14h.01'))
        case 'box': return h('svg', common, p('M21 8 12 3 3 8v8l9 5 9-5z'), p('M3 8l9 5 9-5'), p('M12 13v8'))
        case 'trending': return h('svg', common, p('m3 17 6-6 4 4 8-8'), p('M15 7h6v6'))
        case 'tag': return h('svg', common, p('M20.6 13.6 13.6 20.6a2 2 0 0 1-2.8 0L3 12.8V3h9.8l7.8 7.8a2 2 0 0 1 0 2.8z'), p('M7.5 7.5h.01'))
        case 'grid': return h('svg', common, h('rect', { x: 3, y: 3, width: 7, height: 7, rx: 1.5 }), h('rect', { x: 14, y: 3, width: 7, height: 7, rx: 1.5 }), h('rect', { x: 3, y: 14, width: 7, height: 7, rx: 1.5 }), h('rect', { x: 14, y: 14, width: 7, height: 7, rx: 1.5 }))
        default: return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }))
      }
    }

    function BrandMark({ size = 30 }) {
      const id = 'jh-bag-grad'
      return h('svg', { width: size, height: size, viewBox: '0 0 36 36', 'aria-hidden': true, style: { display: 'block', flex: 'none' } },
        h('defs', null, h('linearGradient', { id, x1: '0', y1: '0', x2: '1', y2: '1' },
          h('stop', { offset: '0%', stopColor: '#4f8cff' }), h('stop', { offset: '100%', stopColor: '#4338ca' }))),
        h('path', { d: 'M7.2 12.2h21.6l1.7 16.1a3 3 0 0 1-3 3.3h-19a3 3 0 0 1-3-3.3z', fill: `url(#${id})` }),
        h('path', { d: 'M12.4 13V9.7a5.6 5.6 0 0 1 11.2 0V13', fill: 'none', stroke: '#fbbf24', strokeWidth: 2.6, strokeLinecap: 'round' }),
        h('path', { d: 'M20.6 17.8v5.3a4.2 4.2 0 0 1-8.4 0v-1.3', fill: 'none', stroke: '#ffffff', strokeWidth: 2.6, strokeLinecap: 'round' }))
    }

    const formatCount = (n) => {
      const num = Number(n) || 0
      if (num >= 10000) {
        const v = num / 10000
        return (v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')) + ' 万'
      }
      return num.toLocaleString('en-US')
    }
    const formatBytes = (bytes) => {
      const n = Number(bytes) || 0
      if (n <= 0) return '大小未知'
      if (n < 1024) return n + ' B'
      if (n < 1048576) return (n / 1024).toFixed(1).replace(/\.0$/, '') + ' KB'
      if (n < 1073741824) return (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB'
      return (n / 1073741824).toFixed(2).replace(/\.0+$/, '') + ' GB'
    }
    const formatDate = (value) => {
      const t = Date.parse(value || '')
      if (!Number.isFinite(t)) return '—'
      return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(t))
    }
    const timeAgo = (value) => {
      const t = Date.parse(value || '')
      if (!Number.isFinite(t)) return '—'
      const diff = Date.now() - t
      if (diff < 0) return formatDate(value)
      if (diff < 60000) return '刚刚'
      if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前'
      if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前'
      if (diff < 2592000000) return Math.floor(diff / 86400000) + ' 天前'
      return formatDate(value)
    }
    const safeHref = (url) => typeof url === 'string' && /^https:\/\//i.test(url) ? url : ''
    const shortText = (value, max = 26) => {
      const text = String(value || '')
      return text.length > max ? text.slice(0, max - 1) + '…' : text
    }
    const extOf = (name) => {
      const n = String(name || '').toLowerCase()
      if (n.endsWith('.tar.gz')) return 'tar.gz'
      if (n.endsWith('.tar.xz')) return 'tar.xz'
      const m = n.match(/\.([a-z0-9]+)$/)
      return m ? m[1] : ''
    }
    const assetPlatform = (name) => {
      const n = String(name || '').toLowerCase()
      if (/\.(exe|msi|msix|msixbundle|appxbundle|appx)$/.test(n)) return 'windows'
      if (/\.(dmg|pkg)$/.test(n)) return 'macos'
      if (/\.(deb|rpm|appimage|snap|flatpak|pkg\.tar\.(zst|xz))$/.test(n)) return 'linux'
      if (/\.(apk|aab)$/.test(n)) return 'android'
      if (/\.ipa$/.test(n)) return 'ios'
      if (/\.(zip|7z|tar\.gz|tar\.xz|tgz)$/.test(n)) {
        // Explicit OS markers win over architecture tokens: app-linux-x64.zip is not Windows.
        if (/macos|darwin|(^|[-_.])(osx|mac)([-_.]|$)/.test(n)) return 'macos'
        if (/linux|ubuntu|debian|fedora/.test(n)) return 'linux'
        if (/windows|win64|win32|portable-win|win-x|(^|[-_.])win([-_.]|$)/.test(n)) return 'windows'
      }
      return 'other'
    }
    const assetArch = (name) => {
      const n = String(name || '').toLowerCase()
      if (/arm64|aarch64/.test(n)) return 'ARM64'
      if (/x64|x86_64|amd64|win64/.test(n)) return 'x64'
      if (/ia32|i386|win32|x86(?!_64)/.test(n)) return 'x86'
      if (/universal/.test(n)) return '通用'
      return ''
    }
    const assetScore = (name, platform) => {
      const n = String(name || '').toLowerCase()
      let score = 0
      if (/checksum|sha256|sha512|\.sig$|\.asc$|symbols|\.pdb$|\.nupkg$|sources?\.zip$/.test(n)) score -= 30
      if (platform === 'windows') {
        if (/x64|amd64|x86_64|win64/.test(n)) score += 8
        if (/arm64|aarch64/.test(n)) score -= 1
        if (/ia32|win32|x86(?!_64)/.test(n)) score -= 2
        if (/\.(exe|msi|msix|msixbundle|appx)$/.test(n)) score += 5
        if (/setup|installer/.test(n)) score += 3
        if (/portable|standalone/.test(n)) score += 1
        if (/\.(zip|7z)$/.test(n)) score -= 1
      } else if (platform === 'macos') {
        if (/arm64|aarch64/.test(n)) score += 3
        if (/x64|amd64|x86_64|intel/.test(n)) score += 2
        if (/\.dmg$/.test(n)) score += 5
        if (/\.pkg$/.test(n)) score += 3
        if (/\.zip$/.test(n)) score -= 1
      } else if (platform === 'linux') {
        if (/x86_64|amd64|x64/.test(n)) score += 4
        if (/arm64|aarch64/.test(n)) score += 1
        if (/\.appimage$/.test(n)) score += 5
        if (/\.deb$/.test(n)) score += 4
        if (/\.rpm$/.test(n)) score += 3
        if (/\.(tar\.gz|tar\.xz|tgz)$/.test(n)) score += 1
      }
      return score
    }
    const sortAssets = (assets, platform) => assets.slice().sort((a, b) => assetScore(b.name, platform) - assetScore(a.name, platform) || String(a.name).localeCompare(String(b.name)))
    const normalizeDownloads = (app) => {
      if (!app) return []
      if (app.downloads && Array.isArray(app.downloads)) return app.downloads
      const out = []
      for (const [platform, d] of Object.entries(app.downloads || {})) {
        if (d && typeof d.url === 'string') out.push({ name: d.name || '下载文件', size: d.size || 0, url: d.url, digest: d.digest || null, platform, downloadCount: 0 })
      }
      return out
    }
    const loadFavorites = () => {
      try {
        const raw = window.localStorage.getItem(FAVORITES_KEY)
        const parsed = raw ? JSON.parse(raw) : {}
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
        const clean = {}
        for (const [id, app] of Object.entries(parsed)) {
          if (app && typeof app === 'object' && typeof app.id === 'string' && typeof app.fullName === 'string' && app.id === id) clean[id] = app
        }
        return clean
      } catch { return {} }
    }
    const saveFavorites = (map) => {
      try { window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(map)) } catch {}
    }

    function AppIcon({ app, size = 46, className = '' }) {
      const [failed, setFailed] = useState(false)
      const src = safeHref(app.icon) || safeHref(app.avatar)
      const isAvatar = !safeHref(app.icon) && !!safeHref(app.avatar)
      const meta = CATEGORY_MAP[(app.categories && app.categories[0]) || 'other'] || CATEGORY_MAP.other
      useEffect(() => { setFailed(false) }, [src])
      const radius = Math.max(9, Math.round(size * 0.24))
      const initial = String(app.title || app.name || '?').trim().slice(0, 1).toUpperCase() || '?'
      const style = { width: size, height: size, borderRadius: radius, fontSize: Math.round(size * 0.42), '--jh-art-gradient': meta.gradient }
      if (src && !failed) {
        return h('span', { className: `jh-appicon ${isAvatar ? 'jh-appicon-avatar' : ''} ${className}`, style, 'aria-hidden': true },
          h('img', { src, alt: '', loading: 'lazy', decoding: 'async', draggable: false, referrerPolicy: 'no-referrer', onError: () => setFailed(true) }))
      }
      return h('span', { className: `jh-appicon jh-appicon-fallback ${className}`, style, 'aria-hidden': true }, initial)
    }

    function CopyButton({ text, label = '复制下载链接', compact = true }) {
      const [status, setStatus] = useState('idle')
      const timer = useRef(null)
      useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
      const copy = async () => {
        try {
          await navigator.clipboard.writeText(text)
          setStatus('copied')
        } catch {
          setStatus('failed')
        }
        if (timer.current) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setStatus('idle'), 1800)
      }
      const title = status === 'copied' ? '已复制' : status === 'failed' ? '复制失败，请手动复制' : label
      return h('button', { type: 'button', className: `jh-btn jh-btn-secondary jh-btn-icon ${compact ? 'jh-btn-sm' : ''}`, title, 'aria-label': title, onClick: copy },
        h(Icon, { name: status === 'copied' ? 'check' : 'copy', size: 15 }),
        h('span', { className: 'jh-sr', 'aria-live': 'polite' }, status === 'copied' ? '已复制下载链接' : status === 'failed' ? '复制失败，请手动复制' : ''))
    }

    function AppCard({ app, onOpen, favorite, onToggleFavorite }) {
      const primary = CATEGORY_MAP[(app.categories && app.categories[0]) || 'other'] || CATEGORY_MAP.other
      const isLive = app.live === true && (!app.categories || !app.categories.length)
      const sub = isLive ? 'GitHub 实时发现' : primary.label
      const tags = []
      if (app.language) tags.push(app.language)
      if (app.license) tags.push(app.license)
      if (app.access && app.origin && !(app.downloads && app.downloads.windows)) tags.push('GitHub 项目')
      const open = () => onOpen(app)
      return h('article', { className: 'jh-card' },
        h('button', { type: 'button', className: 'jh-card-open', onClick: open, 'aria-label': `查看 ${app.title || app.name} 的详情` },
          h('div', { className: 'jh-card-top' },
            h(AppIcon, { app, size: 48 }),
            h('div', { className: 'jh-card-head' },
              h('h3', { className: 'jh-card-title', title: app.title || app.name }, app.title || app.name),
              h('div', { className: 'jh-card-sub' }, h('span', { className: 'jh-card-sub-dot' }), h('span', null, sub)))),
          h('p', { className: 'jh-card-summary' }, app.summary || app.description || '这个项目还没有填写简介。'),
          h('div', { className: 'jh-card-foot' },
            h('span', { className: 'jh-meta-item', title: `${formatCount(app.stars)} GitHub Stars` }, h(Icon, { name: 'star', size: 12 }), formatCount(app.stars)),
            tags.length > 0 ? h('span', { className: 'jh-meta-item jh-meta-grow' },
              h('span', { className: 'jh-meta-ellipsis' }, tags.join(' · '))) : null)),
        h('button', {
          type: 'button', className: 'jh-heart jh-card-heart', 'aria-pressed': favorite, 'aria-label': favorite ? `取消收藏 ${app.title || app.name}` : `收藏 ${app.title || app.name}`,
          title: favorite ? '取消收藏' : '加入收藏',
          onClick: () => onToggleFavorite(app),
        }, h(Icon, { name: 'heart', filled: favorite, size: 17 })))
    }

    function AppGrid({ apps, onOpen, favorites, onToggleFavorite }) {
      return h('div', { className: 'jh-grid' },
        ...apps.map((app) => h(AppCard, { key: app.id, app, onOpen, favorite: !!favorites[app.id], onToggleFavorite })))
    }

    function EmptyState({ icon = 'box', title, children, action }) {
      return h('div', { className: 'jh-empty' },
        h('div', { className: 'jh-empty-icon' }, h(Icon, { name: icon, size: 24 })),
        h('h3', null, title),
        h('p', null, children),
        action || null)
    }

    function ErrorBox({ title, message, onRetry, retryLabel = '重试' }) {
      return h('div', { className: 'jh-error-box', role: 'alert' },
        h(Icon, { name: 'alert', size: 18 }),
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('strong', null, title),
          h('span', null, message || '发生了未知错误'),
          onRetry ? h('div', { style: { marginTop: '10px' } }, h('button', { type: 'button', className: 'jh-btn jh-btn-secondary jh-btn-sm', onClick: onRetry }, h(Icon, { name: 'refresh', size: 13 }), retryLabel)) : null))
    }

    function PickHowTo() {
      const steps = [
        { n: '01', title: '说出你的需求', text: '用自然语言描述使用场景、预算和偏好，不用先想关键词。' },
        { n: '02', title: '模型编排选品单', text: '先从内置目录检索最多 26 款候选。模型只能输出 Brief、Pick、Note 三种受控组件，应用必须来自候选。' },
        { n: '03', title: '在本地执行', text: '生成过程逐行流式呈现；查看详情、收藏、打开官方下载都不再调用模型。' },
      ]
      return h('div', { className: 'jh-pick-how', 'aria-label': '选品台如何工作' },
        ...steps.map((s) => h('div', { key: s.n, className: 'jh-pick-how-step' },
          h('span', { className: 'jh-pick-how-num' }, s.n),
          h('h3', null, s.title),
          h('p', null, s.text))))
    }

    function PickBoard({ pick, appsById, favorites, onOpen, onToggleFavorite, onRetry }) {
      if (!pick || pick.status === 'idle') return null
      const running = pick.status === 'loading'
      const entries = pick.picks.map((p) => ({ pick: p, app: appsById.get(p.id) })).filter((entry) => entry.app)
      const hasBoard = running || !!pick.brief || entries.length > 0 || pick.notes.length > 0
      const fallback = pick.status === 'error' && entries.length === 0
        ? (pick.candidates || []).map((id) => appsById.get(id)).filter(Boolean).slice(0, 4)
        : []
      const title = pick.brief && pick.brief.title ? pick.brief.title : running ? '正在为你整理选品单…' : '选品单'
      const subtitle = pick.brief && pick.brief.subtitle ? pick.brief.subtitle : running ? '先从内置目录检索候选，再由模型编排 Brief / Pick / Note。' : ''
      const modelLabel = pick.model ? `DSH 默认模型 · ${pick.model}` : '使用 DSH 当前默认模型'
      const liveStatus = running ? '正在生成选品单，已出现结果会随生成更新。' : pick.status === 'done' ? '选品单已生成。' : pick.status === 'error' ? '生成中断，可以重试。' : pick.status === 'stopped' ? '已停止生成。' : ''
      return h('div', { className: 'jh-pick-result' },
        h('div', { className: 'jh-sr', role: 'status', 'aria-live': 'polite' }, liveStatus),
        hasBoard ? h('div', { className: 'jh-brief' },
          h('div', { className: 'jh-brief-top' },
            h('span', { className: 'jh-brief-eyebrow' }, h(Icon, { name: 'sparkles', size: 12 }), 'AI 生成选品单'),
            h('span', { className: 'jh-brief-model' }, modelLabel)),
          h('h2', { className: 'jh-brief-title' }, title),
          subtitle ? h('p', { className: 'jh-brief-sub' }, subtitle) : null,
          running ? h('div', { className: 'jh-brief-loading' },
            h('span', { className: 'jh-spinner' }),
            entries.length > 0 ? '还在生成后面的提示…' : '正在理解需求、筛选候选…') : null,
          entries.length > 0 ? h('div', { className: 'jh-picks' },
            ...entries.map(({ pick: p, app }, index) => {
              const cat = CATEGORY_MAP[(app.categories && app.categories[0]) || 'other'] || CATEGORY_MAP.other
              const isFavorite = !!favorites[app.id]
              const repo = safeHref(app.url) || `https://github.com/${app.fullName}`
              return h('article', { key: p.id, className: 'jh-pick-card' },
                h('div', { className: 'jh-pick-rank', 'aria-hidden': true }, String(index + 1).padStart(2, '0')),
                h('div', { className: 'jh-pick-body' },
                  h('div', { className: 'jh-pick-head' },
                    h(AppIcon, { app, size: 46 }),
                    h('div', { className: 'jh-pick-heading' },
                      h('h3', { className: 'jh-pick-name' }, app.title),
                      h('span', { className: 'jh-pick-tag' }, p.tag)),
                    h('button', {
                      type: 'button', className: 'jh-heart', 'aria-pressed': isFavorite,
                      'aria-label': isFavorite ? `取消收藏 ${app.title}` : `收藏 ${app.title}`,
                      title: isFavorite ? '取消收藏' : '加入收藏', onClick: () => onToggleFavorite(app),
                    }, h(Icon, { name: 'heart', filled: isFavorite, size: 17 }))),
                  h('p', { className: 'jh-pick-reason' }, p.reason),
                  h('div', { className: 'jh-pick-meta' },
                    h('span', { className: 'jh-meta-item' }, h(Icon, { name: cat.icon, size: 12 }), cat.label),
                    h('span', { className: 'jh-meta-item' }, h(Icon, { name: 'star', size: 12 }), `${formatCount(app.stars)} Stars`),
                    app.language ? h('span', { className: 'jh-meta-item' }, app.language) : null,
                    app.license ? h('span', { className: 'jh-meta-item' }, app.license) : null),
                  h('div', { className: 'jh-pick-card-foot' },
                    h('button', { type: 'button', className: `jh-btn ${index === 0 ? 'jh-btn-primary' : 'jh-btn-secondary'} jh-btn-sm`, onClick: () => onOpen(app) },
                      '查看详情', h(Icon, { name: 'arrowRight', size: 13 })),
                    h('a', { className: 'jh-text-link', href: repo, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub 仓库', h(Icon, { name: 'external', size: 11 })))))
            })) : running ? h('div', { className: 'jh-picks', 'aria-hidden': true }, h('div', { className: 'jh-skel' }), h('div', { className: 'jh-skel' })) : null,
          entries.length > 0 && pick.notes.length > 0 ? h('div', { className: 'jh-pick-notes' },
            ...pick.notes.map((n, index) => h('div', { key: `note-${index}`, className: 'jh-pick-note' },
              h(Icon, { name: 'lightbulb', size: 14 }), h('span', null, n)))) : null,
          !running ? h('div', { className: 'jh-brief-foot' },
            h('span', null, pick.truncated ? '模型回答达到长度上限，这份选品单可能不完整；请核对后再参考。' : '选品单由模型生成，功能、许可与平台支持请以应用详情和官方 Release 为准。'),
            h('span', null, '受控组件 · Brief / Pick / Note')) : null) : null,
        pick.status === 'error' ? h('div', { className: 'jh-pick-error' },
          h(ErrorBox, {
            title: entries.length > 0 ? '生成中断，已保留上面这部分结果' : '没能完成这份选品单',
            message: pick.error || '模型没有返回可用的结果。',
            onRetry: onRetry,
          })) : null,
        pick.status === 'stopped' ? h('div', { className: 'jh-warn-box' },
          h(Icon, { name: 'info', size: 14 }),
          h('div', null, entries.length > 0 ? '已停止生成，上方的部分结果仍然保留。' : '已停止本次生成，可以修改需求后再试。')) : null,
        fallback.length > 0 ? h('div', { className: 'jh-pick-fallback' },
          h('h3', null, '先看看本地检索到的候选'),
          h('p', null, '这些是检索阶段找到的相关应用，不依赖模型输出，可以直接查看详情。'),
          h(AppGrid, { apps: fallback, onOpen, favorites, onToggleFavorite })) : null)
    }

    function Gallery({ app }) {
      const shots = Array.isArray(app.screenshots) ? app.screenshots.map(safeHref).filter(Boolean).slice(0, 6) : []
      const [index, setIndex] = useState(0)
      const [broken, setBroken] = useState({})
      useEffect(() => { setIndex(0); setBroken({}) }, [app.id])
      const good = shots.filter((_, i) => !broken[i])
      if (good.length === 0) return null
      const active = broken[index] ? shots.findIndex((_, i) => !broken[i]) : index
      const src = shots[active] || good[0]
      return h('section', { className: 'jh-gallery', 'aria-label': '应用截图' },
        h('div', { className: 'jh-gallery-main' },
          h('img', { key: src, src, alt: `${app.title} 界面截图`, referrerPolicy: 'no-referrer', onError: () => setBroken((prev) => ({ ...prev, [active]: true })) })),
        good.length > 1 ? h('div', { className: 'jh-gallery-thumbs' },
          ...shots.map((url, i) => broken[i] ? null : h('button', {
            key: url + i, type: 'button', className: 'jh-thumb', 'aria-pressed': i === active, 'aria-label': `查看截图 ${i + 1}`,
            onClick: () => setIndex(i),
          }, h('img', { src: url, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onError: () => setBroken((prev) => ({ ...prev, [i]: true })) })))) : null)
    }

    function AssetCard({ asset, recommended, platform, versionLabel }) {
      const ext = extOf(asset.name).toUpperCase()
      const arch = assetArch(asset.name)
      const digest = typeof asset.digest === 'string' ? asset.digest.replace(/^sha256:/i, '') : ''
      const href = safeHref(asset.url)
      return h('div', { className: `jh-asset ${recommended ? 'jh-recommended' : ''}` },
        h('div', { className: 'jh-asset-name' }, asset.name),
        h('div', { className: 'jh-asset-meta' },
          recommended ? h('span', { className: 'jh-badge jh-badge-accent' }, '推荐') : null,
          ext ? h('span', { className: 'jh-badge' }, ext) : null,
          arch ? h('span', { className: 'jh-badge' }, arch) : null,
          h('span', null, formatBytes(asset.size)),
          asset.downloadCount > 0 ? h('span', null, `· ${formatCount(asset.downloadCount)} 次下载`) : null,
          versionLabel ? h('span', null, `· ${versionLabel}`) : null),
        h('div', { className: 'jh-asset-actions' },
          href ? h('a', { className: `jh-btn ${recommended ? 'jh-btn-primary' : 'jh-btn-secondary'} jh-btn-sm`, href, target: '_blank', rel: 'noopener noreferrer', title: '在默认浏览器打开 GitHub 官方下载链接' }, h(Icon, { name: 'download', size: 14 }), recommended ? '前往下载' : '下载', h(Icon, { name: 'external', size: 12 })) : null,
          href ? h(CopyButton, { text: href }) : null),
        digest ? h('div', { className: 'jh-checksum', title: digest }, h('span', null, 'SHA-256'), h('code', null, digest)) : null)
    }

      function DetailPage({ app, favorite, onToggleFavorite, onBack }) {
      const [live, setLive] = useState(null)
      const [liveStatus, setLiveStatus] = useState('loading')
      const [liveError, setLiveError] = useState('')
      const [reload, setReload] = useState(0)
      const [platform, setPlatform] = useState('windows')
      const [showTopics, setShowTopics] = useState(false)

      useEffect(() => {
        let alive = true
        const controller = new AbortController()
        setLive(null)
        setLiveStatus('loading')
        setLiveError('')
        fetch(`${API}/repo?repo=${encodeURIComponent(app.fullName)}`, { signal: controller.signal, headers: { accept: 'application/json' }, cache: 'no-store' })
          .then(async (res) => {
            const body = await res.json().catch(() => null)
            if (!res.ok || !body || body.ok !== true) throw new Error((body && body.error) || `HTTP ${res.status}`)
            if (alive) { setLive(body); setLiveStatus('success') }
          })
          .catch((error) => {
            if (!alive || error.name === 'AbortError') return
            setLive(null); setLiveStatus('error'); setLiveError(String((error && error.message) || error))
          })
        return () => { alive = false; controller.abort() }
      }, [app.id, reload])

      const info = useMemo(() => {
        if (!live || !live.repo) return { ...app, categories: app.categories || [], topics: app.topics || [], downloads: app.downloads || {} }
        const r = live.repo
        return {
          ...r, ...app,
          title: app.title || r.title,
          summary: app.summary || r.summary,
          description: app.description || r.description,
          icon: app.icon || r.icon,
          avatar: app.avatar || r.avatar,
          screenshots: app.screenshots && app.screenshots.length ? app.screenshots : r.screenshots,
          categories: app.categories && app.categories.length ? app.categories : r.categories,
          topics: r.topics && r.topics.length ? r.topics : (app.topics || []),
          downloads: app.downloads || r.downloads || {},
          stars: r.stars, forks: r.forks, openIssues: r.openIssues, pushedAt: r.pushedAt || app.pushedAt,
          language: r.language || app.language, license: r.license || app.license, homepage: r.homepage || app.homepage,
          live: false,
        }
      }, [app, live])

      const liveAssets = useMemo(() => {
        const raw = live && live.release && Array.isArray(live.release.assets) ? live.release.assets : []
        return raw.map((a) => ({ ...a, platform: assetPlatform(a.name) }))
      }, [live])
      const bundledAssets = useMemo(() => normalizeDownloads(app), [app])
      const platforms = useMemo(() => {
        const present = new Set(bundledAssets.map((a) => a.platform))
        for (const a of liveAssets) present.add(a.platform)
        const ordered = PLATFORM_ORDER.filter((p) => present.has(p))
        for (const p of present) if (!ordered.includes(p)) ordered.push(p)
        return ordered
      }, [bundledAssets, liveAssets])
      useEffect(() => {
        if (platforms.length > 0 && !platforms.includes(platform)) setPlatform(platforms[0])
      }, [platforms, platform])

      const liveForPlatform = useMemo(() => sortAssets(liveAssets.filter((a) => a.platform === platform), platform), [liveAssets, platform])
      const bundledForPlatform = useMemo(() => bundledAssets.filter((a) => a.platform === platform), [bundledAssets, platform])
      const assets = liveForPlatform.length > 0 ? liveForPlatform : bundledForPlatform
      const fromLiveRelease = liveForPlatform.length > 0
      // Some GitHub picks are bundled browse-only: they have no curated
      // installer snapshot and rely entirely on the live Release lookup.
      const hasSnapshotDownloads = bundledAssets.length > 0
      const release = live && live.release ? live.release : null
      const versionLabel = fromLiveRelease && release && release.tag ? `最新 ${release.tag}` : (app.version ? `目录快照 ${app.version}` : '目录快照')
      const primaryCategory = CATEGORY_MAP[(info.categories && info.categories[0]) || 'other'] || CATEGORY_MAP.other
      const repoUrl = safeHref(app.url) || `https://github.com/${app.fullName}`
      const releasesUrl = repoUrl.replace(/\/$/, '') + '/releases'
      const homepage = safeHref(info.homepage)
      const topics = Array.isArray(info.topics) ? info.topics : []
      const shownTopics = showTopics ? topics : topics.slice(0, 8)
      const description = info.description || info.summary || '这个项目还没有填写简介。'
      const summary = app.summary || info.summary || ''
      const showSummarySeparately = summary && description && summary !== description

      return h('div', { className: 'jh-detail jh-fade' },
        h('div', { className: 'jh-detail-top' },
          h('button', { type: 'button', className: 'jh-btn jh-btn-ghost', onClick: onBack }, h(Icon, { name: 'arrowLeft', size: 16 }), '返回应用商店'),
          h('button', { type: 'button', className: `jh-btn ${favorite ? 'jh-btn-secondary' : 'jh-btn-secondary'}`, 'aria-pressed': favorite, onClick: () => onToggleFavorite(app) },
            h(Icon, { name: 'heart', filled: favorite, size: 15 }), favorite ? '已收藏' : '收藏应用')),
        h('section', { className: 'jh-detail-hero' },
          h(AppIcon, { app: { ...app, icon: info.icon, avatar: info.avatar, categories: info.categories, title: info.title }, size: 86 }),
          h('div', { className: 'jh-detail-hero-copy' },
            h('h1', { className: 'jh-detail-title' }, info.title || app.title || app.name),
            summary ? h('p', { className: 'jh-detail-tagline' }, summary) : null,
            showSummarySeparately ? h('p', { className: 'jh-detail-desc' }, description) : null,
            h('div', { className: 'jh-chip-row' },
              h('span', { className: 'jh-chip jh-chip-brand' }, h(Icon, { name: primaryCategory.icon, size: 12 }), primaryCategory.label),
              info.language ? h('span', { className: 'jh-chip' }, info.language) : null,
              info.version ? h('span', { className: 'jh-chip' }, info.version) : null,
              app.access && !app.downloads.windows ? h('span', { className: 'jh-chip', title: '这个项目的获取方式' }, app.access) : null,
              h('span', { className: 'jh-chip jh-chip-repo', title: app.fullName }, app.fullName)),
            h('div', { className: 'jh-detail-actions' },
              h('a', { className: 'jh-btn jh-btn-primary', href: repoUrl, target: '_blank', rel: 'noopener noreferrer' }, h(Icon, { name: 'external', size: 15 }), '在 GitHub 查看'),
              homepage ? h('a', { className: 'jh-btn jh-btn-secondary', href: homepage, target: '_blank', rel: 'noopener noreferrer' }, h(Icon, { name: 'globe', size: 15 }), '项目官网', h(Icon, { name: 'external', size: 12 })) : null,
              h('a', { className: 'jh-btn jh-btn-secondary', href: releasesUrl, target: '_blank', rel: 'noopener noreferrer' }, h(Icon, { name: 'tag', size: 15 }), '全部发行版', h(Icon, { name: 'external', size: 12 }))))),
        h('div', { className: 'jh-factbar' },
          h('div', { className: 'jh-fact' }, h('div', { className: 'jh-fact-label' }, h(Icon, { name: 'star', size: 12 }), 'GitHub Stars'), h('div', { className: 'jh-fact-value', title: String(info.stars) }, formatCount(info.stars))),
          h('div', { className: 'jh-fact' }, h('div', { className: 'jh-fact-label' }, h(Icon, { name: 'fork', size: 12 }), 'Forks'), h('div', { className: 'jh-fact-value' }, formatCount(info.forks))),
          h('div', { className: 'jh-fact' }, h('div', { className: 'jh-fact-label' }, h(Icon, { name: 'clock', size: 12 }), '最近更新'), h('div', { className: 'jh-fact-value', title: info.pushedAt || '' }, timeAgo(info.pushedAt))),
          h('div', { className: 'jh-fact' }, h('div', { className: 'jh-fact-label' }, h(Icon, { name: 'shield', size: 12 }), '开源协议'), h('div', { className: 'jh-fact-value', title: info.license || '' }, info.license || '未标注'))),
        h('div', { className: 'jh-detail-grid' },
          h('aside', { className: 'jh-download-card' },
            h('section', { className: 'jh-panel jh-panel-pad' },
              h('h2', { className: 'jh-panel-title' }, h(Icon, { name: 'download', size: 16 }), '下载安装'),
              h('p', { className: 'jh-panel-sub' }, '挑选适合这台设备的安装包，下载会跳转到 GitHub 官方 Release。'),
              liveStatus === 'loading' ? h('div', null,
                h('div', { className: 'jh-download-status' }, h('span', { className: 'jh-spinner', style: { width: '12px', height: '12px', borderWidth: '1.5px' } }), '正在读取 GitHub 最新发布…'),
                h('div', { className: 'jh-inline-progress', style: { marginTop: '9px' } })) : null,
              liveStatus === 'error' ? h('div', { className: 'jh-warn-box', style: { marginTop: '11px' } },
                h(Icon, { name: 'alert', size: 14 }),
                h('div', { style: { flex: 1 } }, `没读到最新 Release：${liveError}${hasSnapshotDownloads ? ' 当前仍可查看目录快照。' : ' 请检查网络后再试。'}`, h('button', { type: 'button', className: 'jh-link-btn', style: { marginLeft: '4px', color: 'inherit', textDecoration: 'underline' }, onClick: () => setReload((n) => n + 1) }, '重试'))) : null,
              liveStatus === 'success' && release ? h('div', { className: 'jh-download-status jh-ok' }, h(Icon, { name: 'check', size: 13 }), `已同步 GitHub 最新正式版 ${release.tag || ''}`) : null,
              liveStatus === 'success' && !release ? (live.releaseError
                ? h('div', { className: 'jh-download-status jh-warn' }, h(Icon, { name: 'alert', size: 13 }), h('span', null, `读取 Release 失败：${live.releaseError} `, h('button', { type: 'button', className: 'jh-link-btn', style: { color: 'inherit', textDecoration: 'underline', fontSize: 'inherit', padding: 0 }, onClick: () => setReload((n) => n + 1) }, '重试')))
                : h('div', { className: 'jh-download-status' }, h(Icon, { name: 'info', size: 13 }), hasSnapshotDownloads ? '这个项目还没有发布 Release，下面展示目录快照。' : app.access ? '这个项目还没有发布 Release。' : '这个项目还没有发布 Release，暂时没有可下载的安装包。')) : null,
              platforms.length > 0 ? h('div', { className: 'jh-platform-tabs', role: 'group', 'aria-label': '选择操作系统' },
                ...platforms.map((p) => h('button', { key: p, type: 'button', className: 'jh-plat', 'aria-pressed': platform === p, onClick: () => setPlatform(p) }, PLATFORM_LABELS[p] || p))) : null,
              assets.length > 0 ? h('div', { className: 'jh-asset-list' },
                ...assets.map((asset, index) => h(AssetCard, { key: asset.name + asset.url + index, asset, recommended: index === 0, platform, versionLabel }))) : (liveStatus === 'loading' ? null : h('div', { className: 'jh-warn-box', style: { marginTop: '12px' } },
                h(Icon, { name: 'info', size: 14 }),
                h('div', null, liveStatus === 'error'
                  ? (hasSnapshotDownloads ? '读取最新发布失败，目录快照里也没有这个平台的安装包。' : '读取最新发布失败，暂时无法获取安装包。')
                  : release
                    ? `最新版本 ${release.tag || ''} 没有提供 ${PLATFORM_LABELS[platform] || platform} 的安装文件。可以打开 GitHub Releases 查看全部附件。`
                    : (hasSnapshotDownloads
                      ? `目录快照里没有适合 ${PLATFORM_LABELS[platform] || platform} 的安装包。可以到 GitHub Releases 查看作者的完整发布。`
                      : app.access
                        ? `这个项目以「${app.access}」形式提供，没有随目录附带 Windows 安装包；可以到 GitHub Releases 查看作者的完整发布。`
                        : '这个项目暂未发布可下载的 Release 附件。')))),
              h('div', { className: 'jh-download-tip' },
                '下载链接指向 GitHub 官方 Release，本插件不托管文件。',
                h('br', null),
                h('a', { href: releasesUrl, target: '_blank', rel: 'noopener noreferrer' }, '打开全部 Releases'), ' · ',
                h('a', { href: repoUrl, target: '_blank', rel: 'noopener noreferrer' }, '查看源码仓库')))),
          h('div', { className: 'jh-main-stack' },
            h(Gallery, { app: { ...app, screenshots: info.screenshots || app.screenshots || [] } }),
            h('section', { className: 'jh-panel jh-panel-pad' },
              h('h2', { className: 'jh-panel-title' }, h(Icon, { name: 'info', size: 16 }), '项目介绍'),
              h('div', { className: 'jh-about-text' }, description),
              topics.length > 0 ? h('div', null,
                h('div', { className: 'jh-subhead' }, 'Topics'),
                h('div', { className: 'jh-topics' },
                  ...shownTopics.map((topic) => h('span', { key: topic, className: 'jh-topic' }, '#', topic)),
                  topics.length > 8 ? h('button', { type: 'button', className: 'jh-link-btn', onClick: () => setShowTopics((v) => !v) }, showTopics ? '收起' : `还有 ${topics.length - 8} 个`) : null)) : null,
              h('div', { className: 'jh-link-row' },
                h('a', { className: 'jh-text-link', href: repoUrl, target: '_blank', rel: 'noopener noreferrer' }, h(Icon, { name: 'code', size: 13 }), repoUrl.replace(/^https:\/\//, ''), h(Icon, { name: 'external', size: 11 })),
                info.homepage ? h('a', { className: 'jh-text-link', href: homepage, target: '_blank', rel: 'noopener noreferrer' }, h(Icon, { name: 'globe', size: 13 }), '项目官网', h(Icon, { name: 'external', size: 11 })) : null)),
            release ? h('section', { className: 'jh-panel jh-panel-pad' },
              h('div', { className: 'jh-release-head' },
                h('h2', { className: 'jh-panel-title' }, h(Icon, { name: 'tag', size: 16 }), '最新发布 ', h('span', { style: { color: 'var(--dsw-alias-label-secondary)', fontWeight: 500 } }, release.tag || release.name || '')),
                h('span', { className: 'jh-result-line' }, release.publishedAt ? formatDate(release.publishedAt) : '')),
              liveStatus === 'success' && release.assets && release.assets.length > 0 ? h('p', { className: 'jh-panel-sub' }, `本次发布共 ${release.assets.length} 个附件。左侧已按当前设备筛选，可能还有其它平台版本。`) : null,
              h('div', { className: 'jh-release-body' }, release.body ? release.body.trim() : '这个版本没有填写更新说明。')) : null)))
    }

    function JithubPage(props) {
      const rootRef = useRef(null)
      const searchRef = useRef(null)
      const exploreSeq = useRef(0)
      const pickSeq = useRef(0)
      const pickAbortRef = useRef(null)
      const [catalog, setCatalog] = useState(null)
      const [catalogStatus, setCatalogStatus] = useState('loading')
      const [catalogError, setCatalogError] = useState('')
      const [reloadCatalog, setReloadCatalog] = useState(0)
      const [tab, setTabState] = useState('discover')
      const [query, setQuery] = useState('')
      const [category, setCategory] = useState('all')
      const [sort, setSort] = useState('stars')
      const [heroIndex, setHeroIndex] = useState(0)
      const [hoverHero, setHoverHero] = useState(false)
      const [heroFocus, setHeroFocus] = useState(false)
      const [heroPaused, setHeroPaused] = useState(false)
      const [prefersReduced, setPrefersReduced] = useState(false)
      const [docVisible, setDocVisible] = useState(true)
      const [selected, setSelected] = useState(null)
      const [favorites, setFavorites] = useState(loadFavorites)
      const [explore, setExplore] = useState({ status: 'idle', query: '', items: [], total: 0, totalAccessible: 0, page: 1, hasMore: false, capped: false, error: '', incomplete: false })
      const [need, setNeed] = useState('')
      const [needError, setNeedError] = useState('')
      const [pick, setPick] = useState({ status: 'idle', brief: null, picks: [], notes: [], error: '', code: '', model: '', provider: '', candidates: [], truncated: false })

      useEffect(() => {
        let alive = true
        const controller = new AbortController()
        setCatalogStatus('loading'); setCatalogError('')
        fetch(`${API}/catalog`, { signal: controller.signal, headers: { accept: 'application/json' }, cache: 'no-store' })
          .then(async (res) => {
            const body = await res.json().catch(() => null)
            if (!res.ok || !body || !Array.isArray(body.apps)) throw new Error((body && body.error) || `HTTP ${res.status}`)
            if (alive) { setCatalog(body); setCatalogStatus('ready') }
          })
          .catch((error) => {
            if (!alive || error.name === 'AbortError') return
            setCatalogStatus('error'); setCatalogError(String((error && error.message) || error))
          })
        return () => { alive = false; controller.abort() }
      }, [reloadCatalog])

      useEffect(() => { saveFavorites(favorites) }, [favorites])
      useEffect(() => () => {
        pickSeq.current += 1
        if (pickAbortRef.current) pickAbortRef.current.abort()
      }, [])
      useEffect(() => {
        let mq = null
        const onMedia = () => setPrefersReduced(!!(mq && mq.matches))
        if (typeof window.matchMedia === 'function') {
          mq = window.matchMedia('(prefers-reduced-motion: reduce)')
          onMedia()
          if (mq.addEventListener) mq.addEventListener('change', onMedia)
        }
        const onVisibility = () => { if (typeof document !== 'undefined') setDocVisible(!document.hidden) }
        onVisibility()
        if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVisibility)
        return () => {
          if (mq && mq.removeEventListener) mq.removeEventListener('change', onMedia)
          if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [])

      const apps = catalog && Array.isArray(catalog.apps) ? catalog.apps : []
      const meta = catalog && catalog.meta ? catalog.meta : {}
      const appsById = useMemo(() => new Map(apps.map((a) => [a.id, a])), [apps])
      const featured = useMemo(() => {
        const choose = FEATURED_IDS.map((id) => appsById.get(id)).filter(Boolean)
        return choose.length ? choose : apps.slice(0, 4)
      }, [apps, appsById])
      useEffect(() => { if (heroIndex >= featured.length) setHeroIndex(0) }, [featured.length, heroIndex])
      useEffect(() => {
        if (hoverHero || heroFocus || heroPaused || prefersReduced || !docVisible || featured.length < 2 || selected || tab !== 'discover' || query.trim()) return undefined
        const timer = window.setInterval(() => setHeroIndex((i) => (i + 1) % featured.length), HERO_ROTATE_MS)
        return () => window.clearInterval(timer)
      }, [hoverHero, heroFocus, heroPaused, prefersReduced, docVisible, featured.length, selected, tab, query])

      const haystack = useMemo(() => {
        const map = new Map()
        for (const app of apps) {
          map.set(app.id, [
            app.title, app.name, app.fullName, app.owner, app.summary, app.description, app.language, app.license,
            ...(app.topics || []),
            ...(app.categories || []).map((id) => `${id} ${(CATEGORY_MAP[id] || CATEGORY_MAP.other).label}`),
          ].join(' ').toLowerCase())
        }
        return map
      }, [apps])
      const searchResults = useMemo(() => {
        const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
        if (!terms.length) return []
        return apps.filter((app) => { const hay = haystack.get(app.id) || ''; return terms.every((t) => hay.includes(t)) }).sort((a, b) => b.stars - a.stars)
      }, [apps, haystack, query])
      const categoryCounts = useMemo(() => {
        const counts = { all: apps.length }
        for (const c of CATEGORIES) if (c.id !== 'all') counts[c.id] = 0
        for (const app of apps) for (const c of app.categories || []) if (c in counts) counts[c] += 1
        return counts
      }, [apps])
      const filteredApps = useMemo(() => {
        let list = apps
        if (category !== 'all') list = list.filter((a) => (a.categories || []).includes(category))
        const sorted = list.slice()
        if (sort === 'stars') sorted.sort((a, b) => b.stars - a.stars)
        else if (sort === 'updated') sorted.sort((a, b) => (Date.parse(b.pushedAt) || 0) - (Date.parse(a.pushedAt) || 0))
        else sorted.sort((a, b) => String(a.title).localeCompare(String(b.title), 'zh-CN'))
        return sorted
      }, [apps, category, sort])
      const topApps = useMemo(() => apps.slice().sort((a, b) => b.stars - a.stars).slice(0, 8), [apps])
      const recentApps = useMemo(() => apps.slice().sort((a, b) => (Date.parse(b.pushedAt) || 0) - (Date.parse(a.pushedAt) || 0)).slice(0, 4), [apps])

      useEffect(() => {
        const onKey = (e) => {
          const el = searchRef.current
          if (!el || !document.body.contains(el)) return
          if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'k') {
            e.preventDefault(); e.stopPropagation(); el.focus(); if (typeof el.select === 'function') el.select()
          } else if (e.key === 'Escape' && document.activeElement === el && query) {
            e.preventDefault(); setQuery('')
          }
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [query])

      useEffect(() => {
        const root = rootRef.current
        if (root && typeof root.scrollTo === 'function') root.scrollTo({ top: 0 })
      }, [tab, selected && selected.id])

      const toggleFavorite = useCallback((app) => {
        setFavorites((prev) => {
          const next = { ...prev }
          if (next[app.id]) delete next[app.id]
          else next[app.id] = {
            id: app.id, fullName: app.fullName, owner: app.owner, name: app.name, title: app.title || app.name,
            summary: app.summary || '', description: app.description || '', categories: app.categories || [],
            stars: app.stars || 0, forks: app.forks || 0, openIssues: app.openIssues, license: app.license || '', language: app.language || '',
            version: app.version || '', pushedAt: app.pushedAt || '', homepage: app.homepage || '', url: app.url || `https://github.com/${app.fullName}`,
            avatar: app.avatar || '', icon: app.icon || '', screenshots: app.screenshots || [], downloads: app.downloads || {},
            topics: app.topics || [], ...(app.access ? { access: app.access } : {}),
            live: app.live === true && !(app.categories && app.categories.length),
          }
          return next
        })
      }, [])

      const runExplore = useCallback(async (rawQuery, page = 1) => {
        const q = String(rawQuery || '').trim()
        if (!q) { if (searchRef.current) searchRef.current.focus(); return }
        if (page > 1 && explore.status === 'loadingMore') return
        const seq = ++exploreSeq.current
        if (page === 1) {
          setExplore({ status: 'loading', query: q, items: [], total: 0, totalAccessible: 0, page: 1, hasMore: false, capped: false, error: '', incomplete: false })
        } else {
          setExplore((prev) => ({ ...prev, status: 'loadingMore', error: '' }))
        }
        try {
          const res = await fetch(`${API}/search?q=${encodeURIComponent(q)}&page=${page}`, { headers: { accept: 'application/json' }, cache: 'no-store' })
          const body = await res.json().catch(() => null)
          if (!res.ok || !body || body.ok !== true) throw new Error((body && body.error) || `HTTP ${res.status}`)
          if (seq !== exploreSeq.current) return
          const items = Array.isArray(body.items) ? body.items : []
          setExplore((prev) => {
            const total = Number(body.total) || 0
            const totalAccessible = Number(body.totalAccessible) || Math.min(total, 1000)
            const actualPage = Number(body.page) || (page === 1 ? 1 : page)
            if (page === 1) return { status: 'success', query: q, items, total, totalAccessible, page: actualPage, hasMore: body.hasMore === true && items.length > 0, capped: body.capped === true, error: '', incomplete: body.incomplete === true }
            const seen = new Set(prev.items.map((a) => a.id))
            const added = items.filter((a) => !seen.has(a.id))
            const merged = prev.items.concat(added)
            return { ...prev, status: 'success', items: merged, total, totalAccessible, page: actualPage, hasMore: body.hasMore === true && added.length > 0, capped: body.capped === true, error: '', incomplete: body.incomplete === true }
          })
        } catch (error) {
          if (seq !== exploreSeq.current) return
          setExplore((prev) => ({ ...prev, status: page === 1 ? 'error' : 'success', error: String((error && error.message) || error) }))
        }
      }, [explore.status])

      const runPick = async (rawNeed) => {
        const ask = String(rawNeed ?? '').trim()
        if (ask.length < 2) return
        if (pickAbortRef.current) pickAbortRef.current.abort()
        const seq = ++pickSeq.current
        const controller = new AbortController()
        pickAbortRef.current = controller
        setPick({ status: 'loading', brief: null, picks: [], notes: [], error: '', code: '', model: '', provider: '', candidates: [], truncated: false })
        let terminal = false
        const addComponent = (component) => {
          if (!component || typeof component !== 'object' || seq !== pickSeq.current) return
          if (component.type === 'Brief') {
            const title = String(component.title || '').trim().slice(0, 60)
            const subtitle = String(component.subtitle || '').trim().slice(0, 200)
            if (!title) return
            setPick((prev) => seq === pickSeq.current ? { ...prev, brief: { title, subtitle } } : prev)
          } else if (component.type === 'Pick') {
            const id = String(component.id || '').toLowerCase()
            const app = appsById.get(id)
            const tag = String(component.tag || '').trim().slice(0, 20) || '推荐'
            const reason = String(component.reason || '').trim().slice(0, 240)
            if (!app || !reason) return
            setPick((prev) => {
              if (seq !== pickSeq.current || prev.picks.some((p) => p.id === id) || prev.picks.length >= 3) return prev
              return { ...prev, picks: [...prev.picks, { id, tag, reason }] }
            })
          } else if (component.type === 'Note') {
            const note = String(component.text || '').trim().slice(0, 260)
            if (!note) return
            setPick((prev) => {
              if (seq !== pickSeq.current || prev.notes.length >= 2) return prev
              return { ...prev, notes: [...prev.notes, note] }
            })
          }
        }
        try {
          // After Stop, the Host may need a moment to settle the aborted model
          // stream and release its single-flight slot. Retry only that specific
          // 429 instead of showing a confusing "busy" error on an immediate retry.
          let res = null
          let errorBody = null
          for (let attempt = 0; attempt < 3; attempt++) {
            res = await fetch(`${API}/pick`, {
              method: 'POST', signal: controller.signal,
              headers: { 'content-type': 'application/json', accept: 'application/x-ndjson' },
              body: JSON.stringify({ need: ask }),
            })
            if (res.status !== 429) break
            errorBody = await res.json().catch(() => null)
            if (!errorBody || errorBody.code !== 'pick_busy' || attempt === 2) break
            await new Promise((resolve) => {
              const timer = setTimeout(resolve, 450 * (attempt + 1))
              controller.signal.addEventListener('abort', () => { clearTimeout(timer); resolve() }, { once: true })
            })
            if (controller.signal.aborted) throw new Error('已停止生成')
            if (seq !== pickSeq.current) return
            errorBody = null
          }
          if (!res || controller.signal.aborted) throw new Error('已停止生成')
          if (!res.ok) {
            const body = errorBody || await res.json().catch(() => null)
            const error = new Error((body && body.error) || `HTTP ${res.status}`)
            error.code = String((body && body.code) || 'http_error')
            error.candidates = Array.isArray(body && body.candidates)
              ? body.candidates.filter((id) => typeof id === 'string' && appsById.has(id)).slice(0, 4)
              : []
            throw error
          }
          if (!res.body || typeof res.body.getReader !== 'function') throw new Error('当前环境不支持流式响应，请更新 DSH 后重试。')
          const reader = res.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          const handleLine = (line) => {
            const trimmed = line.trim()
            if (!trimmed || seq !== pickSeq.current) return
            let ev
            try { ev = JSON.parse(trimmed) } catch { return }
            if (!ev || typeof ev !== 'object') return
            if (ev.type === 'start') {
              const model = typeof ev.model === 'string' ? ev.model.slice(0, 80) : ''
              const provider = typeof ev.provider === 'string' ? ev.provider.slice(0, 80) : ''
              const candidates = Array.isArray(ev.candidates)
                ? ev.candidates.filter((id) => typeof id === 'string' && appsById.has(id)).slice(0, 4)
                : []
              setPick((prev) => ({ ...prev, model, provider, candidates }))
            } else if (ev.type === 'component') {
              addComponent(ev.component)
            } else if (ev.type === 'error') {
              terminal = true
              setPick((prev) => ({ ...prev, status: 'error', error: String(ev.message || '生成失败，请重试。').slice(0, 400), code: String(ev.code || 'model_error') }))
            } else if (ev.type === 'done') {
              terminal = true
              setPick((prev) => ({ ...prev, status: 'done', truncated: ev.truncated === true }))
            }
          }
          while (true) {
            const { value, done } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            let index
            while ((index = buffer.indexOf('\n')) >= 0) {
              handleLine(buffer.slice(0, index))
              buffer = buffer.slice(index + 1)
            }
          }
          buffer += decoder.decode()
          if (buffer.trim()) handleLine(buffer)
          if (seq === pickSeq.current && !terminal) {
            setPick((prev) => ({ ...prev, status: 'error', error: '生成连接提前关闭了，请重试。', code: 'stream_closed' }))
          }
        } catch (error) {
          if (seq !== pickSeq.current) return
          if (controller.signal.aborted) {
            setPick((prev) => ({ ...prev, status: 'stopped' }))
            return
          }
          setPick((prev) => ({
            ...prev, status: 'error',
            error: String((error && error.message) || error).slice(0, 400),
            code: (error && error.code) || 'network',
            candidates: error && Array.isArray(error.candidates) && error.candidates.length > 0 ? error.candidates : prev.candidates,
          }))
        } finally {
          if (pickAbortRef.current === controller) pickAbortRef.current = null
        }
      }
      const stopPick = () => { if (pickAbortRef.current) pickAbortRef.current.abort() }

      const activateTab = (next) => { setSelected(null); setTabState(next); if (next !== 'explore') setQuery('') }
      const onHeaderSubmit = (e) => {
        e.preventDefault()
        const q = query.trim()
        if (!q) { searchRef.current && searchRef.current.focus(); return }
        activateTab('explore'); runExplore(q, 1)
      }
      const submitExplore = (e) => {
        e.preventDefault()
        const q = query.trim()
        if (!q) { searchRef.current && searchRef.current.focus(); return }
        runExplore(q, 1)
      }
      const onSuggestion = (text) => { setQuery(text); setSelected(null); setTabState('explore'); runExplore(text, 1) }
      const openCategory = (id) => { setSelected(null); setQuery(''); setCategory(id); setTabState('apps') }
      const resetHome = () => { setSelected(null); setQuery(''); setTabState('discover') }
      const openApp = (app) => { setSelected(app) }
      const trimmedQuery = query.trim()

      let content = null
      if (catalogStatus === 'loading') {
        content = h('div', { className: 'jh-loading', role: 'status' }, h('div', { className: 'jh-spinner' }), '正在打开 Jithub 应用商店…')
      } else if (catalogStatus === 'error') {
        content = h('div', { style: { paddingTop: '26px' } }, h(ErrorBox, { title: '没能读取应用目录', message: catalogError, onRetry: () => setReloadCatalog((n) => n + 1) }))
      } else if (selected) {
        content = h(DetailPage, {
           key: selected.id, app: selected, favorite: !!favorites[selected.id],
          onToggleFavorite: toggleFavorite, onBack: () => setSelected(null),
        })
      } else if (tab === 'explore') {
        const loading = explore.status === 'loading'
        content = h('div', { className: 'jh-fade' },
          h('div', { className: 'jh-view-head' },
            h('div', null,
              h('h1', { className: 'jh-view-title' }, '探索整个 GitHub'),
              h('p', { className: 'jh-view-sub' }, '不局限于精选目录。用中文或英文描述你想要的工具，实时搜索 GitHub 上的开源项目，再查看最适合这台设备的安装包。'))),
          h('div', { className: 'jh-explore-hero' },
            h('div', { className: 'jh-explore-hero-icon' }, h(Icon, { name: 'compass', size: 23 })),
            h('div', { className: 'jh-explore-hero-copy' },
              h('h2', null, '搜索 GitHub 开源项目'),
              h('p', null, '按星标数排序，结果只包含仍然公开且未归档的仓库。')),
            h('form', { className: 'jh-explore-form', onSubmit: submitExplore, role: 'search' },
              h('input', { className: 'jh-input', value: query, onChange: (e) => setQuery(e.target.value.slice(0, 160)), maxLength: 160, placeholder: '例如：markdown editor、下载工具、topic:tauri', 'aria-label': '搜索 GitHub 开源项目', autoComplete: 'off', spellCheck: false }),
              h('button', { type: 'submit', className: 'jh-btn jh-btn-primary', disabled: loading }, loading ? h('span', { className: 'jh-spinner', style: { width: '14px', height: '14px', borderWidth: '1.6px' } }) : h(Icon, { name: 'search', size: 15 }), loading ? '搜索中…' : '搜索 GitHub')),
            loading ? h('div', { className: 'jh-inline-progress', style: { flexBasis: '100%' } }) : null),
          explore.status === 'idle' ? h('div', null,
            h('div', { className: 'jh-subhead', style: { marginTop: 0 } }, '没有想好搜什么？试试这些'),
            h('div', { className: 'jh-suggestions' }, ...EXPLORE_SUGGESTIONS.map((s) => h('button', { key: s, type: 'button', className: 'jh-chip-btn', onClick: () => onSuggestion(s) }, s)))) : null,
          explore.status === 'error' ? h(ErrorBox, { title: `没能在 GitHub 搜索“${shortText(explore.query)}”`, message: explore.error, onRetry: () => runExplore(explore.query, 1) }) : null,
          explore.status !== 'idle' && explore.status !== 'error' ? h('div', null,
            explore.status === 'success' ? h('div', { className: 'jh-result-line', style: { marginBottom: '14px' } }, h(Icon, { name: 'search', size: 14 }), '搜索 ', h('strong', null, `“${shortText(explore.query, 40)}”`), h('span', null, `· 约 ${formatCount(explore.total)} 个仓库，已加载 ${explore.items.length} 个`), explore.capped ? h('span', null, '· GitHub 搜索最多开放前 1000 条结果') : null, explore.incomplete ? h('span', null, '· 结果可能不完整') : null) : null,
            explore.items.length > 0 ? h(AppGrid, { apps: explore.items, onOpen: openApp, favorites, onToggleFavorite: toggleFavorite }) : (explore.status === 'success' ? h(EmptyState, { icon: 'search', title: '没有找到匹配的开源项目', action: h('button', { type: 'button', className: 'jh-btn jh-btn-secondary jh-btn-sm', onClick: () => onSuggestion('tauri') }, '试试搜索 tauri') }, '换一个更短、更通用的关键词，或者试试英文名称与 topic 标签。') : null),
            explore.status === 'success' && explore.error ? h('div', { style: { marginTop: '14px' } }, h(ErrorBox, { title: '加载下一页失败', message: explore.error, onRetry: () => runExplore(explore.query, explore.page + 1) })) : null,
            explore.items.length > 0 && explore.hasMore && explore.status === 'success' ? h('div', { className: 'jh-explore-foot' },
              h('button', { type: 'button', className: 'jh-btn jh-btn-secondary', onClick: () => runExplore(explore.query, explore.page + 1) }, '加载更多')) : null,
            explore.status === 'success' && explore.items.length > 0 && !explore.hasMore && explore.items.length < explore.total ? h('div', { className: 'jh-explore-foot' },
              h('span', { className: 'jh-result-line' }, explore.capped ? '已到可翻页的上限：GitHub 搜索只开放前 1000 条结果，可以换一个更具体的关键词继续缩小范围。' : '已经到底了，没有更多结果。')) : null,
            explore.status === 'loadingMore' ? h('div', { className: 'jh-loading', style: { padding: '28px 20px' } }, h('div', { className: 'jh-spinner' }), '正在加载更多项目…') : null) : null)
      } else if (tab === 'pick' && !trimmedQuery) {
        const pickRunning = pick.status === 'loading'
        const submitPick = (e) => {
          e.preventDefault()
          if (pickRunning) return
          if (need.trim().length < 2) { setNeedError('先写下一两句需求，例如想用这类工具做什么，或者告诉它需要开源、本地运行等偏好。'); return }
          setNeedError(''); runPick(need)
        }
        content = h('div', { className: 'jh-fade jh-pick-view' },
          h('div', { className: 'jh-view-head' },
            h('div', null,
              h('span', { className: 'jh-eyebrow' }, h(Icon, { name: 'wand', size: 13 }), 'OpenUI 灵感 · 受控生成界面'),
              h('h1', { className: 'jh-view-title', style: { marginTop: '12px' } }, '灵感选品台'),
              h('p', { className: 'jh-view-sub' }, '描述你的使用场景与偏好，用 DSH 默认模型从内置目录里整理出一份应用选品单——先看推荐理由，再直接打开详情或官方下载。'))),
          h('form', { className: 'jh-pick-composer', onSubmit: submitPick, noValidate: true },
            h('div', { className: 'jh-pick-comp-head' },
              h('span', { className: 'jh-pick-orb' }, h(Icon, { name: 'wand', size: 19 })),
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('label', { className: 'jh-pick-comp-title', htmlFor: 'jithub-pick-need', style: { display: 'block', cursor: 'pointer' } }, '你想找一款什么样的工具？'),
                h('div', { className: 'jh-pick-comp-sub' }, '说人话就行：用途、系统、预算，或者只是想要「界面清爽」。'))),
            h('textarea', {
              id: 'jithub-pick-need', className: `jh-pick-need${needError ? ' jh-need-invalid' : ''}`, value: need,
              onChange: (e) => { setNeed(e.target.value.slice(0, 280)); if (needError) setNeedError('') }, maxLength: 280, rows: 3,
              placeholder: '例如：我想找一款免费开源的录屏工具，用来录课程视频，Windows 电脑，希望操作简单。',
              'aria-invalid': needError ? true : undefined, 'aria-describedby': needError ? 'jithub-pick-need-error' : 'jithub-pick-need-hint',
              autoComplete: 'off', spellCheck: false,
              onKeyDown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !pickRunning) submitPick(e) },
            }),
            needError ? h('div', { className: 'jh-field-error', id: 'jithub-pick-need-error', role: 'alert' }, h(Icon, { name: 'alert', size: 13 }), h('span', null, needError)) : null,
            h('div', { className: 'jh-pick-comp-foot' },
              h('span', { className: 'jh-pick-model-note' }, h(Icon, { name: 'info', size: 12 }), '会调用一次 DSH 默认模型，可能消耗模型额度；不会自动后台生成。'),
              h('div', { className: 'jh-pick-actions' },
                h('span', { className: 'jh-pick-model-note jh-pick-count' }, `${need.length}/280`),
                pickRunning
                  ? h('button', { type: 'button', className: 'jh-btn jh-btn-secondary', onClick: stopPick }, h(Icon, { name: 'stop', size: 13 }), '停止生成')
                  : h('button', { type: 'submit', className: 'jh-btn jh-btn-primary', title: '开始生成选品单' }, h(Icon, { name: 'sparkles', size: 14 }), pick.status === 'done' || pick.status === 'error' || pick.status === 'stopped' ? '重新生成' : '生成选品单'))),
            h('div', { className: 'jh-pick-examples' }, ...PICK_EXAMPLES.map((example) => h('button', { key: example, type: 'button', className: 'jh-pick-example', disabled: pickRunning, onClick: () => { setNeed(example); setNeedError('') } }, example))),
            h('div', { className: 'jh-pick-note-line', id: 'jithub-pick-need-hint' },
              h(Icon, { name: 'shield', size: 13 }),
              h('span', null, '只把这段需求和内置目录里最相关的候选摘要发给 DSH 默认模型；不会发送 GitHub 令牌，也不会自动下载或安装。按 Ctrl + Enter 也可以开始。'))),
          h(PickBoard, { pick, appsById, favorites, onOpen: openApp, onToggleFavorite: toggleFavorite, onRetry: () => runPick(need) }),
          pick.status === 'idle' ? h(PickHowTo) : null)
      } else if (tab === 'favorites' && !trimmedQuery) {
        const favoriteApps = Object.values(favorites).sort((a, b) => (b.stars || 0) - (a.stars || 0))
        content = h('div', { className: 'jh-fade' },
          h('div', { className: 'jh-view-head' },
            h('div', null,
              h('h1', { className: 'jh-view-title' }, '我的收藏'),
              h('p', { className: 'jh-view-sub' }, '喜欢的应用会保存在这台设备的浏览器里，不占用 GitHub 星标，也不会同步到其他设备。'))),
          favoriteApps.length > 0 ? h(AppGrid, { apps: favoriteApps, onOpen: openApp, favorites, onToggleFavorite: toggleFavorite }) : h(EmptyState, { icon: 'heart', title: '还没有收藏应用', action: h('button', { type: 'button', className: 'jh-btn jh-btn-primary jh-btn-sm', onClick: () => activateTab('apps') }, '去逛全部应用') }, '在应用卡片右上角点一下爱心，它就住在这里了。'))
      } else if (trimmedQuery) {
        content = h('div', { className: 'jh-fade' },
          h('div', { className: 'jh-view-head' },
            h('div', null,
              h('h1', { className: 'jh-view-title' }, '精选目录搜索结果'),
              h('p', { className: 'jh-view-sub' }, '搜索应用名称、用途、语言、主题标签或 GitHub 仓库名。按 Enter 可以直接搜索整个 GitHub。')),
            h('div', { className: 'jh-result-line' }, '在 ', h('strong', null, `${apps.length} 款`), ' 精选应用中找到 ', h('strong', null, `${searchResults.length} 款`))),
          searchResults.length > 0 ? h(AppGrid, { apps: searchResults, onOpen: openApp, favorites, onToggleFavorite: toggleFavorite }) : h(EmptyState, { icon: 'search', title: '精选目录里没有找到', action: h('button', { type: 'button', className: 'jh-btn jh-btn-primary jh-btn-sm', onClick: () => { activateTab('explore'); runExplore(trimmedQuery, 1) } }, h(Icon, { name: 'compass', size: 14 }), `在 GitHub 搜索“${shortText(trimmedQuery, 18)}”`) }, '可以换个关键词，或者到整个 GitHub 实时找找看。'),
          h('div', { className: 'jh-explore-foot' },
            h('button', { type: 'button', className: 'jh-btn jh-btn-secondary', onClick: () => { activateTab('explore'); runExplore(trimmedQuery, 1) } }, h(Icon, { name: 'compass', size: 15 }), `没找到？去 GitHub 搜索“${shortText(trimmedQuery, 18)}”`)))
      } else if (tab === 'apps') {
        content = h('div', { className: 'jh-fade' },
          h('div', { className: 'jh-view-head' },
            h('div', null,
              h('h1', { className: 'jh-view-title' }, '全部应用'),
            h('p', { className: 'jh-view-sub' }, `共收录 ${apps.length} 款开源桌面应用与 GitHub 项目，全部提供中文简介和分类；其中 ${apps.filter((a) => a.downloads && a.downloads.windows).length} 款附带 Windows 安装包入口。按用途或类别慢慢逛。`))),
          h('div', { className: 'jh-toolbar' },
            h('div', { className: 'jh-chips' }, ...CATEGORIES.map((c) => h('button', { key: c.id, type: 'button', className: 'jh-chip-btn', 'aria-pressed': category === c.id, onClick: () => setCategory(c.id) }, `${c.label} ${categoryCounts[c.id] || 0}`))),
            h('div', { className: 'jh-toolbar-row' },
              h('div', { className: 'jh-result-line' }, h(Icon, { name: (CATEGORY_MAP[category] || CATEGORY_MAP.all).icon, size: 14 }), h('strong', null, (CATEGORY_MAP[category] || CATEGORY_MAP.all).label), h('span', null, `· ${filteredApps.length} 款应用`), category !== 'all' ? h('button', { type: 'button', className: 'jh-link-btn', onClick: () => setCategory('all') }, '清除分类') : null),
              h('label', { className: 'jh-result-line' }, '排序', h('select', { className: 'jh-select', value: sort, onChange: (e) => setSort(e.target.value), 'aria-label': '应用排序方式' },
                h('option', { value: 'stars' }, 'GitHub 星标最多'), h('option', { value: 'updated' }, '最近更新优先'), h('option', { value: 'name' }, '名称 A → Z'))))),
          filteredApps.length > 0 ? h(AppGrid, { apps: filteredApps, onOpen: openApp, favorites, onToggleFavorite: toggleFavorite }) : h(EmptyState, { icon: 'apps', title: '这个分类暂时没有应用', action: h('button', { type: 'button', className: 'jh-btn jh-btn-secondary jh-btn-sm', onClick: () => setCategory('all') }, '查看全部应用') }, '换一个分类看看，或者去 GitHub 实时探索。'))
      } else {
        const heroApp = featured[heroIndex] || null
        const heroMeta = heroApp ? (CATEGORY_MAP[(heroApp.categories && heroApp.categories[0]) || 'other'] || CATEGORY_MAP.other) : CATEGORY_MAP.all
        content = h('div', { className: 'jh-fade' },
          heroApp ? h('section', {
            className: 'jh-hero', 'aria-label': '今日精选',
            onMouseEnter: () => setHoverHero(true), onMouseLeave: () => setHoverHero(false),
            onFocus: () => setHeroFocus(true), onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeroFocus(false) },
          },
            h('div', { className: 'jh-hero-copy' },
              h('span', { className: 'jh-eyebrow' }, h(Icon, { name: 'sparkles', size: 13 }), '今日精选 · ', heroMeta.blurb),
              h('div', { className: 'jh-hero-title-row' },
                h(AppIcon, { app: heroApp, size: 66 }),
                h('h1', { className: 'jh-hero-title' }, heroApp.title)),
              h('p', { className: 'jh-hero-tagline' }, heroApp.summary),
              heroApp.description && heroApp.description !== heroApp.summary ? h('p', { className: 'jh-hero-desc' }, heroApp.description) : null,
              h('div', { className: 'jh-chip-row' },
                h('span', { className: 'jh-chip jh-chip-brand' }, h(Icon, { name: heroMeta.icon, size: 12 }), heroMeta.label),
                h('span', { className: 'jh-chip' }, h(Icon, { name: 'star', size: 12 }), `${formatCount(heroApp.stars)} Stars`),
                heroApp.language ? h('span', { className: 'jh-chip' }, heroApp.language) : null,
                heroApp.version ? h('span', { className: 'jh-chip' }, heroApp.version) : null),
              h('div', { className: 'jh-hero-actions' },
                h('button', { type: 'button', className: 'jh-btn jh-btn-primary', onClick: () => openApp(heroApp) }, '查看应用', h(Icon, { name: 'arrowRight', size: 15 })),
                h('a', { className: 'jh-btn jh-btn-secondary', href: safeHref(heroApp.url) || `https://github.com/${heroApp.fullName}`, target: '_blank', rel: 'noopener noreferrer' }, h(Icon, { name: 'external', size: 14 }), 'GitHub 仓库'),
                h('button', { type: 'button', className: 'jh-btn jh-btn-ghost', onClick: () => activateTab('pick') }, h(Icon, { name: 'wand', size: 14 }), '不知道选什么？让 AI 帮我挑'))),
            h('div', { className: 'jh-hero-art' }, h(HeroArtwork, { app: heroApp, meta: heroMeta })),
            featured.length > 1 ? h('div', { className: 'jh-hero-dots', role: 'group', 'aria-label': '切换精选应用' },
              !prefersReduced ? h('button', { type: 'button', className: 'jh-hero-toggle', 'aria-label': heroPaused ? '继续自动轮播精选应用' : '暂停自动轮播精选应用', 'aria-pressed': heroPaused, title: heroPaused ? '继续自动轮播' : '暂停自动轮播', onClick: () => setHeroPaused((paused) => !paused) }, h(Icon, { name: heroPaused ? 'caretRight' : 'pause', size: 11 })) : null,
              ...featured.map((a, i) => h('button', { key: a.id, type: 'button', className: 'jh-hero-dot', 'aria-current': i === heroIndex ? 'true' : 'false', 'aria-label': `查看第 ${i + 1} 个精选应用：${a.title}`, title: a.title, onClick: () => setHeroIndex(i) }))) : null) : null,
          h('section', { className: 'jh-section' },
            h('div', { className: 'jh-section-head' },
              h('div', null,
                h('h2', { className: 'jh-section-title' }, '按分类逛'),
                h('p', { className: 'jh-section-sub' }, '从效率办公到影音创作，找到现在正需要的工具。'))),
            h('div', { className: 'jh-cat-grid' },
              ...CATEGORIES.filter((c) => c.id !== 'all').map((c) => h('button', { key: c.id, type: 'button', className: 'jh-cat', style: { '--jh-cat-gradient': c.gradient }, onClick: () => openCategory(c.id) },
                h('span', { className: 'jh-cat-icon' }, h(Icon, { name: c.icon, size: 18 })),
                h('span', { className: 'jh-cat-text' },
                  h('span', { className: 'jh-cat-name' }, c.label),
                  h('span', { className: 'jh-cat-count' }, `${categoryCounts[c.id] || 0} 款应用`)))))),
          h('section', { className: 'jh-section' },
            h('div', { className: 'jh-section-head' },
              h('div', null,
                h('h2', { className: 'jh-section-title' }, h(Icon, { name: 'trending', size: 18 }), '热门排行'),
                h('p', { className: 'jh-section-sub' }, '按 GitHub 星标数排序，看看大家都在用哪些开源应用。')),
              h('button', { type: 'button', className: 'jh-link-btn', onClick: () => activateTab('apps') }, '查看全部 ', h(Icon, { name: 'chevronRight', size: 14 }))),
            h(AppGrid, { apps: topApps, onOpen: openApp, favorites, onToggleFavorite: toggleFavorite })),
          h('section', { className: 'jh-section' },
            h('div', { className: 'jh-section-head' },
              h('div', null,
                h('h2', { className: 'jh-section-title' }, h(Icon, { name: 'clock', size: 18 }), '最近更新'),
                h('p', { className: 'jh-section-sub' }, '近期仍在活跃维护的项目，新鲜出炉。')),
              h('button', { type: 'button', className: 'jh-link-btn', onClick: () => { setCategory('all'); setSort('updated'); activateTab('apps') } }, '按更新时间浏览 ', h(Icon, { name: 'chevronRight', size: 14 }))),
            h(AppGrid, { apps: recentApps, onOpen: openApp, favorites, onToggleFavorite: toggleFavorite })))
      }

      const showChrome = catalogStatus === 'ready'
      return h('div', { className: 'jh-root', ref: rootRef },
        h('style', null, CSS),
        h('div', { className: 'jh-shell' },
          h('header', { className: 'jh-top' },
            h('div', { className: 'jh-top-inner' },
              h('button', { type: 'button', className: 'jh-brand', onClick: resetHome, 'aria-label': 'Jithub 首页' },
                h(BrandMark, { size: 30 }),
                h('span', null, h('span', { className: 'jh-brand-name' }, 'Jithub'), h('span', { className: 'jh-brand-sub' }, '开源应用商店'))),
              h('form', { className: 'jh-search', role: 'search', onSubmit: onHeaderSubmit },
                h(Icon, { name: 'search', size: 16 }),
                h('input', {
                  ref: searchRef, value: query, onChange: (e) => { setSelected(null); setQuery(e.target.value.slice(0, 160)) }, maxLength: 160, placeholder: tab === 'explore' ? '搜索整个 GitHub：项目、用途或 topic…' : '搜索应用、用途或 GitHub 仓库…',
                  'aria-label': '搜索 Jithub 应用', autoComplete: 'off', spellCheck: false, disabled: !showChrome,
                }),
                query ? h('button', { type: 'button', className: 'jh-search-clear', 'aria-label': '清空搜索', title: '清空搜索', onClick: () => { setQuery(''); searchRef.current && searchRef.current.focus() } }, h(Icon, { name: 'close', size: 14 })) : h('kbd', { className: 'jh-kbd' }, 'Ctrl K')),
              h('span', { className: 'jh-top-badge' }, h('span', { className: 'jh-live-dot' }), 'GitHub 实时数据')),
            h('nav', { className: 'jh-tabs', 'aria-label': 'Jithub 导航' },
              ...NAV_TABS.map((t) => {
                const active = !selected && tab === t.id && (t.id === 'explore' || !trimmedQuery)
                return h('button', { key: t.id, type: 'button', className: 'jh-tab', 'aria-current': active ? 'page' : undefined, onClick: () => activateTab(t.id) },
                  h(Icon, { name: t.icon, size: 15 }), t.label,
                  t.id === 'apps' ? h('span', { className: 'jh-tab-count' }, apps.length) : null,
                  t.id === 'favorites' && Object.keys(favorites).length > 0 ? h('span', { className: 'jh-tab-count' }, Object.keys(favorites).length) : null)
              })),
            catalogStatus === 'loading' ? h('div', { className: 'jh-progress' }) : null),
          h('main', { className: 'jh-page' }, content),
          h('footer', { className: 'jh-footer' },
            h('span', { className: 'jh-footer-brand' }, h(BrandMark, { size: 14 }), 'Jithub for DeepSeek Harness · 像逛应用商店一样逛 GitHub'),
            h('span', null, `目录快照 ${meta.snapshotAt ? String(meta.snapshotAt).slice(0, 10) : '—'} · 改编自 `, h('a', { href: 'https://github.com/Jensen-AI-dot/Jithub', target: '_blank', rel: 'noopener noreferrer' }, 'Jithub'), '（MIT）· 选品台灵感来自 ', h('a', { href: 'https://github.com/thesysdev/openui', target: '_blank', rel: 'noopener noreferrer' }, 'OpenUI'), '（MIT）· 数据来自 GitHub、GetFoss 与 Scoop'))))
    }

    function HeroArtwork({ app, meta }) {
      const [failed, setFailed] = useState(false)
      const src = safeHref(app.screenshots && app.screenshots[0])
      useEffect(() => { setFailed(false) }, [app.id, src])
      if (src && !failed) {
        return h('div', { className: 'jh-hero-shot' },
          h('div', { className: 'jh-shot-bar' }, h('span', { className: 'jh-shot-dot' }), h('span', { className: 'jh-shot-dot' }), h('span', { className: 'jh-shot-dot' })),
          h('img', { src, alt: `${app.title} 界面预览`, referrerPolicy: 'no-referrer', onError: () => setFailed(true) }))
      }
      return h('div', { className: 'jh-hero-orb', style: { '--jh-art-gradient': meta.gradient } },
        h(AppIcon, { app, size: 112 }))
    }

    const NAV_TABS = [
      { id: 'discover', label: '发现', icon: 'sparkles' },
      { id: 'apps', label: '全部应用', icon: 'apps' },
      { id: 'pick', label: 'AI 选品', icon: 'wand' },
      { id: 'explore', label: '探索 GitHub', icon: 'compass' },
      { id: 'favorites', label: '我的收藏', icon: 'heart' },
    ]

    function JithubNavIcon(props = {}) {
      const requested = Number(props.size)
      const size = Number.isFinite(requested) && requested > 0 ? Math.min(24, Math.max(12, requested)) : 17
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' } }, h(BrandMark, { size }))
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'jithub' }, JithubPage))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'jithub', order: 30, label: () => 'Jithub' }, JithubNavIcon))
      },
    }
  },
})
