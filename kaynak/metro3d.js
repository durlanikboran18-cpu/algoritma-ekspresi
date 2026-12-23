/* Perondaki 3D metro sahnesi (three.js).
   Model: blender/metro.py -> blender/metro.glb. Derleme: kaynak/derle.sh -> js/metro3d.js
   Işık, Blender'da köşe renklerine pişirildiği için sahnede ayrıca ışık yoktur. */
import {
  AddOperation, CanvasTexture, Color, CubeCamera, DoubleSide, Group, HalfFloatType, MeshBasicMaterial, PerspectiveCamera,
  NeutralToneMapping, RepeatWrapping, Scene, SRGBColorSpace, Vector3, WebGLCubeRenderTarget, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createCity } from "./ankara3d.js";
import { pickPixelRatio } from "./kalite.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const LIGHT = 4;                       // metro.py köşe renklerini karekök(ışık / 4) olarak kaydeder
const CAR = 16.05;                     // vagon boyu + körük
const MID_CARS = 3;
const FAR = -72;                       // trenin tünelde beklediği yer
const DOOR = { w: 1.5, h: 1.98, open: 0.78, x: [-3.4, -8.1, -12.8] };
const GLOW = { ic_isik: 1.6, lamba: 1.9, far: 3, stop: 1.2 };
const PAINT = { bant_mavi: "#1b2c52", bant_kiremit: "#facc15", bant_acik: "#10b981" };   // sitenin renkleri
const GLOSS = { govde: 0.1, govde_koyu: 0.06, kapi: 0.1, siyah: 0.12, cam: 0.3, pencere: 0.3, celik: 0.4, direk: 0.15, karo: 0.05 };

/* ---------- çizilen dokular ---------- */
function canvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function tiled(size, metres, draw) {
  const t = canvas(size, size, draw);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  return t;
}
const TEXTURES = {
  zemin: () => tiled(512, 1.2, (g, s) => {      // granit karo
    g.fillStyle = "#fff"; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const v = 150 + Math.random() * 105 | 0;
      g.fillStyle = `rgba(${v},${v},${v},.55)`;
      g.fillRect(Math.random() * s, Math.random() * s, 2.4, 2.4);
    }
    g.strokeStyle = "rgba(60,70,72,.55)"; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
  }),
  sari: () => tiled(256, 0.46, (g, s) => {      // kabartmalı uyarı bandı
    g.fillStyle = "#fff"; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const x = (i + .5) * s / 6, y = (j + .5) * s / 6;
      g.fillStyle = "rgba(70,50,10,.45)"; g.beginPath(); g.arc(x + 2, y + 3, 12, 0, 7); g.fill();
      g.fillStyle = "#fffbe8"; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill();
    }
    g.strokeStyle = "rgba(60,45,10,.6)"; g.lineWidth = 4; g.strokeRect(0, 0, s, s);
  }),
  tavan: () => tiled(256, 1.2, (g, s) => {      // metal tavan panelleri
    g.fillStyle = "#fff"; g.fillRect(0, 0, s, s);
    g.strokeStyle = "rgba(70,84,88,.6)"; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
    g.strokeStyle = "rgba(70,84,88,.2)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.stroke();
  }),
  mozaik: () => tiled(256, 0.4, (g, s) => {     // sütun mozaiği
    g.fillStyle = "#a9b3b3"; g.fillRect(0, 0, s, s);
    const n = 8, k = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 232 + Math.random() * 23 | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(i * k + 1.5, j * k + 1.5, k - 3, k - 3);
    }
  }),
  tabela: () => canvas(1000, 224, (g, w, h) => {
    g.fillStyle = "#c8281c"; g.fillRect(0, 0, w, h * .6);
    g.fillStyle = "#0d0f10"; g.fillRect(0, h * .6, w, h * .4);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "700 88px Arial, Helvetica, sans-serif"; g.fillText("PERONLAR", w / 2, h * .32);
    g.font = "500 52px Arial, Helvetica, sans-serif"; g.fillText("KODLAMA YÖNÜ", w / 2, h * .81);
    g.strokeStyle = "#fff"; g.lineWidth = 11; g.lineCap = "round"; g.lineJoin = "round";
    for (const s of [-1, 1]) {
      const x = w / 2 + s * 420, y = h * .3;
      g.beginPath(); g.moveTo(x - s * 38, y); g.lineTo(x + s * 32, y);
      g.moveTo(x + s * 6, y - 26); g.lineTo(x + s * 32, y); g.lineTo(x + s * 6, y + 26); g.stroke();
    }
  }),
  gosterge: () => canvas(512, 80, (g, w, h) => {
    g.fillStyle = "#120d08"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffb347"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "700 50px 'JetBrains Mono', monospace"; g.fillText("M∫ · KODLAMA", w / 2, h / 2 + 3);
  }),
  durak_listesi: (stops) => canvas(380, 480, (g, w, h) => {
    g.fillStyle = "#f7f6f1"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#131c2e"; g.lineWidth = 5; g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 24); g.stroke();
    g.fillStyle = "#131c2e"; g.font = "700 30px Arial, sans-serif"; g.fillText("M∫ HATTI", 52, 78);
    const y0 = 128, gap = (h - 60 - y0) / Math.max(1, stops.length - 1);
    g.lineWidth = 6; g.strokeStyle = "#10b981";
    g.beginPath(); g.moveTo(64, y0); g.lineTo(64, y0 + gap * (stops.length - 1)); g.stroke();
    stops.forEach((s, i) => {
      g.fillStyle = "#10b981"; g.beginPath(); g.arc(64, y0 + gap * i, 10, 0, 7); g.fill();
      g.fillStyle = "#131c2e"; g.font = "600 25px Arial, sans-serif"; g.fillText(s, 92, y0 + gap * i + 9, w - 130);
    });
  }),
};

