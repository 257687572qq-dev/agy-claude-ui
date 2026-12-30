// autostart.mjs — Zero-window OS Auto-Start & Self-Healing Daemon Registration (Win32 / macOS / Linux)
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getStateDir } from './config.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const CLI_ENTRY = join(REPO_ROOT, 'bin', 'agy-claude-ui.mjs');

export const WIN_TASK_NAME = 'AgyClaudeUiDaemon';
export const WIN_WATCHDOG_TASK = 'AgyClaudeUiWatchdog';
export const MAC_LABEL = 'com.agy-claude-ui.daemon';
export const LINUX_UNIT = 'agy-claude-ui.service';

export function getHiddenVbsLauncherPath(homeDir = homedir()) {
  return join(getStateDir(homeDir), 'launch-hidden.vbs');
}

export function getWinStartupFallbackVbsPath(homeDir = homedir(), env = process.env) {
  const appData = env.APPDATA || join(homeDir, 'AppData', 'Roaming');
  return join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'AgyClaudeUiDaemon.vbs');
}

export function buildHiddenVbsContent(nodePath = process.execPath, cliPath = CLI_ENTRY) {
  const esc = (s) => String(s).replace(/"/g, '""');
  return [
    'Set WshShell = CreateObject("WScript.Shell")',
    `WshShell.Run """${esc(nodePath)}"" ""${esc(cliPath)}"" watch", 0, False`,
    '',
  ].join('\r\n');
}

/**
 * Spawns the background watcher completely outside any parent Windows Job Object
 * (such as Antigravity's terminal/hook runner) via WMI `Win32_Process.Create`,
 * so closing or restarting Antigravity never kills the daemon.
 */
export function buildWmiCreatePsCommand(cmdLine) {
  const escaped = String(cmdLine || '').replace(/'/g, "''");
  return `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = '${escaped}' }; if ($r.ReturnValue -ne 0) { exit 1 }`;
}

export function spawnDaemonOutsideJob({
  platform = process.platform,
  homeDir = homedir(),
  nodePath = process.execPath,
  cliPath = CLI_ENTRY,
} = {}) {
  if (platform === 'win32') {
    const stateDir = getStateDir(homeDir);
    mkdirSync(stateDir, { recursive: true });
    const vbsPath = getHiddenVbsLauncherPath(homeDir);
    writeFileSync(vbsPath, buildHiddenVbsContent(nodePath, cliPath), 'utf8');
    // Tier 1: WMI Win32_Process.Create (runs under WmiPrvSE.exe, 100% outside parent Job Object)
    try {
      const cmdLine = `wscript.exe //B //Nologo "${vbsPath}"`;
      const ps = buildWmiCreatePsCommand(cmdLine);
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
        stdio: 'ignore',
        windowsHide: true,
      });
      return { ok: true, method: 'wmi-jobfree' };
    } catch {}
    // Tier 2: Trigger registered Task Scheduler watchdog (runs under svchost.exe, 100% outside Job Object)
    try {
      execFileSync('schtasks.exe', ['/Run', '/TN', WIN_WATCHDOG_TASK], {
        stdio: 'ignore',
        windowsHide: true,
      });
      return { ok: true, method: 'schtasks-jobfree' };
    } catch {}
  }

  const child = spawn(nodePath, [cliPath, 'watch'], {
    cwd: REPO_ROOT,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  return { ok: true, method: 'detached-spawn', pid: child.pid };
}

export function installAutostart({
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
  nodePath = process.execPath,
  cliPath = CLI_ENTRY,
} = {}) {
  const stateDir = getStateDir(homeDir);
  mkdirSync(stateDir, { recursive: true });

  if (platform === 'win32') {
    const vbsPath = getHiddenVbsLauncherPath(homeDir);
    const vbsContent = buildHiddenVbsContent(nodePath, cliPath);
    writeFileSync(vbsPath, vbsContent, 'utf8');

    // 1. User Startup folder hidden VBS (runs at Windows logon with zero admin elevation & 0 console flash)
    const startupVbs = getWinStartupFallbackVbsPath(homeDir, env);
    mkdirSync(dirname(startupVbs), { recursive: true });
    writeFileSync(startupVbs, vbsContent, 'utf8');

    // 2. Non-admin 5-minute Task Scheduler self-heal watchdog (keeps daemon alive 24/7 even if killed)
    let hasWatchdog = false;
    try {
      execFileSync(
        'schtasks.exe',
        ['/Create', '/TN', WIN_WATCHDOG_TASK, '/TR', `wscript.exe //B //Nologo "${vbsPath}"`, '/SC', 'MINUTE', '/MO', '5', '/F'],
        { stdio: 'ignore', windowsHide: true },
      );
      hasWatchdog = true;
    } catch {}

    return {
      ok: true,
      mechanism: hasWatchdog ? 'startup+watchdog' : 'startup-folder',
      target: hasWatchdog ? `${WIN_WATCHDOG_TASK} + Startup VBS` : startupVbs,
      launcher: vbsPath,
    };
  }

  if (platform === 'darwin') {
    const plistDir = join(homeDir, 'Library', 'LaunchAgents');
    mkdirSync(plistDir, { recursive: true });
    const plistPath = join(plistDir, `${MAC_LABEL}.plist`);
    const logPath = join(stateDir, 'daemon.log');
    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${MAC_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${nodePath}</string>
    <string>${cliPath}</string>
    <string>watch</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${logPath}</string>
  <key>StandardErrorPath</key><string>${logPath}</string>
</dict>
</plist>
`;
    writeFileSync(plistPath, plist, 'utf8');
    try {
      execFileSync('launchctl', ['unload', plistPath], { stdio: 'ignore' });
    } catch {}
    try {
      execFileSync('launchctl', ['load', '-w', plistPath], { stdio: 'ignore' });
    } catch {}
    return { ok: true, mechanism: 'launchd', target: plistPath };
  }

  // Linux systemd --user
  const unitDir = join(env.XDG_CONFIG_HOME || join(homeDir, '.config'), 'systemd', 'user');
  mkdirSync(unitDir, { recursive: true });
  const unitPath = join(unitDir, LINUX_UNIT);
  const unit = `[Unit]
Description=Pure Claude UI Zero-Lag Daemon for Google Antigravity
After=graphical-session.target

[Service]
Type=simple
ExecStart="${nodePath}" "${cliPath}" watch
Restart=always
RestartSec=2

[Install]
WantedBy=default.target
`;
  writeFileSync(unitPath, unit, 'utf8');
  try {
    execFileSync('systemctl', ['--user', 'daemon-reload'], { stdio: 'ignore' });
    execFileSync('systemctl', ['--user', 'enable', '--now', LINUX_UNIT], { stdio: 'ignore' });
  } catch {}
  return { ok: true, mechanism: 'systemd-user', target: unitPath };
}

export function uninstallAutostart({
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
} = {}) {
  let removed = false;

  if (platform === 'win32') {
    for (const tn of [WIN_TASK_NAME, WIN_WATCHDOG_TASK]) {
      try {
        execFileSync('schtasks.exe', ['/Delete', '/TN', tn, '/F'], { stdio: 'ignore', windowsHide: true });
        removed = true;
      } catch {}
    }
    for (const f of [getWinStartupFallbackVbsPath(homeDir, env), getHiddenVbsLauncherPath(homeDir)]) {
      if (existsSync(f)) {
        rmSync(f, { force: true });
        removed = true;
      }
    }
    return { ok: true, removed };
  }

  if (platform === 'darwin') {
    const plistPath = join(homeDir, 'Library', 'LaunchAgents', `${MAC_LABEL}.plist`);
    if (existsSync(plistPath)) {
      try { execFileSync('launchctl', ['unload', plistPath], { stdio: 'ignore' }); } catch {}
      rmSync(plistPath, { force: true });
      removed = true;
    }
    return { ok: true, removed };
  }

  const unitPath = join(env.XDG_CONFIG_HOME || join(homeDir, '.config'), 'systemd', 'user', LINUX_UNIT);
  if (existsSync(unitPath)) {
    try { execFileSync('systemctl', ['--user', 'disable', '--now', LINUX_UNIT], { stdio: 'ignore' }); } catch {}
    rmSync(unitPath, { force: true });
    removed = true;
  }
  return { ok: true, removed };
}

export function getAutostartStatus({
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
} = {}) {
  if (platform === 'win32') {
    const fallbackVbs = getWinStartupFallbackVbsPath(homeDir, env);
    const hasStartup = existsSync(fallbackVbs);
    let hasWatchdog = false;
    try {
      execFileSync('schtasks.exe', ['/Query', '/TN', WIN_WATCHDOG_TASK], { stdio: 'ignore', windowsHide: true });
      hasWatchdog = true;
    } catch {}
    if (hasStartup || hasWatchdog) {
      return {
        enabled: true,
        mechanism: hasStartup && hasWatchdog ? 'startup+watchdog' : hasWatchdog ? 'watchdog-task' : 'startup-folder',
        detail: [hasStartup ? 'Startup VBS' : '', hasWatchdog ? WIN_WATCHDOG_TASK : ''].filter(Boolean).join(' + '),
      };
    }
    return { enabled: false, mechanism: 'none', detail: '' };
  }

  if (platform === 'darwin') {
    const plistPath = join(homeDir, 'Library', 'LaunchAgents', `${MAC_LABEL}.plist`);
    return existsSync(plistPath)
      ? { enabled: true, mechanism: 'launchd', detail: plistPath }
      : { enabled: false, mechanism: 'none', detail: '' };
  }

  const unitPath = join(env.XDG_CONFIG_HOME || join(homeDir, '.config'), 'systemd', 'user', LINUX_UNIT);
  return existsSync(unitPath)
    ? { enabled: true, mechanism: 'systemd-user', detail: unitPath }
    : { enabled: false, mechanism: 'none', detail: '' };
}
