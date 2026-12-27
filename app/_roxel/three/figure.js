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
const mat = (key, make) => cached(`mat:${key}`, make);
const skinMat = (c) => mat(`skin${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.48, clearcoat: 0.18, clearcoatRoughness: 0.55 }));
const cloth = (c, map) => mat(`cloth${c}${map?.id ?? ""}`, () => new THREE.MeshStandardMaterial({ color: map ? "#ffffff" : c, map: map ?? null, roughness: 0.72, side: THREE.DoubleSide }));
const plastic = (c, roughness = 0.38) => mat(`plastic${c}${roughness}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness, clearcoat: 0.4, clearcoatRoughness: 0.3, side: THREE.DoubleSide }));
const metal = (c) => mat(`metal${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.24, metalness: 0.92, side: THREE.DoubleSide }));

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
// ---- toy pieces ----
// Accessories are chunky, flat-sided shapes in plain colors, like molded toy parts.
const toy = (c, { rough = 0.5, metal: shiny = 0, map = null } = {}) => mat(`toy${c}${rough}${shiny}${map?.id ?? ""}`, () => new THREE.MeshStandardMaterial({ color: map ? "#ffffff" : c, map, roughness: rough, metalness: shiny, flatShading: true, side: THREE.DoubleSide }));
const gold = (c) => toy(c, { rough: 0.32, metal: 0.55 });
const block = (x, y, z, r = 0.004) => geo(`block${x},${y},${z},${r}`, () => new RoundedBoxGeometry(x, y, z, 1, Math.min(r, x / 2.1, y / 2.1, z / 2.1)));
const drum = (a, b, h, n = 12) => geo(`drum${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const gemstone = (r, n = 0) => geo(`rock${r},${n}`, () => new THREE.IcosahedronGeometry(r, n));
// The top of a ball, cut flat. from: where it stops, in head units.
const dome = (r, from, n = 14, rows = 5) => geo(`dome${r},${from},${n},${rows}`, () => new THREE.SphereGeometry(r, n, rows, 0, Math.PI * 2, 0, Math.acos(Math.max(-1, Math.min(1, (from - MID) / r)))));
const plate = (key, points, depth, bevel = 0.003) => geo(`plate${key}`, () => { const s = new THREE.Shape(); points().forEach(([x, y], i) => s[i ? "lineTo" : "moveTo"](x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -depth / 2); return g; });
const starPoints = (R, r = R * 0.45, n = 5) => () => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? r : R; return [Math.cos(a) * k, Math.sin(a) * k]; });
// A lock of hair: a thick spike that starts wide, bends forward (+z) and ends in a point.
const lockShape = (long, wide, bend = 0.3, flat = 0.6) => geo(`lock${long},${wide},${bend},${flat}`, () => { const g = new THREE.CylinderGeometry(0.0006, wide, long, 5, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, p.getY(i) / long + 0.5)), full = ((1 - t) ** 0.62 * wide + 0.0004) / (wide * (1 - t) + 0.0006 * t); p.setX(i, p.getX(i) * full); p.setZ(i, p.getZ(i) * full * flat + t * t * bend * long); p.setY(i, t * long); } g.computeVertexNormals(); return g; });
// Puts something on the head's surface. a: angle from the front, y: height, tilt: 0 points straight out, 1.57 straight down.
function stuck(head, geometry, material, a, y, out, tilt = 0, roll = 0, s = 1) {
  const pivot = new THREE.Group(); pivot.position.set(...headPoint(a, y, out)); pivot.rotation.set(0, a, 0);
  add(pivot, geometry, material, { r: [tilt, 0, roll], s }); head.add(pivot); return pivot;
}

