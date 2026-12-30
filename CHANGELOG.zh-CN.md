# 更新日志

## 1.0.0 - 2026-12-30

### 新功能
- **双层零闪烁、零篡改架构**：自动读取原生 `DevToolsActivePort` 进行运行时内存热挂载，配合 4 套首帧零闪烁原生 `/theme` 预设（`Claude Clay` 陶土暖卷与 `Claude Classic` 经典素白昼夜双模），免拆 `app.asar`、免改快捷方式、免重启客户端，支持 `revert` 毫秒级无痕还原。
- **1:1 官方 Claude Desktop 全域视觉**：完整复刻暖纸白（`#FAF9F5` 画布 / `#F3F1E9` 侧边栏 / `#F0EEE6` 18px 无边框用户气泡 / `#FFFFFF` 20px 双环输入框 / `#C6613F` 陶土橙星芒与发送键）与暖炭黑暗色模式，并打通内嵌 Monaco 编辑器、Git Diff 与 Xterm 终端全套 `--vscode-*` 色板。
- **三档大师级中英混排字体系统**：默认 `serif` 官方编辑衬线（`Anthropic Serif` / SHA-256 哈希缓存内联直载 `Source Serif 4` + `Noto Serif SC` 思源宋体可变字重 400/600），支持在设置页一键热切换为 `sans`（现代无衬线 `Noto Sans SC`）或 `wenkai`（开源霞鹜文楷 CDP 按需直供），彻底告别 `Georgia` 割裂、Windows `宋体` 锯齿与伪粗体发虚。
- **宿主窗口严格隔离与原生样式表保护**：采用追加式 `adoptedStyleSheets` 挂载与宿主 DOM 指纹校验，绝不污染内置浏览器网页标签页与本地预览服务。
- **默认极致纯净 + 原生设置页按需扩展**：默认呈现零干扰 1:1 官方纯净界面；在 **「设置 → 外观 → Pure Claude UI」** 内置卡片中可实时开关新对话页 26 周 Token 热力图紧凑胶囊（`Esc` 收起）、侧边栏左下角 `5h / 7d` 细线额度条、`Clawd` 像素小螃蟹与 1,550+ 词条可逆简中界面汉化。
