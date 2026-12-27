// Roxel's own 3D figure: a plain, realistic-proportioned mannequin with jointed limbs.
// Clothes and accessories are fitted to the same measurements, so any mix works.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { model } from "./models";
import { cached, limb, loft, ringAt, surface } from "./shapes";

// ---- measurements (metres) ----
const HEAD = [[-0.13, 0.01, 0.01, 0.042], [-0.122, 0.034, 0.034, 0.04], [-0.1, 0.052, 0.058, 0.032], [-0.06, 0.072, 0.086, 0.012], [0, 0.087, 0.105, 0],
  [0.05, 0.092, 0.113, -0.004], [0.095, 0.083, 0.101, -0.006], [0.125, 0.06, 0.072, -0.008], [0.14, 0.03, 0.036, -0.008], [0.145, 0.0005, 0.0005, -0.008]];
const TORSO = [[-0.03, 0.128, 0.09, 0], [0.04, 0.122, 0.086, 0], [0.12, 0.128, 0.088, 0.002], [0.22, 0.152, 0.102, 0.006], [0.32, 0.17, 0.108, 0.004],
  [0.4, 0.165, 0.092, -0.004], [0.445, 0.12, 0.072, -0.01], [0.475, 0.062, 0.056, -0.012], [0.49, 0.045, 0.045, -0.012]];
const PELVIS = [[-0.12, 0.05, 0.05, 0], [-0.09, 0.115, 0.085, -0.002], [-0.03, 0.142, 0.1, -0.006], [0.04, 0.132, 0.092, -0.002], [0.09, 0.122, 0.085, 0], [0.11, 0.1, 0.07, 0]];
const ARM = [0.045, 0.038, 0.27, [0.3, 0.004]];
const FORE = [0.041, 0.029, 0.245, [0.22, 0.006]];
const THIGH = [0.082, 0.056, 0.41, [0.25, 0.006]];
const SHIN = [0.056, 0.036, 0.4, [0.25, 0.01]];
export const HIP_HEIGHT = 0.93;

// ---- materials ----
function canvasTexture(key, size, draw, { repeat, color = true } = {}) {
  return cached(`tex:${key}`, () => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"), size);
    const t = new THREE.CanvasTexture(c);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (repeat) t.repeat.set(...repeat);
    t.anisotropy = 4;
    return t;
  });
}
const weave = () => canvasTexture("weave", 128, (g, s) => {
  let n = 7;
  for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) {
    n = (n * 16807) % 2147483647;
    const v = 118 + ((x / 2 + y / 2) % 2) * 26 + (n % 24);
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2);
  }
}, { repeat: [7, 7], color: false });

const mat = (key, make) => cached(`mat:${key}`, make);
const skinMat = (c) => mat(`skin${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.48, clearcoat: 0.18, clearcoatRoughness: 0.55 }));
const cloth = (c, map) => mat(`cloth${c}${map?.id ?? ""}`, () => new THREE.MeshStandardMaterial({ color: map ? "#ffffff" : c, map: map ?? null, roughness: 0.92, bumpMap: weave(), bumpScale: 0.6, side: THREE.DoubleSide }));
const plastic = (c, roughness = 0.38) => mat(`plastic${c}${roughness}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness, clearcoat: 0.4, clearcoatRoughness: 0.3, side: THREE.DoubleSide }));
const metal = (c) => mat(`metal${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.24, metalness: 0.92, side: THREE.DoubleSide }));
const hairMat = (c) => mat(`hair${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color(c).offsetHSL(0, 0, 0.25), side: THREE.DoubleSide }));
const glow = (c) => mat(`glow${c}`, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4 }));

const shade = (c, amount) => `#${new THREE.Color(c).offsetHSL(0, 0, amount).getHexString()}`;

function add(parent, geometry, material, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...p); m.rotation.set(...r);
  if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const geo = cached;
const ball = (r = 1) => geo(`ball${r}`, () => new THREE.SphereGeometry(r, 28, 20));
const box = (x, y, z, r) => geo(`box${x},${y},${z},${r}`, () => new RoundedBoxGeometry(x, y, z, 5, r));
const torus = (R, r, arc = Math.PI * 2) => geo(`torus${R},${r},${arc}`, () => new THREE.TorusGeometry(R, r, 14, 56, arc));
const cyl = (a, b, h, open = false) => geo(`cyl${a},${b},${h},${open}`, () => new THREE.CylinderGeometry(a, b, h, 40, 1, open));

// ---- head surface: a = angle from the front, y = height, off = distance out ----
const HOLD = 0.0;
function headPoint(a, y, off = 0, { hang = false } = {}) {
  const [rx, rz, z] = ringAt(HEAD, hang ? Math.max(y, HOLD) : y);
  const up = Math.max(0, (y - 0.03) / 0.115);
  const out = hang && y < HOLD ? 1 : Math.sqrt(Math.max(0, 1 - Math.min(up, 1) ** 2));
  return [Math.sin(a) * (rx + off * out), y + off * Math.min(up, 1) ** 2, z + Math.cos(a) * (rz + off * out)];
}
// A cap over the skull. edge(a) gives the lower edge for each direction.
const skullCap = (key, edge, off, opts = {}) => geo(`cap${key}`, () => surface((u, v) => {
  const a = (u - 0.5) * Math.PI * 2, t = 1 - v, e = edge(a);
  const y = 0.145 - (0.145 - e) * (1 - Math.cos(t * Math.PI / 2)) ** 0.92;
  const o = typeof off === "function" ? off(a, t, y) : off;
  return headPoint(a, y, o, { hang: true, ...opts });
}, 120, 40));

