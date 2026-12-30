# Pure Claude UI for Google Antigravity (`agy-claude-ui`)

[![Version](https://img.shields.io/badge/Version-v1.5.5-D97757.svg)](https://github.com/257687572qq-dev/agy-claude-ui/releases/tag/v1.5.5)
[![License: MIT](https://img.shields.io/badge/License-MIT-C6613F.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.0.0-52514E.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-2F7D45.svg)](./package.json)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-52514E.svg)](#快速开始--quick-start)

专为 **Google Antigravity Desktop** 打造的**零篡改、零依赖、1:1 官方 Claude Desktop (`@ant/cds`) 纯净界面美学引擎**。

免拆解 `app.asar`、免修改快捷方式、免重启客户端、零第三方 npm 依赖——通过原生 `DevToolsActivePort` 内存热注入与首帧 `/theme` 原生色板双层联动，在保留 Antigravity 全部工程能力的同时，呈现最克制温润的 Anthropic 官方视觉、中英双语计划面板、实时顶栏遥测与编辑级排版体验。

> **English Summary**: `agy-claude-ui` brings a millimeter-accurate **Claude Desktop / Claude Code** design system to **Google Antigravity Desktop** on Windows, macOS, and Linux with **zero binary/`app.asar` tampering** and **zero npm runtime dependencies** (Node.js >= 22 built-ins only). Run `npm start` for instant hot-injection and `npm run revert` for a 1-second lossless restore.

<p align="center">
  <img src="./docs/images/preview-home-desktop.png" alt="Pure Claude UI for Google Antigravity — Centered Claude Desktop Home & Live 26-Week Token Heatmap" width="100%" />
</p>

---

## 效果预览 · Visual Showcase

<p align="center">
  <img src="./docs/images/hero-showcase.png" alt="Pure Claude UI for Google Antigravity — Full Feature Overview Bento" width="100%" />
</p>

<table>
  <tr>
    <td width="54%" valign="top">
      <p align="center">
        <img src="./docs/images/preview-step-plan.png" alt="Claude Artifact Bilingual Step Plan and Official Starburst Shimmer" width="100%" />
      </p>
      <strong>Claude Artifact 双语执行计划 + 官方星芒扫光</strong><br/>
      <sub>同轴细线进度页眉（<code>执行计划 · X / Y</code> + 陶土进度条）、进行中白底轻浮卡片与 14px 细环旋转器、每条英文步骤下齐平流畅中文次行（零截断），搭配官方 12 芒有机星芒与 V5.13 9-stop 高斯扫光。</sub>
    </td>
    <td width="46%" valign="top">
      <p align="center">
        <img src="./docs/images/preview-topbar-heatmap.png" alt="Live Topbar Telemetry and 26-Week Daily Token Usage Heatmap" width="100%" />
      </p>
      <strong>顶栏实时遥测 + 26 周每日 Token 热力图</strong><br/>
      <sub>极简内联顶栏实时显示生成速度（<code>tok/s</code>）、上下文窗口进度条与全历史累计 Token 总量；点击即展开本地只读 SQLite 聚合的 4 卡 KPI 与 182 天暖陶土热力图（含每日输入/缓存/输出悬浮明细）。</sub>
    </td>
  </tr>
  <tr>
    <td width="54%" valign="top">
      <p align="center">
        <img src="./docs/images/preview-editorial-prose.png" alt="Editorial Serif Typography, Inline Reference Chips and Elevated Diff Card" width="100%" />
      </p>
      <strong>编辑级中英混排 + 暖石文件标签 + 文件变更卡片</strong><br/>
      <sub>遵循 <em>“Serif is Claude's voice”</em> 原则：正文采用 <code>Source Serif 4</code> + 思源宋体同源实字重混排，行内代码与文件引用无锯齿暖石胶囊化，文件变更审查卡片轻浮呈现且不破坏原生 Diff 交互。</sub>
    </td>
    <td width="46%" valign="top">
      <p align="center">
        <img src="./docs/images/preview-sidebar-usage.png" alt="Native Borderless Claude Desktop Sidebar 5h/7d Live Usage Panel" width="100%" />
      </p>
      <strong>1:1 原生侧边栏无框 <code>5h / 7d</code> 实时配额面板</strong><br/>
      <sub>完全复刻官方 <code>claude.ai/settings/usage</code> 布局：平铺于 <code>#F5F4ED</code> 暖纸侧栏、与对话列表和「设置」0px 齐平、直连真实 Gemini &amp; Claude 实时配额池与重置倒计时（支持点击刷新，可一键开关）。</sub>
    </td>
  </tr>
</table>

---

## 核心亮点 · Highlights

1. **真正零篡改的双层零闪烁架构（客户端自动升级永不失效）**
   - **首帧层（Frame-0 Native Theme）**：内置 `Claude Clay`（陶土暖卷）与 `Claude Classic`（经典素白）昼夜 4 套原生 `/theme` 预设，并同步可逆首帧窗口底色，彻底消除重启白闪。
   - **运行时层（Sub-10ms Event-Driven CDP）**：基于 `fs.watch` 监听 `DevToolsActivePort` + Browser 级 `Target.setDiscoverTargets` 瞬时挂载，`document-start` 追加式 `adoptedStyleSheets` 保留宿主原生布局样式，并通过 DOM 指纹严格隔离内置浏览器标签页（绝不污染 GitHub 或本地开发预览页）。
   - **WMI Job-Free 静默常驻 & 安全红线**：支持 Windows WMI 无框常驻 / macOS `LaunchAgent` / Linux `systemd --user`，重启 Antigravity 0 卡顿无缝进入；不改一字节安装包、不杀进程、不碰任何登录凭证，`npm run revert` 1 秒无痕还原。

2. **1:1 官方 Claude Desktop (`@ant/cds`) 全域精修**
   - **生产级官方色阶**：浅色 `#FAF9F5` 暖纸画布 / `#F5F4ED` 侧栏 / `#F0EEE6` 12px 用户气泡 / `#FFFFFF` 16px 双环输入终端 / `#C6613F` & `#D97757` 陶土橙；深色 `#262624` / `#1F1E1D` / `#30302E` 暖炭黑全套配平。
   - **官方矢量品牌与 Claude 原生 3D 三体六态加载动效**：内置 Anthropic 官方有机星芒与 `Claude` 衬线字标矢量、V5.13 9-stop 高斯钟形扫光（`mask-image` 零擦除字形），默认搭载 1:1 官方 Claude Desktop **3D 三体六态参数化加载动效**（思考/压缩时三点 120° 3D 倾斜陀螺环互相绕行，并随搜索/读取/写入/代码运行自动无缝中心收拢切换形态），同时支持一键切换 `spark`（星芒）与 `quiet`（静默三点）。
   - **居中放大新对话首页**：收起冗余占位留白与雪花背景（保留 Clawd 像素蟹），星芒问候语与 20px 圆角大输入框视觉居中聚焦，校准中英文逗号光学字距。
   - **全域 IDE 桥接**：完整接管 Markdown 警告卡片、Prism 语法高亮，以及内嵌 **Monaco 编辑器、Git Diff 视图与 Xterm 终端**全套 `--vscode-*` 变量。

3. **三档大师级中英混排字体系统（零 `Georgia` 割裂 · 零 `宋体` 锯齿 · 零伪粗体）**
   界面控件始终保持克制无衬线，助手正文支持三档实时热切（守护模式通过 Node RAM 缓冲直供字体，冷启动减负 25×）：

   | 排版模式 (`cjkFont`) | 适用场景 | 西文字族 | 中文字族 | 技术细节 |
   | :--- | :--- | :--- | :--- | :--- |
   | **`serif`（默认 · 官方衬线）** | 1:1 还原 Claude Desktop 标志性书卷阅读感 | `Anthropic Serif` → `Source Serif 4` | `Noto Serif SC`（思源宋体可变字体） | 本地内存直载 `Source Serif 4`，与同源姊妹字族思源宋体 `400 / 600` 实字重无缝咬合，字距恒为 `0` |
   | **`sans`（现代无衬线）** | 偏爱 Claude Code / 极简现代黑体统一感 | `Anthropic Sans` → `Segoe UI Variable` / `Inter` | `Noto Sans SC`（思源黑体可变字体） | 思源黑体优先于微软雅黑，笔画干净现代 |
   | **`wenkai`（霞鹜文楷）** | 长文阅读温润手写楷书风 | `Anthropic Serif` → `Source Serif 4` | `LXGW WenKai`（霞鹜文楷 SIL OFL） | 通过 CDP `Fetch` 内存直供，智能字重合成保证加粗层次 |

4. **原生「设置 → 外观」模块化控制面板（全部按需一键开关）**
   打开 Antigravity **「设置 → 外观 → Pure Claude UI · 纯净界面定制」**，实时切换以下所有模块：
   - **双语执行计划卡片 (`stepBilingual`)**：Claude Artifact 风格计划面板 + 本地缓存零延迟中英双语次行（自动校验中文流畅度并持久缓存于 `~/.agy-claude-ui/step-i18n-cache.json`）。
   - **顶栏实时遥测 + 26 周热力图 (`topbarMetrics`)**：`tok/s` 实时流式速率、上下文进度条与全日期 Token 总计弹窗（首页自动隐藏空 `tok/s` 保持极简）。
   - **侧边栏 `5h / 7d` 真实配额条 (`sidebarQuota`)**：无框平铺对齐，直连 Gemini & Claude 实时配额池与重置倒计时。
   - **1,550+ 词条可逆简中汉化 (`locale`)**：仅翻译 UI 控件与菜单，绝不触碰正文与代码块，切回 `English` 即时无损恢复。
   - **`Clawd` 像素小螃蟹 (`clawdMascot`)**：停靠输入框右上角眨眼互动、跟随打字。

---

## 快速开始 · Quick Start

> **环境要求 / Prerequisite**：**Node.js >= 22.0.0**（仅使用 Node 原生 `WebSocket`、`node:sqlite` 与 `node:test`，**无需 `npm install` 任何第三方依赖**）。

```bash
git clone https://github.com/257687572qq-dev/agy-claude-ui.git
cd agy-claude-ui

# 1. 开启开机静默常驻自启动 + 同步首帧零闪烁原生主题包（重启 Antigravity 0 卡顿无缝进入 Claude UI）
npm run autostart

# 2. 立即启动后台零延迟守护进程（Windows 自动走 WMI Job-Free 无框常驻）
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
npm test                                       # 运行自动化单元测试套件 (14/14 PASS)
```

### 常用偏好快速切换（也可在客户端「设置 → 外观」图形化点击切换）

```bash
# 切换正文字体：serif (官方编辑衬线) | sans (现代无衬线) | wenkai (霞鹜文楷)
node bin/agy-claude-ui.mjs set cjkFont serif

# 切换配色风格：clay (陶土暖卷) | classic (经典素白)
node bin/agy-claude-ui.mjs set style clay

# 切换等待动效：dots (Claude 原生 3D 三体六态，默认) | spark (官方星芒) | quiet (静默三点)
node bin/agy-claude-ui.mjs set loaderStyle dots

# 自定义首页问候昵称（留空 "" 则自动识别原生问候昵称）
node bin/agy-claude-ui.mjs set greetingName "Alex"

# 按需开关扩展模块
node bin/agy-claude-ui.mjs set topbarMetrics true     # 顶栏 tok/s + 上下文条 + 26 周热力图
node bin/agy-claude-ui.mjs set stepBilingual true     # Claude Artifact 双语执行计划面板
node bin/agy-claude-ui.mjs set sidebarQuota true      # 侧边栏无框 5h / 7d 实时配额条
node bin/agy-claude-ui.mjs set clawdMascot true       # 输入框 Clawd 像素小螃蟹
node bin/agy-claude-ui.mjs set homeMode minimal       # minimal | capsule | expanded
```

所有用户配置独立保存在 `~/.agy-claude-ui/config.json`，翻译缓存保存在 `~/.agy-claude-ui/step-i18n-cache.json`，字体缓存保存在 `~/.agy-claude-ui/fonts/`。

---

## 目录结构 · Project Structure

```text
agy-claude-ui/
├── bin/agy-claude-ui.mjs        # CLI 入口（apply / watch / revert / status / set / autostart / install-*）
├── scripts/build.mjs            # 零依赖打包器（含生成代码 new Function 严格语法校验与 SHA-256 清单）
├── docs/images/                 # README 与 GitHub Release 视觉预览截图资产
├── themes/                      # 4 套首帧零闪烁 Antigravity 原生 /theme 预设 JSON
├── src/
│   ├── daemon/                  # DevToolsActivePort 发现、CDP 会话、WMI/OS 自启、RAM 字体桥、SQLite 热力图、双语翻译桥
│   ├── styles/                  # 00~09 分层官方 @ant/cds 令牌、排版、工作台、输入框、动效、首页、遥测与精修样式
│   └── runtime/                 # 幂等挂载、星芒品牌栏、居中首页、顶栏遥测、侧栏配额、双语计划面板、汉化与设置卡片
└── test/                        # Node 原生 node:test 自动化回归测试 (14/14 PASS)
```

---

## 致谢与开源协议 · Credits & License

本项目基于 [MIT License](./LICENSE) 独立开发与开源，谨向以下开源项目与字体作者致谢：

- [dangzitou/claudify-antigravity](https://github.com/dangzitou/claudify-antigravity) (MIT) & [AlexByoung/Claudized-Antigravity](https://github.com/AlexByoung/Claudized-Antigravity) (MIT) — Antigravity CDP 运行时注入思路与生态探索参考
- [Caho1/open-claude-ui](https://github.com/Caho1/open-claude-ui) (MIT) — Claude Desktop (`@ant/cds`) 色彩阶梯与排版度量研究参考
- [sentacraft/corner-dots](https://github.com/sentacraft/corner-dots) (MIT) — Claude 官方六态 3D 陀螺三体绕行与无缝 Hub 过渡参数化数学模型
- [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style) (MIT) — Claude 风格等待状态栏与交互视觉参考
- [Adobe Source Serif 4](https://github.com/adobe-fonts/source-serif) / [Noto Sans & Serif CJK](https://github.com/notofonts/noto-cjk) / [霞鹜文楷 LXGW WenKai](https://github.com/lxgw/LxgwWenKai) (SIL Open Font License 1.1)
