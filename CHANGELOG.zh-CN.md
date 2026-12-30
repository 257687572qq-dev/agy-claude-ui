# 更新日志

## 1.2.1 - 2026-12-30

### 动效修复与丝滑度打磨
- **彻底修复流光文字周期性擦除与黑斑问题**：将原 `-40%` 越界 `background-clip: text` 方案重构为 `300%` 宽度、严格 `[100% → 0%]` 无缝循环的 `mask-image` 柔光掠影（浅色模式柔和暖珍珠光晕、深色模式暖象牙亮带，最低不透明度 `>= 0.42`），彻底杜绝文字被从左向右逐字抹空、硬闪回弹以及 `"正在思考 (1 秒)"` 内嵌计时颜色割裂。
- **0ms 纯 CSS 高清 12 芒星芒加载图标**：默认 `spark` 模式改为纯 CSS `::before` 原生跟随文字渲染（`15×15px` 清晰分离 12 芒矢量、紧凑 `6px` 间距、纯 GPU 匀速旋转无缩放发糊），彻底根除 `"正在处理"` 切换为 `"正在思考"` 时约 167ms 的文字撞图标重叠，并实现滚动零漂移与 0 JS 定时器占用。

## 1.2.0 - 2026-12-30

### 全界面 1:1 官方 Claude Desktop 深度对齐
- **修复思考/执行流光状态文字与官方星芒旋转加载图标**：补齐 Clay / Classic 全色板 `--cds-shimmer-ink` 与 `--cds-shimmer-peak` 令牌并将 `background-clip: text` 精准挂载至叶子 `.shimmer-text-content` 行内盒，彻底修复加载图标右侧状态文字透明不可见的问题；默认采用官方 Claude 12 芒陶土星芒呼吸旋转动效（设置页可随时切换 `Claude 星芒 / 律动圆点`）。
- **右上角顶栏无缝底色与统一 7px 圆角方框按钮**：清除 `window-controls-reserve` 与右侧栏切换键外层的 `--shell-canvas` 异色色块，将顶栏与侧栏所有图标按钮从 `9999px` 圆形灰底统一为官方 Claude 7px 圆角幽灵方框，并对齐窗口最小化/最大化/关闭悬停态。
- **输入框、步骤卡片、行内代码与附件缩略图全量精修**：消除空闲语音胶囊的纯黑圆底；生成中停止按钮对齐官方深炭黑圆角方框 + 纯白内方标（告别刺眼亮红）；行内 `code` 改为无描边暖石底深灰字；步骤计划进行中图标升级为与勾号等大的 `14×14` 陶土旋转环；去除文件变更卡片双层嵌套边框；为用户上传的浅色截图补齐暖石衬底与 `1px` 细框（`object-fit: contain`）；柔化浮层弥散阴影与侧栏会话时间戳对比度。

## 1.1.0 - 2026-12-30

### 性能与无缝重启优化
- **重启客户端 0 闪烁无缝启动**：新增跨平台无黑框开机常驻自启动引擎（`agy-claude-ui autostart [on|off|status]`：Windows 计划任务隐藏 `wscript` 启动器 / macOS `LaunchAgent` / Linux `systemd --user`）与插件 `SessionStart` 自愈钩子，并自动同步可无损回滚的 Electron 首帧原生窗口底色（`nativeStorage` `#FAF9F5` / `#21201E` 与标题栏覆盖色），彻底消除重启客户端时的默认主题闪白/闪灰。
- **事件驱动毫秒级预渲染挂载**：将原 2000ms 轮询与重复注入升级为 `DevToolsActivePort` 目录 `fs.watch` 实时唤醒 + 浏览器级 CDP `Target.setDiscoverTargets` 事件直连，并在 `document-start`（`DOMContentLoaded` 之前）提前挂载 `adoptedStyleSheets`。
- **内存字体直供（注入体积缩减近 10~25 倍）**：守护模式下将 `Source Serif 4`、`Anthropic*` 与 `LXGW WenKai` 字体预载至 Node 内存缓冲池，在样式注入前先开启 CDP `Fetch` 不可变缓存直供，彻底剥离 ~2MB 内联 Base64 阻塞字符串，交由 Chromium C++ 字体线程异步解码。
- **流式输出与动效 0 卡顿**：在 `MutationObserver` 中精准豁免正文与代码块高频流式吐字，合并 UI 同步至 `requestAnimationFrame`；将四车道圆点等待动效升级为读写分离的 GPU `translate3d` 合成层动画；默认关闭状态下零后台定时器空转，并彻底销毁第三方残留插件后台计时器。

## 1.0.0 - 2026-12-30

### 新功能
- **双层零闪烁、零篡改架构**：自动读取原生 `DevToolsActivePort` 进行运行时内存热挂载，配合 4 套首帧零闪烁原生 `/theme` 预设（`Claude Clay` 陶土暖卷与 `Claude Classic` 经典素白昼夜双模），免拆 `app.asar`、免改快捷方式、免重启客户端，支持 `revert` 毫秒级无痕还原。
- **1:1 官方 Claude Desktop 全域视觉**：完整复刻暖纸白（`#FAF9F5` 画布 / `#F3F1E9` 侧边栏 / `#F0EEE6` 18px 无边框用户气泡 / `#FFFFFF` 20px 双环输入框 / `#C6613F` 陶土橙星芒与发送键）与暖炭黑暗色模式，并打通内嵌 Monaco 编辑器、Git Diff 与 Xterm 终端全套 `--vscode-*` 色板。
- **三档大师级中英混排字体系统**：默认 `serif` 官方编辑衬线（`Anthropic Serif` / SHA-256 哈希缓存内联直载 `Source Serif 4` + `Noto Serif SC` 思源宋体可变字重 400/600），支持在设置页一键热切换为 `sans`（现代无衬线 `Noto Sans SC`）或 `wenkai`（开源霞鹜文楷 CDP 按需直供），彻底告别 `Georgia` 割裂、Windows `宋体` 锯齿与伪粗体发虚。
- **宿主窗口严格隔离与原生样式表保护**：采用追加式 `adoptedStyleSheets` 挂载与宿主 DOM 指纹校验，绝不污染内置浏览器网页标签页与本地预览服务。
- **默认极致纯净 + 原生设置页按需扩展**：默认呈现零干扰 1:1 官方纯净界面；在 **「设置 → 外观 → Pure Claude UI」** 内置卡片中可实时开关新对话页 26 周 Token 热力图紧凑胶囊（`Esc` 收起）、侧边栏左下角 `5h / 7d` 细线额度条、`Clawd` 像素小螃蟹与 1,550+ 词条可逆简中界面汉化。
