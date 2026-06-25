/* =========================================================================
 *  裁板計畫 / nesting (cutting.js)
 *  將零件排入標準母板 (預設 600 × 2400mm = 2尺 × 8尺)，含鋸路，
 *  依「花色 + 板厚」分組；木紋有方向性者不旋轉，純色可旋轉節料。
 *  guillotine shelf packing：沿母板長度 (2400) 堆列，列內沿寬度排放。
 * ========================================================================= */
(function (global) {
  'use strict';

  function planCuts(build, opts) {
    opts = opts || {};
    const boardW = opts.boardW || 600;     // 母板寬 mm
    const boardL = opts.boardL || 2400;    // 母板長 mm
    const kerf = (opts.kerf != null ? opts.kerf : (build.config.kerf || 0.3)) * 10; // mm
    const MAT = global.CC.MATERIALS;

    // 依 (material, thickness) 分組；每片獨立 (qty 已展開為 1)
    const groups = {};
    for (const p of build.parts) {
      const key = p.materialKey + '@' + p.thickness_mm;
      (groups[key] || (groups[key] = [])).push(p);
    }

    // 對一組同材質同厚的零件，跑多種裝箱策略取「板數最少」者（同板數取利用率高）
    function packGroup(items0, directional) {
      const orients = (it) => {
        const o = [{ w: it.W_mm, h: it.L_mm, rot: false }];
        if (!directional || it.grainAxis === 'none') o.push({ w: it.L_mm, h: it.W_mm, rot: true });
        return o;
      };
      // 超寬零件：任何方向都放不下母板 → 預先標記
      for (const it of items0) {
        if (!orients(it).some((o) => o.w <= boardW && o.h <= boardL)) it._oversize = true;
      }

      // guillotine 自由矩形裝箱；score 決定挑哪個自由矩形
      function guillotine(items, score) {
        const boards = [];
        const nb = () => { const b = { placements: [], free: [{ x: 0, y: 0, w: boardW, h: boardL }] }; boards.push(b); return b; };
        const split = (b, fi, fr, fw, fh) => {
          b.free.splice(fi, 1);
          const right = { x: fr.x + fw, y: fr.y, w: fr.w - fw, h: fh };
          const top = { x: fr.x, y: fr.y + fh, w: fr.w, h: fr.h - fh };
          if (right.w > 1 && right.h > 1) b.free.push(right);
          if (top.w > 1 && top.h > 1) b.free.push(top);
        };
        const place = (it) => {
          let best = null;
          for (const b of boards) for (let fi = 0; fi < b.free.length; fi++) {
            const fr = b.free[fi];
            for (const o of orients(it)) {
              const fw = o.w + kerf, fh = o.h + kerf;
              if (fw <= fr.w + 1e-6 && fh <= fr.h + 1e-6) {
                const sc = score(fr, fw, fh);
                if (!best || sc < best.sc) best = { b, fi, fr, o, fw, fh, sc };
              }
            }
          }
          if (!best) return false;
          const { b, fi, fr, o, fw, fh } = best;
          b.placements.push({ part: it, x: fr.x, y: fr.y, w: o.w, h: o.h, rot: o.rot });
          split(b, fi, fr, fw, fh);
          return true;
        };
        for (const it of items) {
          if (place(it)) continue;
          nb();
          if (place(it)) continue;
          // 超寬：強制放新板原點
          const b = boards[boards.length - 1]; const o = orients(it)[0];
          b.placements.push({ part: it, x: 0, y: 0, w: o.w, h: o.h, rot: o.rot });
          b.free = [
            { x: o.w + kerf, y: 0, w: boardW - (o.w + kerf), h: boardL },
            { x: 0, y: o.h + kerf, w: boardW, h: boardL - (o.h + kerf) },
          ].filter((r) => r.w > 1 && r.h > 1);
        }
        return boards;
      }

      // shelf（整排同高）裝箱
      function shelf(items) {
        const boards = [];
        const nb = () => { const b = { placements: [], shelfY: 0, shelfH: 0, shelfX: 0 }; boards.push(b); return b; };
        const place = (it) => {
          const cs = orients(it);
          for (const b of boards) for (const c of cs) { const fw = c.w + kerf, fh = c.h + kerf;
            if (fw > boardW + kerf || fh > boardL + kerf) continue;
            if (b.shelfX + fw <= boardW + 0.01 && fh <= b.shelfH + 0.01) { b.placements.push({ part: it, x: b.shelfX, y: b.shelfY, w: c.w, h: c.h, rot: c.rot }); b.shelfX += fw; return true; } }
          for (const b of boards) for (const c of cs) { const fw = c.w + kerf, fh = c.h + kerf;
            if (fw > boardW + kerf || fh > boardL + kerf) continue;
            if (b.shelfY + b.shelfH + fh <= boardL + 0.01) { b.shelfY += b.shelfH; b.shelfH = fh; b.shelfX = 0; b.placements.push({ part: it, x: 0, y: b.shelfY, w: c.w, h: c.h, rot: c.rot }); b.shelfX += fw; return true; } }
          const b = nb(); const c = cs[0]; b.shelfH = c.h + kerf; b.placements.push({ part: it, x: 0, y: 0, w: c.w, h: c.h, rot: c.rot }); b.shelfX = c.w + kerf; return true;
        };
        if (items.length) nb();
        for (const it of items) place(it);
        return boards;
      }

      const byArea = items0.slice().sort((a, b) => (b.L_mm * b.W_mm) - (a.L_mm * a.W_mm));
      const byMax = items0.slice().sort((a, b) => Math.max(b.L_mm, b.W_mm) - Math.max(a.L_mm, a.W_mm));
      const byLen = items0.slice().sort((a, b) => b.L_mm - a.L_mm);
      const shortSide = (fr, fw, fh) => Math.min(fr.w - fw, fr.h - fh);
      const areaFit = (fr, fw, fh) => (fr.w * fr.h) - (fw * fh);
      const cands = [
        guillotine(byArea, shortSide), guillotine(byMax, shortSide),
        guillotine(byArea, areaFit), guillotine(byMax, areaFit),
        shelf(byLen),
      ];
      // 選板數最少；同板數選總利用率最高
      let best = null;
      for (const boards of cands) {
        const used = boards.reduce((s, b) => s + b.placements.reduce((t, p) => t + p.w * p.h, 0), 0);
        if (!best || boards.length < best.boards.length || (boards.length === best.boards.length && used > best.used)) best = { boards, used };
      }
      return best.boards;
    }

    const result = [];
    for (const key in groups) {
      const matKey = key.split('@')[0];
      const thick = +key.split('@')[1];
      const directional = !!(MAT[matKey] && MAT[matKey].directional);
      const boards = packGroup(groups[key].slice(), directional);
      for (const b of boards) {
        const area = b.placements.reduce((s, pl) => s + pl.w * pl.h, 0);
        b.usage = area / (boardW * boardL);
        b.matKey = matKey; b.thick = thick; b.boardW = boardW; b.boardL = boardL;
      }
      result.push({ key, matKey, thick, boards, count: boards.length });
    }

    // 統計
    const totalBoards = result.reduce((s, g) => s + g.count, 0);
    const board18 = result.filter((g) => g.thick >= 15).reduce((s, g) => s + g.count, 0);
    const board4 = result.filter((g) => g.thick < 15).reduce((s, g) => s + g.count, 0);
    const oversize = build.parts.filter((p) => p._oversize);
    return { groups: result, totalBoards, board18, board4, boardW, boardL, kerf, oversize };
  }

  /* 在 canvas 上畫單張母板裁圖 */
  function drawBoard(canvas, board, title) {
    const ctx = canvas.getContext('2d');
    const PAD = 28;
    const availW = canvas.width - PAD * 2;
    const availH = canvas.height - PAD * 2 - 24;
    const scale = Math.min(availW / board.boardW, availH / board.boardL);
    const bw = board.boardW * scale, bh = board.boardL * scale;
    const ox = PAD, oy = PAD + 20;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#7c4a23'; ctx.font = 'bold 13px "Noto Serif TC",serif';
    ctx.fillText(title, PAD, 22);

    // 母板底
    ctx.fillStyle = '#f3ede2'; ctx.strokeStyle = '#c9b48f'; ctx.lineWidth = 1.5;
    ctx.fillRect(ox, oy, bw, bh); ctx.strokeRect(ox, oy, bw, bh);

    const MAT = global.CC.MATERIALS[board.matKey] || {};
    for (const pl of board.placements) {
      const x = ox + pl.x * scale, y = oy + pl.y * scale;
      const w = pl.w * scale, h = pl.h * scale;
      ctx.fillStyle = MAT.base || '#9c7c44';
      ctx.globalAlpha = 0.55; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#5a4a30'; ctx.lineWidth = 1; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      // 木紋方向指示
      ctx.strokeStyle = 'rgba(90,60,30,0.28)';
      if (pl.rot) {
        for (let gx = x + 4; gx < x + w - 2; gx += 5) { ctx.beginPath(); ctx.moveTo(gx, y + 2); ctx.lineTo(gx, y + h - 2); ctx.stroke(); }
      } else {
        for (let gy = y + 4; gy < y + h - 2; gy += 5) { ctx.beginPath(); ctx.moveTo(x + 2, gy); ctx.lineTo(x + w - 2, gy); ctx.stroke(); }
      }
      // 標籤
      ctx.fillStyle = '#2c2620'; ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lbl = `${pl.part.name}`;
      const dim = `${pl.part.L_mm}×${pl.part.W_mm}`;
      if (w > 30 && h > 18) {
        ctx.fillText(lbl, x + w / 2, y + h / 2 - 6);
        ctx.font = '10px sans-serif'; ctx.fillStyle = '#6f665b';
        ctx.fillText(dim, x + w / 2, y + h / 2 + 6);
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
    // 尺規
    ctx.fillStyle = '#9a9085'; ctx.font = '10px sans-serif';
    ctx.fillText(`${board.boardW}mm`, ox + bw / 2 - 16, oy - 4);
    ctx.save(); ctx.translate(ox - 6, oy + bh / 2 + 18); ctx.rotate(-Math.PI / 2);
    ctx.fillText(`${board.boardL}mm`, 0, 0); ctx.restore();
    // 利用率
    ctx.fillStyle = '#b06a36'; ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`利用率 ${(board.usage * 100).toFixed(1)}%`, ox + bw - 86, oy + bh + 14);
  }

  global.CC = global.CC || {};
  global.CC.cutting = { planCuts, drawBoard };

})(window);