// ---- faces ----
// Flat printed faces: solid shapes, thick lines, no shading.
function faceTexture({ style, color, color2 }) {
  return canvasTexture(`face${style}${color}${color2}`, 512, (g) => {
    const L = 158, R = 354, line = (w, fn) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.beginPath(); fn(); g.stroke(); };
    const eye = (x, h = 74, w = 48) => { g.fillStyle = color; g.beginPath(); g.roundRect(x - w / 2, 214 - h / 2, w, h, 20); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(x - w / 2 + 25, 214 - h / 2 + 9, 14, 20, 6); g.fill(); };
    const bar = (x, tilt = 0) => line(18, () => { g.moveTo(x - 30, 220 - tilt); g.lineTo(x + 30, 220 + tilt); });
    const brow = (x, tilt, y = 142) => line(20, () => { g.moveTo(x - 32, y + tilt); g.lineTo(x + 32, y - tilt); });
    const mouth = (path, teeth) => { g.beginPath(); path(); g.closePath(); g.fillStyle = color; g.fill(); if (teeth) { g.save(); g.clip(); g.fillStyle = "#fff"; g.fillRect(150, 296, 212, teeth); g.fillStyle = color2; g.beginPath(); g.ellipse(256, 392, 46, 26, 0, 0, 7); g.fill(); g.restore(); line(10, path); } };
    const half = () => line(17, () => { g.moveTo(206, 322); g.lineTo(282, 334); g.lineTo(318, 304); });
    if (style === "wink") { eye(L); line(18, () => { g.moveTo(R - 32, 206); g.lineTo(R + 22, 222); g.lineTo(R - 32, 238); }); brow(L, 8, 134); brow(R, -8); half(); }
    else if (style === "sleepy") { bar(L, 5); bar(R, -5); brow(L, -9, 168); brow(R, 9, 168); line(16, () => { g.moveTo(232, 330); g.lineTo(280, 330); }); }
    else if (style === "surprised") { eye(L, 92, 56); eye(R, 92, 56); brow(L, 6, 118); brow(R, -6, 118); mouth(() => g.roundRect(230, 300, 52, 66, 24)); }
    else if (style === "grin") { eye(L); eye(R); brow(L, -10, 146); brow(R, 10, 146); mouth(() => { g.moveTo(176, 296); g.lineTo(336, 296); g.lineTo(316, 356); g.lineTo(276, 380); g.lineTo(236, 380); g.lineTo(196, 356); }, 26); }
    else { eye(L); eye(R); brow(L, 6, 140); brow(R, 4, 130); half(); }
  });
}
const faceGeo = () => geo("face", () => surface((u, v) => headPoint((u - 0.5) * 1.9, -0.076 + v * 0.19, 0.0012), 40, 40, { closed: false }));

function buildFace(head, item) {
  const face = item ?? { style: "smile", color: "#1b1d21", color2: "#e2574c" };
  const map = faceTexture(face.style === "shades" ? { ...face, style: "smile", color: "#1b1d21" } : face);
  add(head, faceGeo(), mat(`face${map.id}`, () => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }))).castShadow = false;
}

