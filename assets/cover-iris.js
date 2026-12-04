// 封面方案：彩虹光澤的扁平玻璃帶繞成無限符號（three.js），背景是淡紫藍漸層
// 封面 section 加 class="neon"；封面出現時 body 加上 cover-dark 與 data-cover-bg="f"
(() => {
  const slide = document.querySelector("#stage .slide.cover");
  const canvas = slide && slide.querySelector("canvas.island");
  if (!canvas || !window.THREE) return;
  slide.classList.add("on-light");
  const W = 900, H = 900;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
  camera.position.set(0, 2.5, 40);
  camera.lookAt(-1.0, 0.2, 0);

  // 中心線：正面的無限符號，交叉處一前一後
  const A = 6.6;
  const P = (u, out = new THREE.Vector3()) => {
    const t = u * Math.PI * 2, d = 1 + Math.sin(t) ** 2;
    return out.set(A * Math.cos(t) / d, A * Math.sin(t) * Math.cos(t) / d * 1.15, 1.4 * Math.sin(t));
  };

  // 扁平的帶狀截面：寬面朝向鏡頭（寬 WD、厚 TH），像參考圖的玻璃帶
  const SEG = 600, RAD = 48, WD = 0.7, TH = 0.26;
  const pos = [], nor = [], uv = [], idx = [];
  const c = new THREE.Vector3(), c2 = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG;
    P(u, c); P((u + 0.0005) % 1, c2); T.subVectors(c2, c).normalize();
    N.crossVectors(Z, T).normalize(); B.crossVectors(T, N).normalize();
    for (let j = 0; j <= RAD; j++) {
      const th = (j / RAD) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      // 圓角矩形感的截面（超橢圓），邊緣比較厚實
      const e = 0.6, x = Math.sign(cs) * Math.abs(cs) ** e, y = Math.sign(sn) * Math.abs(sn) ** e;
      pos.push(c.x + N.x * x * WD + B.x * y * TH, c.y + N.y * x * WD + B.y * y * TH, c.z + N.z * x * WD + B.z * y * TH);
      const nx = cs / WD, ny = sn / TH, l = Math.hypot(nx, ny);
      nor.push((N.x * nx + B.x * ny) / l, (N.y * nx + B.y * ny) / l, (N.z * nx + B.z * ny) / l);
      uv.push(u, j / RAD);
    }
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);

  // 彩虹光澤玻璃：顏色隨位置與觀看角度變化（粉、淡紫、青、藍），邊緣亮、中間透
  const glass = (side, k) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, premultipliedAlpha: true,
    uniforms: { uT: { value: 0 }, uK: { value: k } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; uniform float uK; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      vec3 iris(float t) {
        vec3 c1 = vec3(0.40, 0.84, 1.00), c2 = vec3(0.47, 0.58, 1.00), c3 = vec3(0.70, 0.52, 1.00), c4 = vec3(1.00, 0.52, 0.80);
        float x = fract(t) * 4.0;
        if (x < 1.0) return mix(c1, c2, x);
        if (x < 2.0) return mix(c2, c3, x - 1.0);
        if (x < 3.0) return mix(c3, c4, x - 2.0);
        return mix(c4, c1, x - 3.0);
      }
      void main() {
        vec3 n = normalize(vN);
        float ndv = abs(dot(n, vV));
        float f = pow(1.0 - ndv, 2.0);
        float t = vUv.x * 2.0 + f * 0.7 + vUv.y * 0.35 - uT * 0.03;
        vec3 col = iris(t);
        float band = smoothstep(0.40, 0.5, abs(fract(vUv.y * 2.0 + 0.25) - 0.5)) * 0.35;
        // 帶子內部的彩色條紋（像參考圖裡粉、青的光帶）
        float stripe = smoothstep(0.3, 0.0, abs(fract(vUv.y * 3.0) - 0.5) - 0.18);
        col = mix(col, iris(t + 0.45), stripe * 0.55);
        float rim = smoothstep(0.55, 0.95, f);
        // 帶子正面上下兩道俐落的白色反光（截面圓角處），讓玻璃邊緣清楚
        float e1 = exp(-pow((vUv.y - 0.12) / 0.018, 2.0)), e2 = exp(-pow((vUv.y - 0.38) / 0.025, 2.0)) * 0.55;
        float edge = (e1 + e2) * (0.65 + 0.35 * sin(vUv.x * 18.85 - uT * 0.8));
        float hi = smoothstep(0.86, 0.97, dot(n, normalize(vec3(-0.3, 0.75, 0.6))));
        float hi2 = smoothstep(0.93, 0.99, dot(n, normalize(vec3(0.55, -0.3, 0.75)))) * 0.5;
        float spec = hi * 0.8 + hi2;
        col = mix(col, vec3(1.0), clamp(spec + band * 0.5 + rim * 0.5 + edge, 0.0, 1.0));
        float a = clamp((0.30 + f * 0.5 + spec * 0.8 + band * 0.5 + stripe * 0.2 + edge * 0.6) * uK, 0.0, 1.0);
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const back = new THREE.Mesh(geo, glass(THREE.BackSide, 0.55)); back.renderOrder = 1;
  const front = new THREE.Mesh(geo, glass(THREE.FrontSide, 1)); front.renderOrder = 2;
  const loop = new THREE.Group(); loop.add(back, front); scene.add(loop);

  const setBg = (on) => { document.body.classList.toggle("cover-dark", on); if (on) document.body.dataset.coverBg = "f"; };
  let t = 0, last = performance.now(), visible = false;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (visible) {
      if (!reduce) t += dt;
      loop.rotation.y = Math.sin(t * 0.22) * 0.25;
      loop.rotation.x = Math.sin(t * 0.17) * 0.08;
      loop.position.y = Math.sin(t * 0.55) * 0.15;
      back.material.uniforms.uT.value = front.material.uniforms.uT.value = t;
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  const sync = () => { visible = slide.classList.contains("active"); setBg(visible); };
  new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ["class"] });
  sync();
  requestAnimationFrame(frame);
})();
