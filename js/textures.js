/* =========================================================================
 *  程序化木紋 / 素色貼圖 (textures.js)
 *  以 canvas 生成木紋色階、年輪與導管條紋，回傳 THREE.CanvasTexture。
 *  directional 材質帶方向性木紋；素色材質回傳柔和雜訊面。
 * ========================================================================= */
(function (global) {
  'use strict';

  const cache = new Map();

  function hex(c) {
    const v = parseInt(c.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function rgb(c) { return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; }

  // 簡易 value noise
  function makeNoise(seed) {
    let s = seed >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const perm = new Float32Array(256);
    for (let i = 0; i < 256; i++) perm[i] = rnd();
    return (x) => {
      const xi = Math.floor(x) & 255, xf = x - Math.floor(x);
      const a = perm[xi], b = perm[(xi + 1) & 255];
      const u = xf * xf * (3 - 2 * xf);
      return a + (b - a) * u;
    };
  }

  /* 生成木紋 diffuse + 對應 roughness/normal 強度資訊 */
  function woodCanvas(matKey, m, opts) {
    const S = 512;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d');
    const base = hex(m.base), grain = hex(m.grain);
    const light = mix(base, [255, 255, 255], 0.18);
    const dark = mix(grain, [0, 0, 0], 0.1);

    // 底色漸層（讓板面有輕微明暗）
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, rgb(mix(base, light, 0.4)));
    g.addColorStop(1, rgb(mix(base, dark, 0.25)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    if (!m.directional) {
      // 素色：細微雜訊顆粒
      const img = ctx.getImageData(0, 0, S, S);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (Math.random() - 0.5) * 10;
        d[i] += n; d[i + 1] += n; d[i + 2] += n;
      }
      ctx.putImageData(img, 0, 0);
      return cv;
    }

    // 木紋：沿 X 方向流動的年輪條紋
    const n1 = makeNoise(matKey.length * 7 + 13);
    const n2 = makeNoise(matKey.length * 31 + 5);
    ctx.lineWidth = 1;
    for (let y = 0; y < S; y += 1) {
      const wob = (n1(y * 0.03) - 0.5) * 60 + (n2(y * 0.12) - 0.5) * 14;
      const freq = 0.018 + n2(y * 0.01) * 0.012;
      ctx.beginPath();
      for (let x = 0; x <= S; x += 4) {
        const v = Math.sin((x + wob) * freq + n1(x * 0.02 + y * 0.05) * 2.2);
        const yy = y + v * 2.0;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      const streak = (n1(y * 0.2) > 0.62);
      const t = streak ? 0.55 : 0.18 + n2(y * 0.5) * 0.18;
      ctx.strokeStyle = `rgba(${dark[0]},${dark[1]},${dark[2]},${t})`;
      ctx.stroke();
    }
    // 偶發深色導管 (open pore)
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * S, y = Math.random() * S;
      const len = 6 + Math.random() * 26;
      ctx.strokeStyle = `rgba(${dark[0]},${dark[1]},${dark[2]},${0.25 + Math.random() * 0.3})`;
      ctx.lineWidth = 0.6 + Math.random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (Math.random() - 0.5) * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return cv;
  }

  /* 由 canvas 產生粗略 roughness map（亮=粗、暗=滑，反映導管） */
  function roughCanvas(srcCanvas) {
    const S = srcCanvas.width;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d');
    ctx.drawImage(srcCanvas, 0, 0);
    const img = ctx.getImageData(0, 0, S, S);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
      const r = 235 - lum * 0.35; // 暗紋稍粗
      d[i] = d[i + 1] = d[i + 2] = r;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  /* 取得材質貼圖組（map + roughnessMap），grainAxis: 'x'|'y'|'none'
     依木紋走向旋轉貼圖，並依面尺寸設定 repeat 與 anisotropy。*/
  function getTextures(THREE, matKey, opts) {
    opts = opts || {};
    const m = (global.CC.MATERIALS[matKey]) || global.CC.MATERIALS.whiteoak;
    const rotate = opts.rotate ? 1 : 0;
    const key = matKey + '|' + rotate;
    let entry = cache.get(key);
    if (!entry) {
      const diff = woodCanvas(matKey, m, opts);
      const rough = roughCanvas(diff);
      const map = new THREE.CanvasTexture(diff);
      const rmap = new THREE.CanvasTexture(rough);
      for (const tx of [map, rmap]) {
        tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
        tx.anisotropy = 8;
        if (rotate) { tx.center.set(0.5, 0.5); tx.rotation = Math.PI / 2; }
      }
      map.colorSpace = THREE.SRGBColorSpace || undefined;
      entry = { map, rmap, m };
      cache.set(key, entry);
    }
    return entry;
  }

  global.CC = global.CC || {};
  global.CC.textures = { getTextures, woodCanvas };

})(window);