// ---- glasses ----
// Thick frames cut from one block, bent around the front of the head.
const LENSES = {
  shades: [0.074, 0.046, () => [[-0.037, 0.023], [0.037, 0.023], [0.034, -0.009], [0.018, -0.024], [-0.016, -0.024], [-0.034, -0.007]]],
  round: [0.068, 0.068, () => Array.from({ length: 10 }, (_, i) => { const a = ((i + 0.5) / 10) * Math.PI * 2; return [Math.cos(a) * 0.034, Math.sin(a) * 0.034]; })],
  square: [0.072, 0.052, () => [[-0.036, 0.026], [0.036, 0.026], [0.036, -0.026], [-0.036, -0.026]]],
};
function buildGlasses(head, { style, color, color2 }) {
  const frame = toy(color, { rough: 0.35 });
  if (style === "visor") {
    const glass = mat(`visor${color2}`, () => new THREE.MeshStandardMaterial({ color: color2, emissive: color2, emissiveIntensity: 0.28, roughness: 0.15, metalness: 0.3, flatShading: true }));
    for (let i = -3; i <= 3; i++) stuck(head, block(0.044, 0.046 - Math.abs(i) * 0.003, 0.012, 0.002), glass, i * 0.3, 0.036, 0.018);
    for (let i = -4; i <= 4; i++) stuck(head, block(0.046, 0.013, 0.02, 0.002), frame, i * 0.3, 0.064, 0.018);
    for (const s of [-1, 1]) stuck(head, block(0.05, 0.034, 0.018, 0.003), frame, s * 1.45, 0.042, 0.012);
    return;
  }
  const [w, h, points] = LENSES[style] ?? LENSES.shades, dark = !LENSES[style] || style === "shades";
  const lens = mat(`lens${dark}${color2}`, () => new THREE.MeshStandardMaterial(dark ? { color: "#0c0d10", roughness: 0.12, metalness: 0.5 } : { color: color2, roughness: 0.1, transparent: true, opacity: 0.35 }));
  const rim = geo(`rim${style}`, () => { const at = points(), s = new THREE.Shape(), hole = new THREE.Path(), k = [1 + 0.02 / w, 1 + 0.02 / h]; at.forEach(([x, y], i) => { s[i ? "lineTo" : "moveTo"](x * k[0], y * k[1]); hole[i ? "lineTo" : "moveTo"](x * 0.88, y * 0.86); }); s.closePath(); hole.closePath(); s.holes.push(hole); const g = new THREE.ExtrudeGeometry(s, { depth: 0.013, bevelEnabled: false }); g.translate(0, 0, -0.0065); return g; });
  for (const s of [-1, 1]) {
    const side = stuck(head, rim, frame, s * 0.4, 0.034, 0.02); side.children[0].scale.x = s;
    add(side, plate(`glass${style}`, points, 0.005, 0), lens, { s: [s * 0.95, 0.95, 1] }).castShadow = false;
    if (dark) add(side, block(0.012, 0.007, 0.002, 0.001), toy(color2), { p: [-0.017, 0.012, 0.0035], r: [0, 0, 0.5] });
    for (const [a, long] of [[0.86, 0.05], [1.24, 0.05], [1.62, 0.05]]) stuck(head, block(long, 0.014, 0.01, 0.002), frame, s * a, 0.044, 0.012);
  }
  add(head, block(0.032, 0.012, 0.014, 0.002), frame, { p: [0, 0.046, 0.137] });
}

// ---- hair ----
const hairline = (a) => { const f = Math.cos(a); return f > 0.5 ? 0.082 : f > -0.1 ? 0.03 : -0.045; };
// Low-sided cap that hugs the skull down to a stepped hairline.
const scalp = (key, off, edge = hairline) => geo(`scalp${key}${off}`, () => { const g = new THREE.SphereGeometry(BALL + off, 18, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + MID, z = p.getZ(i), low = edge(Math.atan2(x, z)); if (y < low) { const [nx, , nz] = headPoint(Math.atan2(x, z), low, off * 0.6); p.setXYZ(i, y < low - 0.05 ? nx * 0.8 : nx, low, y < low - 0.05 ? nz * 0.8 : nz); } else p.setY(i, y); } g.computeVertexNormals(); return g; });

