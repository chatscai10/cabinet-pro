/* =========================================================================
 *  自我驗算 (selftest.js)
 *  用「已知答案的櫃子」驗證 model / cutting 引擎，輸出 ✓/✗，
 *  並把目前櫃體每一片零件逐片列出供手動核對。
 * ========================================================================= */
(function (global) {
  'use strict';
  const CC = global.CC;

  function findOne(parts, name) { return parts.find((p) => p.name === name); }
  function count(parts, name) { return parts.filter((p) => p.name === name).length; }

  function runCases() {
    const cases = [];
    const ok = (name, pass, detail) => cases.push({ name, pass: !!pass, detail });

    /* 案例 1：標準箱體零件尺寸（90×180×40，板18 背4 踢腳8 層板3） */
    {
      const b = CC.buildCabinet({ type: 'vertical', W: 90, H: 180, D: 40, t: 1.8, backT: 0.4, plinth: 8, shelves: 3, vDividers: 0, doors: 0, drawerCount: 0, material: 'whiteoak' });
      const P = b.parts;
      const side = findOne(P, '左側板'), top = findOne(P, '頂板'), back = findOne(P, '背板');
      ok('側板 = 1800 × 400 × 18mm', side && side.L_mm === 1800 && side.W_mm === 400 && side.thickness_mm === 18, side ? `${side.L_mm}×${side.W_mm}×${side.thickness_mm}` : '無');
      ok('頂板 = 864 × 400 × 18mm（內寬 900−2×18）', top && top.L_mm === 864 && top.W_mm === 400, top ? `${top.L_mm}×${top.W_mm}` : '無');
      ok('背板滿版 = 1800 × 900 × 4mm', back && back.L_mm === 1800 && back.W_mm === 900 && back.thickness_mm === 4, back ? `${back.L_mm}×${back.W_mm}×${back.thickness_mm}` : '無');
      ok('層板 3 片，長 864mm', count(P, '層板') === 3 && findOne(P, '層板').L_mm === 864, `層板 ${count(P, '層板')} 片`);
      ok('零件總數 = 9', P.length === 9, `${P.length} 片`);
    }

    /* 案例 2：抽屜自動展開（2 抽 → 每抽 4 抽牆＋抽底＋抽頭 = 12 片） */
    {
      const b = CC.buildCabinet({ type: 'standard', W: 90, H: 180, D: 45, drawerCount: 2, drawerZone: 36, shelves: 0 });
      const P = b.parts;
      const drawerParts = P.filter((p) => p.group.indexOf('drawer') === 0).length;
      ok('2 抽 = 12 片抽屜零件', drawerParts === 12, `${drawerParts} 片`);
      ok('抽頭 2 片', count(P, '抽頭') === 2, `${count(P, '抽頭')} 片`);
      ok('抽牆共 8 片', count(P, '抽牆(側)') + count(P, '抽牆(前後)') === 8, `${count(P, '抽牆(側)') + count(P, '抽牆(前後)')} 片`);
    }

    /* 案例 3：九宮格 3×3（2 直立板 + 6 層板 = 14 件） */
    {
      const b = CC.buildCabinet({ type: 'grid', W: 108, H: 108, D: 32, gridRows: 3, gridCols: 3, plinth: 6, doors: 0, drawerCount: 0 });
      const P = b.parts;
      ok('九宮格：中立板 2 片', count(P, '中立板') === 2, `${count(P, '中立板')} 片`);
      ok('九宮格：層板 6 片（2 列 × 3 行）', count(P, '層板') === 6, `${count(P, '層板')} 片`);
      ok('九宮格：零件總數 14', P.length === 14, `${P.length} 片`);
    }

    /* 案例 4：封邊條條數 = 無條件進位(總長 ÷ 8尺) */
    {
      const b = CC.buildCabinet({ type: 'vertical', W: 90, H: 180, D: 40, shelves: 3 });
      const bd = b.meta.banding;
      const expect = Math.ceil(bd.totalCM / (30.3 * 8));
      ok('封邊條數 = ⌈總長 ÷ 8尺⌉', bd.strips8chih === expect && expect > 0, `${bd.totalCM}cm → ${bd.strips8chih} 條`);
    }

    /* 案例 5：標準母板裁板無超寬零件 */
    {
      const b = CC.buildCabinet({ type: 'vertical', W: 90, H: 180, D: 40, shelves: 3 });
      const plan = CC.cutting.planCuts(b, { boardW: 1220, boardL: 2440, kerf: 0.3 });
      ok('4尺×8尺母板：無超寬零件', plan.oversize.length === 0, `超寬 ${plan.oversize.length} 件`);
      ok('裁板利用率介於 0–100%', plan.groups.every((g) => g.boards.every((bd) => bd.usage > 0 && bd.usage <= 1)), 'OK');
    }

    /* 案例 6：超寬偵測（600mm 窄板放不下 864mm 頂板 → 應警告） */
    {
      const b = CC.buildCabinet({ type: 'vertical', W: 90, H: 180, D: 40, shelves: 1 });
      const plan = CC.cutting.planCuts(b, { boardW: 600, boardL: 2400, kerf: 0.3 });
      ok('窄母板 600mm：正確標記超寬', plan.oversize.length > 0, `超寬 ${plan.oversize.length} 件`);
    }

    /* 案例 7：內寬 = 外寬 − 2×板厚（換板厚會連動） */
    {
      const b = CC.buildCabinet({ type: 'vertical', W: 100, H: 180, D: 40, t: 2.5, shelves: 2 });
      const top = findOne(b.parts, '頂板');
      ok('板厚 25mm：頂板長 = 1000 − 50 = 950', top && top.L_mm === 950, top ? `${top.L_mm}mm` : '無');
    }

    /* 案例 8：抽屜上方有層板 → 加固定中橫板封口（消除懸空縫隙） */
    {
      const b = CC.buildCabinet({ type: 'standard', W: 90, H: 180, D: 40, drawerCount: 2, drawerZone: 30, shelves: 2 });
      ok('抽屜上有層板 → 固定中橫板 1 片', count(b.parts, '固定中橫板') === 1 && b.meta.counts.fixedShelf === 1, `${count(b.parts, '固定中橫板')} 片`);
    }

    /* 案例 9：純抽屜櫃 → 抽屜填滿、不留縫（無固定中橫板） */
    {
      const b = CC.buildCabinet({ type: 'standard', W: 80, H: 100, D: 45, drawerCount: 4, shelves: 0, doors: 0 });
      const fronts = b.parts.filter((p) => p.name === '抽頭');
      const topFrontTop = Math.max(...fronts.map((p) => (p.pos3[1] + p.size3[1] / 2)));
      const innerTop = (b.config.plinth + b.meta.outer.H - b.config.t) / 100; // m
      ok('純抽屜櫃：無固定中橫板（填滿不留縫）', count(b.parts, '固定中橫板') === 0, '✓');
      ok('純抽屜櫃：頂層抽屜貼齊頂部', Math.abs(topFrontTop - innerTop) < 0.03, `差 ${Math.round(Math.abs(topFrontTop - innerTop) * 1000)}mm`);
    }

    /* 案例 10：抽屜並排（1 列 × 3 行）→ 3 抽 + 2 抽屜立板 */
    {
      const b = CC.buildCabinet({ type: 'standard', W: 120, H: 50, D: 45, drawerCount: 1, drawerCols: 3, shelves: 0, doors: 0 });
      ok('並排 3 抽：抽頭 3 片', count(b.parts, '抽頭') === 3 && b.meta.counts.drawer === 3, `${count(b.parts, '抽頭')} 片`);
      ok('並排 3 抽：抽屜立板 2 片', count(b.parts, '抽屜立板') === 2, `${count(b.parts, '抽屜立板')} 片`);
    }

    /* 案例 11：五金清單（滑軌數 = 抽屜數、門有鉸鏈） */
    {
      const b = CC.buildCabinet({ type: 'standard', W: 100, H: 190, D: 40, drawerCount: 2, drawerCols: 2, doors: 2, shelves: 3, drawerZone: 24 });
      const hw = b.meta.hardware;
      const rail = hw.find((h) => h.name === '三節滑軌');
      const hinge = hw.find((h) => h.name === '西德鉸鏈');
      ok('五金：滑軌數 = 抽屜數 (4)', rail && rail.qty === 4 && b.meta.counts.drawer === 4, rail ? `${rail.qty} 組` : '無');
      ok('五金：門片含鉸鏈', !!hinge && hinge.qty > 0, hinge ? `${hinge.qty} 個` : '無');
    }

    const pass = cases.filter((c) => c.pass).length;
    return { cases, pass, total: cases.length };
  }

  function render(build) {
    const res = runCases();
    const badge = document.getElementById('testBadge');
    if (badge) {
      const allPass = res.pass === res.total;
      badge.textContent = `${res.pass}/${res.total} ${allPass ? '全部通過 ✓' : '有失敗 ✗'}`;
      badge.style.color = allPass ? 'var(--good)' : 'var(--warn)';
    }
    const host = document.getElementById('testResults');
    if (host) {
      host.innerHTML = res.cases.map((c) =>
        `<div class="flex items-start justify-between gap-2">
           <span><b style="color:${c.pass ? 'var(--good)' : 'var(--warn)'}">${c.pass ? '✓' : '✗'}</b> ${c.name}</span>
           <span style="color:var(--ink-3)">${c.detail}</span>
         </div>`).join('');
    }
    // 目前櫃體逐片零件
    const dump = document.getElementById('pieceDump');
    if (dump && build) {
      dump.innerHTML = build.parts.map((p, i) => {
        const m = CC.MATERIALS[p.materialKey];
        return `<tr style="border-bottom:1px solid var(--line-2)">
          <td style="color:var(--ink-3)">${i + 1}</td>
          <td><span class="dot" style="background:${m.base}"></span>${p.name}</td>
          <td class="text-right">${p.thickness_mm}</td>
          <td class="text-right">${p.L_mm}×${p.W_mm}</td>
          <td class="text-right" style="color:var(--ink-3)">${p.band_cm ? CC.helpers.r1(p.band_cm) + 'cm' : '—'}</td>
        </tr>`;
      }).join('');
    }
    return res;
  }

  global.CC = global.CC || {};
  global.CC.selftest = { runCases, render };

})(window);
