# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.1.0 Seamless Restart & Zero-Jank Engine)**:
  1. **0-Flash Seamless Antigravity Restart**: Cross-platform zero-window OS auto-start (`agy-claude-ui autostart [on|off|status]` — Windows Startup/Scheduled Task hidden `wscript.exe`, macOS `LaunchAgent`, Linux `systemd --user`) + plugin `SessionStart` self-heal hook (`hooks.json`) + reversible Electron Frame-0 `nativeStorage` sync (`#FAF9F5` / `#21201E` + `Claude Clay` / `Claude Classic` + `setTitleBarOverlay`).
  2. **Sub-10ms Pre-Paint CDP Attach**: Event-driven `fs.watch` on `DevToolsActivePort` parent dirs + Browser-level CDP `Target.setDiscoverTargets` instant target attach + `document-start` (`readyState === 'loading'`) `adoptedStyleSheets` injection before `DOMContentLoaded`.
  3. **RAM Font Server & Zero-Jank 120fps Runtime**: Pre-buffered RAM font serving (`Source Serif 4`, `Anthropic*`, `LXGW WenKai` over `Fetch` registered prior to CSS evaluation — 0 MB inline base64 JS bloat, off-main-thread TTF decode), prose/code streaming `MutationObserver` bypass, `requestAnimationFrame` coalescing, GPU `translate3d` wait loader with read/write separation, and full disposal of competing addon background timers.
  4. **Verification**: `9/9` `node:test` unit tests passing; 0 personal paths in `dist/` or git history.
- **Core Artifacts**:
  - CLI & Daemon: `bin/agy-claude-ui.mjs`, `src/daemon/` (`autostart.mjs`, `cdp-client.mjs`, `daemon.mjs`, `font-bridge.mjs`), `src/styles/`, `src/runtime/`
  - Built Bundles: `dist/skin.css`, `dist/skin.js`, `dist/manifest.json`
  - User Config & Autostart: `~/.agy-claude-ui/config.json`, `~/.agy-claude-ui/launch-hidden.vbs`
  - Native Frame-0 Plugin Target: `~/.gemini/config/plugins/agy-claude-ui` (`plugin.json`, `themes/`, `hooks.json`)
- **Next Steps**:
  - Ready for opt-in re-integration of selected productivity features (quota bars, token heatmap, etc.) whenever requested.
