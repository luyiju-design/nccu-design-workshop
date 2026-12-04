// 封面方案：正面的透明玻璃管無限符號，管裡有不同顏色的圓球在流動（three.js）
(() => {
  const slide = document.querySelector("#stage .slide.cover");
  const canvas = slide && slide.querySelector("canvas.island");
  if (!canvas || !window.THREE) return;
  const W = 900, H = 900;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(W, H, false);
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
  camera.position.set(0, 3, 42);
  camera.lookAt(-1.2, 0.2, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c4ff, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-6, 10, 14); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc4b5fd, 0.8); rim.position.set(8, -4, -6); scene.add(rim);

  // 正面的無限符號，交叉處一前一後
  const A = 6.4;
  class Loop extends THREE.Curve {
    getPoint(u, out = new THREE.Vector3()) {
      const t = u * Math.PI * 2, d = 1 + Math.sin(t) ** 2;
      return out.set(A * Math.cos(t) / d, A * Math.sin(t) * Math.cos(t) / d * 1.15, 1.3 * Math.sin(t));
    }
  }
  const curve = new Loop();
  const loop = new THREE.Group(); scene.add(loop);
  const R = 0.5;

  // 玻璃：邊緣亮、中間透，帶一點藍紫色調與高光
  const glass = (side, k) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, premultipliedAlpha: true,
    uniforms: { uK: { value: k }, uT: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; uniform float uT; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      vec3 grad(float u) {
        vec3 c1 = vec3(0.42, 0.66, 1.0), c2 = vec3(0.68, 0.45, 1.0), c3 = vec3(0.98, 0.55, 0.80), c4 = vec3(0.35, 0.85, 0.95);
        float x = fract(u) * 4.0;
        if (x < 1.0) return mix(c1, c2, x);
        if (x < 2.0) return mix(c2, c3, x - 1.0);
        if (x < 3.0) return mix(c3, c4, x - 2.0);
        return mix(c4, c1, x - 3.0);
      }
      void main() {
        vec3 n = normalize(vN);
        float f = pow(1.0 - abs(dot(n, vV)), 2.0);
        vec3 tint = grad(vUv.x - uT * 0.015);
        float hi = smoothstep(0.90, 0.975, dot(n, normalize(vec3(-0.35, 0.75, 0.55))));
        float hi2 = smoothstep(0.96, 0.99, dot(n, normalize(vec3(0.6, -0.35, 0.7)))) * 0.5;
        float spec = hi * 0.9 + hi2;
        float a = clamp((0.30 + f * 0.65 + spec) * uK, 0.0, 1.0);
        gl_FragColor = vec4(mix(tint * 0.92, vec3(1.0), min(1.0, spec * 0.9 + f * 0.1)) * a, a);
      }`,
  });
  const tubeGeo = new THREE.TubeGeometry(curve, 500, R, 40, true);
  const back = new THREE.Mesh(tubeGeo, glass(THREE.BackSide, 0.35)); back.renderOrder = 1;
  const front = new THREE.Mesh(tubeGeo, glass(THREE.FrontSide, 1)); front.renderOrder = 3;
  loop.add(back, front);

  // 管裡的彩色圓球：Observe 黃、Reflect 綠、Make 藍，加上粉紫點綴
  const palette = [0xf7c948, 0x6fd48a, 0x5aa8f5, 0xf472b6, 0xa78bfa, 0x22d3ee];
  const balls = [];
  const COUNT = 26;
  for (let i = 0; i < COUNT; i++) {
    const r = 0.14 + ((i * 37) % 10) / 10 * 0.12;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette[i % palette.length]).convertSRGBToLinear(), roughness: 0.18, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.1,
      emissive: new THREE.Color(palette[i % palette.length]).convertSRGBToLinear(), emissiveIntensity: 0.55,
    }));
    m.renderOrder = 2; loop.add(m);
    balls.push({ m, u: i / COUNT, sp: 0.04, off: (R - r - 0.06) * 0.55, ph: Math.random() * 6.28 });
  }

  // 發光暈：每顆球一個同色柔光點
  const gPos = new Float32Array(COUNT * 3), gCol = new Float32Array(COUNT * 3), gSize = new Float32Array(COUNT);
  balls.forEach((b, i) => { const c = new THREE.Color(palette[i % palette.length]); gCol.set([c.r, c.g, c.b], i * 3); gSize[i] = b.m.geometry.parameters.radius; });
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute("position", new THREE.BufferAttribute(gPos, 3));
  gGeo.setAttribute("col", new THREE.BufferAttribute(gCol, 3));
  gGeo.setAttribute("size", new THREE.BufferAttribute(gSize, 1));
  const glows = new THREE.Points(gGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: { uPx: { value: renderer.getPixelRatio() * H / 2 / Math.tan(15 * Math.PI / 180) } },
    vertexShader: `attribute vec3 col; attribute float size; uniform float uPx; varying vec3 vC;
      void main() { vC = col; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * 6.5 * uPx / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.8) * 0.95; gl_FragColor = vec4(vC * a, a); }`,
  }));
  glows.renderOrder = 2; loop.add(glows);

  // 底下的柔光影子
  const tex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(20, 5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.35, depthWrite: false, color: 0x8b7cf6, premultipliedAlpha: true }));
  shadow.position.set(0, -4.6, -1); shadow.rotation.x = -1.2; scene.add(shadow);

  const p = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let t = 0, last = performance.now(), visible = false;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (visible) {
      if (!reduce) t += dt;
      loop.rotation.y = Math.sin(t * 0.22) * 0.2;
      loop.position.y = Math.sin(t * 0.6) * 0.15;
      balls.forEach((b) => {
        const u = (((b.u + t * b.sp) % 1) + 1) % 1;
        curve.getPoint(u, p); curve.getTangent(u, T); N.crossVectors(Z, T).normalize();
        p.addScaledVector(N, Math.sin(t * 1.3 + b.ph) * b.off).z += Math.cos(t * 1.1 + b.ph) * b.off;
        b.m.position.copy(p);
      });
      balls.forEach((b, i) => gPos.set([b.m.position.x, b.m.position.y, b.m.position.z], i * 3));
      gGeo.attributes.position.needsUpdate = true;
      back.material.uniforms.uT.value = front.material.uniforms.uT.value = t;
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  new MutationObserver(() => (visible = slide.classList.contains("active"))).observe(slide, { attributes: true, attributeFilter: ["class"] });
  visible = slide.classList.contains("active");
  requestAnimationFrame(frame);
})();