function buildHair(head, { style, color, color2 }, covered) {
  const m = toy(color, { rough: 0.62 }), tip = toy(color2, { rough: 0.62 }), up = covered ? 0.006 : 0.016;
  if (style === "bob") {
    add(head, scalp("bob", up, (a) => (Math.cos(a) > 0.5 ? 0.084 : 0)), m);
    // Slabs hanging down the sides and back, then a heavy fringe.
    for (let i = 0; i < 11; i++) { const a = 0.98 + (i / 10) * (Math.PI * 2 - 1.96), long = 0.15 + 0.014 * (i % 2); stuck(head, block(0.072, long, 0.034, 0.008), i % 3 === 1 ? tip : m, a, 0.045, 0.012).children[0].position.y = -long / 2 + 0.03; }
    for (const [a, w, long, r] of [[-0.62, 0.06, 0.07, 0.12], [-0.22, 0.066, 0.055, 0.06], [0.2, 0.07, 0.05, -0.05], [0.62, 0.06, 0.072, -0.14]]) stuck(head, block(w, long, 0.026, 0.007), a === 0.2 ? tip : m, a, covered ? 0.046 : 0.088, covered ? 0.006 : 0.012, covered ? 0 : -0.25, r, covered ? 0.8 : 1);
    return;
  }
  if (style === "curls") {
    add(head, scalp("curl", up * 0.7), m);
    for (let i = 0; i < 44; i++) {
      const k = (i + 0.5) / 44, y = TOP - k * 0.19, a = i * 2.39996, turn = Math.atan2(Math.sin(a), Math.cos(a));
      if (y < hairline(turn) + 0.012 || (covered && y > 0.035)) continue;
      add(head, gemstone(0.036 + 0.006 * ((i * 7) % 3), 1), i % 4 ? m : tip, { p: headPoint(a, Math.min(y, TOP - 0.004), 0.02), r: [i, i * 2, i * 3] });
    }
    return;
  }
  add(head, scalp(style, up), m);
  if (style === "spikes") {
    // Big swept spikes: a fringe, a crest and rows down the back.
    // height, angles, length, width, tilt (0 up, 1.57 out, 3.14 down), bend, how far out
    const rows = [
      [0.1, [-0.78, -0.4, 0, 0.42, 0.8], 0.085, 0.034, 2.2, -0.12, 0.016],
      [0.118, [-1.25, -0.62, 0.05, 0.7, 1.3], 0.095, 0.042, 1.2, -0.25, 0.002],
      [0.131, [-2.6, -1.6, 0.3, 1.7, 2.7], 0.095, 0.046, 0.85, -0.3, -0.004],
      [0.08, [-2.75, -2.2, -1.65, 1.65, 2.2, 2.75, 3.14], 0.09, 0.044, 1.75, -0.2, 0],
      [0.02, [-2.8, -2.35, -1.9, 1.9, 2.35, 2.8, 3.14], 0.085, 0.04, 2.35, -0.15, 0.002],
    ];
    let i = 0;
    for (const [y, angles, long, wide, tilt, bend, out] of rows) for (const a of angles) { i++; if (covered && y > 0.04) continue; stuck(head, lockShape(long, wide, bend), i % 3 ? m : tip, a, y, out, tilt, 0.16 * Math.sin(i * 2.3), 1 + 0.12 * Math.sin(i * 5)); }
    return;
  }
  // Swept back and tied up, with a loose lock on each side.
  for (const a of [-0.85, -0.45, 0, 0.45, 0.85]) if (!covered) stuck(head, block(0.052, 0.07, 0.02, 0.006), a ? m : tip, a, 0.1, 0.012, -0.75, -a * 0.35);
  for (const s of [-1, 1]) stuck(head, lockShape(0.11, 0.02, 0.1), tip, s * 1.02, 0.07, 0.006, Math.PI - 0.1, 0);
  if (covered) return;
  add(head, drum(0.034, 0.042, 0.022, 10), tip, { p: [0, 0.146, -0.03], r: [-0.35, 0, 0] });
  add(head, gemstone(0.056, 1), m, { p: [0, 0.188, -0.045], s: [1.08, 0.9, 1.08] });
}

// ---- hats ----
const stripes = (key, a, b, n, slant = 0) => canvasTexture(`st${key}${a}${b}${n}${slant}`, 256, (g, s) => {
  g.fillStyle = a; g.fillRect(0, 0, s, s); g.fillStyle = b;
  const h = s / n;
  for (let i = -n; i < n * 2; i++) { g.beginPath(); g.moveTo(0, i * h); g.lineTo(s, i * h + slant * s); g.lineTo(s, i * h + slant * s + h / 2); g.lineTo(0, i * h + h / 2); g.fill(); }
});

