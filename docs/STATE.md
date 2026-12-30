# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.2.1 Pure-CSS Zero-Lag Starburst & Zero-Erasure Luminous Shimmer)**:
  1. **Active Loader & Shimmer Status Text (`05-loaders.css`, `wait-loader.js`)**: Replaced `-40%` `background-clip: text` with a mathematically seamless `300%`-width `mask-image` sweep (`100% 0 -> 0% 0`, min alpha `0.50` light / `0.56` dark) and pure-CSS Frame-0 `::before` crisp 12-ray Terracotta Claude Starburst (`15×15px`, `6px` gap, pure GPU linear rotation, 0ms label-swap lag, 0 JS overlay/RAF timers in default `spark` mode).
  2. **Seamless Topbar & Full Detail Polish (`03-workbench-bridge.css`, `04-composer-markdown.css`)**: Eliminated leftover `--shell-canvas` beige blocks on `window-controls-reserve` and `toggle-aux-sidebar`, unified header/sidebar icon buttons to `7px` rounded-squares, neutralized idle `voice-live-pill` black circle, aligned Stop button (`#141413` + white square), borderless warm inline `code`, `14×14` terracotta step-plan ring spinner, single-border `changed-files-card`, and framed image attachment thumbnails.
  3. **Zero-Flash Seamless Restart & 120fps Runtime (`v1.1.0`+ base)**: WMI Job-Object-free detached daemon + Startup VBS + 5m `AgyClaudeUiWatchdog` + `SessionStart` hook + Frame-0 `nativeStorage` sync + RAM `Fetch` font server + `9/9` passing unit tests.
- **Core Artifacts**:
  - CLI & Daemon: `bin/agy-claude-ui.mjs`, `src/daemon/`, `src/styles/`, `src/runtime/`
  - Built Bundles: `dist/skin.css`, `dist/skin.js`, `dist/manifest.json`
  - User Config & Autostart: `~/.agy-claude-ui/config.json`, `~/.agy-claude-ui/launch-hidden.vbs`
- **Next Steps**:
  - Ready for opt-in re-integration of selected productivity extensions whenever requested.
