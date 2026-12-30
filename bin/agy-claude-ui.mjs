#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../scripts/build.mjs';
import { getAutostartStatus, installAutostart, spawnDaemonOutsideJob, uninstallAutostart } from '../src/daemon/autostart.mjs';
import { discoverActiveCdpEndpoint } from '../src/daemon/cdp-client.mjs';
import { getConfigPath, loadConfig, saveConfig, validateConfigKeyValue } from '../src/daemon/config.mjs';
import { applyOnce, readDaemonPid, revertOnce, startWatchDaemon } from '../src/daemon/daemon.mjs';
import { downloadWenKaiFonts, findLocalClaudeFontsDir, findWenKaiFaces, loadLocalClaudeFontsBundle } from '../src/daemon/font-bridge.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '..');

function parseBoolOrString(val) {
  if (val === 'true' || val === 'on' || val === '1') return true;
  if (val === 'false' || val === 'off' || val === '0') return false;
  return val;
}

function installNativeThemePlugin(homeDir = homedir()) {
  const pluginDir = join(homeDir, '.gemini', 'config', 'plugins', 'agy-claude-ui');
  mkdirSync(pluginDir, { recursive: true });
  cpSync(join(REPO_ROOT, 'plugin.json'), join(pluginDir, 'plugin.json'), { force: true });
  cpSync(join(REPO_ROOT, 'themes'), join(pluginDir, 'themes'), { recursive: true, force: true });

  // Write SessionStart self-heal hook invoking `watch --bg` (uses WMI Job-free spawn on Windows)
  const hookScript = `const{existsSync,readFileSync}=require('fs'),{spawnSync}=require('child_process'),{homedir}=require('os'),{join}=require('path');try{const pf=join(homedir(),'.agy-claude-ui','daemon.pid');let ok=false;if(existsSync(pf)){const pid=parseInt(readFileSync(pf,'utf8').trim(),10);if(pid>0){try{process.kill(pid,0);ok=true;}catch{}}}if(!ok){const cli=${JSON.stringify(__filename)};if(existsSync(cli)){spawnSync(process.execPath,[cli,'watch','--bg'],{stdio:'ignore',windowsHide:true});}}}catch{}process.stdout.write('{}');`;
  const hooksJson = {
    'agy-claude-ui-autowatch': {
      SessionStart: [
        {
          type: 'command',
          command: `node -e ${JSON.stringify(hookScript)}`,
          timeout: 5,
        },
      ],
    },
  };
  try {
    writeFileSync(join(pluginDir, 'hooks.json'), `${JSON.stringify(hooksJson, null, 2)}\n`, 'utf8');
  } catch {}
  return pluginDir;
}

function uninstallNativeThemePlugin(homeDir = homedir()) {
  const pluginDir = join(homeDir, '.gemini', 'config', 'plugins', 'agy-claude-ui');
  if (existsSync(pluginDir)) {
    rmSync(pluginDir, { recursive: true, force: true });
    return true;
  }
  return false;
}

