/* 政大工作坊：AI 操作頁的 QR code（掃了開 prompt 小抄頁） */
(() => {
  // 小抄頁（prompts.html）放上網路後，把網址填在這裡，QR code 就會出現
  const PROMPT_URL = "https://luyiju-design.github.io/nccu-design-workshop/prompts.html";
  // 任意網址的 QR code（例如成果照片上傳）：<div data-qr-url="https://…">；網址空白時顯示「連結待補」
  document.querySelectorAll("[data-qr-url]").forEach((el) => {
    const url = el.dataset.qrUrl;
    if (!url || typeof qrcode !== "function") { el.textContent = "連結待補"; el.classList.add("qr-empty"); return; }
    const q = qrcode(0, "M"); q.addData(url); q.make();
    el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true, alt: "上傳連結的 QR code" });
  });
  document.querySelectorAll("[data-qr-prompt]").forEach((el) => {
    if (!PROMPT_URL || typeof qrcode !== "function") { el.textContent = "小抄頁上線後\n這裡會出現 QR code"; el.style.whiteSpace = "pre-line"; return; }
    const url = PROMPT_URL + (el.dataset.qrPrompt ? "#" + el.dataset.qrPrompt : "");
    const q = qrcode(0, "M"); q.addData(url); q.make();
    el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true, alt: "prompt 小抄的 QR code" });
  });
})();

/* 霓虹無限符號貫穿整份簡報：
   1. 右下角小標記：光球停在目前段落（Observe 黃／Reflect 綠／Make 藍），走過的段落保持亮著
   2. 章節頁左邊的大無限符號：該段的光球放大發光（由 .chap-loop[data-loop] 產生） */
