import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function safeRealpath(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

export function isMainModule(metaUrl, argv1 = process.argv[1], platform = process.platform) {
  if (!metaUrl || !argv1) return false;
  const selfPath = safeRealpath(fileURLToPath(metaUrl));
  const argPath = safeRealpath(argv1);
  return platform === 'win32'
    ? selfPath.toLowerCase() === argPath.toLowerCase()
    : selfPath === argPath;
}

export function getDevToolsActivePortCandidates({
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
} = {}) {
  const candidates = [];
  if (env.AG_DEVTOOLS_PORT_FILE) candidates.push(env.AG_DEVTOOLS_PORT_FILE);

  if (platform === 'darwin') {
    candidates.push(
      join(homeDir, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'),
    );
  } else if (platform === 'win32') {
    const appData = env.APPDATA || join(homeDir, 'AppData', 'Roaming');
    const localAppData = env.LOCALAPPDATA || join(homeDir, 'AppData', 'Local');
    candidates.push(
      join(appData, 'Antigravity', 'DevToolsActivePort'),
      join(localAppData, 'Antigravity', 'DevToolsActivePort'),
    );
  } else {
    const xdgConfig = env.XDG_CONFIG_HOME || join(homeDir, '.config');
    candidates.push(join(xdgConfig, 'Antigravity', 'DevToolsActivePort'));
  }
  candidates.push(join(homeDir, '.gemini', 'antigravity', 'DevToolsActivePort'));
  return candidates;
}

export function readDevToolsActivePort(opts = {}) {
  const env = opts.env || process.env;
  if (env.AG_CDP_PORT) {
    const explicit = Number.parseInt(String(env.AG_CDP_PORT).trim(), 10);
    if (Number.isInteger(explicit) && explicit > 0 && explicit <= 65535) {
      return { port: explicit, wsPath: '', source: 'env:AG_CDP_PORT' };
    }
  }

  for (const file of getDevToolsActivePortCandidates(opts)) {
    if (!file || !existsSync(file)) continue;
    try {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const port = Number.parseInt(lines[0] || '', 10);
      if (Number.isInteger(port) && port > 0 && port <= 65535) {
        return { port, wsPath: lines[1] || '', source: file };
      }
    } catch {}
  }

  return null;
}

export function findAntigravityBinary({
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
  exists = existsSync,
} = {}) {
  const candidates = [];
  if (env.AG_APP_PATH) candidates.push(env.AG_APP_PATH);

  if (platform === 'darwin') {
    candidates.push(
      '/Applications/Antigravity.app',
      join(homeDir, 'Applications', 'Antigravity.app'),
    );
  } else if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA || join(homeDir, 'AppData', 'Local');
    const progFiles = env.PROGRAMFILES || 'C:\\Program Files';
    const progFiles86 = env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
    candidates.push(
      join(localAppData, 'Programs', 'antigravity', 'Antigravity.exe'),
      join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
      join(localAppData, 'Antigravity', 'Antigravity.exe'),
      join(progFiles, 'Antigravity', 'Antigravity.exe'),
      join(progFiles86, 'Antigravity', 'Antigravity.exe'),
    );
  } else {
    candidates.push(
      '/usr/bin/antigravity',
      '/usr/local/bin/antigravity',
      join(homeDir, '.local', 'bin', 'antigravity'),
    );
  }

  return candidates.find((p) => p && exists(p)) || '';
}
