// autostart.mjs — Zero-window OS Auto-Start & Self-Healing Daemon Registration (Win32 / macOS / Linux)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getStateDir } from './config.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const CLI_ENTRY = join(REPO_ROOT, 'bin', 'agy-claude-ui.mjs');

export const WIN_TASK_NAME = 'AgyClaudeUiDaemon';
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

    // Primary: Windows Scheduled Task (AtLogOn + 5-min lightweight idempotent watchdog, 0 console flash)
    const psScript = `
$ErrorActionPreference = 'Stop'
$vbs = ${JSON.stringify(vbsPath)}
$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('//B //Nologo "' + $vbs + '"')
$tLogon = New-ScheduledTaskTrigger -AtLogOn
$tWatch = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName '${WIN_TASK_NAME}' -Action $action -Trigger @($tLogon, $tWatch) -Settings $settings -Description 'Pure Claude UI zero-lag background daemon for Google Antigravity' -Force | Out-Null
`;
    try {
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
        stdio: 'pipe',
        windowsHide: true,
      });
      // Remove duplicate Startup folder VBS if Task Scheduler succeeded
      const fallbackVbs = getWinStartupFallbackVbsPath(homeDir, env);
      if (existsSync(fallbackVbs)) rmSync(fallbackVbs, { force: true });
      return { ok: true, mechanism: 'scheduled-task', target: WIN_TASK_NAME, launcher: vbsPath };
    } catch {
      // Fallback: Windows Startup folder hidden VBS (zero admin rights required)
      const fallbackVbs = getWinStartupFallbackVbsPath(homeDir, env);
      mkdirSync(dirname(fallbackVbs), { recursive: true });
      writeFileSync(fallbackVbs, vbsContent, 'utf8');
      return { ok: true, mechanism: 'startup-folder', target: fallbackVbs, launcher: vbsPath };
    }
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
    try {
      execFileSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', `Unregister-ScheduledTask -TaskName '${WIN_TASK_NAME}' -Confirm:$false -ErrorAction Stop`],
        { stdio: 'ignore', windowsHide: true },
      );
      removed = true;
    } catch {}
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
    try {
      const out = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', `(Get-ScheduledTask -TaskName '${WIN_TASK_NAME}' -ErrorAction Stop).State`],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true },
      ).trim();
      if (out && out.toLowerCase() !== 'disabled') {
        return { enabled: true, mechanism: 'scheduled-task', detail: `${WIN_TASK_NAME} (${out})` };
      }
    } catch {}
    const fallbackVbs = getWinStartupFallbackVbsPath(homeDir, env);
    if (existsSync(fallbackVbs)) {
      return { enabled: true, mechanism: 'startup-folder', detail: fallbackVbs };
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
