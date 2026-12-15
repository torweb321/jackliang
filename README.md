# AMAA · 亚裔互助联盟 — 静态站点

纯 HTML + CSS + 原生 JS，零框架。可直接丢到任意静态托管（GitHub Pages、Netlify、Vercel、Cloudflare Pages），也能**直接双击 `index.html` 打开**（`file://` 可用，因为数据是内联的）。

## 运行

```bash
cd web
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000/en/ （英文）或 /zh/ （中文）
```

或不做服务器，直接双击 `web/en/index.html` / `web/zh/index.html` 也能正常显示。

## 改内容后：同步数据模块（重要）

页面通过内联的 `<script>` 载入文案与数据（所以直接双击 `index.html`、`file://` 也能用）。数据有两套产物，**都从 `data/*.json` 生成**：

```bash
cd web
node gen.js          # 生成 data/*.js（供 http 场景 / 作为独立文件）
node gen-inline.js   # 把数据内联进每个 HTML 页面（供 file:// 直接打开）
```

- **改了 `data/*.json` 文案或数据后，两个都跑一遍**，然后浏览器**强制刷新**（Cmd/Ctrl+Shift+R）。
- 漏跑 `gen.js`/`gen-inline.js` 是"页面上显示成 `xxx.yyy` 这种 key 名"的最常见原因——那是数据没重新生成。
- 两个生成器都是幂等的，可重复运行。

## 目录

```
web/
├── index.html          # 根重定向（默认 → /en/）
├── gen.js              # JSON -> data/*.js（window.AMAA_*，独立文件）
├── gen-inline.js       # JSON -> 内联进每个 HTML（file:// 直接打开也能用）
├── css/style.css       # 设计系统（深蓝+白+红，响应式）
├── js/app.js           # 渲染动态区块、i18n 填充、表单 -> mailto
├── data/
│   ├── content.json    # 数据源：时间线、涉案状态、图墙/视频、安全资源、卡片
│   ├── i18n.en.json    # 英文文案源
│   ├── i18n.zh.json    # 中文文案源
│   ├── content.js      # (gen.js 产物)
│   ├── i18n.en.js      # (gen.js 产物)
│   └── i18n.zh.js      # (gen.js 产物)
├── assets/             # 本地图片（portrait/memorial/march/...）
├── en/                 # 英文页面（index/volunteer/case/community/safety/help/about）
└── zh/                 # 中文镜像页
```

## 多语言机制

- 页面靠 `<html lang>` 决定语言，`data/i18n.<lang>.js` 提供文案（全局 `window.AMAA_I18N`），`data/content.js` 提供数据（`window.AMAA_CONTENT`）。`app.js` 优先用这两个全局变量；没有时退回 `fetch` 同名 `.json`。
- 页面里 `data-i18n="path.to.key"` 填充文本；`data-render="stats|timeline|status|alerts|safety|gallery|videos|homeVideo|community|quick|focus|heroPhoto"` 渲染数据列表。
- 加新语言：新建 `data/i18n.ko.json` → 在 `gen.js` 的 `jobs` 里加一行 `i18n.ko.js` → 在 `gen-inline.js` 的 `i18n` 表里加 `ko` → 跑 `node gen.js && node gen-inline.js` → 建 `ko/` 目录镜像页并在语言切换器加链接。

## 表单（无后端）

志愿者 / 求助表单用 `mailto:` 拼好收件人、主题、正文再跳转邮箱客户端——零后端、零数据收集。
把 `js/app.js` 里 `wireForms("care@amaa.org")` 和页面里的 `data-mailto` 换成真实邮箱即可。

## 上线前必做（对应方案 §6）

- [ ] 换成真实邮箱 `care@…`
- [ ] 补隐私政策页 / 免责文案（韩语等新增语言需母语+合规审）
- [ ] 案件时间线每条补来源链接
- [ ] 精选视频位置嵌入官方/授权素材
- [ ] 现场图避开未授权监控与未成年被告出镜
- [ ] `assets/` 里新闻社图（Fox/USA Today/Yahoo）正式发布前拿到授权或替换；Wikimedia 那张可自由使用
- [ ] 改过 `data/*.json` 后记得 `node gen.js` 同步，并连同 `data/*.js` 一起提交/部署
