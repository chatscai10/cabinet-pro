/* =========================================================================
 *  櫃子計算機 PRO — UI 主控 (app.js)
 * ========================================================================= */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const MAT = CC.MATERIALS;

  let viewer, build, cutPlan;
  let bomGroups = [];           // [{key, ids, rowEl}]
  const state = { material: 'whiteoak', doorMaterial: 'whiteoak' };

  /* ---------- 範例櫃（新手一鍵套用） ---------- */
  const PRESETS = [
    { icon: '📚', name: '書櫃', desc: '90×180×30 · 5 層', cfg: { type: 'vertical', W: 90, H: 180, D: 30, shelves: 5, vDividers: 0, doors: 0, drawerCount: 0, plinth: 8, material: 'whiteoak', doorMaterial: 'whiteoak' } },
    { icon: '👔', name: '衣櫃', desc: '120×200×60 · 雙門+抽', cfg: { type: 'standard', W: 120, H: 200, D: 60, shelves: 1, vDividers: 1, doors: 2, drawerCount: 2, drawerCols: 1, drawerZone: 32, plinth: 8, material: 'walnut', doorMaterial: 'walnut' } },
    { icon: '📺', name: '電視櫃', desc: '180×48×45 · 開放格', cfg: { type: 'horizontal', W: 180, H: 48, D: 45, shelves: 1, vDividers: 2, doors: 0, drawerCount: 0, plinth: 6, material: 'teak', doorMaterial: 'teak' } },
    { icon: '🍽️', name: '餐邊櫃', desc: '160×85×42 · 3抽並排', cfg: { type: 'horizontal', W: 160, H: 85, D: 42, shelves: 1, vDividers: 2, doors: 0, drawerCount: 1, drawerCols: 3, drawerZone: 18, plinth: 8, material: 'qiuxiang', doorMaterial: 'qiuxiang' } },
    { icon: '🗄️', name: '抽屜斗櫃', desc: '80×100×45 · 4 抽', cfg: { type: 'standard', W: 80, H: 100, D: 45, shelves: 0, vDividers: 0, doors: 0, drawerCount: 4, drawerCols: 1, plinth: 8, material: 'cherry', doorMaterial: 'cherry' } },
    { icon: '👟', name: '鞋櫃', desc: '90×120×35 · 雙門', cfg: { type: 'standard', W: 90, H: 120, D: 35, shelves: 4, vDividers: 0, doors: 2, drawerCount: 0, plinth: 6, material: 'maple', doorMaterial: 'maple' } },
    { icon: '🚪', name: '玄關高鞋櫃', desc: '100×190×35 · 門+抽', cfg: { type: 'standard', W: 100, H: 190, D: 35, shelves: 6, vDividers: 1, doors: 2, drawerCount: 1, drawerCols: 2, drawerZone: 22, plinth: 8, material: 'whiteoak', doorMaterial: 'white' } },
    { icon: '🍵', name: '九宮格展示櫃', desc: '108×108×32', cfg: { type: 'grid', W: 108, H: 108, D: 32, gridRows: 3, gridCols: 3, doors: 0, drawerCount: 0, plinth: 6, material: 'whiteoak', doorMaterial: 'whiteoak' } },
    { icon: '🛏️', name: '床頭櫃', desc: '45×50×40 · 2 抽', cfg: { type: 'standard', W: 45, H: 50, D: 40, shelves: 0, vDividers: 0, doors: 0, drawerCount: 2, drawerCols: 1, plinth: 6, material: 'walnut', doorMaterial: 'walnut' } },
    { icon: '🍷', name: '酒櫃', desc: '60×180×38 · 單門', cfg: { type: 'vertical', W: 60, H: 180, D: 38, shelves: 7, vDividers: 0, doors: 1, drawerCount: 0, plinth: 8, material: 'wenge', doorMaterial: 'wenge' } },
    { icon: '🗃️', name: '檔案櫃', desc: '45×72×60 · 2 抽', cfg: { type: 'standard', W: 45, H: 72, D: 60, shelves: 0, vDividers: 0, doors: 0, drawerCount: 2, drawerCols: 1, plinth: 6, material: 'grey', doorMaterial: 'grey' } },
    { icon: '🪜', name: '開放層架', desc: '80×200×30 · 6 層', cfg: { type: 'vertical', W: 80, H: 200, D: 30, shelves: 6, vDividers: 1, doors: 0, drawerCount: 0, plinth: 4, material: 'maple', doorMaterial: 'maple' } },
    { icon: '🛋️', name: '矮邊櫃', desc: '120×50×40 · 雙門', cfg: { type: 'horizontal', W: 120, H: 50, D: 40, shelves: 0, vDividers: 1, doors: 2, drawerCount: 0, plinth: 6, material: 'black', doorMaterial: 'black' } },
    { icon: '🧸', name: '兒童收納櫃', desc: '80×90×40 · 2×2 抽', cfg: { type: 'standard', W: 80, H: 90, D: 40, shelves: 0, vDividers: 0, doors: 0, drawerCount: 2, drawerCols: 2, plinth: 6, material: 'qiuxiang', doorMaterial: 'qiuxiang' } },
  ];
  function buildPresets() {
    const host = $('#presetRow'); if (!host) return;
    host.innerHTML = '';
    PRESETS.forEach((p) => {
      const el = document.createElement('button');
      el.className = 'preset';
      el.innerHTML = `<div class="pi">${p.icon}</div><div class="pn">${p.name}</div><div class="pd">${p.desc}</div>`;
      el.addEventListener('click', () => {
        applyConfig(Object.assign(CC.defaultConfig(), p.cfg, { name: p.name }));
        doCompute();
        flash(`已套用範例：${p.name}`);
      });
      host.appendChild(el);
    });
  }

  /* ---------- 滑桿填色 ---------- */
  function setRangeFill(el) {
    const min = +el.min || 0, max = +el.max || 100;
    const p = max > min ? ((el.value - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--p', p + '%');
  }
  function refreshRangeFills() { $$('input[type=range]').forEach(setRangeFill); }

  /* ---------- 尺寸滑桿欄位 ---------- */
  const DIMS = { W: { label: '寬', min: 20, max: 300, def: 90 }, H: { label: '高', min: 20, max: 300, def: 180 }, D: { label: '深', min: 15, max: 80, def: 40 } };
  function buildDimFields() {
    $$('[data-dim]').forEach((host) => {
      const k = host.dataset.dim, d = DIMS[k];
      host.innerHTML = `
        <div class="row"><span>${d.label} (cm)</span>
          <input class="num inp" type="number" min="${d.min}" max="${d.max}" value="${d.def}" data-num="${k}"/></div>
        <input type="range" min="${d.min}" max="${d.max}" value="${d.def}" data-range="${k}"/>`;
      const range = host.querySelector('[data-range]'), num = host.querySelector('[data-num]');
      range.addEventListener('input', () => { num.value = range.value; recompute(); });
      num.addEventListener('input', () => { range.value = num.value; recompute(); });
    });
  }

  /* ---------- 花色 swatch ---------- */
  function buildSwatches() {
    const host = $('#matGrid'); host.innerHTML = '';
    const sel = $('#doorMaterial'); sel.innerHTML = '';
    Object.entries(MAT).forEach(([key, m]) => {
      const sw = document.createElement('div');
      sw.className = 'swatch' + (key === state.material ? ' sel' : '');
      sw.style.background = `linear-gradient(135deg, ${m.base}, ${m.grain})`;
      sw.title = m.name;
      sw.innerHTML = `<span>${m.name}</span>`;
      sw.addEventListener('click', () => {
        state.material = key;
        $$('#matGrid .swatch').forEach((s) => s.classList.remove('sel'));
        sw.classList.add('sel');
        recompute();
      });
      host.appendChild(sw);
      const opt = document.createElement('option');
      opt.value = key; opt.textContent = m.name;
      if (key === state.doorMaterial) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => { state.doorMaterial = sel.value; recompute(); });
  }

  /* ---------- 讀取設定 ---------- */
  function readConfig() {
    const v = (id) => $('#' + id).value;
    const n = (id) => parseFloat($('#' + id).value) || 0;
    const dim = (k) => parseFloat(document.querySelector(`[data-num="${k}"]`).value) || DIMS[k].def;
    return {
      name: v('name'), type: v('type'),
      W: dim('W'), H: dim('H'), D: dim('D'),
      t: n('t') / 10, backT: n('backT') / 10, bandT: n('bandT') / 10,
      material: state.material, doorMaterial: state.doorMaterial,
      shelves: n('shelves'), vDividers: n('vDividers'),
      gridRows: n('gridRows'), gridCols: n('gridCols'),
      plinth: n('plinth'), doors: parseInt(v('doors'), 10) || 0,
      drawerCount: n('drawerCount'), drawerCols: n('drawerCols'), drawerZone: n('drawerZone'),
      fullBack: $('#fullBack').checked,
      kerf: n('kerf') / 10,
      boardW: n('boardW'), boardL: n('boardL'),
    };
  }
  function applyConfig(c) {
    const set = (id, val) => { if ($('#' + id)) $('#' + id).value = val; };
    set('name', c.name); set('type', c.type);
    ['W', 'H', 'D'].forEach((k) => {
      const num = document.querySelector(`[data-num="${k}"]`), rng = document.querySelector(`[data-range="${k}"]`);
      if (num) num.value = c[k]; if (rng) rng.value = c[k];
    });
    set('t', Math.round(c.t * 10)); set('backT', Math.round(c.backT * 10)); set('bandT', Math.round((c.bandT || 0.3) * 10));
    set('shelves', c.shelves); set('vDividers', c.vDividers);
    set('gridRows', c.gridRows); set('gridCols', c.gridCols);
    set('plinth', c.plinth); set('doors', c.doors);
    set('drawerCount', c.drawerCount); set('drawerCols', c.drawerCols || 1); set('drawerZone', c.drawerZone);
    set('kerf', Math.round((c.kerf || 0.3) * 10));
    set('boardW', c.boardW || 600); set('boardL', c.boardL || 2400);
    $('#fullBack').checked = c.fullBack !== false;
    state.material = c.material || 'whiteoak';
    state.doorMaterial = c.doorMaterial || state.material;
    buildSwatches();
    syncTypeFields();
  }

  function syncTypeFields() {
    const isGrid = $('#type').value === 'grid';
    $('#gridFields').classList.toggle('hidden', !isGrid);
    $('#normalFields').classList.toggle('hidden', isGrid);
  }

  /* ---------- 主流程 ---------- */
  let _timer;
  function recompute() {
    clearTimeout(_timer);
    _timer = setTimeout(doCompute, 60);
  }
  function doCompute() {
    syncTypeFields();
    const cfg = readConfig();
    build = CC.buildCabinet(cfg);
    cutPlan = CC.cutting.planCuts(build, { boardW: cfg.boardW, boardL: cfg.boardL, kerf: cfg.kerf });
    $('#previewName').textContent = cfg.name;
    viewer.rebuild(build);
    renderChips();
    renderBOM();
    renderCutting();
    renderCost();
    if (CC.selftest) CC.selftest.render(build);
    refreshRangeFills();
    saveLocal(true);
  }

  /* ---------- chips ---------- */
  function renderChips() {
    const o = build.meta.outer, m = build.meta;
    const cost = computeCost();
    const chips = [
      [`${o.W}×${o.H}×${o.D}`, '外尺寸 cm'],
      [build.parts.length, '零件總數'],
      [cutPlan.board18, '18mm 母板'],
      [cutPlan.board4, '4mm 背板'],
      [m.banding.strips8chih, '封邊條(8尺)'],
      [`$${cost.total.toLocaleString()}`, '預估成本'],
    ];
    $('#chips').innerHTML = chips.map(([v, k]) => `<div class="chip"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  }

  /* ---------- BOM ---------- */
  function renderBOM() {
    const map = new Map();
    for (const p of build.parts) {
      const key = [p.name, p.materialKey, p.thickness_mm, p.L_mm, p.W_mm].join('|');
      if (!map.has(key)) map.set(key, { p, ids: [], qty: 0, band: 0 });
      const g = map.get(key); g.ids.push(p.id); g.qty++; g.band += p.band_cm;
    }
    bomGroups = [];
    const body = $('#bomBody'); body.innerHTML = '';
    for (const g of map.values()) {
      const p = g.p, m = MAT[p.materialKey];
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span class="dot" style="background:${m.base}"></span>${p.name}${g.qty > 1 ? ` <span class="text-amber-500">×${g.qty}</span>` : ''}</td>
        <td class="text-stone-400">${m.name}</td>
        <td class="text-right">${p.thickness_mm}</td>
        <td class="text-right">${p.L_mm}</td>
        <td class="text-right">${p.W_mm}</td>
        <td class="text-right text-stone-400">${g.band ? CC.helpers.r1(g.band) + 'cm' : '—'}</td>`;
      tr.addEventListener('mouseenter', () => viewer.highlightIds(g.ids));
      tr.addEventListener('mouseleave', () => viewer.highlightIds([]));
      body.appendChild(tr);
      bomGroups.push({ ids: g.ids, rowEl: tr });
    }
  }

  /* ---------- 裁板 ---------- */
  function renderCutting() {
    const host = $('#cutBoards'); host.innerHTML = '';
    let idx = 0;
    for (const grp of cutPlan.groups) {
      grp.boards.forEach((board, i) => {
        idx++;
        const cv = document.createElement('canvas');
        cv.className = 'boardcv';
        cv.width = 520; cv.height = Math.round(520 * (board.boardL / board.boardW)) + 50;
        const title = `板 #${idx} · ${MAT[board.matKey].name} ${board.thick}mm · ${board.placements.length} 片`;
        CC.cutting.drawBoard(cv, board, title);
        host.appendChild(cv);
      });
    }
    let summary = `共 ${cutPlan.totalBoards} 張母板（18mm×${cutPlan.board18}、4mm×${cutPlan.board4}）`;
    if (cutPlan.oversize && cutPlan.oversize.length) {
      const names = [...new Set(cutPlan.oversize.map((p) => p.name))].join('、');
      summary += ` ⚠ 有超過母板尺寸的零件：${names}（請改用更大母板或拼板）`;
    }
    $('#cutSummary').innerHTML = summary.replace('⚠', '<span class="text-red-400">⚠</span>');
  }

  /* ---------- 封邊 + 成本 ---------- */
  const HW_PRICE = {
    '三節滑軌': 120, '抽屜取手': 35, '西德鉸鏈': 25, '門用把手': 40,
    '門碰/磁吸': 15, '層板粒': 3, '背板釘': 0.5, '調整腳': 18, '木螺絲 / 組裝五金': 1,
  };
  function hardwareCost() {
    return (build.meta.hardware || []).reduce((s, h) => s + (HW_PRICE[h.name] || 0) * h.qty, 0);
  }
  function computeCost() {
    const price18 = parseFloat($('#price18').value) || 0;
    const price4 = parseFloat($('#price4').value) || 0;
    const priceBand = parseFloat($('#priceBand').value) || 0;
    const laborK = parseFloat($('#laborK').value) || 1;
    const c18 = cutPlan.board18 * price18;
    const c4 = cutPlan.board4 * price4;
    const cb = build.meta.banding.strips8chih * priceBand;
    const chw = Math.round(hardwareCost());
    const material = c18 + c4 + cb + chw;
    const total = Math.round(material * laborK);
    return { c18, c4, cb, chw, material, total, laborK };
  }
  // 用料 / 才數（1 才 = 1 台尺 × 1 台尺 = 303mm × 303mm 面積）
  function computeMaterial() {
    const T = 303 * 303;
    let boardArea = 0, usedArea = 0;
    const per = {};
    for (const g of cutPlan.groups) {
      const ba = g.boards.length * cutPlan.boardW * cutPlan.boardL;
      let used = 0;
      g.boards.forEach((b) => b.placements.forEach((p) => { used += p.w * p.h; }));
      boardArea += ba; usedArea += used;
      const mk = g.matKey;
      per[mk] = per[mk] || { boards: 0, thicks: new Set() };
      per[mk].boards += g.boards.length; per[mk].thicks.add(g.thick);
    }
    return {
      boardChih: boardArea / T, usedChih: usedArea / T,
      util: boardArea ? usedArea / boardArea : 0,
      waste: boardArea ? 1 - usedArea / boardArea : 0,
      per,
    };
  }
  function renderMatInfo() {
    const m = computeMaterial();
    const bw = cutPlan.boardW, bl = cutPlan.boardL;
    const chih = (v) => CC.helpers.r1(v);
    const perRows = Object.entries(m.per).map(([k, v]) =>
      `<div class="flex justify-between"><span><span class="dot" style="background:${MAT[k].base}"></span>${MAT[k].name}（${[...v.thicks].sort((a, b) => b - a).join('/')}mm）</span><span>${v.boards} 張</span></div>`).join('');
    $('#matInfo').innerHTML = `
      <div class="flex justify-between"><span>母板規格</span><span>${bw}×${bl}mm（約 ${chih(bw / 303)}×${chih(bl / 303)} 尺）</span></div>
      ${perRows}
      <div class="flex justify-between border-t pt-1 mt-1" style="border-color:var(--line)"><span>母板總面積</span><span>${chih(m.boardChih)} 才</span></div>
      <div class="flex justify-between"><span>淨用料</span><span>${chih(m.usedChih)} 才</span></div>
      <div class="flex justify-between"><span>整體利用率</span><span style="color:var(--good)">${(m.util * 100).toFixed(1)}%</span></div>
      <div class="flex justify-between"><span>預估損耗</span><span style="color:var(--warn)">${(m.waste * 100).toFixed(1)}%</span></div>`;
  }

  function renderCost() {
    const b = build.meta.banding;
    $('#bandInfo').innerHTML = `
      <div>封邊皮用量總計：<b style="color:var(--accent-i)">${b.totalM} m</b>（${b.totalCM} cm）</div>
      <div>需 8 尺（${b.stripLenCM}cm）封邊條：<b style="color:var(--accent-i)">${b.strips8chih}</b> 條</div>
      <div style="color:var(--ink-3)">封邊皮厚 ${build.meta.thickness.band}mm；前緣外露邊自動加總。</div>`;
    const k = computeCost();
    $('#costInfo').innerHTML = `
      <div class="flex justify-between"><span>18mm 板材 ×${cutPlan.board18}</span><span>$${k.c18.toLocaleString()}</span></div>
      <div class="flex justify-between"><span>4mm 背板 ×${cutPlan.board4}</span><span>$${k.c4.toLocaleString()}</span></div>
      <div class="flex justify-between"><span>封邊條 ×${build.meta.banding.strips8chih}</span><span>$${k.cb.toLocaleString()}</span></div>
      <div class="flex justify-between"><span>五金配件</span><span>$${k.chw.toLocaleString()}</span></div>
      <div class="flex justify-between border-t pt-1 mt-1" style="border-color:var(--line)"><span>材料小計</span><span>$${k.material.toLocaleString()}</span></div>
      <div class="flex justify-between" style="color:var(--ink-3)"><span>工資係數</span><span>×${k.laborK}</span></div>
      <div class="flex justify-between text-lg font-bold border-t pt-1 mt-1" style="color:var(--accent-i);border-color:var(--line)"><span>含工帶料合計</span><span>$${k.total.toLocaleString()}</span></div>`;
    renderMatInfo();
    renderHardware();
  }

  function renderHardware() {
    const hw = build.meta.hardware || [];
    $('#hwInfo').innerHTML = hw.map((h) =>
      `<tr style="border-bottom:1px solid var(--line-2)">
         <td class="py-1.5">${h.name}</td>
         <td style="color:var(--ink-3)">${h.spec || '—'}</td>
         <td class="text-right font-semibold">${h.qty} ${h.unit}</td>
       </tr>`).join('');
    const tot = $('#hwTotal');
    if (tot) tot.textContent = `${hw.length} 項 · 約 $${Math.round(hardwareCost()).toLocaleString()}`;
  }

  /* ---------- PDF ---------- */
  function exportPdfAll() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const pageW = 210, pageH = 297, margin = 12;
    let idx = 0, first = true;
    for (const grp of cutPlan.groups) {
      for (const board of grp.boards) {
        idx++;
        const cv = document.createElement('canvas');
        cv.width = 760; cv.height = Math.round(760 * (board.boardL / board.boardW)) + 60;
        CC.cutting.drawBoard(cv, board, `板 #${idx} · ${MAT[board.matKey].name} ${board.thick}mm`);
        const imgW = pageW - margin * 2;
        const imgH = imgW * (cv.height / cv.width);
        const fitH = Math.min(imgH, pageH - margin * 2);
        const fitW = fitH === imgH ? imgW : fitH * (cv.width / cv.height);
        if (!first) doc.addPage(); first = false;
        doc.setFillColor(255, 255, 255); doc.rect(0, 0, pageW, pageH, 'F');
        doc.addImage(cv.toDataURL('image/png'), 'PNG', (pageW - fitW) / 2, margin, fitW, fitH);
      }
    }
    doc.save(`裁板計畫_${$('#name').value || 'cabinet'}.pdf`);
  }

  /* ---------- 存讀 ---------- */
  const LS = 'cabinetProConfig';
  function saveLocal(silent) {
    localStorage.setItem(LS, JSON.stringify(readConfig()));
    if (!silent) flash('已儲存到瀏覽器');
  }
  function loadLocal() {
    const raw = localStorage.getItem(LS);
    if (!raw) return flash('沒有已儲存的設定');
    try { applyConfig(JSON.parse(raw)); doCompute(); flash('已載入'); } catch (e) { flash('載入失敗'); }
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify(readConfig(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `${$('#name').value || 'cabinet'}.json`; a.click();
  }
  function flash(msg) {
    let el = $('#flash');
    if (!el) { el = document.createElement('div'); el.id = 'flash'; el.className = 'fixed bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg text-sm z-50 transition-opacity'; document.body.appendChild(el); }
    el.textContent = msg; el.style.opacity = '1';
    clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = '0'; }, 1400);
  }

  /* ---------- 綁定 ---------- */
  function bind() {
    $$('#type,#t,#backT,#bandT,#shelves,#vDividers,#gridRows,#gridCols,#plinth,#doors,#drawerCount,#drawerCols,#drawerZone,#fullBack,#kerf,#boardW,#boardL')
      .forEach((el) => el.addEventListener('input', recompute));
    $('#name').addEventListener('input', () => { $('#previewName').textContent = $('#name').value; });
    $$('#price18,#price4,#priceBand,#laborK').forEach((el) => el.addEventListener('input', () => { renderChips(); renderCost(); }));

    // 3D toolbar toggles
    $$('[data-toggle]').forEach((btn) => btn.addEventListener('click', () => {
      const key = btn.dataset.toggle;
      const on = !btn.classList.contains('on');
      btn.classList.toggle('on', on);
      if (key === 'grain') { viewer.state.grain = on; doCompute(); }
      else viewer.set(key, on);
    }));
    $('#explode').addEventListener('input', (e) => viewer.set('explode', +e.target.value));
    $('#openAmt').addEventListener('input', (e) => viewer.set('open', +e.target.value));
    $$('input[type=range]').forEach((el) => el.addEventListener('input', () => setRangeFill(el)));
    $('#btnShot').addEventListener('click', () => {
      const a = document.createElement('a'); a.href = viewer.screenshot(); a.download = `${$('#name').value || 'cabinet'}_3D.png`; a.click();
    });
    $('#btnFit').addEventListener('click', () => viewer.resetView());

    // tabs
    $$('[data-tab]').forEach((tab) => tab.addEventListener('click', () => {
      $$('[data-tab]').forEach((t) => t.classList.remove('tab-on'));
      tab.classList.add('tab-on');
      $$('[data-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.panel !== tab.dataset.tab));
    }));

    $('#btnSave').addEventListener('click', () => saveLocal(false));
    $('#btnLoad').addEventListener('click', loadLocal);
    $('#btnImport').addEventListener('click', () => $('#fileInput').click());
    $('#btnExportJson').addEventListener('click', exportJson);
    $('#btnReset').addEventListener('click', () => { applyConfig(CC.defaultConfig()); doCompute(); flash('已重置'); });
    $('#btnPdfAll').addEventListener('click', exportPdfAll);

    $('#fileInput').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => { try { applyConfig(JSON.parse(r.result)); doCompute(); flash('已匯入'); } catch (_) { flash('檔案格式錯誤'); } }; r.readAsText(f);
    });
  }

  /* 3D hover -> BOM 高亮 */
  function onHover(part) {
    bomGroups.forEach((g) => g.rowEl.classList.remove('bom-hl'));
    if (!part) return;
    const g = bomGroups.find((x) => x.ids.includes(part.id));
    if (g) { g.rowEl.style.background = 'rgba(245,158,11,.18)'; g.rowEl.scrollIntoView({ block: 'nearest' }); setTimeout(() => { if (g.rowEl) g.rowEl.style.background = ''; }, 600); }
  }

  /* ---------- 收合區塊（手風琴） ---------- */
  function initAccordion() {
    const LS_ACC = 'cabinetProAcc';
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(LS_ACC) || '{}'); } catch (_) {}
    $$('.acc').forEach((card, i) => {
      const head = card.querySelector('[data-acc]');
      if (!head) return;
      const key = 'acc' + i;
      const def = (i >= 2);                       // 預設：③④ 收合，①② 展開
      const collapsed = (key in saved) ? saved[key] : def;
      card.classList.toggle('collapsed', collapsed);
      head.addEventListener('click', () => {
        const c = card.classList.toggle('collapsed');
        saved[key] = c;
        localStorage.setItem(LS_ACC, JSON.stringify(saved));
      });
    });
  }

  /* ---------- 頂層計算機分頁 ---------- */
  function buildCalcNav() {
    const nav = $('#calcNav'); if (!nav) return;
    let html = `<span class="ctab-cat">櫃體</span><button class="ctab ctab-on" data-calc="cabinet">🗄️ 櫃體計算機</button>`;
    let lastCat = null;
    (CC.CALCS || []).forEach((c) => {
      if (c.cat !== lastCat) { html += `<span class="ctab-cat">${c.cat}</span>`; lastCat = c.cat; }
      html += `<button class="ctab" data-calc="${c.id}">${c.icon} ${c.name}</button>`;
    });
    nav.innerHTML = html;
    nav.querySelectorAll('[data-calc]').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.calc)));
  }
  function switchView(id) {
    $$('#calcNav .ctab').forEach((b) => b.classList.toggle('ctab-on', b.dataset.calc === id));
    const isCab = (id === 'cabinet');
    $('#view-cabinet').classList.toggle('hidden', !isCab);
    $('#view-tool').classList.toggle('hidden', isCab);
    if ($('#cabinetActions')) $('#cabinetActions').style.display = isCab ? '' : 'none';
    if (isCab) { if (viewer) viewer.resize(); }
    else {
      const calc = (CC.CALCS || []).find((c) => c.id === id);
      if (calc) CC.renderCalc(calc, $('#view-tool'));
    }
  }

  /* ---------- init ---------- */
  function init() {
    buildDimFields();
    buildSwatches();
    buildPresets();
    buildCalcNav();
    bind();
    initAccordion();
    viewer = new CC.Viewer($('#viewer'), onHover);
    window.__viewer = viewer;
    doCompute();
    refreshRangeFills();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
