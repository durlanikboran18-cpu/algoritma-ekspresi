/* ==========================================================
   Renk temaları ve hareketli arka plan
   Tema.sec("gunbatimi" | "neon" | "harita" | "cam" | "")  -> temayı değiştirir ("" = eski renkler)
   Tema.hizlan()  -> arka plan kısa süre hızlanır
   Tema.kapan() / Tema.acil()  -> ekranlar arası renkli geçiş
   ========================================================== */
const Tema = (() => {
  "use strict";
  const kok = document.documentElement;
  const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

  // Durakların renkleri (hat sırasıyla)
  const DURAK = {
    gunbatimi: ["#ffbe0b", "#ff8a4c", "#ff8ab8", "#c3a0ff", "#8db8ff", "#ffbe0b"],
    neon: ["#4cc9f0", "#ff7ab5", "#f9c74f", "#b79bff", "#4cc9f0", "#ff7ab5"],
    harita: ["#ffd670", "#ff8fb9", "#70d6ff", "#b8f2e6", "#ffd670", "#ff8fb9"],
    cam: ["#e9c46a", "#f4a261", "#6fd6c8", "#ff9b7d", "#e9c46a", "#6fd6c8"]
  };
  const ESKI_DURAK = STATIONS.map((s) => s.color);
  const SHADER_NO = { gunbatimi: 0, neon: 1, cam: 2 };

  const sahne = document.createElement("div");
  sahne.className = "sahne";
  sahne.setAttribute("aria-hidden", "true");
  sahne.innerHTML = "<canvas></canvas>" + haritaCiz();
  document.body.prepend(sahne);
  const gecis = document.createElement("div");
  gecis.className = "gecis";
  gecis.setAttribute("aria-hidden", "true");
  gecis.innerHTML = "<i></i>".repeat(5);
  document.body.append(gecis);

  // Başlığın harfleri tek tek gelir
  const h1 = document.querySelector(".auth-brand h1");
  h1.setAttribute("aria-label", h1.innerText.replace(/\s+/g, " "));
  h1.firstChild.replaceWith(...[...h1.firstChild.textContent.trim()].map((c, i) => {
    const s = document.createElement("span");
    s.className = "harf";
    s.textContent = c;
    s.style.setProperty("--i", i);
    return s;
  }));

  /** Metro haritası teması: kendini çizen hatlar, duraklar ve hatlarda giden trenler */
  function haritaCiz() {
    // Hatlar başlık ve yazıların durduğu sol orta bölgeden geçmez
    const hatlar = [
      ["#ff70a6", "M-40 860 H640 L760 740 V300 L880 180 H1640", 13],
      ["#ffd670", "M-40 40 H560 L820 300 V640 L920 740 H1560 V940", 11],
      ["#70d6ff", "M-40 100 H520 L700 280 V560 L860 720 V940", 14],
      ["#b8f2e6", "M860 -40 V420 L960 520 H1470 L1560 430 V-40", 12],
      ["#8f74ff", "M1640 640 H1100 L880 860 H700 L640 800 V-40", 15]
    ];
    const duraklar = [[180, 860], [470, 860], [760, 520], [1010, 180], [1540, 180], [250, 40], [690, 170], [820, 480],
      [1560, 850], [140, 100], [400, 100], [700, 420], [860, 820], [860, 90], [1560, 330], [1540, 640], [640, 160], [760, 860]];
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
      ${hatlar.map(([c, d], i) => `<path class="hat" pathLength="1000" style="--i:${i}" stroke="${c}" d="${d}"/>`).join("")}
      ${hatlar.map(([, d, s], i) => `<path class="hat-tren" pathLength="1000" style="--i:${i};--sure:${s}s" d="${d}"/>`).join("")}
      ${duraklar.map(([x, y], i) => `<circle class="hat-durak" style="--i:${i}" cx="${x}" cy="${y}" r="13"/>`).join("")}
    </svg>`;
  }

  /* ---------------- Shader ---------------- */
  const FRAG = `
  precision highp float;
  uniform vec2 r, m; uniform float t, h; uniform int tema;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p)*.6 + noise(p*2.03+7.1)*.28 + noise(p*4.1+3.7)*.12; }

  // Gün batımı: üst üste kayan renk dalgaları, sırtlarında giden tren ışıkları
  vec3 kat(int i){
    if(i==0) return vec3(.514,.22,.925); if(i==1) return vec3(.78,.09,.70);
    if(i==2) return vec3(1.,0.,.431); if(i==3) return vec3(.985,.337,.027);
    return vec3(1.,.745,.043);
  }
  vec3 gunbatimi(vec2 u, float a){
    vec2 p = vec2(u.x*a, u.y);
    vec3 c = mix(vec3(.23,.42,1.), vec3(.16,.04,.42), smoothstep(.45, 1.1, u.y + .12*fbm(p*2.+t*.1)));
    vec2 g = p - vec2(.46*a + m.x*.05, .74 + m.y*.03);
    float d = length(g);
    c += vec3(1.,.45,.25) * .55 * exp(-d*3.2);
    c = mix(c, mix(vec3(1.,.36,.35), vec3(1.,.82,.25), smoothstep(-.17,.17,g.y)), smoothstep(.172,.168,d));
    for(int i=0;i<5;i++){
      float k = float(i);
      float y = .70 - k*.145 + .055*sin(p.x*(1.7+k*.35) + t*(.32+k*.07) + k*1.9)
              + .06*(noise(vec2(p.x*1.4 - t*.12, k*9.)) - .5) + m.y*.012*k + m.x*.02*sin(p.x*2.+k);
      float s = y - u.y;
      vec3 b = kat(i);
      vec3 dol = mix(b*1.12 + .05, b*.62 + vec3(.03,0.,.07), smoothstep(0., .24, s));
      c = mix(c*(1.-.35*exp(-max(-s,0.)*26.)), dol, smoothstep(-.0015,.0015,s));
      float iz = fract(p.x*.22 - t*(.10+k*.018) + k*.37);
      c += (vec3(1.,.93,.75)) * exp(-abs(s-.004)*330.) * smoothstep(.72,.995,iz) * (.9+h);
    }
    return c;
  }

  // Neon: tünelde ileri giden ışık izleri
  vec3 neonRenk(float x){
    if(x<.36) return vec3(.97,.145,.52); if(x<.66) return vec3(.298,.788,.941);
    if(x<.84) return vec3(.976,.78,.31); return vec3(.42,.16,1.);
  }
  vec3 neon(vec2 u, float a){
    vec2 p = (u - vec2(.5,.52)) * vec2(a,1.) - m*vec2(.09,.06);
    p += .035*vec2(sin(t*.23), cos(t*.19));
    float d = max(length(p), .001), ang = atan(p.y, p.x)/6.28318 + .5;
    float z = .32/d;
    vec3 c = mix(vec3(.23,.05,.64), vec3(.07,.043,.10), smoothstep(0.,.75,d));
    c += vec3(.95,.2,.62) * .5 * exp(-d*7.);
    float halka = fract(z*.9 + t*.55);
    c += vec3(.35,.12,.85) * smoothstep(.90,.97,halka)*smoothstep(1.,.97,halka) * smoothstep(.02,.35,d) * .7;
    for(int i=0;i<3;i++){
      float k = float(i), n = 46. + k*34.;
      float q = ang*n + k*.37, id = floor(q), f = fract(q)-.5;
      float e = hash(vec2(id, k*17.+3.));
      if(e < .42) continue;
      float hiz = .5 + 1.3*hash(vec2(id, 5.+k));
      float w = fract(z*(.16+.12*k) + t*hiz*.32 + e*9.);
      float iz = smoothstep(.45 - .25*h, 1., w) * smoothstep(1., .985, w);
      float en = .10 + .14*hash(vec2(id,2.));
      c += neonRenk(hash(vec2(id, 8.+k))) * iz * smoothstep(en, 0., abs(f)) * smoothstep(.03,.32,d) * 1.9;
    }
    return c;
  }

  // Buzlu cam: vagon camının dikey çizgilerinden görünen akışkan renkler
  vec3 cam(vec2 u, float a){
    float n = floor(a*15.), s = fract(u.x*n), e = s-.5;
    vec2 p = vec2((u.x + e*abs(e)*.42)*a, u.y);
    vec2 g = (p - (m*.5*vec2(a,1.) + vec2(.5*a,.5)));
    p += g * .22 * exp(-dot(g,g)*5.);
    vec2 w = vec2(fbm(p*1.25 + vec2(t*.13, -t*.05)), fbm(p*1.25 + vec2(4.2 - t*.07, t*.12)));
    float v = fbm(p*1.1 + w*2.3 + t*.06);
    vec3 c = mix(vec3(.11,.24,.30), vec3(.11,.62,.56), smoothstep(.30,.52,v));
    c = mix(c, vec3(.96,.78,.40), smoothstep(.52,.62,v + .18*(w.x-.5)));
    c = mix(c, vec3(.96,.56,.30), smoothstep(.58,.67,v + .12*(w.y-.5)));
    c = mix(c, vec3(.91,.36,.27), smoothstep(.64,.76,v + .25*(w.y-.45)));
    c *= .80 + .30*smoothstep(0.,.75,s);
    c += .20*smoothstep(.10,0.,s) - .12*smoothstep(.93,1.,s);
    return c;
  }

  void main(){
    vec2 u = gl_FragCoord.xy / r; float a = r.x / r.y;
    vec3 c = tema==0 ? gunbatimi(u,a) : tema==1 ? neon(u,a) : cam(u,a);
    c += (hash(gl_FragCoord.xy + fract(t)*61.) - .5) * .045;   // ince kumlanma
    gl_FragColor = vec4(c, 1.);
  }`;

  const tuval = sahne.querySelector("canvas");
  const gl = tuval.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  let u = null;
  if (gl) {
    const derle = (tur, kod) => {
      const s = gl.createShader(tur);
      gl.shaderSource(s, kod); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, derle(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }"));
    gl.attachShader(p, derle(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.bindAttribLocation(p, 0, "p");
      gl.vertexAttribPointer(gl.getAttribLocation(p, "p"), 2, gl.FLOAT, false, 0, 0);
      u = Object.fromEntries(["r", "m", "t", "h", "tema"].map((k) => [k, gl.getUniformLocation(p, k)]));
    }
  }
  // WebGL yoksa düz renk geçişi kalır
  if (!u) tuval.style.background = "linear-gradient(160deg, var(--r4), var(--r3), var(--r2))";

  let ad = "", zaman = 20, hiz = 0, hedefHiz = 0, son = 0, olcek = 1, yavas = 0;
  const fare = { x: 0, y: 0, hx: 0, hy: 0 };
  addEventListener("pointermove", (e) => {
    fare.hx = (e.clientX / innerWidth) * 2 - 1;
    fare.hy = 1 - (e.clientY / innerHeight) * 2;
  }, { passive: true });

  function boyutla() {
    const k = Math.min(1, 1600 / innerWidth) * olcek;
    tuval.width = Math.max(1, Math.round(innerWidth * k));
    tuval.height = Math.max(1, Math.round(innerHeight * k));
    gl?.viewport(0, 0, tuval.width, tuval.height);
  }
  addEventListener("resize", () => { boyutla(); ciz(); });
  boyutla();

  function ciz() {
    if (!u || !(ad in SHADER_NO)) return;
    gl.uniform2f(u.r, tuval.width, tuval.height);
    gl.uniform2f(u.m, fare.x, fare.y);
    gl.uniform1f(u.t, zaman);
    gl.uniform1f(u.h, hiz);
    gl.uniform1i(u.tema, SHADER_NO[ad]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const peron = document.getElementById("screen-platform");
  function kare(simdi) {
    requestAnimationFrame(kare);
    // Peronda 3D metro sahnenin önünü kapatır, boşuna çizilmez
    if (!ad || peron.classList.contains("active")) { son = simdi; return; }
    const ham = simdi - son, dt = Math.min(ham, 50) / 1000;
    son = simdi;
    if (olcek > .4 && ham < 400) { // yavaş bilgisayarda çözünürlük düşer
      yavas = ham > 34 ? yavas + 1 : Math.max(0, yavas - 1);
      if (yavas > 25) { olcek *= .7; yavas = 0; boyutla(); }
    }
    hedefHiz *= Math.exp(-dt * 1.6);
    const h = Math.max(hedefHiz, document.body.classList.contains("is-moving") ? .8 : 0);
    hiz += (h - hiz) * Math.min(1, dt * 5);
    fare.x += (fare.hx - fare.x) * Math.min(1, dt * 3);
    fare.y += (fare.hy - fare.y) * Math.min(1, dt * 3);
    zaman += dt * (1 + hiz * 5);
    if (ad === "harita") {
      trenler ||= sahne.getAnimations({ subtree: true }).filter((a) => a.animationName === "hat-git");
      trenler.forEach((a) => { a.playbackRate = 1 + hiz * 4; });
      sahne.querySelector("svg").style.transform = `scale(1.05) translate(${(-fare.x * 1.2).toFixed(2)}%, ${(fare.y * 1.2).toFixed(2)}%)`;
    } else ciz();
  }
  let trenler = null;
  if (!azHareket) requestAnimationFrame(kare);

  const icSayfa = () => kok.classList.toggle("ic-sayfa", document.getElementById("screen-journey").classList.contains("active"));
  new MutationObserver(icSayfa).observe(document.getElementById("screen-journey"), { attributeFilter: ["class"] });

  function hizlan(k = 1) { hedefHiz = azHareket ? 0 : k; }
  document.querySelectorAll(".tab, [data-switch]").forEach((b) => b.addEventListener("click", () => hizlan()));

  return {
    sec(yeni) {
      ad = yeni in DURAK ? yeni : "";
      trenler = null;
      if (ad) kok.dataset.tema = ad; else delete kok.dataset.tema;
      const renk = DURAK[ad] || ESKI_DURAK;
      STATIONS.forEach((s, i) => {
        const eski = s.color;
        s.color = renk[i];
        document.querySelector(`.lm-btn[data-index="${i}"]`)?.parentElement.style.setProperty("--c", renk[i]);
        const kutu = document.getElementById("station-content");
        if (kutu.dataset.station === s.id && eski) {
          kutu.style.setProperty("--accent", renk[i]);
          document.getElementById("stage").style.setProperty("--accent", renk[i]);
          kutu.querySelector(".st-sign")?.style.setProperty("--c", renk[i]);
        }
      });
      hizlan(.7);
      ciz();
    },
    hizlan,
    async kapan() {
      if (!ad || azHareket) return;
      hizlan(1.6);
      gecis.className = "gecis kapan";
      await bekle(850);
    },
    async acil() {
      if (!gecis.classList.contains("kapan")) return;
      gecis.className = "gecis acil";
      await bekle(850);
      gecis.className = "gecis";
    }
  };
})();

Tema.sec(document.documentElement.dataset.tema || ""); // tema index.html içindeki <html data-tema> ile seçilir