function printHelp() {
  console.log(`agy-claude-ui — Google Antigravity 纯净 Claude UI 引擎

用法:
  node bin/agy-claude-ui.mjs apply              单次立即应用纯净 Claude UI（免重启，自动发现 DevToolsActivePort）
  node bin/agy-claude-ui.mjs watch [--bg]       启动零延迟热重载守护（事件驱动秒级挂载 + 内存字体直供）
  node bin/agy-claude-ui.mjs autostart [on|off] 开启/关闭开机静默常驻自启动（重启 Antigravity 0 卡顿无缝接管）
  node bin/agy-claude-ui.mjs stop               停止后台守护进程
  node bin/agy-claude-ui.mjs revert             关闭自启动、停止守护并立即无痕还原原版 Antigravity 界面
  node bin/agy-claude-ui.mjs status             查看当前 CDP 连接、自启动、字体、守护 PID 与配置状态
  node bin/agy-claude-ui.mjs set <key> <value>  修改配置项 (style, latinFont, cjkFont, loaderStyle, locale, homeMode, sidebarQuota, topbarMetrics, stepBilingual, clawdMascot)
  node bin/agy-claude-ui.mjs install-fonts      一键下载开源霞鹜文楷 (LXGW WenKai, SIL OFL) 至 ~/.agy-claude-ui/fonts
  node bin/agy-claude-ui.mjs install-plugin     同步首帧零闪烁原生主题包至 ~/.gemini/config/plugins/agy-claude-ui
  node bin/agy-claude-ui.mjs build              重新打包 dist/skin.css 与 dist/skin.js
`);
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'status';

  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp();
    return;
  }

  if (cmd === 'build') {
    const m = build(REPO_ROOT);
    console.log(`[✓] 已打包 dist/skin.css (${m.cssBytes} B) & dist/skin.js (${m.jsBytes} B)`);
    return;
  }

  if (cmd === 'install-fonts') {
    const res = await downloadWenKaiFonts();
    console.log(`[✓] 霞鹜文楷字体目录: ${res.destDir} (就绪 ${res.installed.length} 个字重文件)`);
    return;
  }

  if (cmd === 'install-plugin') {
    const dir = installNativeThemePlugin();
    console.log(`[✓] 原生首帧主题插件已同步至: ${dir}`);
    console.log(`    可在 Antigravity「设置 → 外观 → 预设」中选择 "Claude Clay" 或 "Claude Classic"。`);
    return;
  }

  if (cmd === 'uninstall-plugin') {
    const removed = uninstallNativeThemePlugin();
    console.log(removed ? '[✓] 已移除原生主题插件目录。' : '[i] 原生主题插件目录不存在。');
    return;
  }

  if (cmd === 'set') {
    const key = args[1];
    const rawVal = args[2];
    const val = parseBoolOrString(rawVal);
    if (!key || !validateConfigKeyValue(key, val)) {
      console.error(`[!] 无效的配置项或取值: ${key} = ${rawVal}`);
      process.exitCode = 1;
      return;
    }
    const next = saveConfig({ [key]: val });
    console.log(`[✓] 配置已保存 (${getConfigPath()}): ${key} = ${JSON.stringify(next[key])}`);
    const pid = readDaemonPid();
    if (!pid) {
      await applyOnce({ rootDir: REPO_ROOT });
    }
    return;
  }

  if (cmd === 'autostart') {
    const sub = (args[1] || 'on').toLowerCase();
    if (sub === 'off' || sub === 'disable' || sub === 'false') {
      const res = uninstallAutostart();
      console.log(res.removed ? '[✓] 已移除开机静默自启动守护。' : '[i] 当前未注册开机自启动。');
      return;
    }
    if (sub === 'status') {
      const st = getAutostartStatus();
      console.log(`自启动状态: ${st.enabled ? `已启用 (${st.mechanism}: ${st.detail})` : '未启用'}`);
      return;
    }
    installNativeThemePlugin();
    const res = installAutostart({ cliPath: __filename });
    if (!readDaemonPid()) {
      spawnDaemonOutsideJob({ cliPath: __filename });
    }
    console.log(`[✓] 已开启开机静默常驻守护 (${res.mechanism}: ${res.target}) — 重启 Antigravity 将 0 卡顿无缝启动 Claude UI。`);
    return;
  }

  if (cmd === 'stop') {
    const pid = readDaemonPid();
    if (pid) {
      try { process.kill(pid, 'SIGTERM'); } catch {}
      console.log(`[✓] 已停止后台守护进程 (PID ${pid})`);
    } else {
      console.log('[i] 当前没有运行中的后台守护进程。');
    }
    return;
  }

  if (cmd === 'revert') {
    uninstallAutostart();
    const pid = readDaemonPid();
    if (pid) {
      try { process.kill(pid, 'SIGTERM'); } catch {}
    }
    const res = await revertOnce();
    if (res.ok) {
      console.log(`[✓] 已关闭自启动并无痕还原 ${res.reverted} 个 Antigravity 窗口 (端口 ${res.port})。`);
    } else {
      console.log('[i] 未检测到活动 Antigravity CDP 窗口，自启动与后台守护已清理。');
    }
    return;
  }

  if (cmd === 'apply') {
    build(REPO_ROOT);
    const res = await applyOnce({ rootDir: REPO_ROOT });
    if (!res.ok) {
      console.error('[!] 未发现活动的 Antigravity 调试端口，请确认 Antigravity 正在运行。');
      process.exitCode = 1;
      return;
    }
    console.log(
      `[✓] Pure Claude UI 已即时注入 ${res.injected} 个窗口 (端口 ${res.port}, 来源 ${res.source}, 风格=${res.style}, 语言=${res.locale})`,
    );
    return;
  }

  if (cmd === 'watch') {
    build(REPO_ROOT);
    if (args.includes('--bg')) {
      const existing = readDaemonPid();
      if (existing) {
        console.log(`[✓] 后台守护已在运行 (PID ${existing})`);
        return;
      }
      const res = spawnDaemonOutsideJob({ cliPath: __filename });
      console.log(`[✓] Pure Claude UI 后台独立静默守护已启动 (${res.method})`);
      return;
    }
    await startWatchDaemon({ rootDir: REPO_ROOT });
    return;
  }

  if (cmd === 'status') {
    const cfg = loadConfig();
    const pid = readDaemonPid();
    const endpoint = await discoverActiveCdpEndpoint();
    const wenkai = findWenKaiFaces();
    const anthropicDir = findLocalClaudeFontsDir();
    const inlineFonts = loadLocalClaudeFontsBundle();
    const auto = getAutostartStatus();
    console.log('=== agy-claude-ui 状态 ===');
    console.log(`配置文件  : ${getConfigPath()}`);
    console.log(`守护进程  : ${pid ? `运行中 (PID ${pid})` : '未运行'}`);
    console.log(`无缝自启  : ${auto.enabled ? `已开启 (${auto.mechanism}: ${auto.detail})` : '未开启 (运行 autostart on 可开启无缝重启)'}`);
    console.log(`CDP 通道  : ${endpoint ? `已连接端口 ${endpoint.port} (${endpoint.pages.length} 个窗口, 来源: ${endpoint.source})` : '未检测到运行中的窗口'}`);
    console.log(`内联衬线  : ${anthropicDir ? `Anthropic 官方字体 (${anthropicDir})` : inlineFonts.count > 0 ? `Source Serif 4 已内联直载 (${inlineFonts.count} 个字重) + 思源可变字体` : '系统衬线/无衬线优雅回退'}`);
    console.log(`霞鹜文楷  : ${wenkai.length ? `已就绪 (${wenkai.length} 个字重，支持 CDP 网页字体直供)` : '未安装 (可运行 npm run fonts 一键下载)'}`);
    console.log(`当前偏好  : 风格=${cfg.style} | 正文字体=${cfg.cjkFont} | 语言=${cfg.locale} | 首页=${cfg.homeMode} | 顶栏指标=${cfg.topbarMetrics} | 计划双语=${cfg.stepBilingual} | 侧栏额度=${cfg.sidebarQuota} | 像素螃蟹=${cfg.clawdMascot}`);
    return;
  }

  printHelp();
}

main().catch((err) => {
  console.error(`[错误] ${err.message}`);
  process.exitCode = 1;
});
