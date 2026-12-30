// settings-panel.js — Native Settings -> Appearance "Pure Claude UI" Live Control Card

function createSettingsPanel(registry) {
  const SECTION_ID = 'ag-claude-settings-section';

  function sendConfigPatch(patch) {
    const cur = window.__agClaudeUiConfig || {};
    const next = Object.assign({}, cur, patch);
    window.__agClaudeUiConfig = next;

    const root = document.documentElement;
    if (root) {
      if (next.style) root.setAttribute('data-ag-style', next.style);
      if (next.latinFont) root.setAttribute('data-ag-latin', next.latinFont);
      if (next.cjkFont) root.setAttribute('data-ag-cjk', next.cjkFont);
      if (next.loaderStyle) root.setAttribute('data-ag-loader', next.loaderStyle);
      if (next.homeMode) root.setAttribute('data-ag-home-mode', next.homeMode);
      root.setAttribute('data-ag-sidebar-quota', next.sidebarQuota === true ? '1' : '0');
      root.setAttribute('data-ag-topbar-metrics', next.topbarMetrics === false ? '0' : '1');
      root.setAttribute('data-ag-step-bilingual', next.stepBilingual === false ? '0' : '1');
      root.setAttribute('data-ag-clawd', next.clawdMascot === true ? '1' : '0');
    }

    if (window.__agClaudeSkin && typeof window.__agClaudeSkin.sync === 'function') {
      window.__agClaudeSkin.sync();
    }

    const bindingName = window.__agClaudeUiBinding || '__agClaudeUiSetConfig';
    const send = window[bindingName];
    if (typeof send === 'function') {
      try { send(JSON.stringify(patch)); } catch {}
    }
  }

  function findAppearanceContainer() {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog || !isElementVisible(dialog)) return null;

    const headings = dialog.querySelectorAll('h2, h3');
    for (let i = 0; i < headings.length; i++) {
      const txt = (headings[i].textContent || '').trim();
      if (/^(?:Appearance|外观|Theme|主题|Color mode|颜色模式|Preset|预设)$/i.test(txt)) {
        const cardSection = headings[i].closest('div.space-y-2');
        if (cardSection && cardSection.parentElement) {
          return cardSection.parentElement;
        }
      }
    }
    return null;
  }

  function buildRow(title, desc, controlEl) {
    const row = document.createElement('div');
    row.className = 'py-2.5 px-3 w-full bg-transparent flex justify-between gap-4 items-center';
    const left = document.createElement('div');
    left.className = 'flex-1 flex flex-col gap-0.5';
    const t = document.createElement('span');
    t.className = 'text-sm text-foreground';
    t.textContent = title;
    const d = document.createElement('span');
    d.className = 'text-xs text-muted-foreground';
    d.textContent = desc;
    left.appendChild(t);
    left.appendChild(d);
    const right = document.createElement('div');
    right.className = 'shrink-0';
    right.appendChild(controlEl);
    row.appendChild(left);
    row.appendChild(right);
    return row;
  }

  function buildSegmented(key, options, currentVal) {
    const seg = document.createElement('div');
    seg.className = 'ag-cs-seg';
    for (let i = 0; i < options.length; i++) {
      const val = options[i][0];
      const label = options[i][1];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ag-cs-btn';
      b.textContent = label;
      b.setAttribute('aria-pressed', val === currentVal ? 'true' : 'false');
      b.addEventListener('click', function () {
        for (let c = 0; c < seg.children.length; c++) {
          seg.children[c].setAttribute('aria-pressed', seg.children[c] === b ? 'true' : 'false');
        }
        const patch = {};
        patch[key] = val;
        sendConfigPatch(patch);
      });
      seg.appendChild(b);
    }
    return seg;
  }

  function buildSwitch(key, initialOn) {
    let on = Boolean(initialOn);
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'ag-cs-switch';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
    sw.innerHTML = '<span></span>';
    sw.addEventListener('click', function () {
      on = !on;
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
      const patch = {};
      patch[key] = on;
      sendConfigPatch(patch);
    });
    return sw;
  }

  function buildSection() {
    const cfg = getUiConfig();
    const isZh = detectLocale() === 'zh';

    const sec = markPluginEl(document.createElement('div'));
    sec.id = SECTION_ID;
    sec.className = 'space-y-2';

    const head = document.createElement('div');
    head.className = 'flex items-center gap-1.5';
    head.innerHTML =
      '<h3 class="m-0 text-sm font-medium text-foreground">' +
      (isZh ? 'Pure Claude UI · 纯净界面定制' : 'Pure Claude UI') +
      '</h3>';
    sec.appendChild(head);

    const card = document.createElement('div');
    card.className = 'bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border';

    card.appendChild(
      buildRow(
        isZh ? '配色风格' : 'Color Aesthetic',
        isZh ? '陶土暖卷 (Claude Code 经典纸感) 或 经典素白 (Claude Desktop 中性灰阶)' : 'Warm ivory/charcoal Clay or neutral Claude Desktop Classic',
        buildSegmented('style', isZh ? [['clay', '陶土暖卷'], ['classic', '经典素白']] : [['clay', 'Clay'], ['classic', 'Classic']], cfg.style || 'clay'),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '西文排版' : 'Latin Typography',
        isZh ? '回复正文采用 Anthropic 衬线体，界面控件保持清爽无衬线' : 'Editorial serif replies with crisp sans UI chrome',
        buildSegmented('latinFont', isZh ? [['claude', 'Claude 衬线'], ['system', '系统无衬线']] : [['claude', 'Claude'], ['system', 'System']], cfg.latinFont || 'claude'),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '正文字体风格' : 'Reply Font Style',
        isZh ? '官方编辑衬线（Source Serif 4 + 思源宋体）、现代无衬线（思源黑体）或 霞鹜文楷' : 'Editorial Serif (Claude default), Clean Sans, or LXGW WenKai',
        buildSegmented(
          'cjkFont',
          isZh
            ? [['serif', '官方衬线'], ['sans', '现代无衬线'], ['wenkai', '霞鹜文楷']]
            : [['serif', 'Editorial Serif'], ['sans', 'Clean Sans'], ['wenkai', 'WenKai']],
          cfg.cjkFont === 'system' ? 'sans' : (cfg.cjkFont || 'serif'),
        ),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '思考加载图标' : 'Thinking Loader',
        isZh ? 'Claude 原生 3D 三体六态绕行（随思考/搜索/读写/代码自动切换）、官方星芒 或 静默三点' : 'Native Claude 3D Three-Body 6-State Orbit (auto-adapts to think/search/write/read/code), Claude Starburst, or Quiet Dots',
        buildSegmented(
          'loaderStyle',
          isZh ? [['dots', '原生三体六态'], ['spark', 'Claude 星芒'], ['quiet', '静默三点']] : [['dots', '3D Orbit (Native)'], ['spark', 'Claude Spark'], ['quiet', 'Quiet Dots']],
          cfg.loaderStyle || 'dots',
        ),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '界面语言' : 'UI Language',
        isZh ? '仅汉化界面菜单与按钮，绝不改动对话正文与代码（需守护进程联动切换词典）' : 'Translate UI controls only; chat and code are untouched',
        buildSegmented('locale', [['zh-CN', '简体中文'], ['en', 'English']], cfg.locale || 'zh-CN'),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '新对话首页布局' : 'New Chat Home',
        isZh ? '紧凑胶囊不遮挡问候语（点击弹出 26 周热力图，Esc 收起），或极致留白' : 'Compact usage capsule, pure minimal greeting, or inline card',
        buildSegmented(
          'homeMode',
          isZh
            ? [['capsule', '紧凑胶囊'], ['minimal', '极致留白'], ['expanded', '常驻看板']]
            : [['capsule', 'Capsule'], ['minimal', 'Minimal'], ['expanded', 'Expanded']],
          cfg.homeMode || 'capsule',
        ),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '顶栏实时速率与每日热力图' : 'Topbar Live Telemetry & Heatmap',
        isZh ? '在顶栏安静显示实时 tok/s、上下文进度条，以及全部日期 Token 总计与 26 周每日热力图' : 'Quiet Claude topbar strip with live tok/s, context bar, all-time total & 26-week daily heatmap',
        buildSwitch('topbarMetrics', cfg.topbarMetrics !== false),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '计划卡片中英双语' : 'Bilingual Step Plan',
        isZh ? '在英文步骤后追加同款 Claude 字体中文释义（本地持久缓存、零延迟复现）' : 'Append subtle Chinese subtitles after English step titles with local persistent cache',
        buildSwitch('stepBilingual', cfg.stepBilingual !== false),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '侧边栏 5h / 7d 实时额度条' : 'Sidebar 5h / 7d Live Quota Bars',
        isZh ? '接入实时配额池，在左下角安静显示 Gemini 与 Claude 精确剩余配额与重置倒计时' : 'Quiet bottom-left progress bars for authoritative 5h & 7d Gemini / Claude quota pools',
        buildSwitch('sidebarQuota', cfg.sidebarQuota === true),
      ),
    );

    card.appendChild(
      buildRow(
        isZh ? '输入框像素小螃蟹 (Clawd)' : 'Clawd Pixel Mascot',
        isZh ? '默认关闭以保持最纯净的 Claude 极简审美；开启后停靠在输入框右上角互动' : 'Off by default for pure minimalism; perches on composer when on',
        buildSwitch('clawdMascot', cfg.clawdMascot === true),
      ),
    );

    sec.appendChild(card);
    return sec;
  }

  function sync() {
    if (!isSkinActive()) {
      const el = document.getElementById(SECTION_ID);
      if (el) el.remove();
      return;
    }
    const container = findAppearanceContainer();
    if (!container) return;
    if (container.querySelector('#' + SECTION_ID)) return;
    container.appendChild(buildSection());
  }

  registry.onCleanup(function () {
    const el = document.getElementById(SECTION_ID);
    if (el) el.remove();
  });

  sync();

  return { sync: sync };
}