// ---- faces ----
function faceTexture({ style, color, color2 }) {
  return canvasTexture(`face${style}${color}${color2}`, 512, (g) => {
    const eye = (x, { closed = false, wide = 1, up = false } = {}) => {
      g.save(); g.translate(x, 236); g.scale(1.38, 1.38);
      if (closed) {
        g.strokeStyle = color; g.lineWidth = 7; g.lineCap = "round"; g.beginPath();
        if (up) { g.moveTo(-26, 6); g.quadraticCurveTo(0, -14, 26, 6); } else { g.moveTo(-26, 0); g.quadraticCurveTo(0, 14, 26, 0); }
        g.stroke();
      } else {
        g.scale(1, wide);
        g.beginPath(); g.moveTo(-30, 2); g.quadraticCurveTo(0, -23, 30, 0); g.quadraticCurveTo(0, 19, -30, 2); g.closePath();
        g.fillStyle = "#f3f1ee"; g.fill(); g.save(); g.clip();
        g.fillStyle = "#4a5a66"; g.beginPath(); g.arc(0, -2, 14, 0, 7); g.fill();
        g.fillStyle = "#121417"; g.beginPath(); g.arc(0, -2, 7.5, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(5, -7, 3, 0, 7); g.fill(); g.restore();
        g.strokeStyle = color; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(-31, 3); g.quadraticCurveTo(0, -25, 31, 1); g.stroke();
      }
      g.restore();
    };
    const brow = (x, dir, lift = 0) => { g.save(); g.translate(x, 190); g.scale(1.35, 1.3); g.translate(-x, -197); g.strokeStyle = color; g.globalAlpha = 0.85; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(x - dir * 28, 197 - lift); g.quadraticCurveTo(x + dir * 6, 183 - lift, x + dir * 34, 196 - lift * 0.5); g.stroke(); g.restore(); };
    const mouth = (fn) => { g.strokeStyle = "#7a3f3a"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); fn(); g.stroke(); };
    // soft nose shading
    g.strokeStyle = "rgba(60,25,15,.28)"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(236, 352); g.quadraticCurveTo(256, 360, 276, 352); g.stroke();
    const low = (fn) => { g.save(); g.translate(256, 412); g.scale(1.25, 1.15); g.translate(-256, -352); fn(); g.restore(); };
    const L = 172, R = 340;
    if (style === "wink") { eye(L); eye(R, { closed: true, up: true }); brow(L, -1, 6); brow(R, 1); low(() => mouth(() => { g.moveTo(218, 350); g.quadraticCurveTo(262, 372, 300, 340); })); }
    else if (style === "sleepy") { eye(L, { closed: true }); eye(R, { closed: true }); brow(L, -1, -4); brow(R, 1, -4); low(() => mouth(() => { g.moveTo(236, 352); g.lineTo(276, 352); })); }
    else if (style === "surprised") { eye(L, { wide: 1.35 }); eye(R, { wide: 1.35 }); brow(L, -1, 16); brow(R, 1, 16); low(() => { g.fillStyle = "#5b2622"; g.beginPath(); g.ellipse(256, 356, 15, 20, 0, 0, 7); g.fill(); }); }
    else if (style === "grin") { eye(L); eye(R); brow(L, -1, 3); brow(R, 1, 3); low(() => { g.beginPath(); g.moveTo(206, 338); g.quadraticCurveTo(256, 350, 306, 338); g.quadraticCurveTo(256, 394, 206, 338); g.closePath(); g.fillStyle = "#f6f4f0"; g.fill(); g.strokeStyle = "#7a3f3a"; g.lineWidth = 5; g.stroke(); }); }
    else { eye(L); eye(R); brow(L, -1); brow(R, 1); low(() => mouth(() => { g.moveTo(216, 344); g.quadraticCurveTo(256, 368, 296, 344); })); }
  });
}
const faceGeo = () => geo("face", () => surface((u, v) => headPoint((u - 0.5) * 1.9, -0.105 + v * 0.2, 0.0012), 40, 40, { closed: false }));

