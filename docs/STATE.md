# STATE — agy-claude-ui

- **Status (2026-12-30 · v1.4.1 Step-Plan, Chips & Dark-Mode Polish)**:
  1. **Zero UI-Card Prose Leakage (`00-fonts.css`, `04-composer-markdown.css`, `09-claude-polish.css`)**: Scoped serif prose/list/link rules strictly to markdown roots; native `[data-testid="step-plan"]` now renders flush `13.5px` UI Sans with 3-tier done/active/pending hierarchy.
  2. **Final Micro-Polish**: Warm-stone `.context-scope-mention` file chips, borderless inline `<code>` wash pills, elevated `changed-files-card-review` button + `+N -M` gap, `13.5px` UI Sans markdown tables, hover-only assistant timestamps, and theme-aware dark-mode hover/popover tokens.
  3. **Verification**: `node scripts/build.mjs && node --test test/*.test.mjs` **10/10 PASS** (added regression guard test); independent pixel QA audit scored **96/100** (step-plan 96, prose 95, diff-card 97, full-window 97) and final 3 micro-fixes applied & live-injected.
- **Base engine (v1.1–v1.4.0)**: WMI job-free daemon + Startup VBS + watchdog, Frame-0 nativeStorage sync, RAM font server, official Anthropic starburst/wordmark SVGs, V5.13 9-stop bell shimmer, claude.ai production Clay tokens.
- **Next Steps**: Await Miles's decision on enabling built-in Claude widgets (`sidebarQuota` / `homeMode: dashboard` / `clawdMascot`) or selectively re-integrating Obsidian Prism utilities in Claude aesthetic.
