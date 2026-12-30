# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.0.0 Initial Public Release)**:
  1. Zero-dependency Node >= 22 engine delivering 1:1 Claude Desktop (`@ant/cds`) visual & typographic fidelity to Google Antigravity Desktop across Windows, macOS, and Linux.
  2. Dual-layer zero-flicker, zero-tampering architecture: automatic `DevToolsActivePort` CDP hot-injection (preserving native `adoptedStyleSheets` and strictly isolating built-in browser tabs) + 4 companion native `/theme` frame-0 presets (`Claude Clay` & `Claude Classic`, Light/Dark).
  3. Three-tier live-switchable typography (`serif` Editorial Serif with hash-cached inline `Source Serif 4` + `Noto Serif SC` variable weights, `sans` Clean Modern Sans with `Noto Sans SC`, and `wenkai` `LXGW WenKai` via on-demand CDP Fetch) — zero `Georgia`/Kaiti mismatch, zero `SimSun` jagged fallback, zero faux-bold.
  4. Pure minimalism by default (`minimal` New Chat Home, no sidebar clutter, no desktop pet), with live opt-in toggles inside native **Settings → Appearance → Pure Claude UI** for the 26-week token heatmap capsule, `5h / 7d` quota progress bars, `Clawd` pixel mascot, and 1,550+ reversible `zh-CN` UI strings.
- **Core Artifacts**:
  - CLI & Daemon: `bin/agy-claude-ui.mjs`, `src/daemon/`, `src/styles/`, `src/runtime/`
  - Built Bundles: `dist/skin.css`, `dist/skin.js`, `dist/manifest.json`
  - User Config & Fonts: `~/.agy-claude-ui/config.json`, `~/.agy-claude-ui/fonts/`
  - Native Frame-0 Plugin Target: `~/.gemini/config/plugins/agy-claude-ui`
- **Next Steps**:
  - Track upstream Antigravity Desktop DOM updates and keep optional extensions modular and strictly opt-in.