function buildFace(head, item) {
  const face = item ?? { style: "smile", color: "#2a2320", color2: "#e2574c" };
  const map = faceTexture({ ...face, style: face.style === "shades" ? "smile" : face.style, color: face.style === "shades" ? "#2a2320" : face.color });
  add(head, faceGeo(), mat(`face${map.id}`, () => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }))).castShadow = false;
  if (face.style === "shades" && !face.mesh_id) {
    head = holder(head, "face", face.adjust);
    const lens = mat(`lens${face.color2}`, () => new THREE.MeshPhysicalMaterial({ color: "#0d0f12", roughness: 0.06, metalness: 0.4, clearcoat: 1, envMapIntensity: 1.6, sheen: 0.35, sheenColor: new THREE.Color(face.color2) }));
    const frame = plastic(face.color, 0.3);
    for (const s of [-1, 1]) {
      add(head, geo(`lens${s}`, () => surface((u, v) => { const a = s * (0.13 + u * 0.72), k = Math.sin(Math.PI * Math.min(u * 1.02, 1)); return headPoint(a, 0.022 + (v - 0.5) * (0.034 + 0.02 * k), 0.017); }, 24, 10, { closed: false })), mat(`${lens.uuid}2`, () => { const m = lens.clone(); m.side = THREE.DoubleSide; return m; }));
      add(head, geo(`arm${s}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0.8, 1.1, 1.4, 1.75].map((a) => new THREE.Vector3(...headPoint(s * a, 0.032, 0.014)))), 20, 0.0035, 8)), frame);
    }
    add(head, geo("bridge", () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-0.85, -0.4, 0, 0.4, 0.85].map((a) => new THREE.Vector3(...headPoint(a, 0.045, 0.019)))), 40, 0.0036, 8)), frame);
  }
}

// ---- hair ----
const hairline = (a) => { const f = Math.cos(a); return f > 0.55 ? 0.082 : f > -0.1 ? 0.082 - (0.55 - f) * 0.11 : 0.0105 - (-0.1 - f) * 0.1; };
const strands = (a, t, deep) => deep * (Math.sin(a * 46 + t * 5) * 0.5 + Math.sin(a * 27 - t * 9) * 0.5);
const taper = (t) => Math.min(1, (1 - t) * 9);

function buildHair(head, { style, color, color2 }, covered) {
  const m = hairMat(color), tip = hairMat(color2);
  const thick = covered ? 0.006 : 0.017;
  if (style === "bob") {
    const edge = (a) => { const f = Math.cos(a); return f > 0.62 ? 0.07 - 0.02 * Math.sin(a * 2 + 0.6) : f > 0.45 ? 0.07 - (0.62 - f) * 1.12 : -0.125 - 0.02 * Math.max(0, -f); };
    add(head, skullCap(`bob${covered}`, edge, (a, t, y) => (y < 0.02 ? 0.021 : thick) * (0.55 + 0.45 * taper(t)) + strands(a, t, 0.0022)), m);
    return;
  }
  if (style === "curls") {
    add(head, skullCap(`curl${covered}`, (a) => hairline(a) - 0.012, thick), m);
    const spots = geo("curlspots", () => {
      const list = [];
      for (let i = 0; i < 150; i++) {
        const k = (i + 0.5) / 150, y = 0.15 - k * 0.2, a = i * 2.39996;
        if (y > hairline(((a + Math.PI) % (Math.PI * 2)) - Math.PI) - 0.004) list.push([a, y, 0.75 + 0.5 * ((i * 7919) % 13) / 13, i]);
      }
      return list;
    });
    for (const [a, y, s, i] of spots) {
      if (covered && y > 0.03) continue;
      add(head, geo("curl", () => new THREE.TorusKnotGeometry(0.0125, 0.0068, 40, 7, 2, 3)), i % 4 ? m : tip, { p: headPoint(a, Math.min(y, 0.142), 0.018), r: [a * 3, a * 5, i], s: s * 1.15 });
    }
    return;
  }
  add(head, skullCap(`short${style}${covered}`, hairline, (a, t) => thick * taper(t) + strands(a, t, style === "bun" ? 0.0016 : 0.0024)), m);
  if (covered) return;
  if (style === "spikes") {
    const lock = geo("lock", () => surface((u, v) => {
      const a = u * Math.PI * 2, r = 0.024 * (1 - v) ** 0.7, bend = v * v * 0.026;
      return [-Math.sin(a) * r, v * 0.05, -Math.cos(a) * r * 0.62 + bend];
    }, 14, 14));
    let i = 0;
    for (const [y, n, lean, s] of [[0.147, 1, 0.1, 1.1], [0.138, 6, 0.3, 1.15], [0.12, 11, 0.55, 1.05], [0.092, 12, 0.95, 0.75]]) for (let k = 0; k < n; k++, i++) {
      const a = (k / n) * Math.PI * 2 + y * 30;
      if (y < 0.1 && Math.cos(a) > 0.1) continue;
      const pivot = new THREE.Group();
      pivot.position.set(...headPoint(a, y, 0.004));
      pivot.rotation.set(-0.28, a, 0, "XYZ");
      add(pivot, lock, i % 3 ? m : tip, { r: [lean + 0.12 * Math.sin(i * 5), 0, 0.22 * Math.sin(i * 3)], s: s * (0.85 + 0.25 * Math.abs(Math.sin(i * 7))) });
      head.add(pivot);
    }
  } else {
    add(head, geo("bunball", () => surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, r = 0.047 + 0.003 * Math.sin(a * 8 + b * 7); return [-Math.sin(a) * Math.sin(b) * r, -Math.cos(b) * r * 0.86, -Math.cos(a) * Math.sin(b) * r]; }, 60, 30)), m, { p: [0, 0.172, -0.045], r: [-0.4, 0, 0] });
    add(head, torus(0.029, 0.007), tip, { p: [0, 0.139, -0.034], r: [Math.PI / 2 - 0.4, 0, 0] });
  }
}

// ---- hats ----
const stripes = (key, a, b, n, slant = 0) => canvasTexture(`st${key}${a}${b}${n}${slant}`, 256, (g, s) => {
  g.fillStyle = a; g.fillRect(0, 0, s, s); g.fillStyle = b;
  const h = s / n;
  for (let i = -n; i < n * 2; i++) { g.beginPath(); g.moveTo(0, i * h); g.lineTo(s, i * h + slant * s); g.lineTo(s, i * h + slant * s + h / 2); g.lineTo(0, i * h + h / 2); g.fill(); }
});

function buildHat(head, { style, color, color2 }) {
  const c = cloth(color), c2 = cloth(color2);
  if (style === "cap") {
    add(head, skullCap("hcap", () => 0.056, (a, t) => 0.026 + 0.0014 * (Math.abs(Math.sin(a * 3)) < 0.05 ? -1 : 0) + 0.002 * t), c);
    add(head, skullCap("hband", () => 0.053, (a, t) => (t > 0.9 ? 0.0285 : 0.02)), c2);
    add(head, geo("brim", () => surface((u, v) => {
      const a = (u - 0.5) * 2.15, [x, , z] = headPoint(a, 0.058, 0.027), reach = v * 0.078 * Math.cos(a * 0.72) ** 0.55;
      return [x * (1 + v * 0.05), 0.0585 - v * 0.014 - (x / 0.12) ** 2 * 0.02 * (0.4 + v), z + reach];
    }, 40, 12, { closed: false })), c2);
    add(head, geo("brimlow", () => surface((u, v) => {
      const a = (u - 0.5) * 2.15, [x, , z] = headPoint(a, 0.058, 0.027), reach = v * 0.078 * Math.cos(a * 0.72) ** 0.55;
      return [x * (1 + v * 0.05), 0.0555 - v * 0.014 - (x / 0.12) ** 2 * 0.02 * (0.4 + v), z + reach];
    }, 40, 12, { closed: false })), c2);
    add(head, ball(0.008), c2, { p: [0, 0.173, -0.008], s: [1, 0.6, 1] });
  } else if (style === "beanie") {
    const rib = (d) => (a, t) => d + 0.0022 * Math.abs(Math.sin(a * 24)) + 0.009 * Math.sin(t * Math.PI) ** 2;
    add(head, skullCap("bean", () => 0.045, rib(0.026)), c);
    add(head, geo("cuff", () => surface((u, v) => { const a = (u - 0.5) * Math.PI * 2; return headPoint(a, 0.03 + v * 0.042, 0.031 + 0.006 * Math.sin(v * Math.PI) + 0.0022 * Math.abs(Math.sin(a * 24)), { hang: true }); }, 240, 10)), c2);
    add(head, geo("pom", () => { const g = new THREE.IcosahedronGeometry(0.03, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + 0.13 * Math.sin(v.x * 900) * Math.sin(v.y * 870) * Math.sin(v.z * 910); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; }), c2, { p: [0, 0.198, -0.008] });
  } else if (style === "crown") {
    const m = metal(color), ring = (key, r, w) => geo(key, () => surface((u, v) => { const a = (u - 0.5) * Math.PI * 2, tip = Math.abs(((u * 7 + 0.5) % 1) - 0.5) * 2; const h = v * (0.032 + 0.05 * tip ** 1.4); return [Math.sin(a) * (r + h * w), h, Math.cos(a) * (r * 1.13 + h * w) - 0.006]; }, 168, 12));
    const at = { p: [0, 0.075, 0] };
    add(head, ring("crownout", 0.112, 0.12), m, at); add(head, ring("crownin", 0.107, 0.12), m, at);
    add(head, geo("crownband", () => surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, r = 0.111 + 0.0055 * Math.cos(b); return [-Math.sin(a) * r, 0.006 * Math.sin(b), -Math.cos(a) * r * 1.13 - 0.006]; }, 90, 12)), m, { p: [0, 0.077, 0] });
    const gem = mat(`gem${color2}`, () => new THREE.MeshPhysicalMaterial({ color: color2, roughness: 0.05, clearcoat: 1, emissive: color2, emissiveIntensity: 0.25 }));
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI * 2; add(head, geo("gem", () => new THREE.OctahedronGeometry(0.0105, 0)), gem, { p: [Math.sin(a) * 0.115, 0.093, Math.cos(a) * 0.13 - 0.006], r: [0, a, 0], s: [1, 1.25, 0.6] }); }
  } else if (style === "wizard") {
    add(head, geo("wizcone", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.118 * (1 - v) ** 0.85 + 0.003 + 0.004 * Math.sin(v * 26) * (1 - v); return [-Math.sin(a) * r + 0.06 * v ** 3, v * 0.3 - 0.05 * v ** 4, -Math.cos(a) * r * 1.1 - 0.09 * v ** 2.4]; }, 48, 44)), c, { p: [0, 0.068, -0.004] });
    add(head, geo("wizbrim", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.1 + v * 0.105; return [-Math.sin(a) * r, 0.012 * Math.sin(a * 3 + 1) * v - 0.016 * v * v, -Math.cos(a) * r * 1.04]; }, 72, 10)), c, { p: [0, 0.07, -0.004] });
    add(head, geo("wizband", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.119 - v * 0.008; return [-Math.sin(a) * r, v * 0.024, -Math.cos(a) * r * 1.1]; }, 48, 3)), c2, { p: [0, 0.074, -0.004] });
    add(head, box(0.036, 0.03, 0.007, 0.003), metal(shade(color2, 0.05)), { p: [0, 0.087, 0.127] });
  } else if (style === "headphones") {
    add(head, geo("band", () => surface((u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI * 1.02; return [Math.sin(b) * (0.124 + 0.006 * Math.cos(a)), 0.03 + Math.cos(b) * (0.141 + 0.006 * Math.cos(a)), Math.sin(a) * 0.014 - 0.004]; }, 16, 60)), plastic(color));
    for (const s of [-1, 1]) {
      add(head, cyl(0.041, 0.043, 0.024), plastic(color), { p: [s * 0.122, 0.008, -0.004], r: [0, 0, Math.PI / 2] });
      add(head, torus(0.03, 0.013), plastic(color2, 0.75), { p: [s * 0.107, 0.008, -0.004], r: [0, Math.PI / 2, 0], s: [1, 1.12, 0.8] });
      add(head, cyl(0.027, 0.027, 0.004), metal(color2), { p: [s * 0.135, 0.008, -0.004], r: [0, 0, Math.PI / 2] });
    }
  } else if (style === "antenna") {
    add(head, geo("hoop", () => surface((u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI * 1.05; return [Math.sin(b) * (0.115 + 0.0045 * Math.cos(a)), 0.03 + Math.cos(b) * (0.137 + 0.0045 * Math.cos(a)), Math.sin(a) * 0.007 + 0.01]; }, 12, 50)), metal(color));
    for (const s of [-1, 1]) {
      add(head, geo(`stalk${s}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.045, 0.155, 0.01], [0.058, 0.2, 0.014], [0.082, 0.25, 0.03]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), 24, 0.0028, 8)), metal(color));
      add(head, ball(0.015), glow(color2), { p: [s * 0.083, 0.258, 0.032] });
    }
  } else {
    add(head, geo("cone", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.062 * (1 - v) + 0.001; return [-Math.sin(a) * r, v * 0.165, -Math.cos(a) * r]; }, 40, 10)), mat(`cone${color}${color2}`, () => new THREE.MeshStandardMaterial({ map: stripes("cone", color, color2, 4, 0.25), roughness: 0.45, side: THREE.DoubleSide })), { p: [0, 0.128, -0.008], r: [-0.06, 0, 0] });
    for (let i = 0; i < 14; i++) add(head, geo("tinsel", () => new THREE.CylinderGeometry(0.0012, 0.0016, 0.04, 5)), metal(color2), { p: [Math.sin(i * 2.4) * 0.008, 0.302, -0.018 + Math.cos(i * 2.4) * 0.008], r: [Math.cos(i * 2.4) * 0.9, 0, -Math.sin(i * 2.4) * 0.9] });
    add(head, geo("strap", () => surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2; return [Math.sin(b) * (0.1 + 0.0015 * Math.cos(a)), 0.01 + Math.cos(b) * 0.142, 0.012 + 0.0015 * Math.sin(a)]; }, 6, 80)), plastic("#f4f4f4"), {});
  }
}

