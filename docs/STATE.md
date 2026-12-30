# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.5.4 Duplicate Topbar Pill Fix + Visual Showcase Live)**:
  1. **Zombie Lifecycle Fix (`shared.js`, `index.js`, `topbar-telemetry.js`, `sidebar-quota.js`, `07-quota-metrics.css`)**: Added `isDisposed()` + `requestAnimationFrameTracked()` to `createCleanupRegistry()`, guarded async `scan()`/`getQuota()` callbacks, and enforced `data-ag-live="1"` 0ms singleton DOM deduplication (eliminating stale unclickable duplicate topbar pills).
  2. **Visual Showcase & README (`docs/images/*.png`, `README.md`)**: 5 privacy-clean live previews (96–98/100 blind audit) embedded in README & GitHub Release.
  3. **Verification**: `15/15` unit tests PASS; 10-sample live soak verified `maxTotal=1, maxVisible=1, clickToggle=true`; `wmi-jobfree` daemon live; `ws-doctor` 8/8 PASS.
- **Next Steps**: Iterate on any further visual polish Miles requests.
