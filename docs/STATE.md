# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.5.0 Native Claude Telemetry, Live Quotas & Bilingual Step Plan)**:
  1. **Topbar Telemetry & Heatmap (`topbar-telemetry.js`, `07-quota-metrics.css`)**: Inline Claude titlebar strip (`tok/s` + context progress bar + clickable all-dates total token badge) opening a Claude-native popover with all-time grand total hero, 4-card KPI strip, and 26-week daily usage heatmap (day-1 aligned months, per-day input/cache/output/steps hover inspector).
  2. **Authoritative Sidebar Quota (`sidebar-quota.js`)**: Dropped inaccurate local estimation; reads live Gemini & Claude 5h/7d quota pools + native popover fallback, hairline group separator, click-to-refresh.
  3. **Bilingual Step Plan (`step-bilingual.js`, `step-translator.mjs`)**: Appends subtle `12.5px` Claude UI Sans Chinese subtitles after English `[data-testid="step-plan-item"]` via zero-port CDP streaming bridge (`MAX_CONCURRENCY=6`), persistent disk cache, and offline fallback.
  4. **Verification**: `13/13` unit tests PASS; live pixel QA audited **93/100 → 5/5 micro-defects fixed** (flush topbar pill, KPI card 4 title-case + share %, Gemini/Claude divider, day-1 month alignment, narrow breadcrumb guard); streaming CDP translate & live telemetry verified end-to-end.
- **Next Steps**: Maintain zero-jank performance and extend optional Claude-native utilities only on Miles's request.
