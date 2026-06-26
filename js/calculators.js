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
  const CHIH = 30.3 * 30.3;        // 面積才 = 1尺×1尺 = 30.3cm × 30.3cm = 918.09 cm²（本檔面積一律 cm²）
  const PING = 181.818 * 181.818;  // 1 坪 = 6尺×6尺 ≈ 33057.85 cm²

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

    /* ---------- 才積 / 材積 ---------- */
    {
      id: 'boardfeet', icon: '🪚', name: '才積/材積', blurb: '實木一才＝1寸×1寸×1尺；算角材/原木材積與材料費。',
      fields: [
        { k: 'w', label: '寬 (cm)', def: 10 }, { k: 't', label: '厚 (cm)', def: 5 },
        { k: 'l', label: '長 (cm)', def: 300 }, { k: 'qty', label: '數量 (支)', def: 1 },
        { k: 'price', label: '單價 (元/才，0=不算)', def: 0 },
      ],
      compute(v) {
        const vol = v.w * v.t * v.l, chih = vol / 278.18, tot = chih * Math.max(1, v.qty), bf = vol / 2359.7;
        return {
          w: v.w, t: v.t, l: v.l,
          rows: [
            { k: '單支材積', v: r2(chih) + ' 才', hl: true },
            { k: '總材積 ×' + Math.max(1, v.qty), v: r2(tot) + ' 才', hl: true },
            { k: '換算 board feet', v: r2(bf * Math.max(1, v.qty)) + ' bf' },
            { k: '總體積', v: r1(vol * Math.max(1, v.qty) / 1000) + ' L' },
          ].concat(v.price > 0 ? [{ k: '材料費', v: '$' + Math.round(tot * v.price).toLocaleString() }] : []),
          notes: ['台才：1 才 = 1台寸×1台寸×1台尺 = 3.03×3.03×30.3 cm³。'],
        };
      },
      diagram(v) { return svg(`<rect x="40" y="70" width="260" height="60" rx="3" fill="#e7c98a" stroke="#7c4a23" stroke-width="2"/>${txt(170, 160, '寬 ' + v.w + ' × 厚 ' + v.t + ' × 長 ' + v.l + ' cm')}`, '0 0 340 185'); },
    },

    /* ---------- 等分間距 ---------- */
    {
      id: 'spacing', icon: '📍', name: '等分間距', blurb: '在總長內等距排放 n 個物件，算間隙與每個放樣位置。',
      fields: [
        { k: 'L', label: '總長 (cm)', def: 200 }, { k: 'n', label: '物件數', def: 5 },
        { k: 'w', label: '每物件寬 (cm，0=線)', def: 0 },
      ],
      compute(v) {
        const n = Math.max(1, Math.round(v.n)), gap = (v.L - n * v.w) / (n + 1);
        const centers = []; for (let i = 1; i <= n; i++) centers.push(r1(gap * i + v.w * (i - 1) + v.w / 2));
        return {
          gap, n, w: v.w, L: v.L,
          rows: [
            { k: '間隙（含兩端）', v: r2(gap) + ' cm', hl: true },
            { k: '物件數', v: n + ' 個' },
            { k: '各中心位置', v: centers.join(', ') + ' cm' },
          ],
          warn: gap < 0 ? '物件總寬已超過總長' : null,
          notes: ['間隙 =（總長 − 物件數×寬）÷（物件數＋1），兩端與物件間皆等距。'],
        };
      },
      diagram(v, o) {
        const n = Math.min(o.n, 14), x0 = 20, W = 300, s = W / Math.max(v.L, 1), gap = Math.max(2, o.gap * s), w = Math.max(3, v.w * s);
        let r = '', x = x0 + gap; for (let i = 0; i < n; i++) { r += `<rect x="${x}" y="92" width="${w}" height="36" fill="#e7c98a" stroke="#7c4a23"/>`; x += w + gap; }
        return svg(`<line x1="${x0}" y1="110" x2="${x0 + W}" y2="110" stroke="#caa86b"/>${r}${txt(170, 165, '總長 ' + v.L + ' · 間隙 ' + r1(o.gap) + 'cm')}`, '0 0 340 190');
      },
    },

    /* ---------- 多邊形斜切 ---------- */
    {
      id: 'polygon', icon: '⬡', name: '多邊形斜切', blurb: 'N 邊框/箱的斜切角、內角與尺寸（相框、六角箱）。',
      fields: [{ k: 'N', label: '邊數', def: 6 }, { k: 'side', label: '邊長 (cm)', def: 30 }],
      compute(v) {
        const N = Math.max(3, Math.round(v.N)), miter = 180 / N, inner = (N - 2) * 180 / N;
        const dia = v.side / Math.sin(Math.PI / N), apo = v.side / (2 * Math.tan(Math.PI / N));
        const area = N * v.side * v.side / (4 * Math.tan(Math.PI / N));
        return {
          N,
          rows: [
            { k: '每邊斜切角', v: r1(miter) + '°', hl: true },
            { k: '內角', v: r1(inner) + '°' },
            { k: '外接圓直徑', v: r1(dia) + ' cm' },
            { k: '內切圓直徑', v: r1(2 * apo) + ' cm' },
            { k: '面積', v: r1(area) + ' cm²' },
          ],
          notes: ['鋸台角度設 ' + r1(miter) + '°（自 90° 量）；相框 N=4→45°、六角 N=6→30°。'],
        };
      },
      diagram(v, o) {
        const N = o.N, R = 72, cx = 170, cy = 105; let p = '';
        for (let i = 0; i < N; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / N; p += `${r1(cx + R * Math.cos(a))},${r1(cy + R * Math.sin(a))} `; }
        return svg(`<polygon points="${p}" fill="#f3ead9" stroke="#7c4a23" stroke-width="2"/>${txt(cx, cy + 4, N + ' 邊')}`, '0 0 340 210');
      },
    },

    /* ---------- 複合斜切 ---------- */
    {
      id: 'compound', icon: '📦', name: '複合斜切', blurb: '斜面箱／皇冠線：依邊數與側面傾角算斜切角＋刀傾角。',
      fields: [{ k: 'N', label: '邊數', def: 4 }, { k: 'slope', label: '側面離垂直角 (°)', def: 30 }],
      compute(v) {
        const N = Math.max(3, Math.round(v.N)), s = v.slope * Math.PI / 180, c = Math.PI / N;
        const miter = deg(Math.atan(Math.cos(s) * Math.tan(c)));
        const bevel = deg(Math.asin(Math.min(1, Math.sin(s) * Math.cos(c))));
        return {
          rows: [
            { k: '斜切角 miter', v: r1(miter) + '°', hl: true },
            { k: '刀傾角 bevel', v: r1(bevel) + '°', hl: true },
            { k: '邊角', v: r1(360 / N) + '°' },
          ],
          notes: ['側面傾角 0°＝直箱（miter=' + r1(180 / N) + '°、bevel=0）。傾角＝側面離垂直的角度。'],
        };
      },
    },

    /* ---------- 坪數 / 面積 ---------- */
    {
      id: 'area', icon: '📏', name: '坪數/面積', blurb: '長寬換算 m²、坪、才(平方尺)，估價與下料常用。',
      fields: [{ k: 'L', label: '長 (cm)', def: 360 }, { k: 'W', label: '寬 (cm)', def: 300 }],
      compute(v) {
        const a = v.L * v.W;
        return {
          L: v.L, W: v.W,
          rows: [
            { k: '面積', v: r2(a / 10000) + ' m²', hl: true },
            { k: '坪', v: r2(a / 33057.85) + ' 坪', hl: true },
            { k: '才（平方尺）', v: r1(a / CHIH) + ' 才' },
            { k: '尺寸', v: r1(v.L / 30.3) + ' × ' + r1(v.W / 30.3) + ' 尺' },
          ],
          notes: ['1 坪 ≈ 3.306 m²（6尺×6尺）；面積才 = 1尺×1尺。'],
        };
      },
      diagram(v) {
        const s = Math.min(250 / Math.max(v.L, 1), 130 / Math.max(v.W, 1)), w = v.L * s, h = v.W * s;
        return svg(`<rect x="${r1(170 - w / 2)}" y="${r1(110 - h / 2)}" width="${r1(w)}" height="${r1(h)}" fill="#f3ead9" stroke="#7c4a23" stroke-width="2"/>${txt(170, 200, v.L + ' × ' + v.W + ' cm')}`, '0 0 340 215');
      },
    },

    /* ---------- 磁磚 ---------- */
    {
      id: 'tile', icon: '🟦', name: '磁磚', blurb: '區域＋磚尺寸＋磚縫＋損耗，算需磚數。',
      fields: [
        { k: 'L', label: '區域長 (cm)', def: 300 }, { k: 'W', label: '區域寬 (cm)', def: 240 },
        { k: 'tl', label: '磚長 (cm)', def: 30 }, { k: 'tw', label: '磚寬 (cm)', def: 30 },
        { k: 'gap', label: '磚縫 (cm)', def: 0.3 }, { k: 'waste', label: '損耗 (%)', def: 10 },
      ],
      compute(v) {
        const A = v.L * v.W, eff = (v.tl + v.gap) * (v.tw + v.gap), pure = A / eff, need = Math.ceil(pure * (1 + v.waste / 100));
        return {
          L: v.L, W: v.W, tl: v.tl, tw: v.tw, gap: v.gap,
          rows: [
            { k: '區域面積', v: r2(A / 33057.85) + ' 坪' },
            { k: '純需求', v: Math.ceil(pure) + ' 片' },
            { k: '含損耗需磚', v: need + ' 片', hl: true },
          ],
        };
      },
      diagram(v) {
        const s = Math.min(250 / Math.max(v.L, 1), 120 / Math.max(v.W, 1)), w = v.L * s, h = v.W * s, x0 = r1(170 - w / 2), y0 = 40;
        const tx = Math.max(8, (v.tl + v.gap) * s), ty = Math.max(8, (v.tw + v.gap) * s);
        let g = `<rect x="${x0}" y="${y0}" width="${r1(w)}" height="${r1(h)}" fill="#eef3f6" stroke="#7c4a23"/>`;
        for (let x = x0; x < x0 + w; x += tx) g += `<line x1="${r1(x)}" y1="${y0}" x2="${r1(x)}" y2="${r1(y0 + h)}" stroke="#9fb6c4"/>`;
        for (let y = y0; y < y0 + h; y += ty) g += `<line x1="${x0}" y1="${r1(y)}" x2="${r1(x0 + w)}" y2="${r1(y)}" stroke="#9fb6c4"/>`;
        return svg(g + txt(170, y0 + h + 16, v.L + '×' + v.W + ' / 磚 ' + v.tl + '×' + v.tw), '0 0 340 200');
      },
    },

    /* ---------- 油漆 ---------- */
    {
      id: 'paint', icon: '🎨', name: '油漆', blurb: '牆面積×道數÷塗佈率，算需漆量與桶數。',
      fields: [
        { k: 'len', label: '牆面總長 (cm)', def: 1200 }, { k: 'h', label: '牆高 (cm)', def: 280 },
        { k: 'coats', label: '塗刷道數', def: 2 }, { k: 'cov', label: '塗佈率 (m²/L)', def: 10 }, { k: 'can', label: '桶裝 (L/桶)', def: 5 },
      ],
      compute(v) {
        const A = v.len * v.h / 10000, liter = A * v.coats / Math.max(v.cov, 1), cans = Math.ceil(liter / Math.max(v.can, 0.1));
        return {
          len: v.len, h: v.h,
          rows: [
            { k: '牆面積', v: r2(A) + ' m²（' + r2(A / 3.3058) + ' 坪）' },
            { k: '需漆量', v: r2(liter) + ' L', hl: true },
            { k: '桶數', v: cans + ' 桶', hl: true },
          ],
          notes: ['未扣門窗開口，可自行減去開口面積。'],
        };
      },
      diagram(v) { return svg(`<rect x="50" y="40" width="240" height="120" fill="#f3ead9" stroke="#7c4a23" stroke-width="2"/>${txt(170, 180, '牆 ' + v.len + ' × ' + v.h + ' cm')}`, '0 0 340 200'); },
    },

    /* ---------- 木地板 ---------- */
    {
      id: 'flooring', icon: '🟫', name: '木地板', blurb: '房間坪數＋每箱坪數＋損耗，算需幾箱。',
      fields: [
        { k: 'L', label: '房長 (cm)', def: 400 }, { k: 'W', label: '房寬 (cm)', def: 350 },
        { k: 'perBox', label: '每箱坪數', def: 0.5 }, { k: 'waste', label: '損耗 (%)', def: 10 },
      ],
      compute(v) {
        const ping = v.L * v.W / 33057.85, withW = ping * (1 + v.waste / 100), boxes = Math.ceil(withW / Math.max(v.perBox, 0.01));
        return {
          L: v.L, W: v.W,
          rows: [
            { k: '地坪', v: r2(ping) + ' 坪', hl: true },
            { k: '含損耗', v: r2(withW) + ' 坪' },
            { k: '需箱數', v: boxes + ' 箱', hl: true },
          ],
        };
      },
      diagram(v) {
        const x0 = 40, y0 = 40, w = 260, h = 130;
        let g = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#e7c98a" stroke="#7c4a23"/>`;
        for (let y = y0 + 14; y < y0 + h; y += 14) g += `<line x1="${x0}" y1="${y}" x2="${x0 + w}" y2="${y}" stroke="#b8935a"/>`;
        return svg(g + txt(170, y0 + h + 16, v.L + ' × ' + v.W + ' cm'), '0 0 340 200');
      },
    },

    /* ---------- 圓形 ---------- */
    {
      id: 'circle', icon: '⭕', name: '圓形', blurb: '直徑求周長、面積；圓周等分弦長（圓桌、圓窗放樣）。',
      fields: [{ k: 'd', label: '直徑 (cm)', def: 90 }, { k: 'n', label: '圓周等分數', def: 6 }],
      compute(v) {
        const r = v.d / 2, circ = Math.PI * v.d, area = Math.PI * r * r, n = Math.max(2, Math.round(v.n)), chord = v.d * Math.sin(Math.PI / n);
        return {
          d: v.d, n,
          rows: [
            { k: '周長', v: r2(circ) + ' cm', hl: true },
            { k: '面積', v: r1(area) + ' cm²' },
            { k: '每等分弦長', v: r2(chord) + ' cm' },
            { k: '每等分角', v: r1(360 / n) + '°' },
          ],
        };
      },
      diagram(v, o) {
        const R = 80, cx = 170, cy = 105; let m = '';
        for (let i = 0; i < o.n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / o.n; m += `<circle cx="${r1(cx + R * Math.cos(a))}" cy="${r1(cy + R * Math.sin(a))}" r="3" fill="#b06a36"/>`; }
        return svg(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#f3ead9" stroke="#7c4a23" stroke-width="2"/>${m}${txt(cx, cy + 4, '⌀ ' + o.d)}`, '0 0 340 210');
      },
    },

    /* ---------- 單位換算 ---------- */
    {
      id: 'units', icon: '🔁', name: '單位換算', blurb: '長度在 公分／公釐／公尺／英吋／英尺／台寸／台尺 間互換。',
      fields: [
        { k: 'val', label: '數值', def: 30 },
        { k: 'unit', type: 'select', label: '來源單位', def: 'cm', options: [
          { v: 'cm', t: '公分 cm' }, { v: 'mm', t: '公釐 mm' }, { v: 'm', t: '公尺 m' },
          { v: 'in', t: '英吋 in' }, { v: 'ft', t: '英尺 ft' }, { v: 'tsun', t: '台寸' }, { v: 'chih', t: '台尺' },
        ] },
      ],
      compute(v) {
        const F = { cm: 1, mm: 0.1, m: 100, in: 2.54, ft: 30.48, tsun: 3.03, chih: 30.3 };
        const cm = v.val * (F[v.unit] || 1);
        return {
          rows: [
            { k: '公分 cm', v: r2(cm) }, { k: '公釐 mm', v: r1(cm / 0.1) }, { k: '公尺 m', v: r2(cm / 100) },
            { k: '英吋 in', v: r2(cm / 2.54) }, { k: '英尺 ft', v: r2(cm / 30.48) },
            { k: '台寸', v: r2(cm / 3.03) }, { k: '台尺', v: r2(cm / 30.3), hl: true },
          ],
        };
      },
    },

  ];

  /* 分類（供頂層分頁分組） */
  const CAT = {
    stairs: '木作', slidingdoor: '木作', beam: '木作', boardfeet: '木作', spacing: '木作', polygon: '木作', compound: '木作',
    triangle: '放樣數學', ellipse: '放樣數學', arc: '放樣數學', circle: '放樣數學', units: '放樣數學',
    ceiling: '裝潢', wallpanel: '裝潢', area: '裝潢', tile: '裝潢', paint: '裝潢', flooring: '裝潢',
  };
  const CATORDER = { 木作: 0, 放樣數學: 1, 裝潢: 2 };
  CALCS.forEach((c) => { c.cat = CAT[c.id] || '其他'; });
  CALCS.sort((a, b) => (CATORDER[a.cat] - CATORDER[b.cat]));

  /* ---------- 通用呈現 ---------- */
  function renderCalc(calc, container) {
    const fields = calc.fields.map((f) => {
      const lbl = `<span>${f.label}${f.tip ? ` <span class="help" data-tip="${f.tip}">?</span>` : ''}</span>`;
      if (f.type === 'select') {
        const opts = f.options.map((o) => `<option value="${o.v}"${o.v === f.def ? ' selected' : ''}>${o.t}</option>`).join('');
        return `<label class="field">${lbl}<select class="inp" data-k="${f.k}">${opts}</select></label>`;
      }
      return `<label class="field">${lbl}<input class="inp" type="number" step="any" value="${f.def}" data-k="${f.k}"></label>`;
    }).join('');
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
      const v = {}; inputs.forEach((i) => { v[i.dataset.k] = (i.tagName === 'SELECT') ? i.value : (parseFloat(i.value) || 0); });
      let out; try { out = calc.compute(v); } catch (e) { out = { rows: [{ k: '輸入有誤', v: e.message }] }; }
      container.querySelector('[data-result]').innerHTML =
        (out.rows || []).map((r) => `<div class="flex justify-between py-1.5" style="border-bottom:1px solid var(--line-2)">
           <span style="color:var(--ink-2)">${r.k}</span>
           <span style="font-weight:700;${r.hl ? 'color:var(--accent-i);font-size:16px' : 'color:var(--ink)'}">${r.v}</span></div>`).join('')
        + (out.notes ? out.notes.map((n) => `<p class="hint">${n}</p>`).join('') : '')
        + (out.warn ? `<p class="hint" style="color:var(--warn)">⚠ ${out.warn}</p>` : '');
      container.querySelector('[data-diagram]').innerHTML = calc.diagram ? calc.diagram(v, out) : '';
    };
    inputs.forEach((i) => { i.addEventListener('input', recompute); i.addEventListener('change', recompute); });
    recompute();
  }

  global.CC = global.CC || {};
  global.CC.CALCS = CALCS;
  global.CC.renderCalc = renderCalc;

})(window);