/* ---------- sahne ---------- */
const easeOut = (t) => 1 - Math.pow(1 - t, 3.2);
const easeIn = (t) => t * t * t;
const easeDoor = (t) => t * t * (3 - 2 * t);

async function create(host, { stops = [], onLayout } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.autoClear = false;

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const bytes = Uint8Array.from(atob(window.METRO_GLB), (c) => c.charCodeAt(0));
  const gltf = await loader.parseAsync(bytes.buffer, "");
  delete window.METRO_GLB;

  const main = new Scene(), ground = new Scene(), mirror = new Scene();
  main.background = null;
  mirror.background = new Color("#07090a");
  const cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: false });

  const cache = {};
  function material(src) {
    const name = src.name;
    if (cache[name]) return cache[name];
    const base = new Color("#fff").copy(src.color);
    if (PAINT[name]) base.set(PAINT[name]);
    const m = new MeshBasicMaterial({ name, vertexColors: true });
    m.color.copy(base).multiplyScalar(LIGHT);
    const decode = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb *= vColor.rgb;\n#endif");
    };
    m.onBeforeCompile = decode;
    if (GLOW[name]) { m.vertexColors = false; m.color.copy(base).multiplyScalar(GLOW[name]); }
    if (name === "gosterge") { m.vertexColors = false; m.color.set("#fff").multiplyScalar(1.3); }
    if (name === "karo" || name.startsWith("bant_")) m.map = cache.mozaik ||= TEXTURES.mozaik();
    else if (TEXTURES[name]) m.map = TEXTURES[name](stops);
    if (m.map && ["tabela", "gosterge", "durak_listesi"].includes(name)) m.map.flipY = false;
    if (GLOSS[name]) {
      m.envMap = cube.texture; m.combine = AddOperation; m.reflectivity = GLOSS[name];
    }
    if (name === "pencere") { m.transparent = true; m.opacity = .28; m.depthWrite = false; }
    if (name === "zemin") {                 // cilalı granit: yatay bakışta daha çok yansıtır
      m.transparent = true;
      m.onBeforeCompile = (s) => {
        decode(s);
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;")
          .replace("#include <project_vertex>", "#include <project_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;");
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;")
          .replace("#include <opaque_fragment>", `float up = normalize(cameraPosition - vW).y;
            diffuseColor.a = 1. - mix(.14, .52, pow(1. - up, 3.));
            #include <opaque_fragment>`);
      };
    }
    if (/tunel|duvar|tavan|tas|govde/.test(name)) m.side = DoubleSide;
    return (cache[name] = m);
  }
  gltf.scene.traverse((o) => { if (o.isMesh) o.material = material(o.material); });

  const station = gltf.scene.getObjectByName("peron");
  const lead = gltf.scene.getObjectByName("on_vagon");
  const mid = gltf.scene.getObjectByName("vagon");
  const floor = [];
  station.traverse((o) => { if (o.isMesh && o.material.name === "zemin") floor.push(o); });

  const train = new Group();
  train.add(lead);
  for (let i = 0; i < MID_CARS; i++) {
    const c = i ? mid.clone() : mid;
    c.position.x = -CAR * (i + 1);
    train.add(c);
  }
  main.add(station, train);
  ground.add(...floor);

  // Zemindeki yansıma: sahnenin aynadaki kopyası
  const mStation = station.clone(), mTrain = train.clone();
  mStation.traverse((o) => { if (o.isMesh && /sari|kenar|tas|ray/.test(o.material.name)) o.visible = false; });
  const flip = new Group();
  flip.scale.y = -1;
  flip.add(mStation, mTrain);
  mirror.add(flip);

  const leaves = [];
  [train, mTrain].forEach((t) => t.traverse((o) => {
    const k = /_kapi\d_([LR])$/.exec(o.name);
    if (k) leaves.push([o, k[1] === "L" ? -1 : 1]);
  }));

  const camera = new PerspectiveCamera(50, 1, .1, 120);
  const eye = new Vector3(), look = new Vector3();
  let trainX = FAR, doorT = 0, px = 0, py = 0, tx = 0, ty = 0;

  function place() {
    train.position.x = mTrain.position.x = trainX;
    train.visible = mTrain.visible = trainX > FAR && trainX < 75;
    for (const [o, s] of leaves) o.position.x = s * DOOR.open * doorT;
    const tall = camera.aspect < .95;
    if (tall) { eye.set(2.6, 1.85, 5.0); look.set(-4.0, 1.0, .55); }
    else { eye.set(3.6, 1.72, 3.95); look.set(-6.2, 1.02, 1.05); }
    eye.x += px * .35; eye.y -= py * .18; eye.z += px * .22;
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }

  // Yansıma küpü bir kez, boş peronda çekilir
  place();
  const probe = new CubeCamera(.1, 90, cube);
  probe.position.set(-4, 1.5, 2.2);
  Object.values(cache).forEach((m) => { if (m.envMap) m.envMap = null; });
  main.add(probe, ...floor);
  train.visible = false;
  renderer.autoClear = true;
  probe.update(renderer, main);
  renderer.autoClear = false;
  main.remove(probe);
  ground.add(...floor);
  Object.values(cache).forEach((m) => { if (GLOSS[m.name]) { m.envMap = cube.texture; m.needsUpdate = true; } });

  function draw() {
    place();
    renderer.clear();
    renderer.render(mirror, camera);
    renderer.clearDepth();
    renderer.render(ground, camera);
    renderer.render(main, camera);
  }

  trainX = 0;                          // ölçüm en dolu kareyle yapılır
  const ratio = pickPixelRatio(renderer, draw);
  trainX = FAR;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Alttaki düğme şeridi sahneyi örttüğü için görüntü biraz yukarı kaydırılır
    camera.fov = camera.aspect < .95 ? 56 : Math.max(38, Math.min(54, 86 / camera.aspect));
    camera.setViewOffset(w, h, 0, h * (camera.aspect < .95 ? .13 : .07), w, h);
    camera.updateProjectionMatrix();
    draw();
    layout();
  }

  /** Kapıların ekrandaki yeri: tıklama alanları ve yürüyüş hedefi için */
  function layout() {
    if (!onLayout) return;
    const w = host.clientWidth, h = host.clientHeight, v = new Vector3();
    const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    const quad = (x0, x1, y0, y1) => [project(x0, y1, 0), project(x1, y1, 0), project(x1, y0, 0), project(x0, y0, 0)];
    const doors = [];
    for (let c = 0; c < 3; c++) for (const d of DOOR.x) {
      const x = trainX + d - c * CAR;
      doors.push(quad(x - DOOR.w / 2 - .7, x + DOOR.w / 2 + .7, 0, DOOR.h));
    }
    onLayout({ doors, body: quad(trainX - CAR * 3, trainX + .6, -.1, 2.3) });
  }

  /* --- hareket --- */
  const anims = new Set();
  let raf = 0;
  function tick(now) {
    raf = 0;
    for (const a of [...anims]) {
      const t = Math.min(1, Math.max(0, (now - a.start) / a.ms));
      a.step(t);
      if (t >= 1) { anims.delete(a); a.done(); }
    }
    px += (tx - px) * .09; py += (ty - py) * .09;
    const moving = Math.abs(tx - px) + Math.abs(ty - py) > .003;
    draw();
    if (moving && trainX === 0) layout();
    if (anims.size || moving) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  function animate(ms, step) {
    return new Promise((done) => { anims.add({ start: performance.now(), ms: Math.max(1, ms), step, done }); wake(); });
  }

  host.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  new ResizeObserver(resize).observe(host);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !matchMedia("(hover: hover)").matches;
  if (!still) host.parentElement.addEventListener("pointermove", (e) => {
    if (anims.size) return;
    tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1;
    wake();
  });

  return {
    reset() { anims.clear(); trainX = FAR; doorT = 0; tx = ty = 0; resize(); wake(); },
    arrive: (ms) => animate(ms, (t) => { trainX = t >= 1 ? 0 : FAR * (1 - easeOut(t)); }).then(layout),
    doors: (open, ms) => { const from = doorT; return animate(ms, (t) => { doorT = from + ((open ? 1 : 0) - from) * easeDoor(t); }); },
    depart: (ms) => animate(ms, (t) => { trainX = 78 * easeIn(t); }),
  };
}

window.Metro3D = { create, createCity };
