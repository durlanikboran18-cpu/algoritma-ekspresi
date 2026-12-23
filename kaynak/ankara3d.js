/* Duraklar arasında tren camından görünen gece Ankara'sı (three.js).
   Model: blender/ankara.py -> blender/ankara.glb. Her durağın şehirde bir yeri vardır; tren ilerledikçe kamera kayar. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, PerspectiveCamera, Points, Scene,
  ShaderMaterial, SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { pickPixelRatio } from "./kalite.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const REACH = 17;                       // kameranın ortadan en çok uzaklaştığı nokta
const HAZE = new Color("#2b2140");

const surface = (map) => new ShaderMaterial({
  side: DoubleSide,
  vertexColors: true,
  defines: map ? { PENCERE: 1 } : {},
  uniforms: { map: { value: map }, haze: { value: HAZE } },
  vertexShader: `
    varying vec3 vC; varying vec2 vT; varying float vD;
    void main() {
      vC = color.rgb * color.rgb * 4.;          // ankara.py: karekök(değer / 4)
      vT = uv;
      vec4 p = modelViewMatrix * vec4(position, 1.);
      vD = -p.z;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform sampler2D map; uniform vec3 haze;
    varying vec3 vC; varying vec2 vT; varying float vD;
    void main() {
      vec3 c = vC;
      #ifdef PENCERE
        c += texture2D(map, vT).rgb * 1.25;
      #endif
      c = mix(c, haze, .30 * smoothstep(30., 100., vD) * (1. - smoothstep(.3, 1.2, max(c.r, max(c.g, c.b)))));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

function lamps(data) {
  const n = data.length / 7, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z, r, g, b, s] = data.slice(i * 7, i * 7 + 7);
    pos.set([x, z, -y], i * 3); col.set([r, g, b], i * 3); size[i] = s;
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("tint", new BufferAttribute(col, 3));
  geo.setAttribute("size", new BufferAttribute(size, 1));
  return new Points(geo, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { scale: { value: 1 }, time: { value: 0 } },
    vertexShader: `
      attribute vec3 tint; attribute float size; uniform float scale, time; varying vec3 vC;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vC = tint * (.85 + .15 * sin(time * 3. + position.x * 9. + position.z * 7.));
        gl_PointSize = max(2., size * 1.25 * scale / -p.z);
        p.z += .8;                              // ışık, yanındaki duvara gömülmesin
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 vC;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        float a = pow(max(0., 1. - d), 3.) * .55 + smoothstep(.22, .06, d);
        gl_FragColor = vec4(vC * a, a);
      }`,
  }));
}

function sky() {
  const c = document.createElement("canvas");
  c.width = 8; c.height = 256;
  const g = c.getContext("2d"), f = g.createLinearGradient(0, 0, 0, 256);
  [[0, "#090c20"], [.2, "#14142f"], [.36, "#2a2342"], [1, "#2a2342"]].forEach(([k, v]) => f.addColorStop(k, v));
  g.fillStyle = f; g.fillRect(0, 0, 8, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export async function createCity(host, stops) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const bytes = Uint8Array.from(atob(window.ANKARA_GLB), (c) => c.charCodeAt(0));
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer, "");
  delete window.ANKARA_GLB;

  const scene = new Scene(), kinds = {};
  scene.background = sky();
  let lights;
  gltf.scene.traverse((o) => {
    if (o.userData.isiklar) lights = lamps(o.userData.isiklar);
    if (!o.isMesh) return;
    const map = o.material.map;
    if (map) map.anisotropy = 8;
    o.material = kinds[map ? "p" : "d"] ||= surface(map);
  });
  scene.add(gltf.scene, lights);

  const camera = new PerspectiveCamera(29, 1, .5, 160);
  const target = new Vector3();
  const at = (i) => ((i + 1) / stops * 2 - 1) * REACH;
  let x = at(-1);

  function draw(now) {
    const tall = camera.aspect < 1;
    camera.position.set(x, 9, 0);
    target.set(x * (tall ? .3 : .45), tall ? 4.2 : 6.5, -42);     // cami görüş alanında kalır, tren ilerledikçe açısı değişir
    camera.lookAt(target);
    lights.material.uniforms.time.value = now / 1000;
    renderer.render(scene, camera);
  }
  const ratio = pickPixelRatio(renderer, () => draw(0));
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 36 : 29;
    camera.updateProjectionMatrix();
    lights.material.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    draw(performance.now());
  }
  host.append(renderer.domElement);
  new ResizeObserver(resize).observe(host);

  let raf = 0;
  return {
    /** from durağından to durağına, ms sürede */
    travel(from, to, ms) {
      cancelAnimationFrame(raf);
      const start = performance.now(), a = at(from), b = at(to);
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / ms));
        x = a + (b - a) * t * t * (3 - 2 * t);
        draw(now);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      resize();
      raf = requestAnimationFrame(step);
    },
  };
}
