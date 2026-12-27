// Roxel's own 3D figure: soft-edged blocks for the body, arms and legs, and a ball for a head.
// Clothes and accessories are fitted to the same measurements, so any mix works. The shape is the same for everyone.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { model } from "./models";
import { cached, surface } from "./shapes";
import { Animator, HIP_HEIGHT, apply, choose } from "./animations";
import { ATTACHMENTS, POINT_OF } from "./attachments";
import { bodyColors } from "../../lib/catalog";

// ---- measurements (metres) ----
const BODY = [0.4, 0.54, 0.22], ARM = [0.125, 0.52, 0.15], LEG = [0.172, 0.76, 0.185]; // width, height, depth
const EDGE = 0.034, SHOULDER = BODY[0] / 2 + ARM[0] / 2 + 0.014, HIP = LEG[0] / 2 + 0.008;
// The head is a ball, measured in its own units and scaled up by HEAD_SIZE.
const BALL = 0.113, MID = 0.02, TOP = MID + BALL, HEAD_SIZE = 1.5;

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
// hang: below the middle, go straight down instead of following the ball (long hair).
function headPoint(a, y, off = 0, { hang = false } = {}) {
  const dy = Math.max(-BALL, Math.min(BALL, y - MID)), k = (BALL + off) / BALL;
  if (hang && dy < 0) return [Math.sin(a) * (BALL + off), y, Math.cos(a) * (BALL + off)];
  const r = Math.sqrt(Math.max(0, BALL * BALL - dy * dy)) * k;
  return [Math.sin(a) * r, MID + dy * k, Math.cos(a) * r];
}
// A cap over the skull. edge(a) gives the lower edge for each direction.
const skullCap = (key, edge, off, opts = {}) => geo(`cap${key}`, () => surface((u, v) => {
  const a = (u - 0.5) * Math.PI * 2, t = 1 - v, e = edge(a);
  const y = TOP - (TOP - e) * (1 - Math.cos(t * Math.PI / 2)) ** 0.92;
  const o = typeof off === "function" ? off(a, t, y) : off;
  return headPoint(a, y, o, { hang: true, ...opts });
}, 120, 40));

// ---- faces ----
// Big glossy eyes set wide apart, stubby brows, a small lopsided mouth and a blush.
function faceTexture({ style, color, color2 }) {
  return canvasTexture(`face${style}${color}${color2}`, 512, (g) => {
    const L = 150, R = 362, line = (w, fn) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.beginPath(); fn(); g.stroke(); };
    const eye = (x, big = 1) => {
      g.fillStyle = color; g.beginPath(); g.arc(x, 220, 39 * big, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 13, 206, 13 * big, 0, 7); g.fill(); g.beginPath(); g.arc(x - 13, 235, 6, 0, 7); g.fill();
    };
    const shut = (x, up) => line(15, () => { g.moveTo(x - 38, 224); g.quadraticCurveTo(x, 224 + (up ? -44 : 40), x + 38, 224); });
    const brow = (x, tilt = 0, lift = 0) => line(17, () => { g.moveTo(x - 27, 146 - lift + tilt); g.lineTo(x + 27, 146 - lift - tilt); });
    for (const x of [L - 46, R + 46]) { const b = g.createRadialGradient(x, 306, 4, x, 306, 44); b.addColorStop(0, `${color2}66`); b.addColorStop(1, `${color2}00`); g.fillStyle = b; g.fillRect(x - 50, 256, 100, 100); }
    const smirk = () => line(14, () => { g.moveTo(226, 326); g.quadraticCurveTo(270, 350, 304, 312); });
    if (style === "wink") { eye(L); shut(R, true); brow(L, -8, 12); brow(R, -4); smirk(); }
    else if (style === "sleepy") { shut(L); shut(R); brow(L, 7, -10); brow(R, -7, -10); line(13, () => { g.moveTo(238, 326); g.lineTo(276, 326); }); }
    else if (style === "surprised") { eye(L, 1.15); eye(R, 1.15); brow(L, 5, 30); brow(R, -5, 30); g.fillStyle = color; g.beginPath(); g.ellipse(256, 336, 21, 27, 0, 0, 7); g.fill(); }
    else if (style === "grin") {
      eye(L); eye(R); brow(L, 4, 6); brow(R, -4, 6);
      g.beginPath(); g.moveTo(200, 302); g.lineTo(312, 302); g.quadraticCurveTo(306, 370, 256, 370); g.quadraticCurveTo(206, 370, 200, 302); g.closePath(); g.fillStyle = "#6b2430"; g.fill();
      g.save(); g.clip(); g.fillStyle = "#fff"; g.fillRect(196, 300, 120, 24); g.restore(); line(10, () => { g.moveTo(200, 302); g.lineTo(312, 302); });
    } else { eye(L); eye(R); brow(L, 3); brow(R, -9, 8); smirk(); }
  });
}
const faceGeo = () => geo("face", () => surface((u, v) => headPoint((u - 0.5) * 1.7, -0.066 + v * 0.17, 0.0012), 40, 40, { closed: false }));

