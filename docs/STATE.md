# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.5.1 1:1 Native Borderless Claude Sidebar Usage Redesign)**:
  1. **Native Sidebar Usage (`sidebar-quota.js`, `07-quota-metrics.css`)**: Borderless flush integration on `#F5F4ED`, full-bleed top/bottom `0.5px` hairlines, `0px` gutter alignment (`18px`) with conversations & `Settings`, stacked `5 小时 · X 小时 Y 分后重置 ... 剩余 XX%` + full-width `4px` Anthropic blue (`#2A78D6` / `#5B9CF2`) bars (terracotta only `<= 15%`), hover-only refresh button.
  2. **Topbar & Bilingual Plan (`topbar-telemetry.js`, `step-bilingual.js`, `step-translator.mjs`)**: Symmetric full-height segmented topbar strip (`tok/s` muted at rest + `3.5px` Anthropic blue context bar + `2.64B` all-dates total & 26-week daily heatmap popover); React-safe bilingual English→Chinese step-plan subtitles with zero-port CDP streaming bridge + disk cache.
  3. **Verification**: `13/13` unit tests PASS; unsparing Design Director visual audit scored Sidebar Usage **74 → 96/100** (zero layout/alignment defects) + topbar contrast & 85% threshold fixed live.
- **Next Steps**: Maintain zero-jank performance and polish any remaining surfaces on Miles's request.
