/* =========================================================================
 *  木作計算機集 (calculators.js)
 *  資料驅動：每個計算機定義 fields + compute + diagram，由通用 renderCalc 呈現。
 *  全部為標準幾何 / 木作工法公式，獨立實作。
 * ========================================================================= */
(function (global) {
  'use strict';
  const r1 = (n) => Math.round(n * 10) / 10;
  const r2 = (n) => Math.round(n * 100) / 100;
  const deg = (rad) => rad * 180 / Math.PI;
  const CHIH = 303 * 303;          // 1 才 = 30.3cm × 30.3cm
  const PING = 181.8 * 181.8;      // 1 坪 ≈ 6尺 × 6尺

  function svg(inner, vb) { return `<svg viewBox="${vb || '0 0 340 220'}" style="width:100%;height:auto;background:#fff;border:1px solid var(--line);border-radius:8px;display:block">${inner}</svg>`; }
  const txt = (x, y, s, o) => `<text x="${x}" y="${y}" font-size="${(o && o.s) || 11}" text-anchor="${(o && o.a) || 'middle'}" fill="${(o && o.c) || '#6f665b'}">${s}</text>`;

  const CALCS = [

    /* ---------- 直角三角形 ---------- */
    {
      id: 'triangle', icon: '📐', name: '直角三角形', blurb: '兩股求斜邊、角度、面積；切斜料、放樣常用。',
      fields: [
        { k: 'a', label: '一股 a (cm)', def: 90, tip: '直角的一邊（底）。' },
        { k: 'b', label: '另一股 b (cm)', def: 120, tip: '直角的另一邊（高）。' },
      ],
      compute(v) {
        const a = v.a, b = v.b;
        const c = Math.hypot(a, b);
        const A = deg(Math.atan2(b, a)), B = 90 - A;
        return {
          c, a, b,
          rows: [
            { k: '斜邊 c', v: r2(c) + ' cm', hl: true },
            { k: '角 A（對 b）', v: r1(A) + '°' },
            { k: '角 B（對 a）', v: r1(B) + '°' },
            { k: '面積', v: r1(a * b / 2) + ' cm²' },
            { k: '周長', v: r1(a + b + c) + ' cm' },
          ],
        };
      },
      diagram(v, o) {
        const s = Math.min(250 / Math.max(v.a, 1), 150 / Math.max(v.b, 1));
        const aw = v.a * s, bh = v.b * s, x0 = 50, y0 = 185;
        return svg(`
          <polygon points="${x0},${y0} ${x0 + aw},${y0} ${x0},${y0 - bh}" fill="#e7c98a" stroke="#7c4a23" stroke-width="2"/>
          <path d="M${x0 + 12},${y0} L${x0 + 12},${y0 - 12} L${x0},${y0 - 12}" fill="none" stroke="#7c4a23" stroke-width="1.5"/>
          ${txt(x0 + aw / 2, y0 + 16, 'a = ' + v.a)}
          ${txt(x0 - 8, y0 - bh / 2, 'b = ' + v.b, { a: 'end' })}
          ${txt(x0 + aw / 2 + 14, y0 - bh / 2 - 6, 'c = ' + r2(o.c), { c: '#b06a36' })}`);
      },
    },

    /* ---------- 橢圓 / 放樣 ---------- */
    {
      id: 'ellipse', icon: '⬭', name: '橢圓', blurb: '面積、周長與「兩釘＋繩」放樣參數（畫桌面、拱窗）。',
      fields: [
        { k: 'a', label: '長半徑 a (cm)', def: 60, tip: '長軸的一半。' },
        { k: 'b', label: '短半徑 b (cm)', def: 40, tip: '短軸的一半。' },
      ],
      compute(v) {
        let a = Math.max(v.a, v.b), b = Math.min(v.a, v.b);
        const area = Math.PI * a * b;
        const h = ((a - b) / (a + b)) ** 2;
        const per = Math.PI * (a + b) * (1 + 3 * h / (10 + Math.sqrt(4 - 3 * h))); // Ramanujan II
        const c = Math.sqrt(Math.max(0, a * a - b * b));
        return {
          a, b,
          rows: [
            { k: '面積', v: r1(area) + ' cm²', hl: true },
            { k: '周長（近似）', v: r1(per) + ' cm' },
            { k: '放樣兩釘間距 2c', v: r2(2 * c) + ' cm' },
            { k: '放樣繩長 2a', v: r2(2 * a) + ' cm' },
          ],
          notes: ['放樣法：在長軸上釘兩釘相距 2c，套一條長 2a 的繩，筆拉緊繞一圈即得橢圓。'],
        };
      },
      diagram(v, o) {
        const s = Math.min(140 / Math.max(o.a, 1), 90 / Math.max(o.b, 1));
        const cx = 170, cy = 110, rx = o.a * s, ry = o.b * s;
        const c = Math.sqrt(Math.max(0, o.a * o.a - o.b * o.b)) * s;
        return svg(`
          <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#f3ead9" stroke="#7c4a23" stroke-width="2"/>
          <line x1="${cx - rx}" y1="${cy}" x2="${cx + rx}" y2="${cy}" stroke="#caa86b" stroke-width="1"/>
          <circle cx="${cx - c}" cy="${cy}" r="3" fill="#b06a36"/><circle cx="${cx + c}" cy="${cy}" r="3" fill="#b06a36"/>
          ${txt(cx, cy + ry + 16, '2a = ' + r1(2 * o.a))}
          ${txt(cx, cy - 6, '焦點', { c: '#b06a36' })}`);
      },
    },

    /* ---------- 樓梯 ---------- */
    {
      id: 'stairs', icon: '🪜', name: '木作樓梯', blurb: '樓高自動分級，算級高/級深/斜板長/傾角，並檢查舒適度。',
      fields: [
        { k: 'rise', label: '樓高（總垂直高 cm）', def: 280, tip: '上下樓層完成面之間的垂直高度。' },
        { k: 'run', label: '可用水平長（cm，0=自動）', def: 0, tip: '樓梯佔的水平深度；填 0 由舒適公式自動估級深。' },
        { k: 'ideal', label: '理想級高（cm）', def: 18, tip: '每階高度目標，住宅常用 17~19cm。' },
      ],
      compute(v) {
        const n = Math.max(1, Math.round(v.rise / Math.max(v.ideal, 1)));
        const riser = v.rise / n;
        let tread = v.run > 0 ? v.run / Math.max(1, n - 1) : (63 - 2 * riser);
        tread = Math.max(15, tread);
        const horiz = (n - 1) * tread;
        const stringer = Math.hypot(v.rise, horiz);
        const ang = deg(Math.atan2(v.rise, Math.max(horiz, 1)));
        const comfort = 2 * riser + tread;
        let warn = null;
        if (riser > 19 || riser < 14) warn = `級高 ${r1(riser)}cm 偏${riser > 19 ? '高' : '低'}（建議 14~19cm）`;
        else if (tread < 22) warn = `級深 ${r1(tread)}cm 偏淺（建議 ≥ 24cm）`;
        else if (comfort < 60 || comfort > 66) warn = `2×級高+級深 = ${r1(comfort)}cm，舒適區約 60~66cm`;
        return {
          n, riser, tread, horiz, rise: v.rise,
          rows: [
            { k: '級數', v: n + ' 階', hl: true },
            { k: '實際級高', v: r2(riser) + ' cm' },
            { k: '級深', v: r2(tread) + ' cm' },
            { k: '斜板長（單側龍骨）', v: r1(stringer) + ' cm' },
            { k: '傾斜角', v: r1(ang) + '°' },
            { k: '2×級高+級深', v: r1(comfort) + ' cm' },
          ],
          warn,
        };
      },
      diagram(v, o) {
        const n = Math.min(o.n, 14), s = Math.min(260 / Math.max(o.horiz, 1), 170 / Math.max(o.rise, 1));
        const tw = o.tread * s, th = o.riser * s, x0 = 40, y0 = 195;
        let p = `M${x0},${y0}`;
        for (let i = 0; i < n; i++) p += ` v${-th} h${tw}`;
        return svg(`
          <path d="${p}" fill="none" stroke="#7c4a23" stroke-width="2"/>
          <line x1="${x0}" y1="${y0}" x2="${x0 + n * tw}" y2="${y0 - n * th}" stroke="#b06a36" stroke-width="1.5" stroke-dasharray="4 3"/>
          ${txt(x0 + n * tw / 2, y0 + 16, '級深 ' + r1(o.tread) + 'cm')}
          ${txt(x0 - 6, y0 - n * th / 2, '樓高', { a: 'end' })}`, '0 0 340 215');
      },
    },

    /* ---------- 拉門 ---------- */
    {
      id: 'slidingdoor', icon: '🚪', name: '拉門', blurb: '開口分配門片寬度（含重疊），算軌道長與全開淨寬。',
      fields: [
        { k: 'W', label: '開口總寬 (cm)', def: 240, tip: '門洞的左右淨寬。' },
        { k: 'n', label: '門片數', def: 2, tip: '幾片門板。' },
        { k: 'ov', label: '相鄰重疊 (cm)', def: 2, tip: '相鄰門片關起來時互相重疊的量，常 2~3cm。' },
      ],
      compute(v) {
        const n = Math.max(1, Math.round(v.n));
        const panelW = (v.W + (n - 1) * v.ov) / n;
        const clear = v.W - panelW;     // 推到一邊堆疊時的淨開口（單片寬被擋）
        return {
          n, panelW, W: v.W,
          rows: [
            { k: '每片門寬', v: r2(panelW) + ' cm', hl: true },
            { k: '門片數', v: n + ' 片' },
            { k: '軌道長', v: r1(v.W) + ' cm' },
            { k: '全開淨寬（堆疊）', v: r1(clear) + ' cm' },
            { k: '門片總面積比', v: r1(n * panelW / v.W * 100) + '%' },
          ],
          notes: ['每片寬 = (開口 + (片數−1)×重疊) ÷ 片數。軌道與五金另計。'],
        };
      },
      diagram(v, o) {
        const s = 300 / Math.max(v.W, 1), pw = o.panelW * s, x0 = 20, y = 90;
        let r = '';
        for (let i = 0; i < Math.min(o.n, 6); i++) {
          const x = x0 + i * (pw - (v.ov * s)) ;
          r += `<rect x="${x}" y="${y - i * 6}" width="${pw}" height="60" rx="2" fill="#e7c98a" stroke="#7c4a23" stroke-width="1.5" opacity="0.92"/>`;
        }
        return svg(`<line x1="${x0}" y1="${y - 8}" x2="${x0 + 300}" y2="${y - 8}" stroke="#b06a36" stroke-width="2"/>${r}${txt(170, 185, '開口 ' + v.W + 'cm · 每片 ' + r1(o.panelW) + 'cm')}`, '0 0 340 210');
      },
    },

    /* ---------- 包梁 ---------- */
    {
      id: 'beam', icon: '🪵', name: '包梁', blurb: '梁下凸尺寸算 ㄇ字三面包板（底板+兩側板）用料。',
      fields: [
        { k: 'bw', label: '梁寬 (cm)', def: 20, tip: '梁的水平寬度。' },
        { k: 'bh', label: '梁下凸高 (cm)', def: 30, tip: '梁突出天花板下方的高度。' },
        { k: 't', label: '板厚 (cm)', def: 1.8, tip: '包板厚度，常 1.8cm。' },
        { k: 'len', label: '梁長 (cm)', def: 300, tip: '要包覆的梁長度。' },
      ],
      compute(v) {
        const sideH = v.bh;                 // 側板高（貼到天花）
        const bottomW = v.bw + 2 * v.t;     // 底板蓋住兩側板下緣
        const sideArea = 2 * sideH * v.len;
        const bottomArea = bottomW * v.len;
        const total = sideArea + bottomArea;
        return {
          bw: v.bw, bh: v.bh, t: v.t,
          rows: [
            { k: '側板 ×2', v: `${r1(sideH)} × ${r1(v.len)} cm`, hl: true },
            { k: '底板 ×1', v: `${r1(bottomW)} × ${r1(v.len)} cm`, hl: true },
            { k: '展開總寬', v: r1(v.bw + 2 * v.bh) + ' cm' },
            { k: '用板面積', v: r1(total / 10000) + ' m²' },
            { k: '才數', v: r1(total / CHIH) + ' 才' },
          ],
          notes: ['側板貼天花、底板由下蓋住兩側板下緣；外露邊建議封邊。'],
        };
      },
      diagram(v) {
        const s = Math.min(120 / Math.max(v.bw, 1), 90 / Math.max(v.bh, 1));
        const w = v.bw * s, h = v.bh * s, t = Math.max(4, v.t * s), cx = 170, top = 50;
        return svg(`
          <rect x="${cx - w / 2 - t}" y="${top}" width="${w + 2 * t}" height="${h}" fill="#caa86b" opacity="0.35"/>
          <rect x="${cx - w / 2 - t}" y="${top}" width="${t}" height="${h}" fill="#e7c98a" stroke="#7c4a23"/>
          <rect x="${cx + w / 2}" y="${top}" width="${t}" height="${h}" fill="#e7c98a" stroke="#7c4a23"/>
          <rect x="${cx - w / 2 - t}" y="${top + h}" width="${w + 2 * t}" height="${t}" fill="#e7c98a" stroke="#7c4a23"/>
          <line x1="0" y1="${top}" x2="340" y2="${top}" stroke="#9a9085" stroke-dasharray="3 3"/>
          ${txt(cx, top - 6, '天花板')}
          ${txt(cx, top + h + t + 18, '梁寬 ' + v.bw + ' · 凸高 ' + v.bh + 'cm')}`, '0 0 340 200');
      },
    },

    /* ---------- 天花板 ---------- */
    {
      id: 'ceiling', icon: '🔲', name: '天花板', blurb: '房間尺寸算角材支數/總長與面板張數、坪數與才數。',
      fields: [
        { k: 'L', label: '房間長 (cm)', def: 360 },
        { k: 'W', label: '房間寬 (cm)', def: 300 },
        { k: 'sp', label: '角材間距 (cm)', def: 30.3, tip: '吊筋/角材中心間距，常 1 尺 = 30.3cm。' },
        { k: 'bw', label: '面板寬 (cm)', def: 90, tip: '矽酸鈣板/夾板寬，常 3尺=90。' },
        { k: 'bl', label: '面板長 (cm)', def: 180, tip: '面板長，常 6尺=180。' },
      ],
      compute(v) {
        const area = v.L * v.W;
        const runs = Math.floor(v.W / Math.max(v.sp, 1)) + 1;
        const furringLen = runs * v.L;
        const boards = Math.ceil(area / (v.bw * v.bl));
        return {
          L: v.L, W: v.W, sp: v.sp,
          rows: [
            { k: '天花面積', v: r2(area / PING) + ' 坪', hl: true },
            { k: '角材（主向）', v: `${runs} 支 · 共 ${r1(furringLen / 100)} m` },
            { k: '面板張數', v: boards + ' 張', hl: true },
            { k: '面積才數', v: r1(area / CHIH) + ' 才' },
          ],
          notes: ['面板張數未扣損耗；交丁/收邊請另抓 5~10% 餘料。'],
        };
      },
      diagram(v, o) {
        const s = Math.min(280 / Math.max(v.L, 1), 150 / Math.max(v.W, 1));
        const w = v.L * s, h = v.W * s, x0 = 30, y0 = 30;
        let g = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#f3ead9" stroke="#7c4a23" stroke-width="2"/>`;
        const step = v.sp * s;
        for (let x = x0 + step; x < x0 + w; x += step) g += `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y0 + h}" stroke="#caa86b" stroke-width="1"/>`;
        return svg(g + txt(x0 + w / 2, y0 + h + 16, v.L + ' × ' + v.W + ' cm'), '0 0 340 210');
      },
    },

    /* ---------- 壁板 ---------- */
    {
      id: 'wallpanel', icon: '🧱', name: '壁板', blurb: '牆面用直向板條：算片數、末片寬、面積與才數。',
      fields: [
        { k: 'W', label: '牆寬 (cm)', def: 300 },
        { k: 'H', label: '牆高 (cm)', def: 240 },
        { k: 'pw', label: '板條寬 (cm)', def: 30 },
        { k: 'gap', label: '板縫 (cm)', def: 0.3 },
      ],
      compute(v) {
        const unit = v.pw + v.gap;
        const n = Math.ceil(v.W / unit);
        const last = v.W - (n - 1) * unit;
        const area = v.W * v.H;
        return {
          W: v.W, H: v.H, pw: v.pw,
          rows: [
            { k: '板條數', v: n + ' 片', hl: true },
            { k: '每片長', v: r1(v.H) + ' cm' },
            { k: '末片寬', v: r1(Math.max(0, last)) + ' cm' },
            { k: '牆面積', v: r2(area / PING) + ' 坪' },
            { k: '才數', v: r1(area / CHIH) + ' 才' },
          ],
        };
      },
      diagram(v, o) {
        const s = 280 / Math.max(v.W, 1), unit = (v.pw + v.gap) * s, ph = Math.min(150, v.H * s);
        const x0 = 30, y0 = 30, n = Math.min(o.rows ? Math.ceil(v.W / (v.pw + v.gap)) : 0, 30);
        let g = '';
        for (let i = 0; i < n; i++) g += `<rect x="${x0 + i * unit}" y="${y0}" width="${Math.max(2, v.pw * s)}" height="${ph}" fill="#e7c98a" stroke="#7c4a23" stroke-width="0.8"/>`;
        return svg(g + txt(x0 + 140, y0 + ph + 16, v.W + ' × ' + v.H + ' cm · ' + n + ' 片'), '0 0 340 210');
      },
    },

    /* ---------- 圓弧放樣 ---------- */
    {
      id: 'arc', icon: '🌙', name: '圓弧放樣', blurb: '弦長＋拱高求半徑、弧長、圓心角，並給放樣偏移座標。',
      fields: [
        { k: 'chord', label: '弦長 (cm)', def: 120, tip: '弧兩端點的直線距離。' },
        { k: 'rise', label: '拱高/矢高 (cm)', def: 20, tip: '弧中點離弦的垂直高度。' },
      ],
      compute(v) {
        const ch = v.chord, ri = Math.max(0.1, v.rise);
        const R = (ch * ch / 4 + ri * ri) / (2 * ri);
        const theta = 2 * Math.asin(Math.min(1, ch / (2 * R)));
        const arc = R * theta;
        // 放樣偏移：沿弦每等分，量到弧的垂直高
        const div = 6, pts = [];
        for (let i = 0; i <= div; i++) {
          const x = -ch / 2 + ch * i / div;
          const y = Math.sqrt(Math.max(0, R * R - x * x)) - (R - ri);
          pts.push({ x: r1(ch * i / div), y: r1(y) });
        }
        return {
          R, ch, ri, pts,
          rows: [
            { k: '半徑 R', v: r1(R) + ' cm', hl: true },
            { k: '弧長', v: r1(arc) + ' cm' },
            { k: '圓心角', v: r1(deg(theta)) + '°' },
          ],
          notes: ['放樣偏移（自弦左端起，每 ' + r1(ch / 6) + 'cm 量垂直高）：<br>' +
            pts.map((p) => `${p.x}→<b>${p.y}</b>`).join('　')],
        };
      },
      diagram(v, o) {
        const s = Math.min(280 / Math.max(o.ch, 1), 150 / Math.max(o.ri + 6, 1));
        const cw = o.ch * s, rh = o.ri * s, x0 = (340 - cw) / 2, yb = 175;
        const R = o.R * s, cx = 170, cyc = yb - rh + R;
        const sweepX1 = x0, sweepX2 = x0 + cw;
        return svg(`
          <path d="M${sweepX1},${yb} A${R},${R} 0 0 1 ${sweepX2},${yb}" fill="none" stroke="#7c4a23" stroke-width="2.5"/>
          <line x1="${x0}" y1="${yb}" x2="${x0 + cw}" y2="${yb}" stroke="#caa86b" stroke-width="1.5"/>
          <line x1="${cx}" y1="${yb}" x2="${cx}" y2="${yb - rh}" stroke="#b06a36" stroke-width="1.5"/>
          ${txt(cx, yb + 16, '弦 ' + o.ch + 'cm')}
          ${txt(cx + 8, yb - rh / 2, '拱高 ' + o.ri, { a: 'start', c: '#b06a36' })}`, '0 0 340 200');
      },
    },

  ];

  /* ---------- 通用呈現 ---------- */
  function renderCalc(calc, container) {
    const fields = calc.fields.map((f) =>
      `<label class="field"><span>${f.label}${f.tip ? ` <span class="help" data-tip="${f.tip}">?</span>` : ''}</span>
       <input class="inp" type="number" step="any" value="${f.def}" data-k="${f.k}"></label>`).join('');
    container.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div class="card card-pad">
          <div class="section-head"><span class="step-badge">${calc.icon}</span><span class="section-title">${calc.name}計算機</span></div>
          <p class="section-sub">${calc.blurb}</p>
          <div>${fields}</div>
        </div>
        <div class="card card-pad">
          <h3 class="card-title">計算結果</h3>
          <div data-result class="text-sm"></div>
          <div data-diagram class="mt-3"></div>
        </div>
      </div>`;
    const inputs = Array.from(container.querySelectorAll('[data-k]'));
    const recompute = () => {
      const v = {}; inputs.forEach((i) => { v[i.dataset.k] = parseFloat(i.value) || 0; });
      let out; try { out = calc.compute(v); } catch (e) { out = { rows: [{ k: '輸入有誤', v: e.message }] }; }
      container.querySelector('[data-result]').innerHTML =
        (out.rows || []).map((r) => `<div class="flex justify-between py-1.5" style="border-bottom:1px solid var(--line-2)">
           <span style="color:var(--ink-2)">${r.k}</span>
           <span style="font-weight:700;${r.hl ? 'color:var(--accent-i);font-size:16px' : 'color:var(--ink)'}">${r.v}</span></div>`).join('')
        + (out.notes ? out.notes.map((n) => `<p class="hint">${n}</p>`).join('') : '')
        + (out.warn ? `<p class="hint" style="color:var(--warn)">⚠ ${out.warn}</p>` : '');
      container.querySelector('[data-diagram]').innerHTML = calc.diagram ? calc.diagram(v, out) : '';
    };
    inputs.forEach((i) => i.addEventListener('input', recompute));
    recompute();
  }

  global.CC = global.CC || {};
  global.CC.CALCS = CALCS;
  global.CC.renderCalc = renderCalc;

})(window);
