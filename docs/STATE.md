# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.3.0 Millimeter-Grade Official Claude Desktop `@ant/desktop 5.11492.5` Alignment)**:
  1. **Authentic Official Anthropic Brand Vectors (`shared.js`, `sidebar-quota.js`, `05-loaders.css`)**: Replaced hand-drawn SVGs & font wordmarks with official Anthropic 2-decimal organic starburst (`viewBox="0 0 148.09 148.18"`, `#D97757`) and official serif `Claude` wordmark SVG (`viewBox="177.76 14.09 512.22 121.54"`), rendered at Frame-0 via pure-CSS `::before` on thinking/tool rows (`16×16px`, `6px` gap, 0ms transition lag, 0 JS timers).
  2. **Official V5.13 9-Stop Gaussian Bell Shimmer (`05-loaders.css`)**: Ported Claude Desktop `5.11492.5`'s exact 9-stop symmetrical bell (`37.5% → 62.5%`, `400%` width, `83.333% → 16.667%`, `3000ms`, `cubic-bezier(0.714, 0.121, 0.211, 0.888)`) via `mask-image` (zero erasure, crisp CJK strokes); added official `.timeline-quiet-dots` (`quiet`) alongside `spark` and `dots` in Settings.
  3. **Full Official `@ant/cds` Polish & Seamless Restart (`01~04`, `autostart.mjs`)**: Seamless top-right titlebar (`0` beige patches, uniform `7px` rounded-squares), dual-ring composer shadows, `8px` Send/Stop buttons with `active: scale(0.95)` spring squish, `0.5px` / `10px` code blocks, WMI Job-free OS daemon + Startup VBS + `AgyClaudeUiWatchdog`, `9/9` unit tests passing, 2× zoomed QA verified (`98/100` loader, `96/100` topbar).
- **Core Artifacts**:
  - CLI & Daemon: `bin/agy-claude-ui.mjs`, `src/daemon/`, `src/styles/`, `src/runtime/`
  - Built Bundles: `dist/skin.css`, `dist/skin.js`, `dist/manifest.json`
- **Next Steps**:
  - Ready for opt-in re-integration of selected prior plugin features whenever requested.