function buildHat(head, { style, color, color2 }) {
  const c = toy(color), c2 = toy(color2), at = (y, z = 0) => ({ p: [0, y, z] });
  if (style === "cap") {
    add(head, dome(0.139, 0.052), c, at(MID - 0.004));
    add(head, drum(0.139, 0.141, 0.018, 14), c2, at(0.056));
    // A solid peak that slopes down.
    add(head, plate("peak", () => [...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.108, 0.02 + Math.sin(a) * 0.115]; }), [-0.104, -0.03], [0.104, -0.03]], 0.012), c2, { p: [0, 0.05, 0.095], r: [Math.PI / 2 + 0.2, 0, 0] });
    add(head, plate("badge", () => [[-0.034, 0.022], [0.034, 0.022], [0.034, -0.012], [0, -0.028], [-0.034, -0.012]], 0.01), c2, { p: [0, 0.104, 0.123], r: [-0.52, 0, 0] });
    add(head, drum(0.014, 0.017, 0.014, 8), c2, at(0.156));
  } else if (style === "beanie") {
    add(head, dome(0.142, 0.05, 12, 4), c, { p: [0, MID + 0.006, 0], s: [1, 1.08, 1] });
    for (let i = 0; i < 12; i++) stuck(head, block(0.069, 0.058, 0.026, 0.006), i % 2 ? c2 : toy(shade(color2, -0.06)), (i / 12) * Math.PI * 2, 0.05, 0.028);
    add(head, gemstone(0.044, 1), c2, at(0.196));
  } else if (style === "crown") {
    const m = gold(color), gem = toy(color2, { rough: 0.15 });
    add(head, geo("crownwall", () => new THREE.CylinderGeometry(0.128, 0.12, 0.05, 10, 1, true)), m, at(0.094));
    add(head, geo("crownbase", () => new THREE.TorusGeometry(0.121, 0.011, 4, 10)), m, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0.314] });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, tall = i % 2 ? 0.045 : 0.082, g = new THREE.Group();
      g.position.set(Math.sin(a) * 0.121, 0.094, Math.cos(a) * 0.121); g.rotation.set(0, a, 0);
      add(g, plate(`spike${i % 2}`, () => [[-0.038, -0.02], [0.038, -0.02], [0.036, 0.018], [0, tall], [-0.036, 0.018]], 0.013), m, { r: [0.1, 0, 0] });
      if (i % 2 === 0) { add(g, gemstone(0.013), m, { p: [0, tall + 0.008, 0.009] }); add(g, geo("gem", () => new THREE.OctahedronGeometry(0.018)), gem, { p: [0, 0.006, 0.014], s: [0.9, 1.1, 0.6] }); }
      head.add(g);
    }
  } else if (style === "wizard") {
    add(head, drum(0.205, 0.215, 0.016, 12), c, { p: [0, 0.072, -0.004], r: [0.05, 0, 0] });
    add(head, drum(0.1, 0.128, 0.09, 10), c, at(0.12)); add(head, drum(0.058, 0.099, 0.09, 10), c, { p: [0.006, 0.205, -0.008], r: [-0.12, 0, -0.06] });
    add(head, drum(0.002, 0.058, 0.13, 10), c, { p: [0.032, 0.3, -0.038], r: [-0.42, 0, -0.34] });
    add(head, drum(0.125, 0.133, 0.03, 10), c2, at(0.094)); add(head, block(0.052, 0.042, 0.014, 0.004), gold(shade(color2, 0.03)), at(0.095, 0.13)); add(head, block(0.026, 0.018, 0.016, 0.002), toy(shade(color, -0.08)), at(0.095, 0.131));
    for (const [a, y, r, s] of [[-0.75, 0.155, 0.117, 1], [0.85, 0.185, 0.1, 0.75], [0.1, 0.225, 0.092, 0.7], [2.6, 0.16, 0.116, 1.1], [-2.3, 0.21, 0.09, 0.8]]) { const g = new THREE.Group(); g.position.set(Math.sin(a) * r, y, Math.cos(a) * r - 0.004); g.rotation.y = a; add(g, plate("star", starPoints(0.02), 0.006, 0), c2, { r: [-0.35, 0, a], s }); head.add(g); }
  } else if (style === "headphones") {
    for (let i = 0; i < 9; i++) { const b = (i / 8 - 0.5) * Math.PI * 1.02; add(head, block(0.056, 0.02, 0.044, 0.005), i > 2 && i < 6 ? c2 : c, { p: [Math.sin(b) * 0.139, 0.02 + Math.cos(b) * 0.141, -0.002], r: [0, 0, -b] }); }
    for (const s of [-1, 1]) {
      const side = { r: [0, 0, Math.PI / 2] };
      add(head, drum(0.05, 0.054, 0.026, 10), toy(shade(color, -0.04)), { p: [s * 0.123, 0.006, -0.002], ...side }); add(head, drum(0.047, 0.047, 0.022, 10), c, { p: [s * 0.146, 0.006, -0.002], ...side });
      add(head, drum(0.03, 0.03, 0.008, 10), c2, { p: [s * 0.16, 0.006, -0.002], ...side });
    }
  } else if (style === "antenna") {
    for (let i = 0; i < 9; i++) { const b = (i / 8 - 0.5) * Math.PI * 0.95; add(head, block(0.052, 0.016, 0.03, 0.004), c, { p: [Math.sin(b) * 0.13, 0.02 + Math.cos(b) * 0.131, 0.006], r: [0, 0, -b] }); }
    const ballM = mat(`glowtoy${color2}`, () => new THREE.MeshStandardMaterial({ color: color2, emissive: color2, emissiveIntensity: 0.35, roughness: 0.4, flatShading: true }));
    for (const s of [-1, 1]) { add(head, drum(0.0075, 0.012, 0.09, 6), c, { p: [s * 0.062, 0.183, 0.008], r: [0.1, 0, s * -0.3] }); add(head, drum(0.0065, 0.0075, 0.06, 6), c, { p: [s * 0.087, 0.248, 0.02], r: [0.3, 0, s * -0.5] }); add(head, gemstone(0.032, 1), ballM, { p: [s * 0.106, 0.292, 0.034] }); }
  } else {
    add(head, geo("partycone", () => new THREE.CylinderGeometry(0.002, 0.086, 0.2, 10, 1)), toy(color, { map: stripes("cone", color, color2, 4, 0.25) }), { p: [0, 0.2, 0], r: [-0.06, 0, 0] });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; add(head, gemstone(0.021), c2, { p: [Math.sin(a) * 0.083, 0.109, Math.cos(a) * 0.083], r: [i, i, 0] }); }
    add(head, gemstone(0.034, 1), c2, { p: [0, 0.306, -0.006] });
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
function buildBack(chest, { style, color, color2 }) {
  const c = toy(color), c2 = toy(color2), dark = toy(shade(color, -0.09)), behind = -BODY[2] / 2 - 0.02;
  if (style === "wings") {
    // Flat slabs for feathers, long ones at the bottom layer.
    const feather = (long, wide) => plate(`feather${long},${wide}`, () => [[-wide * 0.35, 0], [wide * 0.35, 0], [wide * 0.5, -long * 0.55], [wide * 0.28, -long * 0.9], [0, -long], [-wide * 0.42, -long * 0.8], [-wide * 0.5, -long * 0.4]], 0.014, 0.003);
    for (const s of [-1, 1]) {
      const wing = new THREE.Group(); wing.position.set(s * 0.05, 0.36, behind - 0.02); wing.rotation.set(0.04, s * 0.38, 0); wing.scale.x = s;
      for (const [x, y, r, long] of [[0.07, 0.07, 0.72, 0.2], [0.21, 0.165, 0.42, 0.2], [0.37, 0.185, -0.18, 0.19]]) add(wing, block(long, 0.055, 0.05, 0.008), c2, { p: [x, y, 0], r: [0, 0, r] });
      for (let i = 0; i < 7; i++) { const t = i / 6; add(wing, feather(0.36 + 0.13 * Math.sin(t * 2.4), 0.095), i % 2 ? c2 : toy(shade(color2, -0.07)), { p: [0.03 + t * 0.4, 0.045 + 0.13 * Math.sin(Math.min(1, t * 1.3) * 1.6), -0.02 - (i % 2) * 0.006], r: [0, 0, 0.1 + t * 0.85] }); }
      for (let i = 0; i < 6; i++) { const t = i / 5; add(wing, feather(0.21, 0.09), i % 2 ? c : toy(shade(color, 0.05)), { p: [0.05 + t * 0.36, 0.06 + 0.125 * Math.sin(Math.min(1, t * 1.3) * 1.6), 0.004 + (i % 2) * 0.005], r: [0, 0, 0.12 + t * 0.75] }); }
      chest.add(wing);
    }
  } else if (style === "cape") {
    const sheet = (key, off) => geo(key, () => { const g = new THREE.PlaneGeometry(1, 1, 8, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = 0.5 - p.getY(i), fold = (Math.round((p.getX(i) + 0.5) * 8) % 2 ? 0.016 : -0.016) * (0.25 + t); p.setXYZ(i, u * (0.185 + 0.125 * t), BODY[1] - 0.012 - t * 1.0, behind - 0.026 - 0.15 * t ** 1.4 + fold + off); } g.computeVertexNormals(); return g; });
    add(chest, sheet("capeback", 0), c); add(chest, sheet("capefront", 0.012), c2);
    add(chest, block(0.42, 0.05, 0.06, 0.01), c2, { p: [0, BODY[1] - 0.004, behind + 0.004] });
    for (const s of [-1, 1]) { add(chest, block(0.06, 0.028, 0.27, 0.006), c2, { p: [s * 0.16, BODY[1] + 0.018, 0.008] }); add(chest, drum(0.028, 0.028, 0.016, 8), gold("#e0b64a"), { p: [s * 0.16, BODY[1] - 0.02, BODY[2] / 2 + 0.024], r: [Math.PI / 2, 0, 0] }); }
  } else {
    const z = behind - 0.055;
    add(chest, block(0.29, 0.36, 0.13, 0.014), c, { p: [0, 0.29, z] }); add(chest, block(0.31, 0.12, 0.15, 0.014), dark, { p: [0, 0.43, z - 0.003] });
    add(chest, block(0.21, 0.15, 0.06, 0.01), c2, { p: [0, 0.215, z - 0.09] }); add(chest, block(0.215, 0.034, 0.064, 0.006), toy(shade(color2, -0.1)), { p: [0, 0.28, z - 0.09] }); add(chest, block(0.036, 0.05, 0.016, 0.003), gold("#d8dbe0"), { p: [0, 0.262, z - 0.124] });
    add(chest, drum(0.052, 0.052, 0.34, 10), c2, { p: [0, 0.535, z + 0.004], r: [0, 0, Math.PI / 2] }); for (const s of [-1, 1]) add(chest, block(0.022, 0.118, 0.118, 0.004), dark, { p: [s * 0.1, 0.532, z + 0.004] });
    for (const s of [-1, 1]) {
      add(chest, block(0.052, 0.15, 0.09, 0.008), dark, { p: [s * 0.165, 0.215, z] });
      add(chest, block(0.052, 0.36, 0.02, 0.004), dark, { p: [s * 0.125, 0.37, BODY[2] / 2 + 0.022] }); add(chest, block(0.052, 0.02, 0.29, 0.004), dark, { p: [s * 0.125, BODY[1] + 0.02, -0.004] }); add(chest, block(0.062, 0.034, 0.028, 0.004), gold("#d8dbe0"), { p: [s * 0.125, 0.33, BODY[2] / 2 + 0.024] });
    }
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