(() => {
  const STEPS = [
    { key: "observe", name: "Observe", col: "#ffc93c", x: -100 },
    { key: "reflect", name: "Reflect", col: "#2fd38a", x: 0 },
    { key: "make", name: "Make", col: "#3d8bff", x: 100 },
  ];
  // 各段落對應：目前亮哪一顆（cur）、已走過幾顆（done）
  const STATE = { open: [-1, 0], dt: [-1, 0], observe: [0, 0], break: [-1, 1], reflect: [1, 1], make: [2, 2], playback: [-1, 3], close: [-1, 3] };
  let d = "";
  for (let i = 0; i <= 160; i++) {
    const t = (i / 160) * Math.PI * 2, k = 1 + Math.sin(t) ** 2;
    d += (i ? "L" : "M") + (100 * Math.cos(t) / k).toFixed(2) + " " + (100 * Math.sin(t) * Math.cos(t) / k * 1.05).toFixed(2);
  }
  d += "Z";
  let uid = 0;
  const svg = (sec, big, zoom) => {
    const [cur, done] = STATE[sec] || [-1, 0], id = "lp" + uid++;
    const orbs = STEPS.map((s, i) => {
      const on = i === cur, past = i < done || (done === 3);
      const r = (on ? (big ? 13 : 15) : (big ? 7 : 8)) * (zoom ? 0.6 : 1);
      const fill = on || past ? s.col : "#c9cde8";
      return `<g class="orb${on ? " on" : ""}">${on || past ? `<circle cx="${s.x}" cy="0" r="${r * 2.4}" fill="${s.col}" opacity="${on ? 0.45 : 0.2}" filter="url(#${id}b)"/>` : ""}<circle cx="${s.x}" cy="0" r="${r}" fill="${fill}"/><circle cx="${s.x - r * 0.3}" cy="${-r * 0.3}" r="${r * 0.35}" fill="#fff" opacity="${on || past ? 0.85 : 0.6}"/>${big && !zoom ? `<text x="${s.x}" y="64" text-anchor="middle" class="lbl${on ? " on" : ""}">${s.name}</text>` : ""}</g>`;
    }).join("");
    // 章節頁：放大到目前環節的局部（Observe 左圈、Reflect 交叉處、Make 右圈）
    const VB = { observe: "-128 -46 112 92", reflect: "-56 -46 112 92", make: "16 -46 112 92" };
    const vb = zoom && VB[sec] ? VB[sec] : `-118 -50 236 ${big ? 128 : 100}`;
    return `<svg viewBox="${vb}" aria-hidden="true">
      <defs><linearGradient id="${id}g" x1="-100" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff3fd2"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#29e0ff"/></linearGradient>
      <filter id="${id}b" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="${big ? 5 : 6}"/></filter></defs>
      <path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="${big ? 16 : 18}" opacity=".45" filter="url(#${id}b)"/>
      <path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="${big ? 9 : 12}" stroke-linejoin="round"/>
      <path d="${d}" fill="none" stroke="#fff" stroke-width="${big ? 2.2 : 3}" opacity=".55" transform="translate(0 -1.6)"/>
      <circle r="${big ? 2.6 : 3.5}" fill="#fff"><animateMotion dur="${big ? 7 : 9}s" repeatCount="indefinite" path="${d}"/></circle>
      ${orbs}</svg>`;
  };
  // 章節頁
  // 章節頁圖形方案（data-chapv 或網址 ?chapv= 覆蓋）：zoom 放大局部／A 只點亮目前那段／B 抽象圖形／C 光走到目前位置
  const P = (t) => { const k = 1 + Math.sin(t) ** 2; return [100 * Math.cos(t) / k, 100 * Math.sin(t) * Math.cos(t) / k * 1.05]; };
  const seg = (t0, t1, n = 90) => { let o = ""; for (let i = 0; i <= n; i++) { const [x, y] = P(t0 + (t1 - t0) * i / n); o += (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2); } return o; };
  const H = Math.PI / 2, W2 = 0.45;
  const SEG = { observe: [[H + W2, 3 * H - W2]], reflect: [[H - W2, H + W2], [3 * H - W2, 3 * H + W2]], make: [[3 * H + W2, 5 * H - W2]] };
  const RUN = { observe: [H, 2 * H], reflect: [H, 3 * H], make: [H, 4 * H] }; // C：從交叉點出發，經左圈 → 交叉 → 右圈
  const COL = { observe: "#ffc93c", reflect: "#2fd38a", make: "#3d8bff" };
  const neon = (id, d, w, extra = "") => `<path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="${w * 1.9}" opacity=".5" filter="url(#${id}b)" stroke-linecap="round" ${extra}/><path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="${w}" stroke-linecap="round" ${extra}/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w * 0.25}" opacity=".6" stroke-linecap="round" ${extra}/>`;
  const defs = (id, c1 = "#ff3fd2", c2 = "#8b5cf6", c3 = "#29e0ff", gx = [-100, 100]) => `<defs><linearGradient id="${id}g" x1="${gx[0]}" y1="0" x2="${gx[1]}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c1}"/><stop offset=".5" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient><filter id="${id}b" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="5"/></filter></defs>`;
  const orb = (id, x, y, c, r) => `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="${c}" opacity=".5" filter="url(#${id}b)"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .35}" fill="#fff" opacity=".85"/>`;
  const art = (sec, mode) => {
    const id = "ca" + uid++;
    if (mode === "A") {
      const dim = `<path d="${d}" fill="none" stroke="rgba(190,180,255,.22)" stroke-width="5"/>`;
      const lit = SEG[sec].map(([a, b]) => neon(id, seg(a, b), 10)).join("");
      const i = STEPS.findIndex((x) => x.key === sec);
      const dots = STEPS.map((s, j) => j === i ? orb(id, s.x, 0, s.col, 9) : `<circle cx="${s.x}" cy="0" r="4" fill="rgba(210,205,255,.4)"/>`).join("");
      return `<svg viewBox="-118 -50 236 100" aria-hidden="true">${defs(id)}${dim}${lit}${dots}</svg>`;
    }
    if (mode === "C") {
      const [a, b] = RUN[sec], [hx, hy] = P(b);
      const dim = `<path d="${d}" fill="none" stroke="rgba(190,180,255,.18)" stroke-width="5" stroke-dasharray="2 5"/>`;
      const done = STEPS.filter((s) => ({ observe: 1, reflect: 2, make: 3 }[sec]) > STEPS.indexOf(s)).map((s) => orb(id, s.x, 0, s.col, s.key === sec ? 9 : 5)).join("");
      return `<svg viewBox="-118 -50 236 100" aria-hidden="true">${defs(id)}${dim}${neon(id, seg(a, b, 200), 10)}${done}<circle cx="${hx}" cy="${hy}" r="3" fill="#fff"><animate attributeName="r" values="3;5;3" dur="1.6s" repeatCount="indefinite"/></circle></svg>`;
    }
    if (mode === "B") {
      const c = COL[sec];
      if (sec === "observe") { // 同心圓聲波：傾聽、接收
        const rings = [18, 34, 50, 66, 82].map((r, i) => `<circle cx="0" cy="0" r="${r}" fill="none" stroke="url(#${id}g)" stroke-width="${4 - i * 0.5}" opacity="${1 - i * 0.16}"><animate attributeName="r" values="${r};${r + 16};${r}" dur="4s" begin="${i * 0.3}s" repeatCount="indefinite"/></circle>`).join("");
        return `<svg viewBox="-100 -100 200 200" aria-hidden="true">${defs(id, "#ffc93c", "#ff3fd2", "#8b5cf6", [-80, 80])}<g filter="url(#${id}b)" opacity=".6">${rings}</g>${rings}${orb(id, 0, 0, c, 10)}</svg>`;
      }
      if (sec === "reflect") { // 多條線收斂到一點：聚焦
        const lines = Array.from({ length: 11 }, (_, i) => { const y = -80 + i * 16; return `M-95 ${y} C -20 ${y}, 20 ${y * 0.15}, 70 0`; }).map((dd) => `<path d="${dd}" fill="none" stroke="url(#${id}g)" stroke-width="2.6" stroke-linecap="round"/>`).join("");
        return `<svg viewBox="-100 -100 200 200" aria-hidden="true">${defs(id, "#8b5cf6", "#29e0ff", "#2fd38a", [-95, 70])}<g filter="url(#${id}b)" opacity=".7">${lines}</g>${lines}${orb(id, 70, 0, c, 11)}</svg>`;
      }
      // Make：從一點往外放射：發散、做出來
      const rays = Array.from({ length: 11 }, (_, i) => { const ang = (-60 + i * 12) * Math.PI / 180, L = 62 + (i % 3) * 12; return `M-70 0 L ${(-70 + Math.cos(ang) * L * 1.6).toFixed(1)} ${(Math.sin(ang) * L * 1.3).toFixed(1)}`; }).map((dd, i) => `<path d="${dd}" fill="none" stroke="url(#${id}g)" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${i % 2 ? "4 6" : "none"}"/>`).join("");
      const sparks = Array.from({ length: 9 }, (_, i) => { const ang = (-55 + i * 14) * Math.PI / 180; return `<rect x="${(-70 + Math.cos(ang) * 128).toFixed(1)}" y="${(Math.sin(ang) * 100).toFixed(1)}" width="7" height="7" rx="1.5" fill="url(#${id}g)" transform="rotate(${i * 17} ${(-70 + Math.cos(ang) * 128 + 3.5).toFixed(1)} ${(Math.sin(ang) * 100 + 3.5).toFixed(1)})"/>`; }).join("");
      return `<svg viewBox="-100 -100 200 200" aria-hidden="true">${defs(id, "#3d8bff", "#29e0ff", "#ff3fd2", [-70, 100])}<g filter="url(#${id}b)" opacity=".7">${rays}</g>${rays}${sparks}${orb(id, -70, 0, c, 11)}</svg>`;
    }
    return null;
  };
  // p.20 The Loop：無限符號版（網址 ?loopv= 或 section 的 data-loopv）
  //   inf＝粗霓虹＋下排標籤、dark＝暗底霓虹、thin＝細線＋標籤貼在環節旁、inside＝大無限符號，文字放在圈裡
  const thin = (big) => {
    const id = "th" + uid++;
    const orbs = STEPS.map((s) => `<circle cx="${s.x}" cy="0" r="${big ? 9 : 7}" fill="${s.col}" opacity=".35" filter="url(#${id}b)"/><circle cx="${s.x}" cy="0" r="${big ? 4.2 : 3.4}" fill="${s.col}"/><circle cx="${s.x}" cy="0" r="${big ? 4.2 : 3.4}" fill="none" stroke="#fff" stroke-width="1"/>`).join("");
    return `<svg viewBox="-118 -50 236 100" aria-hidden="true"><defs><linearGradient id="${id}g" x1="-100" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#e84fb4"/><stop offset=".5" stop-color="#7b61ff"/><stop offset="1" stop-color="#2fb5e8"/></linearGradient><filter id="${id}b" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="${big ? 7 : 5}" opacity=".18" filter="url(#${id}b)"/>
      <path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="${big ? 2.2 : 1.6}"/>
      <circle r="1.8" fill="#fff" stroke="#7b61ff" stroke-width=".6"><animateMotion dur="10s" repeatCount="indefinite" path="${d}"/></circle>${orbs}</svg>`;
  };
  document.querySelectorAll(".loop-map").forEach((sl) => {
    const v = new URLSearchParams(location.search).get("loopv") || sl.dataset.loopv || "thin";
    if (v === "sticky") return;
    sl.classList.add("inf", "lv-" + v);
    if (v === "dark") sl.classList.add("dark");
    const box = sl.querySelector(".loop-inf .inf-svg");
    if (box) box.innerHTML = v === "thin" ? thin(false) : v === "inside" ? thin(true) : svg("close", true, false);
  });
  const CHV = new URLSearchParams(location.search).get("chapv");
  // L：亮色底用的細線無限符號（跟 The Loop 頁同風格），只點亮目前那段
  const thinStage = (k) => {
    const id = "tl" + uid++, cur = STEPS.find((s) => s.key === k);
    const orbs = STEPS.map((s) => {
      const on = !cur || s.key === k;
      return `<circle cx="${s.x}" cy="0" r="${on ? 10 : 5}" fill="${s.col}" opacity="${on ? .4 : .15}" filter="url(#${id}b)"/><circle cx="${s.x}" cy="0" r="${on ? 4.6 : 2.8}" fill="${on ? s.col : "#cbd5e1"}" stroke="#fff" stroke-width="1"/>` +
        `<text x="${s.x}" y="${s.x === 0 ? 22 : 0}" dx="${s.x < 0 ? -10 : s.x > 0 ? 10 : 0}" dy="${s.x === 0 ? 0 : 4}" text-anchor="${s.x < 0 ? "end" : s.x > 0 ? "start" : "middle"}" class="lbl${on && cur ? " on" : ""}" fill="${on ? s.col : "#94a3b8"}">${s.name}</text>`;
    }).join("");
    return `<svg viewBox="-150 -50 300 100" aria-hidden="true"><defs><linearGradient id="${id}g" x1="-100" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#e84fb4"/><stop offset=".5" stop-color="#7b61ff"/><stop offset="1" stop-color="#2fb5e8"/></linearGradient><filter id="${id}b" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="6" opacity=".16" filter="url(#${id}b)"/>
      <path d="${d}" fill="none" stroke="url(#${id}g)" stroke-width="1.8"/>
      <circle r="2" fill="#fff" stroke="#7b61ff" stroke-width=".7"><animateMotion dur="10s" repeatCount="indefinite" path="${d}"/></circle>${orbs}</svg>`;
  };
  document.querySelectorAll(".chap-loop[data-loop] .loop-svg").forEach((el) => {
    const box = el.closest("[data-loop]"), k = box.dataset.loop, mode = CHV || box.closest(".slide").dataset.chapv || "L"; // 12/2 改：亮色底＋細線（原定案 C 光走到目前位置）
    if (mode === "L") { el.innerHTML = thinStage(k); box.classList.add("light"); return; }
    const stage = !!{ observe: 1, reflect: 1, make: 1 }[k];
    const html = stage && mode !== "zoom" ? art(k, mode) : null;
    el.innerHTML = html || svg(k, true, stage);
    box.classList.toggle("zoom", stage && !html);
    box.classList.toggle("art-b", stage && mode === "B");
  });
  // 右下角標記：目前在哪個環節＋這頁是發散、收斂還是驗證（網址 ?mark=A|B 預覽兩種樣式，loop＝舊的無限符號）
  const pageNo = document.getElementById("pageNo");
  if (!pageNo) return;
  const MARK = new URLSearchParams(location.search).get("mark") || document.body.dataset.mark || "B"; // 定案：B 三段進度＋模式
  const MODE_BY_TITLE = [
    [/^(案例：|使用者 ≠ 你|換你想|訪談|猜題|說明：怎麼記筆記|練習 1|說明：同理心地圖|練習 2)/, "div"],
    [/^(小男孩的需求|往上問 Why|5 Why|說明：便利貼分群|練習 3)/, "con"],
    [/^(How Might We|從哪一層寫 HMW|HMW 的 8 個切入點|練習 4)/, "div"],
    [/^(AI 操作：AI 檢查 HMW|練習 5)/, "con"],
    [/^(練習 6|說明：AI 故事版|練習 7)/, "div"],
    [/^(說明：為什麼要測試|說明：跨組測試|練習 8|Playback|成果分享|分享成果照片)/, "test"],
  ];
  const MODE = {
    div: { t: "發散", d: "M3 9 L15 3 M3 9 L16 9 M3 9 L15 15" },
    con: { t: "收斂", d: "M3 3 L15 9 M2 9 L15 9 M3 15 L15 9" },
    test: { t: "驗證", d: "M4 9.5 L7.5 13 L14.5 5" },
  };
  const ico = (m) => `<svg viewBox="0 0 18 18" class="mi" aria-hidden="true"><path d="${MODE[m].d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const mark = document.createElement("span");
  mark.className = "loop-mark" + (MARK === "loop" ? "" : " stage-mark sm-" + MARK);
  pageNo.before(mark);
  const slides = [...document.querySelectorAll("#stage .slide")];
  let last = null;
  const render = (s) => {
    const sec = s.dataset.section, title = s.dataset.title || "";
    if (MARK === "loop") return svg(sec, false);
    const st = STEPS.find((x) => x.key === sec);
    const m = (MODE_BY_TITLE.find(([re]) => re.test(title)) || [])[1];
    if (!st && !m) return "";
    const modeHtml = m ? `<span class="mode m-${m}">${ico(m)}${MODE[m].t}</span>` : "";
    if (MARK === "B") {
      const steps = STEPS.map((x) => `<span class="st${x.key === sec ? " on" : ""}" style="--c:${x.col}"><i></i>${x.name}</span>`).join("");
      return `<span class="steps3">${steps}</span>${modeHtml}`;
    }
    return (st ? `<span class="st on" style="--c:${st.col}"><i></i>${st.name}</span>` : "") + modeHtml;
  };
  const sync = () => {
    const s = slides.find((x) => x.classList.contains("active"));
    if (!s) return;
    const key = s.dataset.section + "|" + s.dataset.title;
    if (key !== last) { last = key; mark.innerHTML = render(s); }
    mark.hidden = s.classList.contains("cover") || s.classList.contains("chap") || !mark.innerHTML; // 章節頁已經有大的，頁尾不重複
  };
  const mo = new MutationObserver(sync);
  slides.forEach((x) => mo.observe(x, { attributes: true, attributeFilter: ["class"] }));
  sync();
})();

/* 暗色頁：section 加 class="dark"（預覽可用網址 ?darkchap=1 把章節頁都變暗），出現時整頁背景換成封面的星空暗底 */
(() => {
  const slides = [...document.querySelectorAll("#stage .slide")];
  if (new URLSearchParams(location.search).get("darkchap")) slides.forEach((s) => s.classList.contains("chap") && s.classList.add("dark"));
  const sync = () => { const s = slides.find((x) => x.classList.contains("active")); document.body.classList.toggle("slide-dark", !!(s && s.classList.contains("dark"))); };
  const mo = new MutationObserver(sync);
  slides.forEach((x) => mo.observe(x, { attributes: true, attributeFilter: ["class"] }));
  sync();
})();

/* 練習 6：「AI 能力卡」按鈕 → 在這頁上打開六張能力卡（取自「Gen AI 能做什麼」那頁）；QR code 收合後按完自動失焦，避免 Enter 誤觸 */
(() => {
  const src = [...document.querySelectorAll("#stage .slide")].find((s) => s.dataset.title === "Gen AI 能做什麼")?.querySelector(".cap6");
  const close = (ov) => ov.classList.remove("open");
  document.querySelectorAll(".cap-open").forEach((btn) => {
    const slide = btn.closest(".slide");
    let ov = null;
    btn.addEventListener("click", (e) => {
      e.stopPropagation(); btn.blur();
      if (!ov) {
        ov = document.createElement("div");
        ov.className = "cap-overlay";
        ov.innerHTML = '<div class="cap-panel"><div class="cap-top"><p class="cap-h">AI 能力卡<small>每人抽一張，用卡上的能力想點子</small></p><button type="button" class="cap-close">關閉 ✕</button></div></div>';
        if (src) {
          const list = src.cloneNode(true);
          list.querySelectorAll(".step").forEach((li) => li.classList.remove("step"));
          ov.firstChild.appendChild(list);
        }
        ov.addEventListener("click", (ev) => { ev.stopPropagation(); if (ev.target === ov || ev.target.closest(".cap-close")) close(ov); });
        slide.appendChild(ov);
      }
      ov.classList.add("open");
    });
  });
  // QR code：在畫面中央放大顯示，方便全場掃描
  document.querySelectorAll(".qr-open").forEach((btn) => {
    const slide = btn.closest(".slide"), src = btn.parentElement.querySelector(".qr-pair") || slide.querySelector(".qr-pair");
    let ov = null;
    btn.addEventListener("click", (e) => {
      e.stopPropagation(); btn.blur();
      if (!ov) {
        ov = document.createElement("div");
        ov.className = "cap-overlay qr-overlay";
        ov.innerHTML = '<div class="cap-panel"><div class="cap-top"><p class="cap-h">掃 QR code</p><button type="button" class="cap-close">關閉 ✕</button></div></div>';
        const pair = src.cloneNode(true); pair.hidden = false; ov.firstChild.appendChild(pair);
        ov.addEventListener("click", (ev) => { ev.stopPropagation(); if (ev.target === ov || ev.target.closest(".cap-close")) close(ov); });
        slide.appendChild(ov);
      }
      ov.classList.add("open");
    });
  });
  document.addEventListener("keydown", (e) => {
    const ov = document.querySelector(".cap-overlay.open");
    if (!ov) return;
    if (["Escape", "ArrowLeft", "ArrowRight", " ", "Enter", "PageDown", "PageUp"].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); close(ov); }
  }, true);
})();