function buildFace(head, item) {
  const face = item ?? { style: "smile", color: "#23262b", color2: "#e2574c" };
  const map = faceTexture(face.style === "shades" ? { ...face, style: "smile", color: "#23262b" } : face);
  add(head, faceGeo(), mat(`face${map.id}`, () => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }))).castShadow = false;
}

// ---- glasses ----
// Each style is an outline per lens, drawn around the ball from the nose outwards: u across, v around the edge.
const LENSES = {
  shades: (a) => [0.1 + 0.39 * (1 + Math.cos(a)), 0.03 + Math.sin(a) * 0.027],
  round: (a) => [0.41 + 0.3 * Math.cos(a), 0.032 + 0.034 * Math.sin(a)],
  square: (a) => { const c = Math.cos(a), n = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(n)) ** 0.8; return [0.42 + 0.3 * c * k, 0.032 + 0.026 * n * k]; },
  visor: (a) => [0.42 + 0.46 * Math.cos(a), 0.032 + 0.026 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5],
};
function buildGlasses(head, { style, color, color2 }) {
  const outline = LENSES[style] ?? LENSES.shades, dark = style === "shades" || style === "visor", frame = plastic(color, 0.3);
  const lens = mat(`lens${dark}${color2}`, () => new THREE.MeshPhysicalMaterial(dark ? { color: "#0d0f12", roughness: 0.06, metalness: 0.4, clearcoat: 1, envMapIntensity: 1.6, sheen: 0.35, sheenColor: new THREE.Color(color2), side: THREE.DoubleSide } : { color: color2, roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  const tube = (key, points, thick, closed = false) => add(head, geo(key, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points().map((p) => new THREE.Vector3(...p)), closed), 48, thick, 8, closed)), frame);
  for (const s of [-1, 1]) {
    add(head, geo(`lens${style}${s}`, () => surface((u, v) => { const [x, y] = outline(v * Math.PI * 2), [cx, cy] = [0.42, 0.031]; return headPoint(s * (cx + (x - cx) * u), cy + (y - cy) * u, 0.013); }, 8, 48, { closed: false })), lens).castShadow = false;
    tube(`rim${style}${s}`, () => Array.from({ length: 24 }, (_, i) => { const [x, y] = outline((i / 24) * Math.PI * 2); return headPoint(s * x, y, 0.0135); }), dark ? 0.0028 : 0.0036, true);
    tube(`temple${s}`, () => [0.78, 1.1, 1.4, 1.75].map((a) => headPoint(s * a, 0.036, 0.011)), 0.0035);
  }
  tube("bridge", () => [-0.16, 0, 0.16].map((a) => headPoint(a, 0.044, 0.015)), 0.0038);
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
        const k = (i + 0.5) / 150, y = TOP + 0.004 - k * 0.2, a = i * 2.39996;
        if (y > hairline(((a + Math.PI) % (Math.PI * 2)) - Math.PI) - 0.004) list.push([a, y, 0.75 + 0.5 * ((i * 7919) % 13) / 13, i]);
      }
      return list;
    });
    for (const [a, y, s, i] of spots) {
      if (covered && y > 0.03) continue;
      add(head, geo("curl", () => new THREE.TorusKnotGeometry(0.0125, 0.0068, 40, 7, 2, 3)), i % 4 ? m : tip, { p: headPoint(a, Math.min(y, TOP - 0.003), 0.018), r: [a * 3, a * 5, i], s: s * 1.15 });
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
    for (const [y, n, lean, s] of [[0.1325, 1, 0.1, 1.1], [0.126, 6, 0.3, 1.15], [0.11, 11, 0.55, 1.05], [0.085, 12, 0.95, 0.75]]) for (let k = 0; k < n; k++, i++) {
      const a = (k / n) * Math.PI * 2 + y * 30;
      if (y < 0.1 && Math.cos(a) > 0.1) continue;
      const pivot = new THREE.Group();
      pivot.position.set(...headPoint(a, y, 0.004));
      pivot.rotation.set(-0.28, a, 0, "XYZ");
      add(pivot, lock, i % 3 ? m : tip, { r: [lean + 0.12 * Math.sin(i * 5), 0, 0.22 * Math.sin(i * 3)], s: s * (0.85 + 0.25 * Math.abs(Math.sin(i * 7))) });
      head.add(pivot);
    }
  } else {
    add(head, geo("bunball", () => surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, r = 0.047 + 0.003 * Math.sin(a * 8 + b * 7); return [-Math.sin(a) * Math.sin(b) * r, -Math.cos(b) * r * 0.86, -Math.cos(a) * Math.sin(b) * r]; }, 60, 30)), m, { p: [0, 0.168, -0.035], r: [-0.4, 0, 0] });
    add(head, torus(0.029, 0.007), tip, { p: [0, 0.135, -0.025], r: [Math.PI / 2 - 0.4, 0, 0] });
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
    add(head, ball(0.008), c2, { p: [0, 0.161, 0], s: [1, 0.6, 1] });
  } else if (style === "beanie") {
    const rib = (d) => (a, t) => d + 0.0022 * Math.abs(Math.sin(a * 24)) + 0.009 * Math.sin(t * Math.PI) ** 2;
    add(head, skullCap("bean", () => 0.045, rib(0.026)), c);
    add(head, geo("cuff", () => surface((u, v) => { const a = (u - 0.5) * Math.PI * 2; return headPoint(a, 0.03 + v * 0.042, 0.031 + 0.006 * Math.sin(v * Math.PI) + 0.0022 * Math.abs(Math.sin(a * 24)), { hang: true }); }, 240, 10)), c2);
    add(head, geo("pom", () => { const g = new THREE.IcosahedronGeometry(0.03, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + 0.13 * Math.sin(v.x * 900) * Math.sin(v.y * 870) * Math.sin(v.z * 910); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; }), c2, { p: [0, 0.182, 0] });
  } else if (style === "crown") {
    const m = metal(color), ring = (key, r, w) => geo(key, () => surface((u, v) => { const a = (u - 0.5) * Math.PI * 2, tip = Math.abs(((u * 7 + 0.5) % 1) - 0.5) * 2; const h = v * (0.032 + 0.05 * tip ** 1.4); return [Math.sin(a) * (r + h * w), h, Math.cos(a) * (r + h * w)]; }, 168, 12));
    const at = { p: [0, 0.075, 0] };
    add(head, ring("crownout", 0.112, 0.12), m, at); add(head, ring("crownin", 0.107, 0.12), m, at);
    add(head, geo("crownband", () => surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, r = 0.111 + 0.0055 * Math.cos(b); return [-Math.sin(a) * r, 0.006 * Math.sin(b), -Math.cos(a) * r]; }, 90, 12)), m, { p: [0, 0.077, 0] });
    const gem = mat(`gem${color2}`, () => new THREE.MeshPhysicalMaterial({ color: color2, roughness: 0.05, clearcoat: 1, emissive: color2, emissiveIntensity: 0.25 }));
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI * 2; add(head, geo("gem", () => new THREE.OctahedronGeometry(0.0105, 0)), gem, { p: [Math.sin(a) * 0.115, 0.093, Math.cos(a) * 0.115], r: [0, a, 0], s: [1, 1.25, 0.6] }); }
  } else if (style === "wizard") {
    add(head, geo("wizcone", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.115 * (1 - v) ** 0.85 + 0.003 + 0.004 * Math.sin(v * 26) * (1 - v); return [-Math.sin(a) * r + 0.06 * v ** 3, v * 0.3 - 0.05 * v ** 4, -Math.cos(a) * r - 0.09 * v ** 2.4]; }, 48, 44)), c, { p: [0, 0.068, -0.004] });
    add(head, geo("wizbrim", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.1 + v * 0.105; return [-Math.sin(a) * r, 0.012 * Math.sin(a * 3 + 1) * v - 0.016 * v * v, -Math.cos(a) * r]; }, 72, 10)), c, { p: [0, 0.07, -0.004] });
    add(head, geo("wizband", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.119 - v * 0.008; return [-Math.sin(a) * r, v * 0.024, -Math.cos(a) * r]; }, 48, 3)), c2, { p: [0, 0.074, -0.004] });
    add(head, box(0.036, 0.03, 0.007, 0.003), metal(shade(color2, 0.05)), { p: [0, 0.087, 0.118] });
  } else if (style === "headphones") {
    add(head, geo("band", () => surface((u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI * 1.02; return [Math.sin(b) * (0.124 + 0.006 * Math.cos(a)), 0.02 + Math.cos(b) * (0.128 + 0.006 * Math.cos(a)), Math.sin(a) * 0.014 - 0.004]; }, 16, 60)), plastic(color));
    for (const s of [-1, 1]) {
      add(head, cyl(0.041, 0.043, 0.024), plastic(color), { p: [s * 0.122, 0.008, -0.004], r: [0, 0, Math.PI / 2] });
      add(head, torus(0.03, 0.013), plastic(color2, 0.75), { p: [s * 0.107, 0.008, -0.004], r: [0, Math.PI / 2, 0], s: [1, 1.12, 0.8] });
      add(head, cyl(0.027, 0.027, 0.004), metal(color2), { p: [s * 0.135, 0.008, -0.004], r: [0, 0, Math.PI / 2] });
    }
  } else if (style === "antenna") {
    add(head, geo("hoop", () => surface((u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI * 1.05; return [Math.sin(b) * (0.119 + 0.0045 * Math.cos(a)), 0.02 + Math.cos(b) * (0.121 + 0.0045 * Math.cos(a)), Math.sin(a) * 0.007 + 0.01]; }, 12, 50)), metal(color));
    for (const s of [-1, 1]) {
      add(head, geo(`stalk${s}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.045, 0.132, 0.01], [0.058, 0.2, 0.014], [0.082, 0.25, 0.03]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), 24, 0.0028, 8)), metal(color));
      add(head, ball(0.015), glow(color2), { p: [s * 0.083, 0.258, 0.032] });
    }
  } else {
    add(head, geo("cone", () => surface((u, v) => { const a = u * Math.PI * 2, r = 0.062 * (1 - v) + 0.001; return [-Math.sin(a) * r, v * 0.165, -Math.cos(a) * r]; }, 40, 10)), mat(`cone${color}${color2}`, () => new THREE.MeshStandardMaterial({ map: stripes("cone", color, color2, 4, 0.25), roughness: 0.45, side: THREE.DoubleSide })), { p: [0, 0.114, 0], r: [-0.06, 0, 0] });
    for (let i = 0; i < 14; i++) add(head, geo("tinsel", () => new THREE.CylinderGeometry(0.0012, 0.0016, 0.04, 5)), metal(color2), { p: [Math.sin(i * 2.4) * 0.008, 0.284, -0.011 + Math.cos(i * 2.4) * 0.008], r: [Math.cos(i * 2.4) * 0.9, 0, -Math.sin(i * 2.4) * 0.9] });
    add(head, geo("strap", () => surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2; return [Math.sin(b) * (0.115 + 0.0015 * Math.cos(a)), MID + Math.cos(b) * 0.115, 0.004 + 0.0015 * Math.sin(a)]; }, 6, 80)), plastic("#f4f4f4"), {});
  }
}

// ---- clothes ----
const logo = (key, c, draw) => canvasTexture(`logo${key}`, 1024, (g, s) => { g.fillStyle = c; g.fillRect(0, 0, s, s); draw(g, s); });

// A shell around part of a block. from/to run down from its top, 0 to 1. out = thickness.
const shell = ([w, h, d], from, to, out) => box(w + out * 2, h * (to - from) + (from === 0 ? out : 0) + (to === 1 ? out : 0), d + out * 2, EDGE + out * 0.6);
const shellAt = ([, h], from, to, out) => -h * (from + to) / 2 + ((from === 0 ? out : 0) - (to === 1 ? out : 0)) / 2;
const wrap = (joint, size, from, to, out, material) => add(joint, shell(size, from, to, out), material, { p: [0, shellAt(size, from, to, out) + (size === BODY ? BODY[1] : size === ARM ? 0.03 : 0), 0] });

function buildShirt(rig, { style, color, color2 }) {
  const { chest, armL, armR } = rig.joints;
  const long = style === "hoodie" || style === "jacket", out = long ? 0.017 : 0.011, front = BODY[2] / 2 + out;
  let map;
  if (style === "stripes") map = stripes("tee", color, color2, 6);
  const m = cloth(color, map), trim = cloth(style === "tee" || style === "star" ? shade(color, -0.07) : color2);
  wrap(chest, BODY, 0, 0.96, out, m);
  wrap(chest, BODY, long ? 0.88 : 0.925, 0.965, out + 0.003, trim);
  add(chest, torus(0.088, long ? 0.018 : 0.01), trim, { p: [0, BODY[1] + 0.012, 0], r: [Math.PI / 2, 0, 0] });
  for (const arm of [armL, armR]) { wrap(arm, ARM, 0, long ? 0.84 : 0.46, out, style === "stripes" ? m : cloth(color)); wrap(arm, ARM, long ? 0.78 : 0.42, long ? 0.86 : 0.48, out + 0.003, trim); }
  if (style === "star") add(chest, geo("starbadge", () => { const shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.042 : 0.096; shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false }); }), cloth(color2), { p: [0, 0.3, front] });
  if (style === "hoodie") {
    add(chest, geo("hood", () => surface((u, v) => { const a = (u - 0.5) * Math.PI * 1.7, b = v * Math.PI * 2, back = (1 - Math.cos(a)) / 2, r = 0.02 + 0.024 * back; return [Math.sin(a) * (0.112 + r * Math.cos(b)), 0.55 + r * Math.sin(b), Math.cos(a) * (0.09 + r * Math.cos(b)) - 0.012]; }, 60, 18, { closed: false })), cloth(shade(color, -0.03)));
    add(chest, box(0.23, 0.12, 0.016, 0.008), cloth(shade(color, -0.05)), { p: [0, 0.14, front + 0.004] });
    for (const s of [-1, 1]) { add(chest, cyl(0.004, 0.004, 0.12), plastic("#f2f2f2", 0.8), { p: [s * 0.045, 0.43, front + 0.006] }); add(chest, cyl(0.0055, 0.0055, 0.016), metal("#c9ced6"), { p: [s * 0.045, 0.365, front + 0.006] }); }
  }
  if (style === "jacket") {
    add(chest, box(0.09, 0.5, 0.008, 0.004), cloth(color2), { p: [0, 0.29, front + 0.001] });
    for (const s of [-1, 1]) { add(chest, box(0.05, 0.2, 0.012, 0.005), cloth(shade(color, 0.05)), { p: [s * 0.064, 0.43, front + 0.004], r: [0, 0, s * -0.22] }); add(chest, box(0.09, 0.055, 0.012, 0.005), cloth(shade(color, -0.04)), { p: [s * 0.12, 0.13, front + 0.003] }); }
    for (let i = 0; i < 3; i++) add(chest, cyl(0.008, 0.008, 0.006), metal("#cfc4a4"), { p: [0.062, 0.09 + i * 0.085, front + 0.006], r: [Math.PI / 2, 0, 0] });
  }
}

const checks = (a, b) => canvasTexture(`checks${a}${b}`, 256, (g, s) => { g.fillStyle = a; g.fillRect(0, 0, s, s); g.fillStyle = b; g.globalAlpha = 0.55; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 30, s); g.fillRect(0, i * 64, s, 30); } g.globalAlpha = 0.5; g.fillStyle = "#fff"; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 46, 0, 3, s); g.fillRect(0, i * 64 + 46, s, 3); } });

function buildPants(rig, { style, color, color2 }) {
  const { chest, legL, legR } = rig.joints, front = BODY[2] / 2;
  const m = cloth(color, style === "checks" ? checks(color, color2) : undefined), trim = cloth(color2), out = { jeans: 0.008, shorts: 0.014, joggers: 0.012, checks: 0.01 }[style] ?? 0.01;
  wrap(chest, BODY, 0.87, 1, 0.007, m); wrap(chest, BODY, 0.86, 0.9, 0.009, trim);
  if (style === "jeans" || style === "checks") add(chest, box(0.045, 0.032, 0.008, 0.003), metal("#b9bec6"), { p: [0, 0.065, front + 0.012] });
  for (const [leg, s] of [[legL, 1], [legR, -1]]) {
    const end = style === "shorts" ? 0.48 : style === "joggers" ? 0.86 : 0.88;
    wrap(leg, LEG, 0, end, out, m);
    if (style !== "checks") wrap(leg, LEG, end - 0.05, end + 0.005, out + 0.003, style === "joggers" ? cloth(shade(color, -0.05)) : trim);
    if (style === "joggers") add(leg, box(0.005, LEG[1] * 0.78, 0.03, 0.002), trim, { p: [s * (LEG[0] / 2 + out), -LEG[1] * 0.42, 0] });
  }
}

// ---- back ----
const moved = (parent, z, y = 0) => { const g = new THREE.Group(); g.position.set(0, y, z); parent.add(g); return g; };

function buildBack(chest, { style, color, color2 }) {
  if (style === "wings") {
    const feather = geo("feather", () => surface((u, v) => { const w = 0.5 * Math.sin(Math.min(1, v * 1.12 + 0.05) * Math.PI) ** 0.55 * (1 - v * 0.25), x = (u - 0.5) * 2 * w; return [x * 0.15, -v, 0.03 * (1 - (u * 2 - 1) ** 2) - 0.06 * v * v]; }, 8, 20, { closed: false }));
    for (const s of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(s * 0.05, 0.38, -0.13); wing.rotation.set(0.05, s * 0.42, 0); wing.scale.x = s;
      add(wing, geo("wingbone", () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.12, 0.13, -0.02], [0.28, 0.2, -0.03], [0.45, 0.13, -0.04]].map((p) => new THREE.Vector3(...p))), 40, 0.012, 10)), cloth(shade(color2, -0.05)));
      const row = (n, len, z, m, squash) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), x = 0.02 + t * 0.44, y = 0.02 + 0.19 * Math.sin(Math.min(1, t * 1.25) * 1.75); add(wing, feather, m, { p: [x, y, z - t * 0.03 - (i % 2) * 0.003], r: [0, 0, 0.08 + t * 1.05], s: [len * squash, len * (0.62 + 0.5 * Math.sin(t * 2.3)), 0.4] }); } };
      row(15, 0.44, -0.016, cloth(color2), 0.72); row(14, 0.29, -0.004, cloth(color), 0.62); row(13, 0.16, 0.008, cloth(shade(color, 0.03)), 0.5);
      chest.add(wing);
    }
  } else if (style === "cape") {
    const sheet = (key, z, inset) => geo(key, () => surface((u, v) => { const t = 1 - v, x = (u - 0.5) * 2, w = 0.185 + 0.15 * t ** 0.8 - inset, fold = 0.02 * t * Math.cos(u * Math.PI * 9) + 0.006 * Math.cos(u * 40) * t; return [x * w, 0.545 - t * 1.05, -0.085 - 0.075 * Math.sin(Math.min(1, t * 2.4) * Math.PI / 2) - 0.09 * t * t + fold + z + 0.075 * x * x * (1 - t * 0.5)]; }, 90, 40, { closed: false }));
    chest = moved(chest, -0.052); add(chest, sheet("cape", 0, 0), cloth(color)); add(chest, sheet("capein", 0.005, 0.004), cloth(color2));
    add(chest, box(0.4, 0.045, 0.05, 0.02), cloth(color2), { p: [0, 0.54, -0.07] });
    for (const s of [-1, 1]) { add(chest, box(0.05, 0.02, 0.24, 0.009), cloth(color2), { p: [s * 0.165, 0.558, 0.05] }); add(chest, cyl(0.02, 0.02, 0.01), metal("#d8b65a"), { p: [s * 0.165, 0.535, 0.172], r: [Math.PI / 2, 0, 0] }); }
  } else {
    const m = cloth(color), dark = cloth(shade(color, -0.08)), t = cloth(color2);
    const body = chest; chest = moved(chest, -0.028, 0.07);
    add(chest, box(0.25, 0.36, 0.12, 0.045), m, { p: [0, 0.2, -0.17] });
    add(chest, box(0.258, 0.13, 0.13, 0.045), dark, { p: [0, 0.335, -0.17] });
    add(chest, box(0.19, 0.15, 0.05, 0.02), t, { p: [0, 0.12, -0.235] });
    add(chest, box(0.165, 0.008, 0.054, 0.003), metal("#d5d9df"), { p: [0, 0.175, -0.2365] });
    for (const s of [-1, 1]) {
      add(chest, box(0.05, 0.15, 0.08, 0.02), dark, { p: [s * 0.138, 0.11, -0.17] });
      add(body, box(0.045, 0.4, 0.014, 0.006), dark, { p: [s * 0.12, 0.35, BODY[2] / 2 + 0.024] }); add(body, box(0.045, 0.014, 0.28, 0.006), dark, { p: [s * 0.12, 0.558, 0] });
      add(body, box(0.055, 0.03, 0.012, 0.004), metal("#d5d9df"), { p: [s * 0.12, 0.33, BODY[2] / 2 + 0.03] });
    }
    add(chest, torus(0.03, 0.006, Math.PI), t, { p: [0, 0.395, -0.17] });
  }
}

function buildShoe(leg) {
  wrap(leg, LEG, 0.9, 1, 0.012, plastic("#23262b", 0.6)); wrap(leg, LEG, 0.965, 1, 0.017, plastic("#eceff2", 0.7));
}

// Moves an item around its attachment point. Sliders run from -1 to 1.
function holder(parent, slot, adjust) {
  if (!adjust) return parent;
  const { at, reach } = ATTACHMENTS[POINT_OF[slot]], outer = new THREE.Group(), inner = new THREE.Group();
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

// What draws each kind of accessory.
const BUILDERS = { hair: buildHair, hat: buildHat, glasses: buildGlasses, back: buildBack };

// Builds a posed figure: six parts (head, torso, two arms, two legs) on joints, with everything worn attached to them.
// skin is one color, or six separated by commas: head, torso, left arm, right arm, left leg, right leg.
// Returns { group, joints, points, animator }. group stands on y = 0 and faces +z.
export function buildFigure({ skin = "#e8b48c", items = [], only = null } = {}) {
  const worn = Object.fromEntries(items.map((i) => [i.type, i]));
  if (worn.face?.style === "shades" && !worn.face.mesh_id && !worn.glasses) worn.glasses = { ...worn.face, type: "glasses" };
  const group = new THREE.Group(), joints = {}, points = {};
  const joint = (name, parent, ...p) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); joints[name] = g; return g; };
  const hips = joint("hips", group, 0, HIP_HEIGHT, 0), chest = joint("chest", hips, 0, 0, 0);
  const neck = joint("neck", chest, 0, BODY[1], 0), head = joint("head", neck, 0, (BALL - MID) * HEAD_SIZE - 0.006, 0);
  head.scale.setScalar(HEAD_SIZE);
  const c = bodyColors(skin), show = (part) => !only || only.includes(part), base = cloth("#50565f"); // grey where nothing is worn, until the parts get their own colors
  const own = (key, dressed) => (dressed || c.each ? skinMat(c[key]) : base);
  // A part with its own mesh takes the place of the block. Clothes made for the block are left off it.
  const swapped = {}, shape = (key, on) => { const m = worn[key]?.mesh_id && model(worn[key]); if (!m) return false; on.add(m); swapped[key === "torso" ? "chest" : key] = new THREE.Group(); return true; };
  for (const [n, s] of [["L", 1], ["R", -1]]) {
    const arm = joint(`arm${n}`, chest, s * SHOULDER, BODY[1] - 0.03, 0), leg = joint(`leg${n}`, hips, s * HIP, -0.012, 0);
    if (!shape(`arm${n}`, arm) && show("arms")) wrap(arm, ARM, 0, 1, 0, skinMat(c[`arm${n}`]));
    if (!shape(`leg${n}`, leg) && show("legs")) { wrap(leg, LEG, 0, 1, 0, own(`leg${n}`, worn.pants)); buildShoe(leg); }
  }
  if (!shape("torso", chest) && show("body")) wrap(chest, BODY, 0, 1, 0, own("torso", worn.shirt));
  if (!shape("head", head) && show("head")) add(head, geo("head", () => new THREE.SphereGeometry(BALL, 48, 36)), skinMat(c.head), { p: [0, MID, 0] });
  for (const [name, { joint: on, at }] of Object.entries(ATTACHMENTS)) { const g = new THREE.Group(); g.name = `${name}Attachment`; g.position.set(...at); joints[on].add(g); points[name] = g; }
  const rig = { group, joints, points };
  const dressing = { joints: { ...joints, ...swapped } };
  if (worn.pants) buildPants(dressing, worn.pants);
  if (worn.shirt) buildShirt(dressing, worn.shirt);
  if (show("face") && (!swapped.head || worn.face)) { buildFace(head, worn.face?.mesh_id ? null : worn.face); if (worn.face?.mesh_id) uploaded(head, worn.face); }
  const covered = Boolean(worn.hat && !worn.hat.mesh_id && !worn.hat.adjust && COVERS.includes(worn.hat.style));
  for (const [type, build] of Object.entries(BUILDERS)) {
    const item = worn[type], parent = joints[ATTACHMENTS[POINT_OF[type]].joint];
    if (item) item.mesh_id ? uploaded(parent, item) : build(holder(parent, type, item.adjust), item, covered);
  }
  rig.animator = new Animator(joints);
  pose(rig, { t: 0 });
  return rig;
}

// One still moment, for pictures and for figures that aren't in a game. wave blends in from 0 to 1.
export function pose({ joints }, { t = 0, wave = 0, ...state } = {}) {
  const weights = choose(state);
  if (wave) { for (const k in weights) weights[k] *= 1 - wave; weights.wave = wave; }
  apply(joints, weights, t);
}