// ---- clothes ----
const logo = (key, c, draw) => canvasTexture(`logo${key}`, 1024, (g, s) => { g.fillStyle = c; g.fillRect(0, 0, s, s); draw(g, s); });

function buildShirt(rig, { style, color, color2 }) {
  const { chest, armL, armR, foreL, foreR } = rig.joints;
  const long = style === "hoodie" || style === "jacket", off = long ? 0.017 : 0.0105, folds = long ? 0.0014 : 0.0009;
  let map;
  if (style === "stripes") map = stripes("tee", color, color2, 7);
  if (style === "star") map = logo(`star${color}${color2}`, color, (g, s) => { g.fillStyle = color2; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 50 : 118; g.lineTo(s / 2 + Math.cos(a) * r * 0.62, s * 0.36 + Math.sin(a) * r); } g.fill(); });
  const m = cloth(color, map), trim = cloth(style === "tee" || style === "star" ? shade(color, -0.07) : color2), plain = style === "stripes" ? m : cloth(color);
  add(chest, geo(`shirt${off}`, () => loft(TORSO, { off, from: -0.095, to: 0.466, folds, nu: 72, nv: 50 })), m);
  add(chest, geo(`hem${off}`, () => loft(TORSO, { off: off + 0.002, from: -0.1, to: long ? -0.055 : -0.088, nu: 60, nv: 4 })), trim);
  add(chest, torus(0.057, long ? 0.012 : 0.006), trim, { p: [0, 0.468, -0.011], r: [Math.PI / 2 + 0.16, 0, 0], s: [1.05, 0.98, 1] });
  for (const [arm, fore] of [[armL, foreL], [armR, foreR]]) {
    add(arm, geo(`sleeve${long}`, () => limb(ARM[0] + off, ARM[1] + off + 0.002, ARM[2], ARM[3], { to: long ? 1 : 0.56, folds })), plain);
    if (long) {
      add(fore, geo("fsleeve", () => limb(FORE[0] + off, FORE[1] + off - 0.001, FORE[2], FORE[3], { to: 0.93, folds })), plain);
      add(fore, geo("fcuff", () => limb(FORE[0] + off - 0.002, FORE[1] + off - 0.003, FORE[2], FORE[3], { from: 0.9, to: 1.0, caps: false })), trim);
    } else add(arm, geo("shem", () => limb(ARM[0] + off + 0.0015, ARM[1] + off + 0.0035, ARM[2], ARM[3], { from: 0.53, to: 0.565, caps: false })), trim);
  }
  if (style === "hoodie") {
    add(chest, geo("hood", () => surface((u, v) => { const a = (u - 0.5) * Math.PI * 1.75, b = v * Math.PI * 1.9 + 0.5, back = (1 - Math.cos(a)) / 2, r = 0.017 + 0.027 * back; return [Math.sin(a) * (0.073 + r * Math.cos(b) + 0.012 * back), 0.468 + r * Math.sin(b) * 0.9 - 0.02 * back + 0.012, Math.cos(a) * (0.066 + r * Math.cos(b)) - 0.014 - 0.012 * back]; }, 60, 18, { closed: false })), cloth(color));
    const front = (x, y, o) => { const [rx, rz, z] = ringAt(TORSO, y); return [x, y, z + (rz + o) * Math.sqrt(Math.max(0, 1 - (Math.abs(x) / (rx + o)) ** 2.2)) ]; };
    add(chest, geo("kanga", () => surface((u, v) => { const w = 0.085 - 0.03 * Math.max(0, v - 0.35) * 1.5; return front((u - 0.5) * 2 * w, -0.03 + v * 0.115, 0.0235 - 0.003 * (u < 0.03 || u > 0.97 || v < 0.03 || v > 0.97 ? 1 : 0)); }, 40, 16, { closed: false })), cloth(shade(color, -0.04)));
    for (const s of [-1, 1]) {
      add(chest, geo(`cord${s}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0.44, 0.41, 0.36, 0.31].map((y, i) => new THREE.Vector3(...front(s * (0.026 + i * 0.002), y, 0.022 + (i === 0 ? 0.012 : 0))))), 24, 0.0028, 8)), plastic("#f2f2f2", 0.8));
      add(chest, cyl(0.0038, 0.0038, 0.014), metal("#c9ced6"), { p: front(s * 0.032, 0.304, 0.023) });
    }
  }
  if (style === "jacket") {
    const strip = (w0, w1, o) => surface((u, v) => { const y = -0.095 + v * 0.55, x = (w0 + (w1 - w0) * v) * (u - 0.5) * 2, [rx, rz, z] = ringAt(TORSO, y); return [x, y, z + (rz + o) * Math.sqrt(Math.max(0, 1 - (Math.abs(x) / (rx + o)) ** 2.2))]; }, 16, 40, { closed: false });
    add(chest, geo("inner", () => strip(0.02, 0.05, 0.0195)), cloth(color2));
    for (const s of [-1, 1]) {
      add(chest, geo(`lapel${s}`, () => surface((u, v) => { const y = 0.22 + v * 0.235, x0 = 0.03 + (y + 0.095) * 0.055, x = s * (x0 + u * 0.042 * Math.sin(Math.min(1, v * 1.5) * Math.PI * 0.5) * (1.25 - v * 0.6)), [rx, rz, z] = ringAt(TORSO, y); return [x, y, z + (rz + 0.026) * Math.sqrt(Math.max(0, 1 - (Math.abs(x) / (rx + 0.026)) ** 2.2)) + 0.002]; }, 10, 24, { closed: false })), cloth(shade(color, 0.05)));
      add(chest, box(0.05, 0.034, 0.008, 0.003), cloth(shade(color, -0.04)), { p: [s * 0.095, 0.05, 0.096], r: [0, s * 0.45, 0] });
    }
    for (let i = 0; i < 3; i++) add(chest, cyl(0.0055, 0.0055, 0.004), metal("#cfc4a4"), { p: [0.043, 0.02 + i * 0.075, 0.116 + i * 0.006], r: [Math.PI / 2, 0, 0] });
  }
}

const checks = (a, b) => canvasTexture(`checks${a}${b}`, 256, (g, s) => { g.fillStyle = a; g.fillRect(0, 0, s, s); g.fillStyle = b; g.globalAlpha = 0.55; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 30, s); g.fillRect(0, i * 64, s, 30); } g.globalAlpha = 0.5; g.fillStyle = "#fff"; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 46, 0, 3, s); g.fillRect(0, i * 64 + 46, s, 3); } });

function buildPants(rig, { style, color, color2 }) {
  const { hips, legL, legR, shinL, shinR } = rig.joints;
  const m = cloth(color, style === "checks" ? checks(color, color2) : undefined), trim = cloth(color2);
  const wide = { jeans: 0.011, shorts: 0.021, joggers: 0.016, checks: 0.013 }[style] ?? 0.012, folds = style === "joggers" ? 0.0017 : 0.001;
  add(hips, geo(`seat${wide}`, () => loft(PELVIS, { off: wide * 0.75, from: -0.115, to: 0.1, nu: 60 })), m);
  add(hips, geo(`belt${wide}`, () => loft(PELVIS, { off: wide * 0.75 + 0.003, from: 0.058, to: 0.092, nu: 60, nv: 4 })), trim);
  if (style === "jeans" || style === "checks") add(hips, box(0.034, 0.026, 0.006, 0.002), metal("#b9bec6"), { p: [0, 0.075, 0.1] });
  for (const [leg, shin, s] of [[legL, shinL, 1], [legR, shinR, -1]]) {
    const short = style === "shorts";
    add(leg, geo(`thigh${wide}${short}`, () => limb(THIGH[0] + wide * 0.8, THIGH[1] + wide + (short ? 0.018 : 0), THIGH[2], THIGH[3], { to: short ? 0.72 : 1, folds })), m);
    if (short) { add(leg, geo("shorthem", () => limb(THIGH[0] + wide * 0.8 + 0.002, THIGH[1] + wide + 0.02, THIGH[2], THIGH[3], { from: 0.68, to: 0.725, caps: false })), trim); continue; }
    add(shin, geo(`shin${wide}`, () => limb(SHIN[0] + wide, SHIN[1] + wide + (style === "joggers" ? 0 : 0.01), SHIN[2], SHIN[3], { to: style === "joggers" ? 0.9 : 0.97, folds })), m);
    if (style === "joggers") {
      add(shin, geo("jcuff", () => limb(SHIN[0] + 0.006, SHIN[1] + 0.008, SHIN[2], SHIN[3], { from: 0.88, to: 0.97, caps: false })), cloth(shade(color, -0.05)));
      for (const [j, len, a, b] of [[leg, 0.39, 0.1, 0.0755], [shin, 0.35, 0.0745, 0.056]]) add(j, geo(`side${len}`, () => surface((u, v) => [a + (b - a) * (1 - v) + 0.0015, -len * (1 - v), (u - 0.5) * 0.017], 2, 20, { closed: false })), trim, { s: [s, 1, 1] });
    }
    if (style === "jeans") add(shin, geo("jhem", () => limb(SHIN[0] + wide, SHIN[1] + wide + 0.012, SHIN[2], SHIN[3], { from: 0.93, to: 0.975, caps: false })), trim);
  }
}

// ---- back ----
function buildBack(chest, { style, color, color2 }) {
  if (style === "wings") {
    const feather = geo("feather", () => surface((u, v) => { const w = 0.5 * Math.sin(Math.min(1, v * 1.12 + 0.05) * Math.PI) ** 0.55 * (1 - v * 0.25), x = (u - 0.5) * 2 * w; return [x * 0.15, -v, 0.03 * (1 - (u * 2 - 1) ** 2) - 0.06 * v * v]; }, 8, 20, { closed: false }));
    for (const s of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(s * 0.045, 0.34, -0.105); wing.rotation.set(0.05, s * 0.42, 0); wing.scale.x = s;
      add(wing, geo("wingbone", () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.12, 0.13, -0.02], [0.28, 0.2, -0.03], [0.45, 0.13, -0.04]].map((p) => new THREE.Vector3(...p))), 40, 0.012, 10)), cloth(shade(color2, -0.05)));
      const row = (n, len, z, m, squash) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), x = 0.02 + t * 0.44, y = 0.02 + 0.19 * Math.sin(Math.min(1, t * 1.25) * 1.75); add(wing, feather, m, { p: [x, y, z - t * 0.03 - (i % 2) * 0.003], r: [0, 0, 0.08 + t * 1.05], s: [len * squash, len * (0.62 + 0.5 * Math.sin(t * 2.3)), 0.4] }); } };
      row(15, 0.44, -0.016, cloth(color2), 0.72); row(14, 0.29, -0.004, cloth(color), 0.62); row(13, 0.16, 0.008, cloth(shade(color, 0.03)), 0.5);
      chest.add(wing);
    }
  } else if (style === "cape") {
    const sheet = (key, z, inset) => geo(key, () => surface((u, v) => { const t = 1 - v, x = (u - 0.5) * 2, w = 0.15 + 0.17 * t ** 0.8 - inset, fold = 0.02 * t * Math.cos(u * Math.PI * 9) + 0.006 * Math.cos(u * 40) * t; return [x * w, 0.45 - t * 1.02, -0.085 - 0.075 * Math.sin(Math.min(1, t * 2.4) * Math.PI / 2) - 0.09 * t * t + fold + z + 0.075 * x * x * (1 - t * 0.5)]; }, 90, 40, { closed: false }));
    add(chest, sheet("cape", 0, 0), cloth(color)); add(chest, sheet("capein", 0.005, 0.004), cloth(color2));
    add(chest, geo("capecol", () => surface((u, v) => { const a = (u - 0.5) * Math.PI * 1.7 + Math.PI, r = 0.078 + v * 0.018; return [Math.sin(a) * r * 1.15, 0.435 + v * 0.05, Math.cos(a) * r - 0.01]; }, 50, 6, { closed: false })), cloth(color2));
    for (const s of [-1, 1]) add(chest, cyl(0.013, 0.013, 0.007), metal("#d8b65a"), { p: [s * 0.062, 0.437, 0.07], r: [Math.PI / 2, 0, 0] });
    add(chest, geo("chain", () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.062, 0.434, 0.073], [0, 0.408, 0.1], [0.062, 0.434, 0.073]].map((p) => new THREE.Vector3(...p))), 24, 0.0028, 8)), metal("#d8b65a"));
  } else {
    const m = cloth(color), dark = cloth(shade(color, -0.08)), t = cloth(color2);
    add(chest, box(0.25, 0.36, 0.12, 0.045), m, { p: [0, 0.2, -0.17] });
    add(chest, box(0.258, 0.13, 0.13, 0.045), dark, { p: [0, 0.335, -0.17] });
    add(chest, box(0.19, 0.15, 0.05, 0.02), t, { p: [0, 0.12, -0.235] });
    add(chest, box(0.165, 0.008, 0.054, 0.003), metal("#d5d9df"), { p: [0, 0.175, -0.2365] });
    for (const s of [-1, 1]) {
      add(chest, box(0.05, 0.15, 0.08, 0.02), dark, { p: [s * 0.138, 0.11, -0.17] });
      add(chest, geo(`bstrap${s}`, () => { const c = new THREE.CatmullRomCurve3([[0.075, 0.42, -0.115], [0.095, 0.462, -0.02], [0.1, 0.4, 0.105], [0.112, 0.24, 0.12], [0.145, 0.08, 0.05], [0.12, 0.05, -0.12]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))); return new THREE.TubeGeometry(c, 60, 0.0125, 8); }), dark, {});
      add(chest, box(0.032, 0.02, 0.01, 0.003), metal("#d5d9df"), { p: [s * 0.107, 0.29, 0.13] });
    }
    add(chest, torus(0.03, 0.006, Math.PI), t, { p: [0, 0.395, -0.17] });
  }
}

function buildShoe(foot) {
  const sole = geo("sole", () => surface((u, v) => { const a = u * Math.PI * 2, w = [0.034, 0.044][+(Math.cos(a) < 0)], cap = Math.sin(Math.min(1, v * 8) * Math.PI / 2) * (v > 0.88 ? Math.cos((v - 0.88) / 0.12 * Math.PI / 2) : 1); return [-Math.sin(a) * w * (v > 0.88 ? cap : Math.min(1, 0.92 + v)) , -0.058 + v * 0.026, 0.045 - pow2(Math.cos(a)) * 0.128 * (v > 0.88 ? cap : 1)]; }, 48, 16));
  const upper = geo("upper", () => surface((u, v) => { const a = u * Math.PI * 2, t = v, len = 0.124 - t * 0.082, z = 0.045 - t * 0.057, w = 0.043 - t * 0.004; return [-Math.sin(a) * w, -0.036 + 0.082 * t ** 0.85 - 0.018 * Math.max(0, -Math.cos(a)) * Math.sin(t * Math.PI), z - pow2(Math.cos(a)) * len]; }, 48, 20));
  add(foot, sole, plastic("#eceff2", 0.7)); add(foot, upper, plastic("#23262b", 0.6));
  for (let i = 0; i < 4; i++) add(foot, box(0.034, 0.004, 0.007, 0.0015), plastic("#eceff2", 0.8), { p: [0, 0.012 + i * 0.0085, 0.082 - i * 0.0165], r: [0.55, 0, 0] });
}
const pow2 = (v) => Math.sign(v) * Math.abs(v) ** 0.86;

// Each slot turns and scales around its own middle. Sliders run from -1 to 1.
const SLOTS = { hat: { at: [0, 0.09, 0], reach: 0.15 }, hair: { at: [0, 0.05, 0], reach: 0.1 }, face: { at: [0, 0.02, 0.09], reach: 0.08 }, back: { at: [0, 0.25, -0.12], reach: 0.35 } };
function holder(parent, slot, adjust) {
  if (!adjust) return parent;
  const { at, reach } = SLOTS[slot], outer = new THREE.Group(), inner = new THREE.Group();
  outer.position.set(...at.map((v, i) => v + adjust.p[i] * reach));
  outer.rotation.set(...adjust.r.map((v) => v * Math.PI));
  outer.scale.set(...adjust.s.map((v) => 2.5 ** v));
  inner.position.set(-at[0], -at[1], -at[2]);
  outer.add(inner); parent.add(outer);
  return inner;
}
function uploaded(parent, item) {
  const m = model(item);
  if (m) holder(parent, item.type, item.adjust).add(m);
}

const COVERS = ["cap", "beanie", "wizard"];

// Builds a posed figure. Returns { group, joints }. group stands on y = 0 and faces +z.
export function buildFigure({ skin = "#e8b48c", items = [], only = null } = {}) {
  const worn = Object.fromEntries(items.map((i) => [i.type, i]));
  const group = new THREE.Group(), joints = {};
  const joint = (name, parent, ...p) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); joints[name] = g; return g; };
  const hips = joint("hips", group, 0, HIP_HEIGHT, 0), chest = joint("chest", hips, 0, 0.09, 0);
  const neck = joint("neck", chest, 0, 0.47, -0.012), head = joint("head", neck, 0, 0.205, 0.012);
  const sk = skinMat(skin), show = (part) => !only || only.includes(part);

  for (const [n, s] of [["L", 1], ["R", -1]]) {
    const arm = joint(`arm${n}`, chest, s * 0.178, 0.398, -0.008), fore = joint(`fore${n}`, arm, 0, -ARM[2], 0), hand = joint(`hand${n}`, fore, 0, -FORE[2], 0);
    const leg = joint(`leg${n}`, hips, s * 0.079, -0.045, 0), shin = joint(`shin${n}`, leg, 0, -THIGH[2], 0), foot = joint(`foot${n}`, shin, 0, -SHIN[2] - 0.015, 0);
    if (show("arms")) {
      add(arm, geo("arm", () => limb(...ARM)), sk); add(fore, geo("fore", () => limb(...FORE)), sk);
      add(hand, geo("palm", () => surface((u, v) => { const a = u * Math.PI * 2, t = 1 - v, w = 0.027 + 0.013 * Math.sin(t * 2.4), e = Math.sqrt(Math.max(0, 1 - Math.max(0, t - 0.7) ** 2 / 0.09)); return [-Math.sin(a) * 0.0165 * (1 - t * 0.35) * e, -t * 0.098 - 0.008, -Math.cos(a) * w * e]; }, 24, 24)), sk);
      add(hand, geo("thumb", () => limb(0.0125, 0.009, 0.04, [0.5, 0.001])), sk, { p: [0, -0.026, 0.026], r: [-0.55, 0, 0] });
      for (let i = -1; i <= 1; i++) add(hand, geo("fingergap", () => new THREE.CapsuleGeometry(0.0011, 0.034, 3, 6)), mat(`gap${skin}`, () => new THREE.MeshStandardMaterial({ color: shade(skin, -0.16), roughness: 0.8 })), { p: [s * 0.0125, -0.082, i * 0.0155 + 0.002] });
    }
    if (show("legs")) { add(leg, geo("thigh", () => limb(...THIGH)), sk); add(shin, geo("shin", () => limb(...SHIN)), sk); buildShoe(foot); }
  }
  if (show("body")) {
    add(chest, geo("torso", () => loft(TORSO, { nu: 56, nv: 44 })), sk);
    add(hips, geo("pelvis", () => loft(PELVIS, { nu: 48 })), sk);
    // Plain base layer, so a figure with no clothes on still looks finished.
    const base = cloth("#50565f");
    if (!worn.pants) { add(hips, geo("briefs", () => loft(PELVIS, { off: 0.0045, from: -0.112, to: 0.085, nu: 48 })), base); for (const l of [joints.legL, joints.legR]) add(l, geo("brieflegs", () => limb(THIGH[0] + 0.0045, THIGH[1] + 0.012, THIGH[2], THIGH[3], { to: 0.3 })), base); }
    if (!worn.shirt) { add(chest, geo("vest", () => loft(TORSO, { off: 0.0045, from: -0.09, to: 0.43, nu: 56, nv: 40 })), base); }
  }
  if (show("head")) {
    add(neck, geo("neck", () => limb(0.043, 0.046, 0.11, [0.5, -0.002])), sk, { p: [0, 0.085, 0] });
    add(head, geo("head", () => surface((u, v) => { const a = u * Math.PI * 2, y = -0.13 + 0.275 * (0.5 - Math.cos(v * Math.PI) / 2); return headPoint(a + Math.PI, y); }, 56, 56)), sk);
    add(head, geo("nose", () => surface((u, v) => { const a = u * Math.PI * 2, r = (0.0045 + 0.0105 * (1 - v) ** 1.3) * Math.sin(Math.min(1, v * 7 + 0.05) * Math.PI / 2); return [-Math.sin(a) * r, -0.045 + v * 0.06, 0.09 + 0.015 * (1 - v) - Math.cos(a) * r]; }, 20, 18)), sk);
    for (const s of [-1, 1]) add(head, ball(1), sk, { p: [s * 0.095, -0.004, -0.008], s: [0.0085, 0.027, 0.017], r: [0.15, s * 0.35, 0] });
  }
  const rig = { group, joints };
  if (worn.pants) buildPants(rig, worn.pants);
  if (worn.shirt) buildShirt(rig, worn.shirt);
  if (show("face")) { buildFace(head, worn.face?.mesh_id ? null : worn.face); if (worn.face?.mesh_id) uploaded(head, worn.face); }
  if (worn.hair) worn.hair.mesh_id ? uploaded(head, worn.hair) : buildHair(holder(head, "hair", worn.hair.adjust), worn.hair, Boolean(worn.hat && !worn.hat.mesh_id && !worn.hat.adjust && COVERS.includes(worn.hat.style)));
  if (worn.hat) worn.hat.mesh_id ? uploaded(head, worn.hat) : buildHat(holder(head, "hat", worn.hat.adjust), worn.hat);
  if (worn.back) worn.back.mesh_id ? uploaded(chest, worn.back) : buildBack(holder(chest, "back", worn.back.adjust), worn.back);
  pose(rig, { t: 0 });
  return rig;
}

// Moves the joints. t in seconds, speed 0..1 (walk to run), air = off the ground, wave 0..1
export function pose({ joints: j }, { t = 0, speed = 0, air = false, wave = 0, sit = false } = {}) {
  const breathe = Math.sin(t * 1.7), step = Math.sin(t * 10.5), k = Math.min(speed, 1);
  j.hips.position.y = HIP_HEIGHT + breathe * 0.002 + Math.abs(Math.cos(t * 10.5)) * 0.03 * k - 0.012 * k;
  j.hips.rotation.set(0.1 * k, 0.09 * step * k, 0);
  j.chest.rotation.set(0.05 * k + breathe * 0.007, -0.17 * step * k, 0);
  j.head.rotation.set(-0.06 * k, Math.sin(t * 0.6) * 0.07 * (1 - k), 0);
  for (const [n, s] of [["L", 1], ["R", -1]]) {
    const swing = step * s;
    j[`leg${n}`].rotation.set(air ? (s > 0 ? -0.75 : 0.25) : -swing * 0.85 * k, 0, s * 0.035);
    j[`shin${n}`].rotation.x = air ? 0.9 : Math.max(0, Math.sin(t * 10.5 * 1 + (s > 0 ? 2.2 : 2.2 + Math.PI))) * 1.35 * k + 0.03;
    j[`foot${n}`].rotation.x = air ? 0.35 : -0.03;
    j[`arm${n}`].rotation.set(air ? -0.5 : swing * 0.75 * k, 0, s * (0.13 + (air ? 0.7 : 0) + breathe * 0.008));
    j[`fore${n}`].rotation.x = -0.16 - 1.05 * k - (air ? 0.3 : 0);
    j[`hand${n}`].rotation.set(0, 0, -s * 0.05);
    if (sit) { j[`leg${n}`].rotation.x = -1.45; j[`shin${n}`].rotation.x = 1.4; j[`arm${n}`].rotation.x = -0.75; j[`fore${n}`].rotation.x = -0.7; }
  }
  if (wave) {
    j.armR.rotation.set(-0.2 * wave, 0, -0.13 - 2.35 * wave);
    j.foreR.rotation.set(-0.16, 0, -(0.35 + 0.35 * Math.sin(t * 9)) * wave);
  }
}
