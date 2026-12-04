// 封面右側：上百條發光細絲纏成的無限符號（three.js），光點沿著絲線流動
// 封面 section 加 class="dark" 時是深色版（加光混合＋倒影），否則是淺色天空版
(() => {
  const slide = document.querySelector("#stage .slide.cover");
  const canvas = slide && slide.querySelector("canvas.island");
  if (!canvas || !window.THREE) return;
  const dark = slide.classList.contains("dark");
  const W = 900, H = 900;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
  camera.position.set(0, 3, 42);
  camera.lookAt(-1.2, 0.2, 0);

  // 無限符號中心線：正面朝向觀眾（xy 平面），交叉處一前一後
  const A = 6.4;
  class Loop extends THREE.Curve {
    getPoint(u, out = new THREE.Vector3()) {
      const t = u * Math.PI * 2, d = 1 + Math.sin(t) ** 2;
      return out.set(A * Math.cos(t) / d, A * Math.sin(t) * Math.cos(t) / d * 1.15, 1.1 * Math.sin(t));
    }
  }
  const curve = new Loop();
  const S = 420;
  // 自己算截面座標：N 在畫面平面上、垂直於前進方向，B 大致朝向鏡頭（避免 Frenet 在尖端翻轉）
  const center = [], fr = { normals: [], binormals: [] }, Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= S; i++) {
    const T = curve.getTangent(i / S), N = new THREE.Vector3().crossVectors(Z, T).normalize();
    center.push(curve.getPoint(i / S)); fr.normals.push(N); fr.binormals.push(new THREE.Vector3().crossVectors(T, N).normalize());
  }

  // 細絲：每條繞著中心線螺旋，半徑隨位置起伏，中間密、外圍疏
  const STRANDS = 260;
  const pos = [], aU = [], aSeed = [];
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  const pt = (i, r, ph) => {
    const k = i % S, u = i / S;
    const ang = ph + u * Math.PI * 2 * 3;
    const rr = r * (1 + 0.25 * Math.sin(u * Math.PI * 2 * 4 + ph * 3));
    return new THREE.Vector3().copy(center[k])
      .addScaledVector(fr.normals[k], Math.cos(ang) * rr)
      .addScaledVector(fr.binormals[k], Math.sin(ang) * rr * 0.75);
  };
  for (let s = 0; s < STRANDS; s++) {
    const r = 1.0 * Math.sqrt(Math.random()), ph = Math.random() * Math.PI * 2, seed = Math.random();
    let prev = pt(0, r, ph);
    for (let i = 1; i <= S; i++) {
      const cur = pt(i, r, ph);
      pos.push(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z);
      aU.push((i - 1) / S, i / S); aSeed.push(seed, seed);
      prev = cur;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aU", new THREE.Float32BufferAttribute(aU, 1));
  geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(aSeed, 1));

  const GRAD = `
    vec3 grad(float u) {
      vec3 c1 = vec3(0.30, 0.45, 1.0), c2 = vec3(0.62, 0.30, 1.0), c3 = vec3(0.95, 0.38, 0.85), c4 = vec3(0.25, 0.80, 1.0);
      float x = fract(u) * 4.0;
      if (x < 1.0) return mix(c1, c2, x);
      if (x < 2.0) return mix(c2, c3, x - 1.0);
      if (x < 3.0) return mix(c3, c4, x - 2.0);
      return mix(c4, c1, x - 3.0);
    }`;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending, premultipliedAlpha: !dark,
    uniforms: { uT: { value: 0 }, uDark: { value: dark ? 1 : 0 } },
    vertexShader: `attribute float aU; attribute float aSeed; varying float vU; varying float vSeed;
      void main() { vU = aU; vSeed = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT; uniform float uDark; varying float vU; varying float vSeed; ${GRAD}
      void main() {
        vec3 col = grad(vU * 2.0 + vSeed * 0.35);
        float s = fract(vU * 2.0 + vSeed * 7.0 - uT * (0.05 + vSeed * 0.07));
        float head = smoothstep(0.80, 0.995, s) * step(s, 0.995);
        float a = mix(0.42, 0.16, uDark) + head * mix(0.55, 0.9, uDark);
        col = mix(col * mix(0.78, 1.0, uDark), vec3(1.0), head * 0.7);
        gl_FragColor = vec4(col * mix(a, 1.0, uDark), a);
      }`,
  });
  const loop = new THREE.Group(); loop.rotation.x = -0.05; scene.add(loop);
  loop.add(new THREE.LineSegments(geo, mat));

  // 光點：沿著細絲跑的亮點
  const dotTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(220,200,255,.7)"); r.addColorStop(1, "rgba(160,140,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  const SP = 70, spPos = new Float32Array(SP * 3), spInfo = [];
  for (let i = 0; i < SP; i++) spInfo.push({ r: 1.0 * Math.sqrt(Math.random()), ph: Math.random() * 6.28, u: Math.random(), v: 0.02 + Math.random() * 0.04 });
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({
    map: dotTex, size: dark ? 0.9 : 0.7, transparent: true, depthWrite: false, opacity: dark ? 1 : 0.9,
    blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending, premultipliedAlpha: !dark, color: dark ? 0xffffff : 0xffffff,
  }));
  loop.add(sparks);

  // 深色版：下方倒影
  let mirror = null;
  if (dark) {
    mirror = new THREE.Group(); mirror.scale.y = -1; mirror.position.y = -7.4;
    const mm = mat.clone(); mm.uniforms = mat.uniforms; mm.fragmentShader = mat.fragmentShader.replace("vec4(col * mix(a, 1.0, uDark), a)", "vec4(col, a * 0.16)");
    if (mm.fragmentShader === mat.fragmentShader) console.warn("倒影淡化沒套到");
    mirror.add(new THREE.LineSegments(geo, mm)); scene.add(mirror);
  }

  // 背景光塵
  const N = 120, dpos = new Float32Array(N * 3), dph = new Float32Array(N);
  for (let i = 0; i < N; i++) { dpos.set([(Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 12], i * 3); dph[i] = Math.random() * 6.28; }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3)); dg.setAttribute("phase", new THREE.BufferAttribute(dph, 1));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending, premultipliedAlpha: !dark,
    uniforms: { uT: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uDark: { value: dark ? 1 : 0 } },
    vertexShader: `attribute float phase; uniform float uT; uniform float uPx; varying float vA;
      void main() { vec4 mv = modelViewMatrix * vec4(position + vec3(0.0, sin(uT * 0.4 + phase) * 0.4, 0.0), 1.0); float tw = 0.5 + 0.5 * sin(uT * 1.8 + phase * 3.0);
        vA = 0.15 + 0.6 * tw; gl_PointSize = (1.5 + 3.0 * tw) * uPx * (30.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uDark; varying float vA; void main() { float d = length(gl_PointCoord - 0.5);
      vec3 c = mix(vec3(0.55, 0.5, 0.95), vec3(0.8, 0.85, 1.0), uDark); float al = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(c * mix(al, 1.0, uDark), al); }`,
  }));
  scene.add(dust);

  let t = 0, last = performance.now(), visible = false;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (visible) {
      if (!reduce) t += dt;
      loop.rotation.y = Math.sin(t * 0.22) * 0.22;
      if (mirror) mirror.rotation.y = loop.rotation.y;
      mat.uniforms.uT.value = t; dust.material.uniforms.uT.value = t;
      spInfo.forEach((s, i) => { const u = (((s.u + t * s.v) % 1) + 1) % 1; const v = pt(Math.floor(u * S), s.r, s.ph); spPos.set([v.x, v.y, v.z], i * 3); });
      spGeo.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  new MutationObserver(() => (visible = slide.classList.contains("active"))).observe(slide, { attributes: true, attributeFilter: ["class"] });
  visible = slide.classList.contains("active");
  requestAnimationFrame(frame);
})();
