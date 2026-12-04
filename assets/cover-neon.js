// 封面方案：滿版暗色底，幾條發光光帶交織成無限符號，交叉處有亮光，周圍有星點閃爍（three.js）
// 封面 section 需加 class="neon"；封面出現時 body 會加上 cover-dark 與 data-cover-bg，讓整個背景換成封面的漸層
// 背景用 data-bg 指定（a 電光靛紫／b 極光／c 深海科技藍／d 淡紫霓光／e 白色科技網格／n 星空暗底），預覽時可用網址 ?bg= 覆蓋
// d、e 是淺色底：光帶改用一般混合（加光混合在淺色底上會消失）
// 暗色底另有造型方案 data-v（0 光帶＋細絲／1 純細絲／2 冰藍光絲／3 霓虹管／4 紫粉極光），預覽可用 ?v= 覆蓋
(() => {
  const slide = document.querySelector("#stage .slide.cover");
  const canvas = slide && slide.querySelector("canvas.island");
  if (!canvas || !window.THREE) return;
  const BG = new URLSearchParams(location.search).get("bg") || slide.dataset.bg || "n";
  const L = BG === "d" || BG === "e";
  const V = new URLSearchParams(location.search).get("v") || slide.dataset.v || "0";
  // 額外元素 data-fx（預覽可用 ?fx= 覆蓋）：1 三色光球在管內流動／2 地面鏡面倒影，可組合如 "12"
  const FX = (new URLSearchParams(location.search).get("fx") ?? slide.dataset.fx ?? "") + "";
  const ORBS = !L && FX.includes("1"), MIR = !L && FX.includes("2"), MY = -3.7;
  const FP = { // 細絲三色
    0: "vec3(0.25, 0.45, 1.0), cb = vec3(0.70, 0.30, 1.0), cc = vec3(0.95, 0.35, 0.80)",
    1: "vec3(0.30, 0.50, 1.0), cb = vec3(0.62, 0.36, 1.0), cc = vec3(0.92, 0.42, 0.85)",
    2: "vec3(0.35, 0.80, 1.0), cb = vec3(0.45, 0.58, 1.0), cc = vec3(0.85, 0.95, 1.0)",
    4: "vec3(0.85, 0.35, 0.95), cb = vec3(0.60, 0.35, 1.0), cc = vec3(1.0, 0.45, 0.75)",
  };
  const CFG = {
    0: { str: 220, rMin: 0.6, rSpan: 1.6, fBase: 0.10, halo: 6, flare: 3.6, sparks: 260 },
    1: { str: 460, rMin: 0.2, rSpan: 1.9, fBase: 0.16, halo: 6, flare: 2.4, sparks: 300 },
    2: { str: 80, rMin: 0.5, rSpan: 1.2, fBase: 0.08, halo: 5, flare: 5.2, sparks: 220 },
    3: { str: 0, rMin: 0, rSpan: 0, fBase: 0, halo: 2.4, flare: 0, sparks: 160, sparkAmp: 0.7 },
    4: { str: 260, rMin: 0.6, rSpan: 1.7, fBase: 0.10, halo: 6, flare: 3.8, sparks: 420 },
  }[V] || null;
  slide.classList.toggle("on-light", L);
  const W = 900, H = 900;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
  camera.position.set(0, 1.5, 40);
  camera.lookAt(-1.0, 0.2, 0);

  const A = 6.6;
  const base = (u, out) => {
    const t = u * Math.PI * 2, d = 1 + Math.sin(t) ** 2;
    return out.set(A * Math.cos(t) / d, A * Math.sin(t) * Math.cos(t) / d * 1.12, 0.9 * Math.sin(t));
  };
  // 每條光帶：沿著中心線，在畫面平面上往內外偏移，偏移量隨位置起伏，交叉處收攏
  const Z = new THREE.Vector3(0, 0, 1), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  class Ribbon extends THREE.Curve {
    constructor(o) { super(); this.o = o; }
    getPoint(u, out = new THREE.Vector3()) {
      const { amp, k, ph, dz } = this.o;
      base(u, out);
      base((u + 0.001) % 1, tmp); tmp.sub(out).normalize();
      tmp2.crossVectors(Z, tmp).normalize();
      const pinch = 0.35 + 0.65 * Math.abs(Math.cos(u * Math.PI * 2)); // 兩端寬、交叉處窄
      const off = this.o.flat ? amp * (0.55 + 0.45 * pinch) : amp * pinch * (0.6 + 0.4 * Math.sin(u * Math.PI * 2 * k + ph));
      return out.addScaledVector(tmp2, off).add(new THREE.Vector3(0, 0, dz * Math.sin(u * Math.PI * 2 * 2 + ph)));
    }
  }

  const add = L ? THREE.NormalBlending : THREE.AdditiveBlending;
  const PM = true; // 一律輸出預乘透明度：暗色底時 alpha 壓低，光在任何底色上都是「加亮」，不會變成黑線
  const glowMat = (c1, c2, strength, core, edge = 0) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add, premultipliedAlpha: PM,
    uniforms: { uT: { value: 0 }, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) }, uS: { value: strength }, uCore: { value: core }, uEdge: { value: edge }, uMir: { value: 0 }, uFloor: { value: MY } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vWy;
      void main() { vUv = uv; vWy = (modelMatrix * vec4(position, 1.0)).y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; uniform vec3 c1; uniform vec3 c2; uniform float uS; uniform float uCore; uniform float uEdge; uniform float uMir; uniform float uFloor; varying float vWy; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float facing = abs(dot(normalize(vN), vV));
        float body = mix(pow(facing, 2.0), pow(facing, 0.6), uCore);
        body = mix(body, 0.12 + pow(1.0 - facing, 1.3) * 1.5, uEdge); // 霓虹管：邊緣最亮
        float w = 0.5 + 0.5 * sin(vUv.x * 6.2832 * 2.0 - uT * 0.6);
        vec3 col = mix(c1, c2, w);
        float sf = fract(vUv.x * 3.0 - uT * 0.12); float streak = smoothstep(0.84, 0.94, sf) * (1.0 - smoothstep(0.94, 1.0, sf)); // 頭尾都漸淡，避免出現直直的斷口
        col = mix(col, vec3(1.0), uCore * 0.55 + streak * 0.5);
        vec3 o = col * body * uS * (1.0 + streak * 1.5);
        ${L ? 'float a = mix(clamp(pow(facing, 0.35) * 0.95, 0.0, 1.0), clamp(body * 0.75, 0.0, 1.0), uEdge); gl_FragColor = vec4(mix(mix(c1, c2, w), vec3(1.0), streak * 0.45 + uCore * 0.15) * a, a);' : 'gl_FragColor = vec4(o, clamp(max(o.r, max(o.g, o.b)) * 0.35, 0.0, 1.0));'}
        gl_FragColor *= mix(1.0, smoothstep(uFloor - 4.5, uFloor, vWy) * 0.32, uMir); // 倒影：越往下越淡
      }`,
  });

  const loop = new THREE.Group(); scene.add(loop);
  const mats = [];
  const ribbons = [
    { amp: 0.0, k: 3, ph: 0.0, dz: 0.0, r: 0.07, c: [0x9fd8ff, 0xffffff], s: 1.0, core: 1 },
    { amp: 0.55, k: 3, ph: 1.0, dz: 0.4, r: 0.06, c: [0x3b82f6, 0x22d3ee], s: 0.9, core: 0.6 },
    { amp: -0.5, k: 2, ph: 2.1, dz: 0.3, r: 0.06, c: [0xa855f7, 0xec4899], s: 0.9, core: 0.6 },
    { amp: 0.95, k: 4, ph: 3.3, dz: 0.5, r: 0.05, c: [0x6366f1, 0xc084fc], s: 0.75, core: 0.4 },
    { amp: -0.95, k: 3, ph: 4.4, dz: 0.5, r: 0.05, c: [0x06b6d4, 0x8b5cf6], s: 0.7, core: 0.4 },
    { amp: 1.35, k: 2, ph: 5.2, dz: 0.6, r: 0.04, c: [0xd946ef, 0x60a5fa], s: 0.55, core: 0.3 },
  ];
  if (!L && V === "1") ribbons.splice(0, ribbons.length, { amp: 0, k: 3, ph: 0, dz: 0, r: 0.03, c: [0xbfd4ff, 0xffffff], s: 0.55, core: 1 });
  if (!L && V === "2") ribbons.splice(0, ribbons.length,
    { amp: 0.0, k: 3, ph: 0.0, dz: 0.0, r: 0.06, c: [0xcfe8ff, 0xffffff], s: 1.0, core: 1 },
    { amp: 0.38, k: 2, ph: 1.0, dz: 0.3, r: 0.045, c: [0x38bdf8, 0x60a5fa], s: 0.9, core: 0.6 },
    { amp: -0.38, k: 2, ph: 2.6, dz: 0.3, r: 0.045, c: [0x818cf8, 0x38bdf8], s: 0.85, core: 0.6 });
  if (V === "3") ribbons.splice(0, ribbons.length, { amp: 0, k: 2, ph: 0, dz: 0, r: 0.5, c: [0xff3fd2, 0x29e0ff], s: 1.15, core: 0, edge: 1 });
  if (!L && V === "4") [[0xf0abfc, 0xffffff], [0xa855f7, 0xec4899], [0xd946ef, 0xf472b6], [0x8b5cf6, 0xf0abfc], [0xec4899, 0xa78bfa], [0xc026d3, 0x818cf8]].forEach((c, i) => { ribbons[i].c = c; });
  // 淺色底（精簡版）：只留 3 條藍紫細線，間距固定、不加柔光，線條俐落
  if (L && V !== "3") ribbons.splice(0, ribbons.length,
    { amp: 0.0, k: 2, ph: 0.0, dz: 0.0, r: 0.075, c: [0x4f46e5, 0x7c3aed], s: 1, core: 0, flat: 1 },
    { amp: 0.42, k: 2, ph: 1.6, dz: 0.25, r: 0.045, c: [0x3b82f6, 0x8b5cf6], s: 1, core: 0, flat: 1 },
    { amp: -0.42, k: 2, ph: 3.2, dz: 0.25, r: 0.045, c: [0x818cf8, 0xa855f7], s: 1, core: 0, flat: 1 });
  const curves = [];
  ribbons.forEach((o) => {
    const curve = new Ribbon(o); curves.push(curve);
    const m = glowMat(o.c[0], o.c[1], o.s, o.core, o.edge || 0); mats.push(m);
    loop.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 600, o.r, o.edge ? 40 : 10, true), m));
    if (L) return;
    // 外圈柔光
    const h = glowMat(o.c[0], o.c[1], o.s * 0.22, 0); mats.push(h);
    loop.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 300, o.r * (CFG ? CFG.halo : 6), 10, true), h));
  });

  // 周圍的細絲：上百條細線繞著光帶，光點沿著絲線流動（延續細絲版的流動感）；淺色底不畫
  if (!L && CFG && CFG.str) {
    const S = 420, STR = CFG.str, pos = [], aU = [], aSeed = [];
    const c = new THREE.Vector3(), T = new THREE.Vector3(), Nn = new THREE.Vector3();
    const ctr = [], nrm = [];
    for (let i = 0; i <= S; i++) { base(i / S, c); base(((i + 0.5) / S) % 1, T); T.sub(c).normalize(); ctr.push(c.clone()); nrm.push(new THREE.Vector3().crossVectors(Z, T).normalize()); }
    const at = (i, r, phs) => {
      const k = i % S, u = i / S, ang = phs + u * Math.PI * 2 * 3;
      const rr = r * (1 + 0.3 * Math.sin(u * Math.PI * 2 * 4 + phs * 3)) * (0.45 + 0.55 * Math.abs(Math.cos(u * Math.PI * 2)));
      return new THREE.Vector3().copy(ctr[k]).addScaledVector(nrm[k], Math.cos(ang) * rr).add(new THREE.Vector3(0, 0, Math.sin(ang) * rr * 0.7));
    };
    for (let s = 0; s < STR; s++) {
      const r = CFG.rMin + CFG.rSpan * Math.random(), phs = Math.random() * 6.28, seed = Math.random();
      let prev = at(0, r, phs);
      for (let i = 1; i <= S; i++) { const cur = at(i, r, phs); pos.push(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z); aU.push((i - 1) / S, i / S); aSeed.push(seed, seed); prev = cur; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aU", new THREE.Float32BufferAttribute(aU, 1));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(aSeed, 1));
    const fm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add, premultipliedAlpha: PM, uniforms: { uT: { value: 0 } },
      vertexShader: `attribute float aU; attribute float aSeed; varying float vU; varying float vSeed;
        void main() { vU = aU; vSeed = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT; varying float vU; varying float vSeed;
        void main() {
          vec3 ca = ${L ? 'vec3(0.38, 0.55, 0.98), cb = vec3(0.55, 0.40, 0.96), cc = vec3(0.68, 0.60, 1.0)' : FP[V] || FP[0]};
          float x = fract(vU * 2.0 + vSeed * 0.5) * 3.0;
          vec3 col = x < 1.0 ? mix(ca, cb, x) : (x < 2.0 ? mix(cb, cc, x - 1.0) : mix(cc, ca, x - 2.0));
          float s = fract(vU * 2.0 + vSeed * 7.0 - uT * (0.04 + vSeed * 0.06));
          float head = smoothstep(0.85, 0.97, s) * (1.0 - smoothstep(0.97, 1.0, s));
          ${L ? 'float al = clamp(0.05 + head * 0.45, 0.0, 1.0); gl_FragColor = vec4(col * al, al);' : 'vec3 o = mix(col, vec3(1.0), head * 0.6) * (' + CFG.fBase.toFixed(3) + ' + head * 0.8); gl_FragColor = vec4(o, max(o.r, max(o.g, o.b)) * 0.35);'}
        }`,
    });
    mats.push(fm);
    loop.add(new THREE.LineSegments(g, fm));
  }

  // 柔光貼圖
  const radial = (stops) => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d"), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => r.addColorStop(o, col)); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  };
  const soft = radial([[0, "rgba(255,255,255,1)"], [0.2, "rgba(200,210,255,.6)"], [1, "rgba(120,100,255,0)"]]);
  // 交叉處的亮光（圓光＋十字光芒）
  const flare = new THREE.Group(); if (!L && CFG && CFG.flare) loop.add(flare);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, blending: add, depthWrite: false, transparent: true }));
  core.scale.setScalar(CFG ? CFG.flare : 3.6); flare.add(core);
  const rayTex = (() => {
    const c = document.createElement("canvas"); c.width = 512; c.height = 64;
    const g = c.getContext("2d"), lg = g.createLinearGradient(0, 0, 512, 0);
    lg.addColorStop(0, "rgba(255,255,255,0)"); lg.addColorStop(0.5, "rgba(255,255,255,1)"); lg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = lg; const vg = g.createLinearGradient(0, 0, 0, 64);
    g.fillRect(0, 30, 512, 4); return new THREE.CanvasTexture(c);
  })();
  [0, Math.PI / 2].forEach((rot, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rayTex, blending: add, depthWrite: false, transparent: true, rotation: rot, color: 0xdde6ff }));
    s.scale.set(i ? 4 : 9, i ? 0.5 : 0.7, 1); flare.add(s);
  });

  // 沿著光帶的星點
  const N = CFG ? CFG.sparks : 260, sp = new Float32Array(N * 3), info = [];
  const pt = new THREE.Vector3();
  for (let i = 0; i < N; i++) info.push({ u: Math.random(), v: 0.01 + Math.random() * 0.03, rib: new Ribbon({ amp: (Math.random() - 0.5) * (CFG && CFG.sparkAmp ? CFG.sparkAmp : 3.2), k: 3, ph: Math.random() * 6, dz: 0.8 }), j: new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8), ph: Math.random() * 6.28 });
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const ph = new Float32Array(N); info.forEach((o, i) => (ph[i] = o.ph)); spGeo.setAttribute("phase", new THREE.BufferAttribute(ph, 1));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add, premultipliedAlpha: PM,
    uniforms: { uT: { value: 0 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float phase; uniform float uT; uniform float uPx; varying float vA;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float tw = 0.5 + 0.5 * sin(uT * 3.0 + phase * 5.0);
        vA = 0.25 + 0.75 * tw; gl_PointSize = (2.0 + 5.0 * tw) * uPx * (34.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5); ${L ? 'float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(0.45, 0.42, 0.95) * a, a);' : 'float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * a, a * 0.35);'} }`,
  });
  const sparkPts = new THREE.Points(spGeo, sparkMat);
  if (!L) loop.add(sparkPts);

  // 地面倒影光
  const floor = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, blending: add, depthWrite: false, transparent: true, color: L ? 0xa5b4fc : 0x3b4bd8, opacity: L ? 0.25 : 0.35 }));
  floor.scale.set(18, 1.6, 1); floor.position.set(0, -5.6, 0); scene.add(floor);
  if (MIR) floor.position.y = MY - 0.2;

  // 三色光球：Observe 黃、Reflect 綠、Make 藍，沿著管子繞圈，經過交叉點時亮一下
  const orbs = new THREE.Group(), orbList = [];
  if (ORBS) {
    loop.add(orbs);
    const dot = radial([[0, "rgba(255,255,255,1)"], [0.22, "rgba(255,255,255,.55)"], [0.5, "rgba(255,255,255,.12)"], [1, "rgba(255,255,255,0)"]]);
    const ball = radial([[0, "rgba(255,255,255,1)"], [0.55, "rgba(255,255,255,1)"], [0.75, "rgba(255,255,255,.35)"], [1, "rgba(255,255,255,0)"]]);
    [0xffc93c, 0x3ee08f, 0x3d8bff].forEach((col, i) => {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      const coreS = new THREE.Sprite(new THREE.SpriteMaterial({ map: ball, color: col, depthWrite: false, transparent: true })); // 一般混合：顏色不會被管子的光洗白
      const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
      coreS.renderOrder = hot.renderOrder = 5;
      orbs.add(glow, coreS, hot); orbList.push({ glow, coreS, hot, u: i / 3 });
    });
  }
  const opt = new THREE.Vector3();

  // 封面出現時整頁轉暗
  const setDark = (on) => { document.body.classList.toggle("cover-dark", on); if (on) document.body.dataset.coverBg = BG; };

  let t = 0, last = performance.now(), visible = false;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (visible) {
      if (!reduce) t += dt;
      loop.rotation.y = Math.sin(t * 0.2) * 0.18;
      loop.position.y = Math.sin(t * 0.5) * 0.12;
      mats.forEach((m) => (m.uniforms.uT.value = t));
      sparkMat.uniforms.uT.value = t;
      const pulse = 1 + 0.12 * Math.sin(t * 2.2);
      core.scale.setScalar((CFG ? CFG.flare : 3.6) * pulse);
      info.forEach((o, i) => { o.rib.getPoint((((o.u + t * o.v) % 1) + 1) % 1, pt); pt.add(o.j); sp.set([pt.x, pt.y, pt.z], i * 3); });
      spGeo.attributes.position.needsUpdate = true;
      orbList.forEach((o) => {
        const u = (((o.u + t * 0.045) % 1) + 1) % 1;
        curves[0].getPoint(u, opt); o.glow.position.copy(opt); o.coreS.position.copy(opt); o.hot.position.copy(opt);
        const dx = Math.min(Math.abs(u - 0.25), Math.abs(u - 0.75));
        const boost = 1 + 0.9 * Math.exp(-((dx / 0.035) ** 2));
        o.glow.scale.setScalar(4.2 * boost); o.coreS.scale.setScalar(0.85 * boost); o.hot.scale.setScalar(0.5 * boost);
      });
      if (MIR) {
        // 先畫上下翻轉、變淡的倒影，再畫本體
        renderer.autoClear = false; renderer.clear();
        const py = loop.position.y;
        loop.scale.y = -1; loop.position.y = 2 * MY - py; sparkPts.visible = false; orbs.visible = false; floor.visible = false;
        mats.forEach((m) => m.uniforms.uMir && (m.uniforms.uMir.value = 1));
        renderer.render(scene, camera);
        loop.scale.y = 1; loop.position.y = py; sparkPts.visible = true; orbs.visible = true; floor.visible = true;
        mats.forEach((m) => m.uniforms.uMir && (m.uniforms.uMir.value = 0));
      }
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  const sync = () => { visible = slide.classList.contains("active"); setDark(visible); };
  new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ["class"] });
  sync();
  requestAnimationFrame(frame);
})();
