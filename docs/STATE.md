# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.4.0 claude.ai Production Token Alignment)**:
  1. **Palette (`01-tokens-clay.css`, `themes/`, Frame-0 `shared.js`)**: claude.ai light `#FAF9F5 / #F5F4ED / #F0EEE6 / #E8E6DC`, text `#141413 / #3D3D3A / #73726C`; dark `#262624 / #1F1E1D / #30302E`.
  2. **Components (`04-composer-markdown.css`)**: 12px user bubble, 16px composer (3.5% / 7.5% shadow, hairline), Send hover `#D97757`, 12px code blocks, claude.ai inline code `#8A2424`.
  3. **Typography & polish (`00-fonts.css`, new `09-claude-polish.css`)**: 16px/1.65 serif prose, 22/19/17px headings (20px lead-in via padding because host pins margin with layered !important), sidebar active vs. hover, breadcrumb hierarchy, grayscale model glyph, 4px auto-hide scrollbars, ink underlined links, bg-200 plan/diff cards, hairline popovers.
  4. **Verification**: 9/9 tests; independent screenshot audit 74 → 83+/100; computed styles verified live.
- **Base engine (v1.1–v1.3)**: WMI job-free daemon + Startup VBS + watchdog, Frame-0 nativeStorage sync, RAM font server, official Anthropic starburst/wordmark SVGs, V5.13 9-stop bell shimmer.
- **Next Steps**: Opt-in re-integration of prior plugin features on request.
