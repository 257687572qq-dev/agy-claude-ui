# Pure Claude UI for Google Antigravity (`agy-claude-ui`)

[![License: MIT](https://img.shields.io/badge/License-MIT-D97757.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.0.0-C6613F.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-2F7D45.svg)](./package.json)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-52514E.svg)](#快速开始--quick-start)

专为 **Google Antigravity Desktop** 打造的**零篡改、零依赖、1:1 官方 Claude Desktop (`@ant/cds`) 纯净界面美学引擎**。

免拆解 `app.asar`、免修改快捷方式、免重启客户端、零第三方 npm 依赖——通过原生 `DevToolsActivePort` 内存热注入与首帧 `/theme` 原生色板双层联动，在保留 Antigravity 全部工程能力的同时，呈现最克制温润的 Anthropic 官方视觉与编辑级中英混排体验。

> **English Summary**: `agy-claude-ui` brings an authentic 1:1 **Claude Desktop / Claude Code** design system to **Google Antigravity Desktop** on Windows, macOS, and Linux with **zero binary/`app.asar` tampering** and **zero npm runtime dependencies** (Node.js >= 22 built-ins only). Run `npm start` for instant hot-injection and `npm run revert` for a 1-second lossless restore.

---

## 核心亮点 · Highlights

1. **真正零篡改的双层零闪烁架构（客户端自动升级永不失效）**
   - **首帧层（Frame-0 Native Theme）**：内置 `Claude Clay`（陶土暖卷）与 `Claude Classic`（经典素白）昼夜 4 套原生 `/theme` 预设，彻底消除启动白闪。
   - **运行时层（Live CDP Runtime）**：自动发现 Antigravity 原生 `DevToolsActivePort`，采用追加式 `adoptedStyleSheets` 保留宿主原生布局样式，并通过宿主 DOM 指纹严格隔离内置浏览器标签页（绝不污染 GitHub 预览或本地开发服务器页面）。
   - **安全红线**：不改一字节安装包、不杀进程、不碰任何账号登录凭证，`npm run revert` 毫秒级无痕恢复原厂界面。

2. **1:1 官方 Claude Desktop 全域色彩与组件精修**
   - **浅色暖纸白（Warm Parchment）**：`#FAF9F5` 主阅读画布、`#F3F1E9` 侧边栏、`#F0EEE6` 18px 无边框暖沙用户气泡、`#FFFFFF` 20px 双环微阴影输入终端、`#C6613F / #D97757` 陶土橙有机星芒与发送按钮。
   - **深色暖炭黑（Warm Charcoal）**：`#21201E` 画布、`#181816` 侧边栏、`#2B2A27` 浮层表面，配备暗色防眩光光学字重微调。
   - **全域 IDE 桥接**：完整接管 Markdown 警告卡片（`.markdown-alert` 暖纸批注风）、Prism 语法高亮，以及内嵌 **Monaco 编辑器、Git Diff 视图与 Xterm 终端**全套 `--vscode-*` 变量，彻底消除冷暖割裂。

3. **三档大师级中英混排字体系统（零 `Georgia` 割裂 · 零 `宋体` 锯齿 · 零伪粗体）**
   遵循官方 CDS *"Serif is Claude's voice"* 设计哲学，界面控件始终保持克制无衬线，助手回复支持三档实时热切：

   | 排版模式 (`cjkFont`) | 适用场景 | 西文字族 | 中文字族 | 技术细节 |
   | :--- | :--- | :--- | :--- | :--- |
   | **`serif`（默认 · 官方衬线）** | 1:1 还原 Claude Desktop 标志性书卷阅读感 | `Anthropic Serif` → `Source Serif 4` | `Noto Serif SC`（思源宋体可变字体） | SHA-256 哈希缓存内联直载本地 `Source Serif 4`，与同源姊妹字族思源宋体 `400 / 600` 实字重无缝咬合，字距恒为 `0` |
   | **`sans`（现代无衬线）** | 偏爱 Claude Code / 极简现代黑体统一感 | `Anthropic Sans` → `Segoe UI Variable` / `Inter` | `Noto Sans SC`（思源黑体可变字体） | 思源黑体优先于微软雅黑，笔画干净现代 |
   | **`wenkai`（霞鹜文楷）** | 长文阅读温润手写楷书风 | `Anthropic Serif` → `Source Serif 4` | `LXGW WenKai`（霞鹜文楷 SIL OFL） | 通过 CDP `Fetch` 按需直供网页字体，智能开启字重合成保证加粗层次 |

4. **默认极致纯净，实用扩展全部收纳至原生「设置 → 外观」按需开启**
   - **默认状态**：100% 纯净官方 Claude 布局（极简有机星芒首页问候、无侧栏进度条堆砌、无桌宠、自动静默屏蔽残留第三方角标浮层）。
   - **可选内建扩展**（打开 Antigravity **「设置 → 外观 → Pure Claude UI · 纯净界面定制」** 一键实时开关）：
     - **紧凑用量胶囊 + 26 周 Token 热力图**：新对话页不挡问候语的轻量胶囊，点击展开本地只读 SQLite 聚合的 6 宫格统计与 182 天热力图（按 `Esc` 收起）。
     - **侧边栏 `5h / 7d` 细线额度条**：在左下角安静展示 Gemini 与 Claude 实时剩余配额与重置倒计时。
     - **`Clawd` 像素小螃蟹**：开启后停靠在输入框右上角眨眼互动、跟随打字。
     - **1,550+ 词条语境感知简中汉化**：仅翻译 UI 按钮与菜单，绝不触碰对话正文与代码块，切回 `English` 即时无损回退。

---

## 快速开始 · Quick Start

> **环境要求 / Prerequisite**：**Node.js >= 22.0.0**（使用 Node 原生 `WebSocket`、`node:sqlite` 与 `node:test`，**无需 `npm install` 任何第三方依赖**）。

```bash
git clone https://github.com/257687572qq-dev/agy-claude-ui.git
cd agy-claude-ui

# 1. 开启开机静默常驻自启动 + 同步首帧零闪烁原生主题包（重启 Antigravity 0 卡顿无缝进入 Claude UI）
npm run autostart

# 2. 立即启动后台零延迟守护进程
npm start

# 3. 查看当前 CDP 连接端口、自启动、内存字体直供与偏好状态
npm run status
```

- **Windows 快捷启停**：直接双击仓库根目录下的 `启动纯净Claude界面.cmd` 即可后台启用；双击 `还原原版界面.cmd`（或运行 `npm run revert`）即可在 1 秒内停止守护并无痕恢复原厂界面。
- **首帧零闪烁配合**：执行 `npm run install-plugin` 后，可在 Antigravity **「设置 → 外观 → 预设」** 中选择 **`Claude Clay`** 或 **`Claude Classic`**。

---

## 命令行参考 · CLI Reference

```bash
node bin/agy-claude-ui.mjs autostart on        # 开启开机静默常驻守护（重启 Antigravity 无缝 0 卡顿启动）
node bin/agy-claude-ui.mjs autostart off       # 关闭开机静默自启动
node bin/agy-claude-ui.mjs watch --bg          # 启动后台静默守护进程 (同 npm start)
node bin/agy-claude-ui.mjs apply               # 单次立即注入当前打开窗口（不驻留后台）
node bin/agy-claude-ui.mjs revert              # 停止守护并立即无痕还原原版 Antigravity 界面
node bin/agy-claude-ui.mjs stop                # 仅停止后台守护进程
node bin/agy-claude-ui.mjs status              # 查看 CDP 连接、字体命中与当前配置
node bin/agy-claude-ui.mjs install-fonts       # 一键下载开源霞鹜文楷 (LXGW WenKai) 至 ~/.agy-claude-ui/fonts
node bin/agy-claude-ui.mjs install-plugin      # 同步首帧原生主题插件至 ~/.gemini/config/plugins/agy-claude-ui
node bin/agy-claude-ui.mjs build               # 重新打包 dist/skin.css 与 dist/skin.js
npm test                                       # 运行自动化单元测试套件
```

### 常用偏好快速切换（也可在客户端「设置 → 外观」图形化点击切换）

```bash
# 切换正文字体：serif (官方编辑衬线) | sans (现代无衬线) | wenkai (霞鹜文楷)
node bin/agy-claude-ui.mjs set cjkFont serif

# 切换配色风格：clay (陶土暖卷) | classic (经典素白)
node bin/agy-claude-ui.mjs set style clay

# 自定义首页问候昵称（留空 "" 则自动识别原生问候昵称）
node bin/agy-claude-ui.mjs set greetingName "Alex"

# 按需开启可选扩展组件（默认均为关闭/极简）
node bin/agy-claude-ui.mjs set homeMode capsule      # minimal | capsule | expanded
node bin/agy-claude-ui.mjs set sidebarQuota true     # true | false
node bin/agy-claude-ui.mjs set clawdMascot true      # true | false
```

所有用户配置独立保存在 `~/.agy-claude-ui/config.json`，字体缓存保存在 `~/.agy-claude-ui/fonts/`。

---

## 目录结构 · Project Structure

```text
agy-claude-ui/
├── bin/agy-claude-ui.mjs        # CLI 入口（apply / watch / revert / status / set / install-*）
├── scripts/build.mjs            # 零依赖打包器（含生成代码 new Function 严格语法校验与 SHA-256 清单）
├── themes/                      # 4 套首帧零闪烁 Antigravity 原生 /theme 预设 JSON
├── src/
│   ├── daemon/                  # DevToolsActivePort 发现、CDP 会话、内联/Fetch 字体桥接、只读 SQLite 统计
│   ├── styles/                  # 00~08 分层官方 @ant/cds 令牌、排版、工作台、输入框、代码块与设置面板样式
│   └── runtime/                 # 幂等挂载、宿主隔离、星芒品牌栏、首页问候/热力图、额度条、汉化与设置卡片
└── test/                        # Node 原生 node:test 自动化回归测试
```

---

## 致谢与开源协议 · Credits & License

本项目基于 [MIT License](./LICENSE) 独立开发与开源，谨向以下开源项目与字体作者致谢：

- [dangzitou/claudify-antigravity](https://github.com/dangzitou/claudify-antigravity) (MIT) & [AlexByoung/Claudized-Antigravity](https://github.com/AlexByoung/Claudized-Antigravity) (MIT) — Antigravity CDP 运行时注入思路与生态探索参考
- [Caho1/open-claude-ui](https://github.com/Caho1/open-claude-ui) (MIT) — Claude Desktop (`@ant/cds`) 色彩阶梯与排版度量研究参考
- [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style) (MIT) — 极坐标旋转换道圆点等待动效曲线参考
- [Adobe Source Serif 4](https://github.com/adobe-fonts/source-serif) / [Noto Sans & Serif CJK](https://github.com/notofonts/noto-cjk) / [霞鹜文楷 LXGW WenKai](https://github.com/lxgw/LxgwWenKai) (SIL Open Font License 1.1)
