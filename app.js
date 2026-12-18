let DATA;
let recipeById, appById, runByKey, runsByRecipeApp;
const state = {
  tab: 'overview',
  recipe: 'haki',
  appMode: 'compare',
  stage: {
    'neon-dungeon': 'initial',
    'neon-circuit': 'initial',
    'daily-blocker': 'initial',
  },
  aeonDailyVariant: 'baseline',
  focusShot: null,
  overviewMetric: 'decode50',
  all: { recipe: 'all', app: 'all', source: 'all', query: '', page: 0, pageSize: 12 },
  lightbox: { items: [], index: 0, zoom: false, origin: 'run' },
};
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function fmtTime(sec) {
  if (sec == null) return '—';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return h + 'h ' + String(m).padStart(2, '0') + 'm';
  if (m) return m + 'm ' + String(s).padStart(2, '0') + 's';
  return s + 's';
}
function fmtNum(v, nd = 1) {
  if (v == null || Number.isNaN(Number(v))) return 'N/A';
  return Number(v).toFixed(nd);
}
function fmtInt(v) {
  if (v == null) return '—';
  return Number(v).toLocaleString('en-US');
}
function fmtMs(ms) {
  if (ms == null) return '—';
  return fmtTime(ms / 1000);
}
function deltaClass(v) { return ''; }
function variantFor(recipeId, appId) {
  if (appId === 'daily-blocker' && recipeId === 'aeon' && state.aeonDailyVariant === 'repair') return 'repair-1';
  return 'baseline';
}
function getRun(recipeId, appId, forceVariant) {
  const v = forceVariant || variantFor(recipeId, appId);
  const list = runsByRecipeApp[recipeId + '|' + appId] || [];
  return list.find(x => x.variant === v) || list[0];
}
function stageLabel(appId, stageId) {
  const a = appById[appId];
  const st = a && a.stages.find(s => s.id === stageId);
  return st ? st.label : stageId;
}
function shotForStage(run, stageId) {
  if (!run) return null;
  return run.screenshots.find(s => s.source === 'browser' && s.stage === stageId) || null;
}
function runScreens(run) {
  return run ? run.screenshots : [];
}
function runLabel(run) {
  return run.variant === 'repair-1' ? 'Repair attempt' : 'Original build';
}
function statusChip(run) {
  if (!run) return '';
  if (run.variant === 'repair-1') return run.browser.ok ? '<span class="badge b-fix">FIXED</span>' : '<span class="badge b-fail">FAIL</span>';
  if (run.browser.ok) return '<span class="badge b-pass">PASS</span>';
  return '<span class="badge b-fail">FAIL</span>';
}
function recipeStatusDots(recipeId) {
  let html = '';
  for (const app of DATA.apps) {
    const run = getRun(recipeId, app.id, 'baseline');
    const cls = run && run.browser.ok ? 'ok' : 'fail';
    const title = app.name + ': ' + (run && run.browser.ok ? 'browser pass' : 'browser fail');
    html += `<span class="sdot ${cls}" title="${esc(title)}"></span>`;
  }
  if (recipeId === 'aeon') {
    const fix = runByKey['aeon/daily-blocker-fix-1'];
    if (fix && fix.browser.ok) html += '<span class="badge b-fix" style="margin-left:2px">repair ✓</span>';
  }
  return html;
}
function renderTopbar() {
  const tabs = [
    ['overview', 'Overview', ''],
    ['neon-dungeon', 'Neon Dungeon', ''],
    ['neon-circuit', 'Neon Circuit', ''],
    ['daily-blocker', 'Daily Time-Blocker', ''],
    ['all', 'All Screenshots', String(DATA.runs.reduce((n, r) => n + r.screenshots.length, 0))],
  ];
  document.getElementById('tabs').innerHTML = tabs.map(([id, label, count]) =>
    `<button class="tab ${state.tab === id ? 'active' : ''}" data-action="tab" data-tab="${id}">${esc(label)}${count ? `<span class="count">${count}</span>` : ''}</button>`
  ).join('');
  const totalScreens = DATA.runs.reduce((n, r) => n + r.screenshots.length, 0);
  document.getElementById('topmeta').innerHTML = `
    <span class="pill">${DATA.recipes.length} recipes · ${totalScreens} screenshots</span>
    <span class="pill">Pi agent, high reasoning effort</span>`;
}
function renderSidebar() {
  const el = document.getElementById('recipe-list');
  const rc = document.getElementById('recipe-count'); if (rc) rc.textContent = DATA.recipes.length;
  el.innerHTML = DATA.recipes.map(rd => {
    const d50 = rd.bench.decode['50000'];
    const p50 = rd.bench.prefill['50000'];
    const c8 = rd.bench.conc['8'];
    return `<button class="r-card ${state.recipe === rd.id ? 'active' : ''}" data-action="select-recipe" data-recipe="${rd.id}">
      <div class="r-top"><span class="dot" style="background:${rd.color}"></span><span class="r-name">${esc(rd.name)}</span></div>
      <div class="r-model">${esc(rd.model)} · ctx ${esc(rd.contextLabel)}</div>
      <div class="r-stats">
        <div class="r-stat"><small>Decode 50K</small><b>${fmtNum(d50, 1)} t/s</b></div>
        <div class="r-stat"><small>Prefill 50K</small><b>${fmtNum(p50, 0)} t/s</b></div>
        <div class="r-stat"><small>8 clients</small><b>${fmtNum(c8, 0)} t/s</b></div>
      </div>
      <div class="r-status">${recipeStatusDots(rd.id)}<span>app total ${esc(rd.appWallTotalLabel)}</span></div>
    </button>`;
  }).join('');
}
function metricValue(rd, metric) {
  if (metric === 'decode50') return rd.bench.decode['50000'];
  if (metric === 'prefill50') return rd.bench.prefill['50000'];
  if (metric === 'conc8') return rd.bench.conc['8'];
  if (metric === 'appTotal') return rd.appWallTotal;
  if (metric === 'appTok') return rd.effectiveAppTokS;
  return null;
}
function metricLabel(metric) {
  return {
    decode50: 'Decode tok/s @ 50K',
    prefill50: 'Prefill tok/s @ 50K',
    conc8: 'Aggregate tok/s @ 8 concurrent',
    appTotal: 'Total time to build all 3 apps',
    appTok: 'Mean output tok/s while building apps',
  }[metric];
}
function metricFormat(metric, v) {
  if (v == null) return 'N/A';
  if (metric === 'appTotal') return fmtTime(v);
  if (metric === 'appTok') return fmtNum(v, 1) + ' t/s';
  return fmtNum(v, metric === 'prefill50' ? 0 : 1) + ' t/s';
}
function renderOverview() {
  const metrics = ['decode50', 'prefill50', 'conc8', 'appTotal', 'appTok'];
  const vals = DATA.recipes.map(rd => ({rd, v: metricValue(rd, state.overviewMetric)}));
  const nums = vals.map(x => x.v).filter(v => v != null);
  const max = Math.max(...nums, 1);
  const bars = vals.map(({rd, v}) => {
    const pct = v == null ? 0 : Math.max(2, Math.round(v / max * 100));
    return `<div class="bar-row" data-action="select-recipe" data-recipe="${rd.id}" title="${esc(rd.name)} — ${esc(metricLabel(state.overviewMetric))}: ${esc(metricFormat(state.overviewMetric, v))}">
      <div class="bar-label">${esc(rd.name)}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${rd.color}"></div></div>
      <div class="bar-val">${esc(metricFormat(state.overviewMetric, v))}</div>
    </div>`;
  }).join('');
  const benchRows = DATA.recipes.map(rd => {
    const d = rd.bench.decode, p = rd.bench.prefill, c = rd.bench.conc;
    const c6 = rd.bench.core6;
    return `<tr class="clickrow" data-action="select-recipe" data-recipe="${rd.id}">
      <td class="rec"><span class="dot" style="display:inline-block;background:${rd.color};margin-right:5px"></span>${esc(rd.name)}<span class="sub">${esc(rd.contextLabel)} ctx</span></td>
      <td>${fmtNum(d['4096'], 1)}</td><td>${fmtNum(d['50000'], 1)}</td><td>${fmtNum(d['100000'], 1)}</td>
      <td>${fmtNum(p['4096'], 0)}</td><td>${fmtNum(p['50000'], 0)}</td><td>${fmtNum(p['100000'], 0)}</td>
      <td>${fmtNum(c['1'], 1)}</td><td>${fmtNum(c['8'], 1)}</td>
      <td>${c6.tasksPassed}/${c6.tasksTotal}<span class="sub">${c6.assertionsPassed}/${c6.assertionsTotal} assert</span></td>
    </tr>`;
  }).join('');
  const appRows = DATA.recipes.map(rd => {
    const cells = DATA.apps.map(app => {
      const run = getRun(rd.id, app.id, 'baseline');
      const isFail = run && !run.browser.ok;
      return `<td><button class="acell ${isFail ? 'failcell' : ''}" data-action="open-app-focus" data-app="${app.id}" data-recipe="${rd.id}">
        <div class="atop"><b>${esc(run.wallLabel)}</b>${statusChip(run)}</div>
        <div class="sm">${run.tests} tests · ${esc(run.formattedType || '')}</div>
      </button></td>`;
    }).join('');
    const fix = rd.id === 'aeon' ? '<span class="badge b-fix">repair passed</span>' : '';
    return `<tr>
      <td class="rec"><span class="dot" style="display:inline-block;background:${rd.color};margin-right:5px"></span>${esc(rd.name)}<span class="sub">${rd.browserPassCount}/3 pass in Chromium</span></td>
      ${cells}
      <td><b class="num">${esc(rd.appWallTotalLabel)}</b><span class="sub">${fix || '3 apps'}</span></td>
    </tr>`;
  }).join('');
  document.getElementById('main').innerHTML = `<div class="view">
    <div class="overview-grid">
      <div class="ov-col">
        <div class="panel" style="flex:none">
          <div class="panel-head"><h2>Speed comparison</h2><span class="muted" style="font-size:11px">${esc(metricLabel(state.overviewMetric))}</span>
            <div style="margin-left:auto" class="seg">${metrics.map(m => `<button class="${state.overviewMetric === m ? 'active' : ''}" data-action="overview-metric" data-metric="${m}">${esc({decode50:'Decode 50K',prefill50:'Prefill 50K',conc8:'Conc 8',appTotal:'App total',appTok:'App tok/s'}[m])}</button>`).join('')}</div>
          </div>
          <div class="chart-rows">${bars}</div>
        </div>
        <div class="panel" style="flex:1;display:flex;flex-direction:column;min-height:0">
          <div class="panel-head"><h2>Benchmark results</h2></div>
          <div class="table-wrap" style="flex:1">
            <table>
              <thead><tr><th>Recipe</th><th>Decode 4K</th><th>50K</th><th>100K</th><th>Pre 4K</th><th>50K</th><th>100K</th><th>Conc 1</th><th>Conc 8</th><th>Core 6</th></tr></thead>
              <tbody>${benchRows}</tbody>
            </table>
          </div>
          <div class="legend" style="padding:8px 12px;border-top:1px solid var(--line2)">
            <b>Decode and concurrency:</b> thinking off. <b>Prefill:</b> prompt tokens ÷ prefill time. <b>Core 6:</b> tasks passed / hidden assertions passed in the local-coding-eval suite. AEON-7's 100K result is N/A because it's configured for 65,536 tokens of context.
          </div>
        </div>
      </div>
      <div class="ov-col">
        <div class="panel" style="flex:1;display:flex;flex-direction:column;min-height:0">
          <div class="panel-head"><h2>App results by recipe</h2><span class="muted" style="font-size:10.5px">click a cell to focus that run</span></div>
          <div class="table-wrap" style="flex:1">
            <table class="appmatrix">
              <thead><tr><th>Recipe</th>${DATA.apps.map(a => `<th>${esc(a.name)}</th>`).join('')}<th>Total</th></tr></thead>
              <tbody>${appRows}</tbody>
            </table>
          </div>
          <div class="legend" style="padding:8px 12px;border-top:1px solid var(--line2)">
            Each app was built in a fresh Pi session at <b>high</b> reasoning effort, in a clean sandbox with no network, then checked in real Chromium. AEON-7's first Daily Time-Blocker crashed in Chromium. One repair attempt fixed it; use the toggle on the Daily Time-Blocker tab to see it.
          </div>
        </div>
        <div class="panel" style="flex:none">
          <div class="panel-head"><h2>How to read this</h2></div>
          <div class="panel-body legend">
            The speed chart and benchmark table show model throughput: decode, prefill and concurrency. <b>App tok/s</b> is the model's output tokens divided by the time spent in model calls while building the app, so it includes prompt processing and thinking. <b>Time</b> is how long the whole Pi session took, including tool calls and tests.
          </div>
        </div>
      </div>
    </div>
  </div>`;
}
function renderCompareCard(rd, appId) {
  const run = getRun(rd.id, appId);
  const stage = state.stage[appId];
  const shot = shotForStage(run, stage);
  const img = shot ? `<img loading="lazy" decoding="async" src="${shot.src}" alt="${esc(rd.name)} ${esc(stageLabel(appId, stage))}" data-action="open-run-lightbox" data-recipe="${rd.id}" data-app="${appId}" data-run="${run.key}" data-shot="${shot.id}">` : `<div class="placeholder">No screenshot for this stage.<br>${run && run.browser.firstError ? esc(run.browser.firstError) : 'Not captured in this run.'}</div>`;
  const badge = statusChip(run);
  const varTag = run.variant === 'repair-1' ? '<span class="variant-note">repair</span>' : '';
  return `<article class="cmp-card ${state.recipe === rd.id ? 'selected' : ''}" data-action="focus-run" data-recipe="${rd.id}" data-app="${appId}">
    <div class="cmp-head">
      <div style="min-width:0"><div class="nm"><span class="dot" style="display:inline-block;margin-right:5px;background:${rd.color}"></span>${esc(rd.name)} ${varTag}</div><div class="mdl">${esc(rd.model)} · ${esc(rd.contextLabel)} ctx</div></div>
      <div class="right">${badge}</div>
    </div>
    <div class="cmp-img" data-action="open-run-lightbox" data-recipe="${rd.id}" data-app="${appId}" data-run="${run.key}" data-shot="${shot ? shot.id : ''}">${img}</div>
    <div class="cmp-cap"><b>${esc(stageLabel(appId, stage))}</b>${shot ? `<span>· ${esc(shot.file)}</span>` : ''}</div>
    <div class="cmp-metrics">
      <div class="metric"><small>Time</small><b>${esc(run.wallLabel)}</b></div>
      <div class="metric"><small>App tok/s</small><b>${run.effectiveTokS == null ? '—' : fmtNum(run.effectiveTokS, 1)}</b></div>
      <div class="metric"><small>Tests</small><b>${run.tests == null ? '—' : run.tests}</b></div>
      <div class="metric"><small>Output tok</small><b>${fmtInt(run.outputTokens)}</b></div>
    </div>
  </article>`;
}
function renderFocus(appId) {
  const rd = recipeById[state.recipe];
  const run = getRun(rd.id, appId);
  const stages = appById[appId].stages;
  let shot = null;
  if (state.focusShot) {
    shot = run.screenshots.find(s => s.id === state.focusShot) || null;
  }
  if (!shot) shot = shotForStage(run, state.stage[appId]);
  if (!shot && run.screenshots.length) shot = run.screenshots[0];
  if (state.focusShot && shot && state.focusShot !== shot.id) state.focusShot = shot.id;
  const screens = run.screenshots;
  const idx = shot ? screens.findIndex(s => s.id === shot.id) : -1;
  const imgHtml = shot
    ? `<img loading="lazy" decoding="async" src="${shot.src}" alt="${esc(shot.caption)}" data-action="open-run-lightbox" data-recipe="${rd.id}" data-app="${appId}" data-run="${run.key}" data-shot="${shot.id}" title="Click to open large lightbox">`
    : `<div class="placeholder">Screenshot not captured for this stage.<br>${run.browser.firstError ? esc(run.browser.firstError) : 'This step was not reached in the run.'}</div>`;
  const film = screens.map(s => `<button class="thumb ${shot && s.id === shot.id ? 'active' : ''}" data-action="focus-shot" data-shot="${s.id}" title="${esc(s.caption)}">
      <img loading="lazy" decoding="async" src="${s.src}" alt="${esc(s.caption)}">
      <span class="${s.source === 'agent' ? 'agent-tag' : ''}">${s.source === 'agent' ? 'agent · ' : ''}${esc(s.label)}</span>
    </button>`).join('');
  const b = run.browser;
  const v = run.verify || {};
  const tc = run.typecheckDefined ? (v.typecheck === 0 ? 'pass' : 'FAIL') : (run.buildCmd.includes('tsc') ? 'in build (tsc)' : 'not defined');
  const bNote = b.ok
    ? `<div class="alert good"><b>Chromium check passed</b> · ${b.screenshots} screenshots · ${b.pageErrors} page errors · ${b.consoleErrors} console errors</div>`
    : `<div class="alert"><b>Chromium check failed</b> · ${b.pageErrors} page errors · ${b.consoleErrors} console errors<br>${esc(b.firstError || 'See browser-result.json')}</div>`;
  const r = rd;
  const bench = r.bench;
  const c6 = bench.core6;
  const stageButtons = stages.map(st => `<button class="chip ${shot && shot.source === 'browser' && shot.stage === st.id ? 'active' : ''}" data-action="stage" data-stage="${st.id}">${esc(st.label)}</button>`).join('');
  const right = `
    <div class="rp">
      <h3>${run.variant === 'repair-1' ? 'Repair attempt' : 'Build details'} · ${esc(appById[run.app].name)}</h3>
      <div class="rp-body">
        <div class="kv-grid">
          <div class="kv"><small>Time</small><b>${esc(run.wallLabel)}</b></div>
          <div class="kv"><small>App tok/s (model-call time)</small><b>${run.effectiveTokS == null ? '—' : fmtNum(run.effectiveTokS, 1)} t/s</b></div>
          <div class="kv"><small>Output tokens</small><b>${fmtInt(run.outputTokens)}</b></div>
          <div class="kv"><small>Reasoning tokens</small><b>${run.reasoningReported ? fmtInt(run.reasoningTokens) : (rd.id === 'blackwellboy' ? '— <span class="dim">(not reported)</span>' : fmtInt(run.reasoningTokens))}</b></div>
          <div class="kv"><small>Model calls</small><b>${fmtInt(run.requests)} req · ${fmtMs(run.modelCallMs)}</b></div>
          <div class="kv"><small>Tool calls / turns</small><b>${fmtInt(run.toolCalls)} · ${fmtInt(run.turns)}</b></div>
          <div class="kv"><small>Input / cache tokens</small><b>${fmtInt(run.inputTokens)} / ${fmtInt(run.cacheReadTokens)}</b></div>
          <div class="kv"><small>Browser result</small><b>${b.ok ? 'PASS' : 'FAIL'} · ${b.screenshots} shots</b></div>
          <div class="kv"><small>Agent tests</small><b>${run.tests == null ? '—' : run.tests} tests (${run.testFiles} files)</b></div>
          <div class="kv"><small>Clean build</small><b>ci ${v.ci === 0 ? '✓' : '✗'} · test ${v.test === 0 ? '✓' : '✗'} · build ${v.build === 0 ? '✓' : '✗'}</b></div>
          <div class="kv"><small>Typecheck</small><b>${esc(tc)}</b></div>
          <div class="kv"><small>Source</small><b>${fmtInt(run.source.loc)} lines · ${run.source.files} files</b></div>
        </div>
        ${bNote}
      </div>
    </div>
    <div class="rp">
      <h3>Model benchmark · ${esc(rd.name)}</h3>
      <div class="rp-body">
        <table class="small-table">
          <thead><tr><th>Context rung</th><th>4K</th><th>50K</th><th>100K</th></tr></thead>
          <tbody>
            <tr><td>Decode tok/s</td><td>${fmtNum(bench.decode['4096'], 1)}</td><td>${fmtNum(bench.decode['50000'], 1)}</td><td>${fmtNum(bench.decode['100000'], 1)}</td></tr>
            <tr><td>Prefill tok/s</td><td>${fmtNum(bench.prefill['4096'], 0)}</td><td>${fmtNum(bench.prefill['50000'], 0)}</td><td>${fmtNum(bench.prefill['100000'], 0)}</td></tr>
            <tr><td>Prefill time</td><td>${bench.prefillTime['4096'] == null ? 'N/A' : fmtNum(bench.prefillTime['4096'], 2) + 's'}</td><td>${bench.prefillTime['50000'] == null ? 'N/A' : fmtNum(bench.prefillTime['50000'], 2) + 's'}</td><td>${bench.prefillTime['100000'] == null ? 'N/A' : fmtNum(bench.prefillTime['100000'], 2) + 's'}</td></tr>
            <tr><td>Actual prompt tokens</td><td>${fmtInt(bench.promptTokens['4096'])}</td><td>${fmtInt(bench.promptTokens['50000'])}</td><td>${fmtInt(bench.promptTokens['100000'])}</td></tr>
          </tbody>
        </table>
        <div class="note"><b>Concurrency aggregate tok/s:</b> 1× ${fmtNum(bench.conc['1'], 1)} · 2× ${fmtNum(bench.conc['2'], 1)} · 4× ${fmtNum(bench.conc['4'], 1)} · 8× ${fmtNum(bench.conc['8'], 1)}<br>
        <b>Core 6:</b> ${c6.tasksPassed}/${c6.tasksTotal} tasks · ${c6.assertionsPassed}/${c6.assertionsTotal} assertions · ${esc(fmtTime(c6.wall_s))}<br>
        <b>Capability checks (vision, tools, JSON):</b> ${bench.b1Pass}/${bench.b1Total} passed${bench.b1Fails.length ? ' · failed: ' + esc(bench.b1Fails.join(', ')) : ''}</div>
      </div>
    </div>
    <div class="rp">
      <h3>Recipe configuration</h3>
      <div class="rp-body cfg">
        <b>${esc(rd.name)}</b> · <code>${esc(rd.model)}</code> · context <code>${esc(rd.contextLabel)}</code><br>
        <span class="dim">Commit:</span> <code>${esc(rd.head)}</code><br>
        <span class="dim">Config:</span> ${esc(rd.configSource)}<br>
        ${rd.departure ? `<span class="dim">Setup notes:</span> ${esc(rd.departure)}` : ''}
      </div>
    </div>`;
  return `<div class="focus-grid">
    <div class="panel focus-left">
      <div class="focus-img-wrap">
        ${shot ? `<button class="nav-btn prev" data-action="cycle-focus" data-dir="-1" title="Previous screenshot">‹</button>` : ''}
        ${imgHtml}
        ${shot ? `<button class="nav-btn next" data-action="cycle-focus" data-dir="1" title="Next screenshot">›</button>` : ''}
      </div>
      <div class="focus-caption"><b>${esc(runLabel(run))}</b> · ${esc(shot ? shot.caption : stageLabel(appId, state.stage[appId]))} <span style="margin-left:auto">${idx >= 0 ? (idx + 1) + ' / ' + screens.length : screens.length + ' shots'}</span></div>
      <div class="filmstrip">${film || '<span class="placeholder">No screenshots in this run.</span>'}</div>
    </div>
    <div class="focus-right">${right}</div>
  </div>`;
}
function renderAppView(appId) {
  const app = appById[appId];
  const rd = recipeById[state.recipe];
  const variantToggle = appId === 'daily-blocker' ? `<div class="seg" title="AEON-7 daily blocker variant">
      <button class="${state.aeonDailyVariant === 'baseline' ? 'active' : ''}" data-action="aeon-variant" data-variant="baseline">AEON original (failed)</button>
      <button class="${state.aeonDailyVariant === 'repair' ? 'active' : ''}" data-action="aeon-variant" data-variant="repair">AEON repair (fixed)</button>
    </div>` : '';
  const stageButtons = app.stages.map(st => `<button class="chip ${state.stage[appId] === st.id && state.appMode === 'compare' ? 'active' : ''}" data-action="stage" data-stage="${st.id}">${esc(st.label)}</button>`).join('');
  const modeButtons = `<div class="seg">
      <button class="${state.appMode === 'compare' ? 'active' : ''}" data-action="app-mode" data-mode="compare">Compare all ${DATA.recipes.length}</button>
      <button class="${state.appMode === 'focus' ? 'active' : ''}" data-action="app-mode" data-mode="focus">Focus one</button>
    </div>`;
  const body = state.appMode === 'compare'
    ? `<div class="compare-grid">${DATA.recipes.map(rd => renderCompareCard(rd, appId)).join('')}</div>`
    : renderFocus(appId);
  document.getElementById('main').innerHTML = `<div class="app-view">
    <div class="toolbar">
      <div class="stage-row">${stageButtons}</div>
      <div class="spacer"></div>${variantToggle}${modeButtons}
    </div>
    ${body}
  </div>`;
}
function allShotList() {
  const out = [];
  const appOrder = {'neon-dungeon': 0, 'neon-circuit': 1, 'daily-blocker': 2};
  const recOrder = Object.fromEntries(DATA.recipes.map((r, i) => [r.id, i]));
  for (const run of DATA.runs) {
    for (const s of run.screenshots) {
      out.push({...s, run});
    }
  }
  out.sort((a, b) => {
    const ao = appOrder[a.run.app] - appOrder[b.run.app];
    if (ao) return ao;
    const ro = recOrder[a.run.recipe] - recOrder[b.run.recipe];
    if (ro) return ro;
    if (a.run.variant !== b.run.variant) return a.run.variant === 'baseline' ? -1 : 1;
    if (a.source !== b.source) return a.source === 'browser' ? -1 : 1;
    return a.file.localeCompare(b.file, undefined, {numeric: true});
  });
  const q = state.all.query.trim().toLowerCase();
  return out.filter(x => {
    if (state.all.recipe !== 'all' && x.run.recipe !== state.all.recipe) return false;
    if (state.all.app !== 'all' && x.run.app !== state.all.app) return false;
    if (state.all.source !== 'all' && x.source !== state.all.source) return false;
    if (q) {
      const hay = [x.run.recipe, x.run.app, x.run.folder, x.run.key, x.run.label, x.label, x.file, x.stageLabel, x.run.variant, x.run.variant === 'repair-1' ? 'fixed repair fix' : ''].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
function allResultsHtml(items) {
  const pageSize = state.all.pageSize;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  state.all.page = Math.min(Math.max(0, state.all.page), pages - 1);
  const page = state.all.page;
  const slice = items.slice(page * pageSize, page * pageSize + pageSize);
  const cards = slice.map((s, i) => {
    const r = s.run;
    const rd = recipeById[r.recipe];
    const badge = r.variant === 'repair-1' ? '<span class="badge b-fix">repair</span>' : (r.browser.ok ? '<span class="badge b-pass">pass</span>' : '<span class="badge b-fail">fail</span>');
    const agent = s.source === 'agent' ? '<span class="badge b-warn">agent</span>' : '';
    return `<article class="shot-card" data-action="open-all-lightbox" data-all-index="${page * pageSize + i}" title="${esc(s.path)}">
      <img loading="lazy" decoding="async" src="${s.src}" alt="${esc(s.caption)}">
      <div class="shot-meta"><b>${esc(rd.name)} · ${esc(appById[r.app].name)}</b> ${badge} ${agent}<div class="sm">${esc(runLabel(r))} · ${esc(s.label)}</div></div>
    </article>`;
  }).join('');
  const pager = `<button data-action="all-page" data-dir="-1" ${page === 0 ? 'disabled' : ''}>‹ Prev</button>
    <span>Page ${page + 1} / ${pages} · ${items.length} images</span>
    <button data-action="all-page" data-dir="1" ${page >= pages - 1 ? 'disabled' : ''}>Next ›</button>`;
  return {grid: cards || '<div class="empty">No screenshots match these filters.</div>', pager};
}
function renderAllScreens() {
  const filters = `
    <div class="all-toolbar">
      
      <button class="chip ${state.all.recipe === 'all' ? 'active' : ''}" data-action="all-recipe" data-val="all">All</button>
      ${DATA.recipes.map(r => `<button class="chip ${state.all.recipe === r.id ? 'active' : ''}" data-action="all-recipe" data-val="${r.id}"><span class="dot" style="display:inline-block;background:${r.color};margin-right:4px"></span>${esc(r.name)}</button>`).join('')}
      
      <select id="all-app">
        <option value="all" ${state.all.app === 'all' ? 'selected' : ''}>All apps</option>
        ${DATA.apps.map(a => `<option value="${a.id}" ${state.all.app === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
      </select>
      <button class="chip ${state.all.source === 'all' ? 'active' : ''}" data-action="all-source" data-val="all">All images</button>
      <button class="chip ${state.all.source === 'browser' ? 'active' : ''}" data-action="all-source" data-val="browser">Browser checks</button>
      <button class="chip agent ${state.all.source === 'agent' ? 'active' : ''}" data-action="all-source" data-val="agent">Agent extras</button>
      <input id="all-search" type="search" placeholder="Search recipe / stage / filename…" value="${esc(state.all.query)}">
      <div class="spacer"></div>
      <span class="muted" id="all-count"></span>
    </div>`;
  document.getElementById('main').innerHTML = `<div class="view">
    ${filters}
    <div class="all-grid" id="all-grid"></div>
    <div class="pager" id="all-pager" style="justify-content:center"></div>
  </div>`;
  updateAllResults();
}
function updateAllResults() {
  const items = allShotList();
  const {grid, pager} = allResultsHtml(items);
  const g = document.getElementById('all-grid');
  const p = document.getElementById('all-pager');
  const c = document.getElementById('all-count');
  if (g) g.innerHTML = grid;
  if (p) p.innerHTML = pager;
  if (c) c.textContent = items.length + ' screenshots';
}
function renderMain() {
  if (state.tab === 'overview') renderOverview();
  else if (state.tab === 'all') renderAllScreens();
  else renderAppView(state.tab);
}
function renderAll() {
  renderTopbar(); renderSidebar(); renderMain();
}
function openLightbox(items, index, origin) {
  if (!items.length) return;
  state.lightbox = {items, index: Math.max(0, Math.min(index, items.length - 1)), zoom: false, origin};
  renderLightbox();
}
function renderLightbox() {
  const el = document.getElementById('lightbox');
  const lb = state.lightbox;
  if (!lb.items.length) { el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); el.innerHTML = ''; return; }
  const item = lb.items[lb.index];
  const run = item.run || item;
  const shot = item.run ? item : item;
  const rd = recipeById[run.recipe];
  const app = appById[run.app];
  el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
  el.innerHTML = `
    <div class="lb-top">
      <div style="min-width:0"><div class="lb-title">${esc(rd ? rd.name : '')} · ${esc(app ? app.name : '')} · ${esc(item.label || item.caption || '')}</div>
        <div class="lb-sub">${esc(runLabel(run))} ${run.wallLabel ? '· ' + esc(run.wallLabel) : ''} ${run.effectiveTokS != null ? '· ' + fmtNum(run.effectiveTokS, 1) + ' app tok/s' : ''}</div></div>
      <div class="lb-actions">
        <button class="lb-btn" data-action="lb-zoom">${lb.zoom ? 'Fit' : '1:1'}</button>
        <button class="lb-btn" data-action="lb-close">Close ✕</button>
      </div>
    </div>
    <div class="lb-stage ${lb.zoom ? 'zoomed' : ''}">
      <button class="lb-nav prev" data-action="lb-nav" data-dir="-1" title="Previous">‹</button>
      <img loading="lazy" decoding="async" src="${item.src}" alt="${esc(item.caption || item.label || '')}">
      <button class="lb-nav next" data-action="lb-nav" data-dir="1" title="Next">›</button>
    </div>
    <div class="lb-bottom"><span>${lb.index + 1} / ${lb.items.length}</span><span class="lb-path">${esc(item.path || '')}</span><span class="dim">← → navigate · Esc close</span></div>`;
}
function closeLightbox() {
  state.lightbox.items = [];
  renderLightbox();
}
function chooseRecipe(id, focusMode) {
  if (!recipeById[id]) return;
  state.recipe = id;
  if (focusMode && ['neon-dungeon', 'neon-circuit', 'daily-blocker'].includes(state.tab)) {
    state.appMode = 'focus';
    state.focusShot = null;
  }
  }
function focusRecipeInApp(id, appId) {
  state.tab = appId;
  state.recipe = id;
  state.appMode = 'focus';
  state.focusShot = null;
  renderAll();
}
function currentFocusShot() {
  const appId = state.tab;
  if (!['neon-dungeon', 'neon-circuit', 'daily-blocker'].includes(appId)) return null;
  const run = getRun(state.recipe, appId);
  if (!run) return null;
  let s = state.focusShot ? run.screenshots.find(x => x.id === state.focusShot) : null;
  if (!s) s = shotForStage(run, state.stage[appId]) || run.screenshots[0] || null;
  return s;
}
function cycleFocus(dir) {
  const appId = state.tab;
  const run = getRun(state.recipe, appId);
  if (!run || !run.screenshots.length) return;
  const cur = currentFocusShot();
  let i = cur ? run.screenshots.findIndex(s => s.id === cur.id) : -1;
  i = (i + dir + run.screenshots.length) % run.screenshots.length;
  state.focusShot = run.screenshots[i].id;
  if (run.screenshots[i].source === 'browser') state.stage[appId] = run.screenshots[i].stage;
  renderMain();
}
function openRunLightbox(recipeId, appId, runKey, shotId) {
  const run = runByKey[runKey] || getRun(recipeId, appId);
  if (!run) return;
  let index = shotId ? run.screenshots.findIndex(s => s.id === shotId) : 0;
  if (index < 0) index = 0;
  openLightbox(run.screenshots.map(s => ({...s, run})), index, 'run');
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'tab') {
    state.tab = el.dataset.tab;
    if (['neon-dungeon', 'neon-circuit', 'daily-blocker'].includes(state.tab)) {
      state.appMode = 'compare';
      state.focusShot = null;
    }
    renderAll();
  } else if (a === 'select-recipe') {
    chooseRecipe(el.dataset.recipe, true);
  } else if (a === 'open-app-focus') {
    focusRecipeInApp(el.dataset.recipe, el.dataset.app);
  } else if (a === 'overview-metric') {
    state.overviewMetric = el.dataset.metric; renderOverview();
  } else if (a === 'app-mode') {
    state.appMode = el.dataset.mode;
    if (state.appMode === 'focus') state.focusShot = null;
    renderMain();
  } else if (a === 'stage') {
    const appId = state.tab;
    state.stage[appId] = el.dataset.stage;
    state.focusShot = null;
    renderMain();
  } else if (a === 'aeon-variant') {
    state.aeonDailyVariant = el.dataset.variant;
    state.focusShot = null;
    renderAll();
  } else if (a === 'focus-run') {
    const card = el.closest('.cmp-card');
    if (el.dataset.action === 'open-run-lightbox') return;
    state.recipe = el.dataset.recipe;
    state.appMode = 'focus';
    state.focusShot = null;
    renderAll();
  } else if (a === 'open-run-lightbox') {
    openRunLightbox(el.dataset.recipe, el.dataset.app, el.dataset.run, el.dataset.shot);
  } else if (a === 'focus-shot') {
    state.focusShot = el.dataset.shot;
    renderMain();
  } else if (a === 'cycle-focus') {
    cycleFocus(Number(el.dataset.dir));
  } else if (a === 'all-recipe') {
    state.all.recipe = el.dataset.val; state.all.page = 0; renderMain();
  } else if (a === 'all-source') {
    state.all.source = el.dataset.val; state.all.page = 0; renderAll();
  } else if (a === 'all-page') {
    state.all.page += Number(el.dataset.dir); updateAllResults();
  } else if (a === 'open-all-lightbox') {
    const items = allShotList();
    const idx = Number(el.dataset.allIndex);
    openLightbox(items, idx, 'all');
  } else if (a === 'lb-close') {
    closeLightbox();
  } else if (a === 'lb-zoom') {
    state.lightbox.zoom = !state.lightbox.zoom; renderLightbox();
  } else if (a === 'lb-nav') {
    const lb = state.lightbox;
    lb.index = (lb.index + Number(el.dataset.dir) + lb.items.length) % lb.items.length;
    renderLightbox();
  }
});
document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'all-app') {
    state.all.app = e.target.value; state.all.page = 0; renderAll();
  }
});
document.addEventListener('input', (e) => {
  if (e.target && e.target.id === 'all-search') {
    state.all.query = e.target.value; state.all.page = 0; updateAllResults();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  if (state.lightbox.items.length) {
    if (e.key === 'Escape') { closeLightbox(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { state.lightbox.index = (state.lightbox.index - 1 + state.lightbox.items.length) % state.lightbox.items.length; renderLightbox(); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { state.lightbox.index = (state.lightbox.index + 1) % state.lightbox.items.length; renderLightbox(); e.preventDefault(); }
    return;
  }
  if (e.key >= '1' && e.key <= '6') {
    const rd = DATA.recipes[Number(e.key) - 1];
    if (rd) chooseRecipe(rd.id, true);
    e.preventDefault();
  } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && state.appMode === 'focus' && ['neon-dungeon','neon-circuit','daily-blocker'].includes(state.tab)) {
    cycleFocus(e.key === 'ArrowLeft' ? -1 : 1); e.preventDefault();
  } else if (e.key === 'Escape' && state.appMode === 'focus') {
    state.appMode = 'compare'; state.focusShot = null; renderMain();
  }
});

fetch('data.json').then(r => { if (!r.ok) throw new Error('data.json ' + r.status); return r.json(); }).then(d => { DATA = d;
    recipeById = Object.fromEntries(DATA.recipes.map(r => [r.id, r]));
    appById = Object.fromEntries(DATA.apps.map(a => [a.id, a]));
    runByKey = Object.fromEntries(DATA.runs.map(r => [r.key, r]));
    runsByRecipeApp = {};
    for (const r of DATA.runs) { (runsByRecipeApp[r.recipe + '|' + r.app] ||= []).push(r); }
    renderAll(); }).catch(err => { document.getElementById('main').innerHTML = '<p class="empty">Could not load the comparison data.</p>'; console.error(err); });
