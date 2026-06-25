/* =========================================================================
 *  櫃子計算機 PRO — 模型 / BOM 引擎  (model.js)
 *  單一真實來源：buildCabinet(config) 產出每一片零件的「3D 幾何」與
 *  「裁板尺寸」，3D 預覽、零件表、裁板計畫全部讀同一份資料，永遠同步。
 *
 *  單位約定：UI 與 config 用公分 (cm)；輸出零件給裁板/BOM 用毫米 (mm)；
 *  3D 場景用公尺 (m)。台尺換算 1 尺 = 30.3 cm。
 * ========================================================================= */
(function (global) {
  'use strict';

  const CM2M = 0.01;   // cm -> m (three.js)
  const CM2MM = 10;    // cm -> mm (裁板)
  const TAICHIH = 30.3; // 1 台尺 = 30.3 cm

  /* ---- 花色 / 材質 palette ------------------------------------------- */
  const MATERIALS = {
    whiteoak: { name: '白橡木', base: '#caa86b', grain: '#9c7c44', directional: true,  roughness: 0.62, clearcoat: 0.15 },
    walnut:   { name: '胡桃木', base: '#6e4527', grain: '#3f2414', directional: true,  roughness: 0.55, clearcoat: 0.20 },
    teak:     { name: '柚木',   base: '#b07d4e', grain: '#79522f', directional: true,  roughness: 0.60, clearcoat: 0.15 },
    maple:    { name: '楓木',   base: '#e7d4a7', grain: '#c8ac72', directional: true,  roughness: 0.62, clearcoat: 0.12 },
    cherry:   { name: '櫻桃木', base: '#a8694a', grain: '#7c4327', directional: true,  roughness: 0.55, clearcoat: 0.18 },
    qiuxiang: { name: '秋香木', base: '#c0a25e', grain: '#8f6f31', directional: true,  roughness: 0.60, clearcoat: 0.15 },
    wenge:    { name: '鐵刀木', base: '#463628', grain: '#241910', directional: true,  roughness: 0.50, clearcoat: 0.22 },
    white:    { name: '純白',   base: '#f3f1ea', grain: '#e2dfd4', directional: false, roughness: 0.72, clearcoat: 0.10 },
    black:    { name: '曜黑',   base: '#232328', grain: '#15151a', directional: false, roughness: 0.48, clearcoat: 0.30 },
    grey:     { name: '霧灰',   base: '#9b9990', grain: '#84827a', directional: false, roughness: 0.70, clearcoat: 0.10 },
  };

  /* ---- 預設設定 ------------------------------------------------------ */
  function defaultConfig() {
    return {
      name: 'A 櫃',
      type: 'vertical',     // vertical | horizontal | grid | standard
      W: 90, H: 180, D: 40, // 外尺寸 cm
      t: 1.8,               // 主體板厚 cm (18mm)
      backT: 0.4,           // 背板厚 cm (4mm)
      bandT: 0.3,           // 封邊皮厚 cm (3mm)
      material: 'whiteoak',
      doorMaterial: 'whiteoak',
      shelves: 3,           // 層板數
      vDividers: 0,         // 直立(中立)板數
      gridRows: 3,          // 九宮格列
      gridCols: 3,          // 九宮格行
      plinth: 8,            // 底座/踢腳高 cm (0 = 無)
      doors: 0,             // 門片數 0/1/2
      drawerCount: 0,       // 抽屜列數 (底部抽屜組，直向堆疊)
      drawerCols: 1,        // 抽屜行數 (左右並排)
      drawerZone: 36,       // 抽屜區總高 cm
      fullBack: true,       // 背板滿版 (true) 或內嵌
      kerf: 0.3,            // 鋸路 cm (3mm)
      shelfRecess: 1.0,     // 層板前縮 cm
      boardW: 1220,         // 標準母板寬 mm (4 尺)
      boardL: 2440,         // 標準母板長 mm (8 尺)
    };
  }

  /* ---- 工具 ---------------------------------------------------------- */
  const r1 = (n) => Math.round(n * 10) / 10;
  const mm = (cm) => Math.round(cm * CM2MM);

  let _uid = 0;
  function uid() { return 'p' + (++_uid); }

  /* 建立一片零件。所有輸入為 cm；輸出同時帶 3D(m) 與裁板(mm)。
     sx,sy,sz = 盒子三軸尺寸 cm；x,y,z = 盒子中心 cm。
     face = 'x'|'y'|'z' 主可視面法線軸；grain = 'x'|'y'|'none' 木紋走向。
     band = 封邊邊長 cm（已暴露前緣總長）。*/
  function part(o) {
    const sx = o.sx, sy = o.sy, sz = o.sz;
    // 裁板尺寸：取最大兩軸為 L×W
    const dims = [
      { axis: 'x', v: sx }, { axis: 'y', v: sy }, { axis: 'z', v: sz },
    ].sort((a, b) => b.v - a.v);
    const L = dims[0].v, W = dims[1].v, th = dims[2].v;
    return {
      id: uid(),
      name: o.name,
      role: o.role || o.name,
      materialKey: o.material,
      thickness_mm: mm(th),
      L_mm: mm(L), W_mm: mm(W),
      grainAxis: o.grain || 'none',
      grainOnL: o.grain && o.grain === dims[0].axis,
      size3: [sx * CM2M, sy * CM2M, sz * CM2M],
      pos3: [o.x * CM2M, o.y * CM2M, o.z * CM2M],
      face: o.face || 'z',
      band_cm: o.band || 0,
      group: o.group || 'carcass',
      explode: o.explode || [0, 0, 0],
      qty: 1,
    };
  }

  /* ===================================================================
   *  主建構：buildCabinet(config) -> { parts, meta }
   * =================================================================== */
  function buildCabinet(cfg) {
    _uid = 0;
    const c = Object.assign(defaultConfig(), cfg || {});
    const { t, backT } = c;
    let { W, H, D } = c;
    const p = Math.max(0, c.plinth);
    const base = p;                 // 主體底面 y (踢腳上方)
    const mat = c.material;
    const doorMat = c.doorMaterial || mat;
    const parts = [];

    const innerW = W - 2 * t;
    const innerH = H - 2 * t;
    const backDepth = c.fullBack ? backT : backT;            // 厚度
    const carcassDepth = D;
    const shelfD = Math.max(5, D - backT - c.shelfRecess);   // 層板/直立板深
    const front = D / 2;                                     // 前緣 z

    /* ---- 側板 x2（滿高） ---- */
    parts.push(part({
      name: '左側板', role: 'side', material: mat, group: 'carcass',
      sx: t, sy: H, sz: D, x: -(W / 2 - t / 2), y: base + H / 2, z: 0,
      face: 'x', grain: 'y', band: H, explode: [-1, 0, 0],
    }));
    parts.push(part({
      name: '右側板', role: 'side', material: mat, group: 'carcass',
      sx: t, sy: H, sz: D, x: (W / 2 - t / 2), y: base + H / 2, z: 0,
      face: 'x', grain: 'y', band: H, explode: [1, 0, 0],
    }));

    /* ---- 頂 / 底板（夾在兩側板之間） ---- */
    parts.push(part({
      name: '底板', role: 'bottom', material: mat, group: 'carcass',
      sx: innerW, sy: t, sz: D, x: 0, y: base + t / 2, z: 0,
      face: 'y', grain: 'x', band: innerW, explode: [0, -1, 0],
    }));
    parts.push(part({
      name: '頂板', role: 'top', material: mat, group: 'carcass',
      sx: innerW, sy: t, sz: D, x: 0, y: base + H - t / 2, z: 0,
      face: 'y', grain: 'x', band: innerW, explode: [0, 1, 0],
    }));

    /* ---- 背板（4mm 滿版 / 內嵌） ---- */
    const backW = c.fullBack ? W : innerW;
    const backH = c.fullBack ? H : innerH;
    const backY = c.fullBack ? (base + H / 2) : (base + t + innerH / 2);
    parts.push(part({
      name: '背板', role: 'back', material: mat, group: 'carcass',
      sx: backW, sy: backH, sz: backT,
      x: 0, y: backY, z: -(D / 2 - backT / 2),
      face: 'z', grain: 'none', band: 0, explode: [0, 0, -1.4],
    }));

    /* ---- 內部分區：先決定各要素數量 ---- */
    const nDraw = Math.max(0, c.drawerCount | 0);            // 抽屜列數（直向堆疊）
    const nDrawCols = Math.max(1, (c.drawerCols | 0) || 1);  // 抽屜行數（左右並排）
    let nVert, nShelf;
    if (c.type === 'grid') { nVert = Math.max(0, c.gridCols - 1); nShelf = Math.max(0, c.gridRows - 1); }
    else { nVert = Math.max(0, c.vDividers | 0); nShelf = Math.max(0, c.shelves | 0); }
    const nDoor = Math.max(0, Math.min(2, c.doors | 0));

    /* ---- 抽屜區高度 + 固定中橫板（封住抽屜上方，消除懸空縫隙）---- */
    let drawZone = 0, fixedShelf = false;
    if (nDraw > 0) {
      const hasUpper = (nShelf > 0 || nDoor > 0);   // 抽屜上方還有層板/門 → 需中橫板隔開
      if (hasUpper) { drawZone = Math.min(c.drawerZone, innerH - t - 4); fixedShelf = true; }
      else { drawZone = innerH; }                   // 純抽屜櫃：抽屜填滿內部，頂板即頂蓋，無縫隙
    }
    const drawTopY = base + t + drawZone;            // 抽屜開口上緣
    if (fixedShelf) {
      parts.push(part({
        name: '固定中橫板', role: 'fixshelf', material: mat, group: 'carcass',
        sx: innerW, sy: t, sz: shelfD, x: 0, y: drawTopY + t / 2, z: front - shelfD / 2,
        face: 'y', grain: 'x', band: innerW, explode: [0, 1, 0],
      }));
    }
    const shelfRegionBottom = drawTopY + (fixedShelf ? t : 0);  // 上方層板區下緣
    const shelfRegionTop = base + H - t;                        // 上緣
    const shelfRegionH = Math.max(0, shelfRegionTop - shelfRegionBottom);

    /* ---- 上方層板區：直立(中立)板 ---- */
    const upperRegion = shelfRegionH > 2;            // 上方是否還有可放層板的空間
    const colCount = upperRegion ? (nVert + 1) : 1;
    const vXs = [];
    for (let i = 1; upperRegion && i <= nVert; i++) {
      const x = -W / 2 + t + (innerW) * (i / colCount);
      vXs.push(x);
      parts.push(part({
        name: '中立板', role: 'vdiv', material: mat, group: 'carcass',
        sx: t, sy: shelfRegionH, sz: shelfD,
        x: x, y: (shelfRegionBottom + shelfRegionTop) / 2, z: front - shelfD / 2 - 0,
        face: 'x', grain: 'y', band: shelfRegionH, explode: [Math.sign(x) || 1, 0, 0],
      }));
    }

    /* ---- 層板 / 橫隔板（上方層板區）---- */
    const segEdges = [-W / 2 + t, ...vXs, W / 2 - t];
    for (let s = 1; upperRegion && s <= nShelf; s++) {
      const y = shelfRegionBottom + shelfRegionH * (s / (nShelf + 1));
      for (let col = 0; col < colCount; col++) {
        const xL = segEdges[col] + (col === 0 ? 0 : t / 2);
        const xR = segEdges[col + 1] - (col === colCount - 1 ? 0 : t / 2);
        const segW = xR - xL;
        const xc = (xL + xR) / 2;
        parts.push(part({
          name: (c.type === 'horizontal' ? '橫隔板' : '層板'),
          role: 'shelf', material: mat, group: 'carcass',
          sx: segW, sy: t, sz: shelfD,
          x: xc, y: y, z: front - shelfD / 2,
          face: 'y', grain: 'x', band: segW, explode: [0, 1, 0],
        }));
      }
    }

    /* ---- 抽屜組（底部，支援 列×行 並排）---- */
    const drawerMeshes = [];
    const totalDrawers = nDraw * nDrawCols;
    if (nDraw > 0) {
      const clr = 1.3;                                 // 滑軌單邊間隙
      const reveal = 0.3;                              // 抽頭間預留縫
      const openW = (innerW - (nDrawCols - 1) * t) / nDrawCols;  // 每行開口寬
      const rowH = drawZone / nDraw;                   // 每列開口高
      const boxD = Math.max(10, D - backT - 2);
      const cz = front - boxD / 2 - 0.2;
      const leftInner = -W / 2 + t;
      // 抽屜並排時的中間立板
      for (let j = 1; j < nDrawCols; j++) {
        const xv = leftInner + j * openW + (j - 0.5) * t;
        parts.push(part({
          name: '抽屜立板', role: 'drawervdiv', material: mat, group: 'carcass',
          sx: t, sy: drawZone, sz: shelfD, x: xv, y: base + t + drawZone / 2, z: front - shelfD / 2,
          face: 'x', grain: 'y', band: drawZone, explode: [Math.sign(xv) || 1, 0, 0],
        }));
      }
      let di = 0;
      for (let r = 0; r < nDraw; r++) {
        const openY = base + t + rowH * r;             // 該列開口下緣
        const cy = openY + rowH / 2;
        const bh = rowH - 2.6;                          // 抽箱高
        for (let cc = 0; cc < nDrawCols; cc++) {
          const xk = leftInner + cc * (openW + t) + openW / 2;  // 該格中心 x
          const boxW = openW - 2 * clr;
          const g = 'drawer' + di; di++;
          for (const sgn of [-1, 1]) {
            parts.push(part({
              name: '抽牆(側)', role: 'drawerwall', material: mat, group: g,
              sx: t, sy: bh, sz: boxD, x: xk + sgn * (boxW / 2 - t / 2), y: cy, z: cz,
              face: 'x', grain: 'y', band: bh, explode: [0, 0, 1.2],
            }));
          }
          for (const sgn of [-1, 1]) {
            parts.push(part({
              name: '抽牆(前後)', role: 'drawerwall', material: mat, group: g,
              sx: boxW - 2 * t, sy: bh, sz: t, x: xk, y: cy, z: cz + sgn * (boxD / 2 - t / 2),
              face: 'z', grain: 'y', band: 0, explode: [0, 0, 1.2],
            }));
          }
          parts.push(part({
            name: '抽底板', role: 'drawerbottom', material: mat, group: g,
            sx: boxW - 2 * t, sy: backT, sz: boxD - 2 * t, x: xk, y: openY + 1.0, z: cz,
            face: 'y', grain: 'none', band: 0, explode: [0, 0, 1.2],
          }));
          const fW = openW - reveal, fH = rowH - reveal;  // 抽頭（封 4 邊，留縫）
          parts.push(part({
            name: '抽頭', role: 'drawerfront', material: doorMat, group: g,
            sx: fW, sy: fH, sz: t, x: xk, y: cy, z: front + t / 2,
            face: 'z', grain: 'y', band: 2 * (fW + fH), explode: [0, 0, 1.6],
          }));
          drawerMeshes.push(g);
        }
      }
    }

    /* ---- 門片（覆蓋抽屜上方開口；無抽屜時覆蓋整個內部）---- */
    let doorH = 0;
    if (nDoor > 0) {
      const doorRegionBottom = shelfRegionBottom;          // 抽屜上方（含固定中橫板之上）
      const doorRegionH = (base + H - t) - doorRegionBottom;
      doorH = doorRegionH - 0.6;
      const totalW = innerW - 0.6;
      const dW = totalW / nDoor;
      for (let i = 0; i < nDoor; i++) {
        const xc = -totalW / 2 + dW * (i + 0.5);
        parts.push(part({
          name: '門片', role: 'door', material: doorMat, group: 'door' + i,
          sx: dW - (nDoor > 1 ? 0.3 : 0), sy: doorH, sz: t,
          x: xc, y: doorRegionBottom + doorRegionH / 2, z: front + t / 2,
          face: 'z', grain: 'y', band: 2 * (dW + doorH), explode: [0, 0, 1.6],
        }));
      }
    }

    /* ---- 踢腳 / 底座 ---- */
    if (p > 0) {
      parts.push(part({
        name: '踢腳板', role: 'plinth', material: mat, group: 'plinth',
        sx: W - 2 * t, sy: p, sz: t,
        x: 0, y: p / 2, z: D / 2 - t - 2,
        face: 'z', grain: 'x', band: 0, explode: [0, -1.2, 0],
      }));
    }

    /* ---- 五金配件清單 ---- */
    const movableShelves = upperRegion ? nShelf * colCount : 0;
    const pickRail = (d) => (d <= 30 ? '25cm' : d <= 40 ? '35cm' : d <= 50 ? '45cm' : '55cm');
    const hingesPer = doorH < 90 ? 2 : doorH < 160 ? 3 : doorH < 200 ? 4 : 5;
    const backPerim = 2 * (backW + backH);
    const legs = p > 0 ? (W > 120 ? 6 : 4) : 0;
    const joints = 8 + (movableShelves + nVert + (fixedShelf ? 1 : 0) + (nDrawCols - 1)) * 4;
    const hardware = [];
    if (totalDrawers) hardware.push({ name: '三節滑軌', qty: totalDrawers, unit: '組', spec: pickRail(D) + ' 滾珠靜音' });
    if (totalDrawers) hardware.push({ name: '抽屜取手', qty: totalDrawers, unit: '個', spec: '把手或鋁把' });
    if (nDoor) hardware.push({ name: '西德鉸鏈', qty: nDoor * hingesPer, unit: '個', spec: hingesPer + ' 個/門 · 緩衝' });
    if (nDoor) hardware.push({ name: '門用把手', qty: nDoor, unit: '個', spec: '' });
    if (nDoor) hardware.push({ name: '門碰/磁吸', qty: nDoor, unit: '個', spec: '' });
    if (movableShelves) hardware.push({ name: '層板粒', qty: movableShelves * 4, unit: '顆', spec: '活動層板支撐' });
    hardware.push({ name: '背板釘', qty: Math.ceil(backPerim / 15), unit: '支', spec: '固定背板' });
    if (legs) hardware.push({ name: '調整腳', qty: legs, unit: '個', spec: '可調水平' });
    hardware.push({ name: '木螺絲 / 組裝五金', qty: joints, unit: '支', spec: '結構鎖點' });

    /* ---- 統計 ---- */
    const bandTotalCM = parts.reduce((s, x) => s + (x.band_cm || 0), 0);
    const strip8 = TAICHIH * 8; // 8 尺 ≈ 242.4cm（原站以 240 計，這裡用實際 242.4）
    const meta = {
      outer: { W, H, D }, inner: { W: innerW, H: innerH },
      thickness: { body: t * 10, back: backT * 10, band: c.bandT * 10 },
      counts: {
        side: 2, shelf: movableShelves, vdiv: nVert,
        drawer: totalDrawers, drawerRows: nDraw, drawerCols: nDrawCols, door: nDoor,
        fixedShelf: fixedShelf ? 1 : 0,
      },
      banding: {
        totalCM: r1(bandTotalCM),
        totalM: r1(bandTotalCM / 100),
        strips8chih: Math.ceil(bandTotalCM / strip8),
        stripLenCM: r1(strip8),
      },
      hardware,
      drawerGroups: drawerMeshes,
      taichih: TAICHIH,
    };

    return { parts, meta, config: c };
  }

  /* ---- 暴露 ---- */
  global.CC = global.CC || {};
  global.CC.MATERIALS = MATERIALS;
  global.CC.defaultConfig = defaultConfig;
  global.CC.buildCabinet = buildCabinet;
  global.CC.units = { CM2M, CM2MM, TAICHIH };
  global.CC.helpers = { r1, mm };

})(window);
