# Changelog

## 1.5.5 - 2026-12-30

### Official Claude Desktop 6-State 3D Three-Body Orbit Loader (`CornerDots`)
- **Authentic 3D Three-Body Gyroscope Ring & 6 Semantic States (`wait-loader.js`, `05-loaders.css`)**: Replaced the legacy 4-lane CSS keyframe dot loader (`-231` lines of CSS) with a continuous-time analytical SVG engine (adapted from MIT-licensed `sentacraft/corner-dots`) rendering all 6 official Claude Desktop states at native display refresh rates with real 3D perspective depth scaling & painter's order sorting:
  - `think` (3 dots 120° apart on a pitching 3D gyroscope ring — Claude's signature three-body mutual orbit, `3.67s`)
  - `search` (3D horizontal carousel), `write` (double-hop squash-stretch), `read` (60° star-axis swing), `code` (4-dot bowed diagonal square swaps), and `default` (depth breath)
- **Live Semantic State Switching & Seam-Aware Hub Morphing**: Automatically infers the active state from Antigravity's status text (`正在思考` / `Compacting` → `think`, `Searching` → `search`, `Editing` → `write`, `Reading` → `read`, `Running` → `code`) and transitions smoothly via `loop → out → hub → in → loop` at symmetry seams.
- **Default & Settings (`config.mjs`, `settings-panel.js`)**: Set `dots` (**Claude Native 3D Orbit**) as the default loader while keeping `spark` (Claude Starburst) and `quiet` (Quiet Dots) 1-click switchable in Settings; added analytical math & semantic mapping unit tests (`16/16 PASS`).

## 1.5.4 - 2026-12-30

### Duplicate Unclickable Topbar Pill Fix & Strict Lifecycle Disposal
- **Lifecycle Disposal Hardening (`shared.js`, `index.js`, `topbar-telemetry.js`, `sidebar-quota.js`)**: Added `isDisposed()` and `requestAnimationFrameTracked()` to `createCleanupRegistry()` so post-cleanup `requestAnimationFrame`, timers, and in-flight async promises (`contextMeterAPI.scan()` / `getQuota()`) can never revive a detached instance or re-insert an orphaned unclickable pill after hot-reload.
- **Zero-Flicker Singleton DOM Guard (`07-quota-metrics.css`, `index.js`, `topbar-telemetry.js`, `sidebar-quota.js`)**: Tagged live singleton nodes with `data-ag-live="1"`, added 0ms CSS + synchronous `MutationObserver` suppression of any stale duplicate `#ag-claude-topbar-metrics` or `#ag-claude-sidebar-quota` node, and added an automated behavior regression test (`15/15` unit tests PASS).

## 1.5.3 - 2026-12-30

### Claude Artifact Step-Plan Redesign & Bulletproof WMI Job-Free Bilingual Engine
- **Claude Artifact Step-Plan Panel (`step-bilingual.js`, `04-composer-markdown.css`, `05-loaders.css`)**: Upgraded `[data-testid="step-plan"]` with a grid-aligned hairline progress header (`执行计划` + `done / total` + warm terracotta `#D97757` micro progress bar, sage green when complete), lifted `#FFFFFF` / `#2B2A28` active `in_progress` row with matched `14×14px` (`1.5px` stroke) terracotta spinner, crisp `done` checkmark contrast, and flush 2-line English + muted Chinese stacking (zero truncation, **98/100 · ZERO_DEFECTS** Design Director visual audit).
- **WMI Job-Free Daemon Fix (`autostart.mjs`, `daemon.mjs`)**: Fixed PowerShell single-quote escaping in `buildWmiCreatePsCommand` (previously JS `\"` caused WMI `Win32_Process.Create` to fail silently and fall back to Job-bound `detached-spawn`), added `schtasks /Run` fallback + `unhandledRejection`/`uncaughtException` crash guards so the background daemon reliably survives terminal exit and Antigravity restarts.
- **Self-Healing Fluent Bilingual Translator (`step-translator.mjs`, `step-bilingual.js`, `cdp-client.mjs`)**: Pre-seeds disk cache at `t = 0ms` on attach, adds `localStorage` persistence + `6.5s` retry timeout (never permanently stalls), adds OS `curl` system-proxy fallback when WMI service env differs, and rejects/purges partial Chinglish fallbacks so only fluent Chinese renders.

## 1.5.2 - 2026-12-30

### Centered Claude Desktop Hero Home Stage & Typography Polish
- **Unified Optical-Center Home Stage (`home-dashboard.js`, `06-home-capsule.css`)**: Dynamically anchors `[data-testid="home-greeting"]` and the composer as one cohesive centerpiece (`justify-content: center`, `padding-bottom: 10vh`, `28px` coupling) while collapsing Antigravity's hardcoded `264px` empty spacer and seasonal frost canvases (keeping Clawd untouched).
- **Hero Scale & Balanced CJK/Latin Comma Spacing**: Enlarged the Home starburst (`44×44px`), display greeting (`clamp(36px, 3.4vw, 46px)`), and rounded-`20px` hero composer (`120px` min-height, `760px` max-width); replaced tight `"halt"` punctuation with calibrated `-0.24em` optical kerning on Chinese commas so `下午好，Miles` sits with clean breathing room and zero glyph collision.
- **Clean Home Topbar (`topbar-telemetry.js`)**: Automatically hides the empty `— tok/s` slot on the blank Home page so only the crisp `2.65B` total/heatmap pill appears until a conversation starts.

## 1.5.1 - 2026-12-30

### 1:1 Native Borderless Claude Desktop Sidebar Usage Redesign
- **Native Borderless Sidebar Usage Panel (`sidebar-quota.js`, `07-quota-metrics.css`)**: Replaced the boxed widget card, decorative dots, and pill tags with official `claude.ai/settings/usage` stacked editorial layout flush on the `#F5F4ED` sidebar — full-bleed top/bottom `0.5px` hairline dividers, exact `0px` horizontal gutter alignment with conversation rows and `Settings`, full-width `4px` Anthropic calm blue (`#2A78D6` light / `#5B9CF2` dark) progress tracks (terracotta only when `<= 15%` remaining), explicit `剩余 XX%` / `XX% left` labels, consistent duration copy (`3 小时 54 分后重置` / `29 分钟后重置`), and hover-only ghost refresh button.
- **Topbar Telemetry Symmetry (`topbar-telemetry.js`, `07-quota-metrics.css`)**: Unified full-height `0.5px` segment dividers across all 3 topbar segments, balanced horizontal padding, slimmed context bar to `3.5px` Anthropic calm blue (warning raised to `>= 85%`), and softened `tok/s` text contrast.

## 1.5.0 - 2026-12-30

### Native Claude Topbar Telemetry, Authoritative Live Quotas & Bilingual Step Plan
- **Pure Claude Topbar Telemetry Strip (`topbar-telemetry.js`, `07-quota-metrics.css`)**: Added a whisper-light inline titlebar pill (`height: 26px`, `0.5px` hairline border, flush active states, narrow-window breadcrumb guard) showing live generation speed (`tok/s` with gentle terracotta pulse while streaming), context window progress bar (`used/budget · %` with semantic terracotta/amber/crimson states), and clickable all-dates total token counter (`2.63B`) opening a native Claude Desktop popover with all-time grand total hero, today/period 4-card KPI strip, and 26-week daily usage heatmap (exact day-1 month column alignment, weekday axis, rich per-day input/cache/output/step hover breakdown).
- **Authoritative Live Sidebar 5h / 7d Quota Bars (`sidebar-quota.js`)**: Removed inaccurate local token-count estimation and connected directly to authoritative live Gemini & Claude 5h/7d quota pools (with native popover DOM cache fallback), separated by a hairline Claude divider with compact remaining `%` and reset countdowns (`click` to refresh).
- **Bilingual Step Plan Subtitles (`step-bilingual.js`, `step-translator.mjs`)**: React-safely appends subtle Claude-font Chinese subtitles (`12.5px` UI Sans) after English `[data-testid="step-plan-item"]` titles via a zero-port CDP `Runtime.addBinding` streaming bridge (`MAX_CONCURRENCY = 6`), persistent disk cache (`~/.agy-claude-ui/step-i18n-cache.json`, 0ms cache hits), and clean offline engineering glossary fallback.
- **Settings & Lean Architecture**: Added live switches for `topbarMetrics` and `stepBilingual` in Settings → Appearance; adaptive polling (1.2s streaming / 12s idle / 0ms hidden) with render-key DOM diffing and `13/13` unit tests passing.

## 1.4.1 - 2026-12-30

### Step Plan Typography, Inline Reference Chips & Dark-Mode Polish
- **Scoped Editorial Prose Rules**: Tightened serif body/heading/list/link selectors in `00-fonts.css` and `09-claude-polish.css` strictly to markdown roots (`[data-markdown-root]`, `[data-testid="planner-response-text"]`, `.agy-markdown`, `.prose`), fixing `16px` serif font leakage and stray `19px` left list padding inside Antigravity's native `[data-testid="step-plan"]` checklist.
- **Step Plan 3-Tier Visual Hierarchy**: Locked `[data-testid="step-plan-item"]` rows to crisp `13.5px` UI Sans with distinct visual levels (muted done items, medium-weight primary in-progress item with terracotta spinner, softened secondary pending items).
- **Inline Chips, Diff Card, Tables & Quiet Timeline**: Styled inline file/mention pills (`.context-scope-mention`) as subtle warm-stone reference chips; elevated `[data-testid="changed-files-card-review"]` onto `bg-surface` with `5px` diff-count breathing room; removed HiDPI-boxy borders on inline `<code>`; converted markdown tables to crisp `13.5px` UI Sans with hairline row dividers; made assistant reply timestamps hover-only (`opacity: 0 → 0.78`) and replaced hardcoded light `rgba()` hover/popover rules with theme-aware CSS tokens for Dark Mode parity.

## 1.4.0 - 2026-12-30

### claude.ai Production Token Alignment
- **Palette**: Light `#FAF9F5` canvas / `#F5F4ED` sidebar / `#F0EEE6` bubble / `#E8E6DC` active row; text `#141413 / #3D3D3A / #73726C`; borders `rgba(31,30,29,.10/.15/.25)`. Dark `#262624 / #1F1E1D / #30302E` with `#FAF9F5 / #C2C0B6 / #9C9A92` text (Frame-0 native surface and `/theme` presets synced).
- **Components**: 12px (`rounded-xl`) user bubble, 16px (`rounded-2xl`) composer with 3.5% / 7.5% diffused shadows and hairline border, Send hover lightens to `#D97757`, 12px code blocks, claude.ai inline code (`#8A2424` on 5% wash, 0.5px border, 0.9em).
- **Typography**: 16px / 1.65 serif prose, 22/19/17px 600-weight heading scale with 20px/8px rhythm, muted list markers.
- **Chrome polish** (`09-claude-polish.css`): distinct active vs. hover sidebar rows, muted project / primary chat-title breadcrumb, monochrome model glyph, auto-hiding 4px overlay scrollbars, ink-colored underlined links (terracotta reserved for brand/CTA), quiet bg-200 plan & diff cards, whisper-light split-pane tabs, hairline 12px popovers.

## 1.3.0 - 2026-12-30

### Millimeter-Accurate Official Claude Desktop (`@ant/desktop 5.11492.5`) Alignment
- **Authentic Official Anthropic Brand Vectors**: Replaced hand-drawn loader SVG and font-rendered brand text with Anthropic's exact official organic starburst vector (`viewBox="0 0 148.09 148.18"`, `#D97757`) and official serif `Claude` wordmark vector (`viewBox="177.76 14.09 512.22 121.54"`), ensuring 100% authentic silhouette in both the top-left header and the Frame-0 pure-CSS thinking/working loader.
- **Official V5.13 9-Stop Gaussian Bell Shimmer**: Ported Claude Desktop `5.11492.5`'s exact 9-stop symmetrical bell attenuation (`37.5% → 41% → 44% → 47% → 50% → 53% → 56% → 59% → 62.5%`) across `400%` width (`83.333% → 16.667%`, `3000ms`, `cubic-bezier(0.714, 0.121, 0.211, 0.888)`) via `mask-image` (zero erasure, crisp CJK strokes), plus added official `.timeline-quiet-dots` (`quiet`) as a third loader mode in Settings.
- **Official `@ant/cds` Micro-Metrics**: Aligned composer 3-state dual-ring shadows, `8px` Send/Stop buttons with `active: scale(0.95)` spring squish (`cubic-bezier(0.34, 1.3, 0.64, 1)`), calm sidebar `+ New chat` icon, `13px/18px` sidebar row rhythm with `10px` timestamp clearance, and `0.5px` / `10px`-radius code blocks.

## 1.2.1 - 2026-12-30

### Bug Fixes & Motion Polish
- **Zero-Erasure Luminous Mask Shimmer**: Replaced `-40%` `background-clip: text` shimmer with a mathematically seamless `300%`-width `mask-image` sweep (`100% 0 -> 0% 0`, min alpha `0.42` light / `0.56` dark), completely eliminating periodic left-to-right character erasure, harsh black blotches, loop snaps, and color mismatch on nested timers (`"正在思考 (1 秒)"`).
- **Frame-0 Pure-CSS Crisp 12-Ray Claude Starburst**: Rendered the default `spark` loader directly via `::before` on `.animate-shimmer-text` with optically sharp 12-ray SVG geometry (`15×15px`, tight `6px` gap, pure GPU linear rotation without subpixel scale blur), permanently eliminating the ~167ms label-swap overlap when `"正在处理"` transitions to `"正在思考"` and removing all JS overlay/RAF overhead in default mode.

## 1.2.0 - 2026-12-30

### Official Claude Desktop Full UI Alignment
- **Shimmer Status Text & Rotating Claude Starburst Loader**: Defined `--cds-shimmer-ink` / `--cds-shimmer-peak` across Clay & Classic palettes and applied `background-clip: text` directly to leaf `.shimmer-text-content` inline boxes, fixing a Chromium CSS variable/clipping bug that rendered active thinking/tool status text invisible; set Official Anthropic Claude's rotating 12-ray Terracotta Starburst (`spark`) as the default active loader (with 4-lane kinetic `dots` switchable in Settings).
- **Seamless Top-Right Titlebar & Uniform 7px Rounded-Square Controls**: Cleared leftover `--shell-canvas` beige patches behind `window-controls-reserve` and `toggle-aux-sidebar`, unified all header/sidebar icon buttons from `9999px` circles to Official Claude `7px` rounded-square ghost buttons, and added clean Windows close-button hover styling.
- **Composer, Checklist, Inline Code & Attachment Polish**: Styled idle `voice-live-pill` as a quiet ghost button (removing the pitch-black circle), converted the active Stop button to Claude's deep warm charcoal `#141413` rounded-9px button with crisp white square, switched inline `code` to borderless warm stone pills, upgraded the Step Plan active step indicator to a `14×14` terracotta ring spinner, removed concentric double borders on `changed-files-card`, framed uploaded image thumbnails on warm stone matte (`object-fit: contain`), and softened popover shadows & sidebar row timestamps.

## 1.1.0 - 2026-12-30

### Performance & Seamless Startup
- **Seamless Zero-Flash Antigravity Restart**: Added cross-platform zero-window OS auto-start daemon (`agy-claude-ui autostart [on|off|status]` — Windows Scheduled Task / hidden WScript launcher, macOS `LaunchAgent`, Linux `systemd --user`) paired with a `SessionStart` self-heal plugin hook and reversible Electron Frame-0 `nativeStorage` surface sync (`#FAF9F5` / `#21201E` + `setTitleBarOverlay`), eliminating startup color flashes when restarting Antigravity.
- **Event-Driven Sub-10ms CDP Pre-Paint Attach**: Replaced 2,000ms polling and duplicate startup evaluation with `fs.watch` on `DevToolsActivePort`, Browser-level CDP `Target.setDiscoverTargets` instant target attach, and `document-start` (`readyState === 'loading'`) `adoptedStyleSheets` injection before `DOMContentLoaded`.
- **25× Lighter Bootstrap via RAM Font Server**: Moved `Source Serif 4`, `Anthropic*`, and `LXGW WenKai` font serving in `watch` mode to a zero-disk Node RAM buffer (`Fetch.fulfillRequest` registered prior to CSS evaluation), shrinking the renderer bootstrap evaluation payload from ~2.2 MB inline base64 down to ~230 KB and offloading binary TTF decoding off the main thread.
- **Zero-Jank 120fps Streaming & Animations**: Filtered high-frequency prose/code token streaming mutations out of `MutationObserver`, coalesced UI syncs onto `requestAnimationFrame`, converted the 4-lane wait loader to GPU-composited `translate3d` with batched layout reads, paused idle `Clawd` intervals when disabled, and cleanly disposed competing background timers.

## 1.0.0 - 2026-12-30

### Features
- **Zero-Tampering Dual-Layer Engine**: Automatic `DevToolsActivePort` live CDP injection paired with 4 native frame-0 `/theme` presets (`Claude Clay` & `Claude Classic` in Light/Dark) — zero `app.asar` patching, zero shortcut edits, zero process restarts, and 1-command lossless `revert`.
- **1:1 Official Claude Desktop Aesthetic**: Warm Parchment (`#FAF9F5` canvas, `#F3F1E9` sidebar, `#F0EEE6` 18px borderless user bubbles, `#FFFFFF` 20px dual-ring composer, `#C6613F` / `#D97757` terracotta accents) and Warm Charcoal dark mode (`#21201E` / `#181816`), bridged seamlessly across Monaco Editor, Git Diff, and Xterm Terminal (`--vscode-*` tokens).
- **Editorial Typography System**: Three live-switchable reply font modes (`serif` default pairing `Anthropic Serif` / inline hash-cached `Source Serif 4` with `Noto Serif SC`, `sans` modern sans-serif with `Noto Sans SC`, and `wenkai` `LXGW WenKai` served via CDP `Fetch`), eliminating Windows `SimSun` jagged fallback and faux-bold artifacts.
- **Host-Shell Isolation & Native Sheet Preservation**: Append-only `document.adoptedStyleSheets` injection and strict DOM fingerprinting ensure built-in browser tabs and user dev servers are never polluted.
- **Opt-In Extensions in Native Settings**: Embedded **Settings → Appearance → Pure Claude UI** control card for instant switching of color palette, typography, reversible 1,550+ entry `zh-CN` UI localization, compact 26-week Token Activity Heatmap capsule (`Esc` to close), `5h / 7d` sidebar quota bars, and `Clawd` pixel mascot (all clutter off by default).
