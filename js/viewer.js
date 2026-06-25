/* =========================================================================
 *  精細 3D 預覽器 (viewer.js)  — three.js (UMD r148) + OrbitControls
 *  特色：PBR 木紋材質、18mm 實板厚、封邊皮可視化、抽屜滑出 / 門片開闔動畫、
 *        爆炸視圖、W/H/D 尺寸標註、零件 hover 高亮、軟陰影、截圖輸出。
 * ========================================================================= */
(function (global) {
  'use strict';
  const THREE = global.THREE;

  function srgb(tex) {
    if (!tex) return tex;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
  class Viewer {
    constructor(container, onHover) {
      this.el = container;
      this.onHover = onHover || function () {};
      this.parts = [];
      this.groups = {};          // group name -> THREE.Group
      this.meshes = [];          // pickable part meshes
      this.state = { explode: 0, open: 0, banding: true, dims: true, wire: false, grain: true };
      this._target = { explode: 0, open: 0 };
      this._init();
    }

    _init() {
      const el = this.el;
      // 容器尚未完成排版時 clientWidth 可能為 0 → 給安全預設，之後 ResizeObserver 修正
      const W = el.clientWidth || 800, H = el.clientHeight || 480;
      this._sized = (el.clientWidth > 0 && el.clientHeight > 0);

      const scene = new THREE.Scene();
      this.scene = scene;
      // 漸層背景
      scene.background = this._bgTexture();

      const camera = new THREE.PerspectiveCamera(42, W / H, 0.05, 100);
      camera.position.set(2.4, 1.9, 3.0);
      this.camera = camera;

      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(W, H);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      el.appendChild(renderer.domElement);
      this.renderer = renderer;

      const controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.minDistance = 0.6;
      controls.maxDistance = 18;
      controls.maxPolarAngle = Math.PI * 0.92;
      controls.target.set(0, 0.9, 0);
      this.controls = controls;

      this._lights();
      this._ground();

      this.root = new THREE.Group();
      scene.add(this.root);
      this.dimGroup = new THREE.Group();
      scene.add(this.dimGroup);

      // hover raycaster
      this.ray = new THREE.Raycaster();
      this.mouse = new THREE.Vector2();
      renderer.domElement.addEventListener('pointermove', (e) => this._onMove(e));
      renderer.domElement.addEventListener('pointerleave', () => { this._setHighlight(null); this.onHover(null); });

      window.addEventListener('resize', () => this.resize());
      // 監看容器尺寸：載入時序造成的 0 尺寸、面板展開、視窗變化都能即時修正
      if (window.ResizeObserver) {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(el);
      }
      this._loop();
    }

    _bgTexture() {
      const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256;
      const ctx = cv.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#f3f5f8'); g.addColorStop(0.5, '#e9edf1'); g.addColorStop(1, '#dde2e8');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 256);
      const tx = new THREE.CanvasTexture(cv);
      srgb(tx); return tx;
    }

    _lights() {
      const hemi = new THREE.HemisphereLight(0xffffff, 0xe1e2dc, 0.42);
      this.scene.add(hemi);
      this.scene.add(new THREE.AmbientLight(0xffffff, 0.12));

      const key = new THREE.DirectionalLight(0xfff4e6, 1.45);
      key.position.set(3.5, 5.2, 3.4);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
      const s = key.shadow.camera;
      s.left = -3; s.right = 3; s.top = 3; s.bottom = -3; s.near = 0.5; s.far = 20;
      this.scene.add(key);

      const fill = new THREE.DirectionalLight(0xd6e4ff, 0.32);
      fill.position.set(-4, 2.5, 2); this.scene.add(fill);
      const rim = new THREE.DirectionalLight(0xffffff, 0.35);
      rim.position.set(-1.5, 3, -4); this.scene.add(rim);
    }

    _ground() {
      const geo = new THREE.PlaneGeometry(40, 40);
      const mat = new THREE.MeshStandardMaterial({ color: 0xe7e3db, roughness: 0.96, metalness: 0 });
      const floor = new THREE.Mesh(geo, mat);
      floor.rotation.x = -Math.PI / 2; floor.position.y = 0; floor.receiveShadow = true;
      this.scene.add(floor);
      const grid = new THREE.GridHelper(40, 80, 0xc9c3b8, 0xddd8cd);
      grid.position.y = 0.002; this.scene.add(grid);
    }

    /* 主材質：依零件花色 / 木紋方向建立 PBR 材質 */
    _material(partKey, matKey, grainAxis, size3, isBand) {
      const M = global.CC.MATERIALS[matKey] || global.CC.MATERIALS.whiteoak;
      const rotate = (grainAxis === 'y');
      const tex = global.CC.textures.getTextures(THREE, matKey, { rotate });
      const map = tex.map.clone(); map.needsUpdate = true; srgb(map);
      const rmap = tex.rmap.clone(); rmap.needsUpdate = true;
      // repeat：依面尺寸維持木紋密度 (~每 0.5m 一個循環)
      const ru = Math.max(0.4, (rotate ? size3[1] : size3[0]) / 0.5);
      const rv = Math.max(0.4, (rotate ? size3[0] : size3[1]) / 0.5);
      for (const t of [map, rmap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ru, rv); }

      const Mat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
      const mat = new Mat({
        map, roughnessMap: rmap,
        color: new THREE.Color(0xffffff),   // 由貼圖驅動色彩
        roughness: M.roughness,
        metalness: 0.0,
      });
      if (mat.clearcoat !== undefined) { mat.clearcoat = M.clearcoat || 0.12; mat.clearcoatRoughness = 0.35; }
      return mat;
    }

    /* 重建：吃 buildCabinet() 的結果 */
    rebuild(build) {
      // 清除
      while (this.root.children.length) {
        const c = this.root.children.pop(); this._dispose(c);
      }
      this.groups = {}; this.meshes = [];
      this.parts = build.parts;
      const bandThick = (build.config.bandT || 0.3) * 0.01;

      const getGroup = (name) => {
        if (!this.groups[name]) { const g = new THREE.Group(); g.userData.name = name; this.root.add(g); this.groups[name] = g; }
        return this.groups[name];
      };

      for (const p of build.parts) {
        const g = getGroup(p.group);
        const geo = new THREE.BoxGeometry(p.size3[0], p.size3[1], p.size3[2]);
        const mat = this._material(p.role, p.materialKey, this.state.grain ? p.grainAxis : 'none', p.size3, false);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        mesh.position.set(p.pos3[0], p.pos3[1], p.pos3[2]);
        mesh.userData.part = p;
        mesh.userData.basePos = mesh.position.clone();
        g.add(mesh);
        this.meshes.push(mesh);

        // 封邊皮可視化
        if (p.band_cm > 0) {
          this._addBanding(g, p, bandThick);
        }
      }

      // 門片：將群組原點移到鉸鏈邊，使 rotation.y 繞鉸鏈開闔
      for (const name in this.groups) {
        const g = this.groups[name];
        g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
        if (name.startsWith('door')) {
          const doorPart = build.parts.find((p) => p.group === name && p.role === 'door');
          if (doorPart) {
            const cx = doorPart.pos3[0], hw = doorPart.size3[0] / 2;
            // 鉸鏈軸：垂直線通過門的「側邊 x」與「背面 z（貼櫃體前緣）」
            const hingeZ = doorPart.pos3[2] - doorPart.size3[2] / 2;
            const idx = parseInt(name.replace('door', ''), 10) || 0;
            const leftHinge = (idx === 0);                 // door0 左鉸鏈，door1 右鉸鏈
            const hingeX = leftHinge ? (cx - hw) : (cx + hw);
            g.userData.hinge = hingeX;
            // 左鉸鏈用負角、右鉸鏈用正角，才會「往外(+z)」開而非轉進櫃內
            g.userData.dir = leftHinge ? -1 : 1;
            g.position.set(hingeX, 0, hingeZ);
            for (const child of g.children) {
              child.position.x -= hingeX;
              child.position.z -= hingeZ;
              if (child.userData.basePos) { child.userData.basePos.x -= hingeX; child.userData.basePos.z -= hingeZ; }
            }
          }
        }
      }

      this._buildDims(build);
      this._fit(build);
      this._applyState();
    }

    _addBanding(group, p, bandThick) {
      const M = global.CC.MATERIALS[p.materialKey] || global.CC.MATERIALS.whiteoak;
      const col = new THREE.Color(M.grain);
      const bm = new THREE.MeshStandardMaterial({ color: col, roughness: Math.min(1, M.roughness + 0.1), metalness: 0 });
      const [sx, sy, sz] = p.size3;
      const [x, y, z] = p.pos3;
      const frontZ = z + sz / 2 + bandThick / 2;
      const add = (gx, gy, gz, px, py, pz) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(gx, gy, gz), bm);
        m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true;
        m.userData.band = true; group.add(m);
      };
      if (p.role === 'door' || p.role === 'drawerfront') {
        // 四邊框
        const tBand = bandThick;
        add(sx, tBand, sz, x, y + sy / 2 - tBand / 2, z);
        add(sx, tBand, sz, x, y - sy / 2 + tBand / 2, z);
        add(tBand, sy, sz, x - sx / 2 + tBand / 2, y, z);
        add(tBand, sy, sz, x + sx / 2 - tBand / 2, y, z);
      } else {
        // 前緣封邊：覆蓋 +z 端面 (sx × sy)
        add(sx, sy, bandThick, x, y, frontZ);
      }
    }

    /* ---- 尺寸標註 W/H/D ---- */
    _buildDims(build) {
      while (this.dimGroup.children.length) this._dispose(this.dimGroup.children.pop());
      const o = build.meta.outer;
      const W = o.W * 0.01, H = o.H * 0.01, D = o.D * 0.01;
      const x0 = -W / 2, x1 = W / 2, z1 = D / 2;
      const yb = 0, yt = H + (build.config.plinth || 0) * 0.01;
      const off = 0.12;
      const line = (a, b, color) => {
        const g = new THREE.BufferGeometry().setFromPoints([a, b]);
        return new THREE.Line(g, new THREE.LineBasicMaterial({ color }));
      };
      const col = 0xb06a36;
      // 寬 W（前下緣）
      const yW = yb - off;
      this.dimGroup.add(line(new THREE.Vector3(x0, yW, z1 + off), new THREE.Vector3(x1, yW, z1 + off), col));
      this.dimGroup.add(this._label(`寬 ${o.W} cm`, new THREE.Vector3(0, yW - 0.04, z1 + off)));
      // 高 H（右前緣）
      const xH = x1 + off;
      this.dimGroup.add(line(new THREE.Vector3(xH, yb, z1 + off), new THREE.Vector3(xH, yt, z1 + off), col));
      this.dimGroup.add(this._label(`高 ${o.H} cm`, new THREE.Vector3(xH + 0.16, (yb + yt) / 2, z1 + off)));
      // 深 D（右下緣）
      const xD = x1 + off;
      this.dimGroup.add(line(new THREE.Vector3(xD, yb - off, -D / 2), new THREE.Vector3(xD, yb - off, D / 2), col));
      this.dimGroup.add(this._label(`深 ${o.D} cm`, new THREE.Vector3(xD + 0.12, yb - off, 0)));
    }

    _label(text, pos) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#b06a36'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, 252, 60);
      ctx.fillStyle = '#7c4a23'; ctx.font = 'bold 30px "Noto Serif TC",serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 34);
      const tx = new THREE.CanvasTexture(cv); srgb(tx);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true }));
      sp.scale.set(0.34, 0.085, 1); sp.position.copy(pos);
      return sp;
    }

    /* ---- 相機自動對位 ---- */
    _fit(build) {
      const box = new THREE.Box3().setFromObject(this.root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxd = Math.max(size.x, size.y, size.z);
      const dist = maxd / (2 * Math.tan((this.camera.fov * Math.PI) / 360)) * 1.5;
      this.controls.target.copy(center);
      const dir = new THREE.Vector3(0.85, 0.55, 1).normalize();
      this.camera.position.copy(center).add(dir.multiplyScalar(dist));
      this.camera.near = dist / 50; this.camera.far = dist * 50;
      this.camera.updateProjectionMatrix();
      this.controls.update();
    }

    /* ---- 互動狀態 ---- */
    set(key, val) { this.state[key] = val; if (key === 'explode') this._target.explode = val; if (key === 'open') this._target.open = val; this._applyState(); }

    _applyState() {
      this.dimGroup.visible = this.state.dims;
      for (const m of this.meshes) {
        m.material.wireframe = this.state.wire;
        for (const child of m.parent.children) if (child.userData.band) child.visible = this.state.banding;
      }
    }

    _applyAnim() {
      // 平滑趨近
      this.state.explode += (this._target.explode - this.state.explode) * 0.15;
      this.state.open += (this._target.open - this.state.open) * 0.15;
      const ex = this.state.explode, op = this.state.open;
      for (const m of this.meshes) {
        const p = m.userData.part;
        const base = m.userData.basePos;
        m.position.set(
          base.x + p.explode[0] * ex * 0.25,
          base.y + p.explode[1] * ex * 0.25,
          base.z + p.explode[2] * ex * 0.25
        );
      }
      // 抽屜滑出 / 門片開闔（以 group 位移 / 繞鉸鏈旋轉）
      for (const name in this.groups) {
        const g = this.groups[name];
        if (name.startsWith('drawer')) g.position.z = op * 0.32;
        else if (name.startsWith('door') && g.userData.hinge !== undefined) {
          g.rotation.y = g.userData.dir * op * (Math.PI * 0.55);  // ~100° 外開
        }
      }
    }

    _onMove(e) {
      const r = this.renderer.domElement.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      this.ray.setFromCamera(this.mouse, this.camera);
      const hits = this.ray.intersectObjects(this.meshes, false);
      if (hits.length) { this._setHighlight(hits[0].object); this.onHover(hits[0].object.userData.part); }
      else { this._setHighlight(null); this.onHover(null); }
    }

    highlightPart(partId) {
      const m = this.meshes.find((x) => x.userData.part.id === partId);
      this._setHighlight(m || null);
    }

    // 由零件清單觸發：高亮一組零件
    highlightIds(ids) {
      const set = new Set(ids || []);
      for (const m of this.meshes) {
        if (m.material.emissive) m.material.emissive.setHex(set.has(m.userData.part.id) ? 0x6a4612 : 0x000000);
      }
      this._hl = null;
    }

    _setHighlight(mesh) {
      if (this._hl === mesh) return;
      if (this._hl && this._hl.material.emissive) { this._hl.material.emissive.setHex(0x000000); }
      this._hl = mesh;
      if (mesh && mesh.material.emissive) { mesh.material.emissive.setHex(0x5a3d10); }
      this.renderer.domElement.style.cursor = mesh ? 'pointer' : 'grab';
    }

    screenshot() {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    }

    resetView() { if (this._lastBuild) this._fit(this._lastBuild); }

    resize() {
      const W = this.el.clientWidth, H = this.el.clientHeight;
      if (W <= 0 || H <= 0) return;              // 容器尚無尺寸，等下次
      this.camera.aspect = W / H; this.camera.updateProjectionMatrix();
      this.renderer.setSize(W, H);
      // 容器第一次取得有效尺寸 → 重新框景（修正以預設尺寸算出的相機）
      if (!this._sized) { this._sized = true; if (this._lastBuild) this._fit(this._lastBuild); }
    }

    _dispose(obj) {
      obj.traverse && obj.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) { const m = c.material; (Array.isArray(m) ? m : [m]).forEach((mm) => { mm.map && mm.map.dispose(); mm.dispose && mm.dispose(); }); }
      });
      if (obj.parent) obj.parent.remove(obj);
    }

    _loop() {
      const tick = () => {
        requestAnimationFrame(tick);
        this._applyAnim();
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
      };
      tick();
    }
  }

  // rebuild 時記住 build 供 resetView
  const _origRebuild = Viewer.prototype.rebuild;
  Viewer.prototype.rebuild = function (b) { this._lastBuild = b; return _origRebuild.call(this, b); };

  global.CC = global.CC || {};
  global.CC.Viewer = Viewer;

})(window);
