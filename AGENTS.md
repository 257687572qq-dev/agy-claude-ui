# AGENTS.md — agy-claude-ui

- Zero-tampering 1:1 Claude Desktop / Claude Code UI engine for Google Antigravity Desktop (Node.js >= 22, zero runtime npm dependencies).
- Read `docs/STATE.md` before making changes; after editing `src/styles/*.css` or `src/runtime/*.js`, run `npm run build && npm test` to validate and keep `docs/STATE.md` concise (<= 35 lines).
- Security & Integrity Redlines:
  - NEVER unpack, patch, or modify Antigravity's `app.asar` or application binaries.
  - NEVER force-kill or restart the user's running Antigravity GUI process.
  - NEVER read, move, or touch any authentication, session, or credential files.
