// What parts are made of. Studio, places and the built-in games all use this, so everything looks the same everywhere.
// To add a material: add a line to MATERIALS (and a drawing to PATTERNS if it has a texture). To add a surface: add it to SURFACES.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// tile: how many studs one copy of the texture covers. bump: how deep the texture looks.
export const MATERIALS = {
  Plastic: { roughness: 0.5 }, SmoothPlastic: { roughness: 0.26 }, Neon: { roughness: 0.4, glow: 0.75 }, Glass: { roughness: 0.05, metalness: 0.1, clear: 0.45 }, Ice: { roughness: 0.12, tile: 12, bump: 0.4 },
  Metal: { roughness: 0.32, metalness: 0.8, tile: 8, bump: 0.3 }, DiamondPlate: { roughness: 0.4, metalness: 0.7, tile: 4, bump: 2.5 },
  Wood: { roughness: 0.8, tile: 8, bump: 1.2 }, WoodPlanks: { roughness: 0.82, tile: 8, bump: 2.5 }, Grass: { roughness: 0.95, tile: 10, bump: 1.5 }, Sand: { roughness: 1, tile: 10, bump: 1 },
  Concrete: { roughness: 0.95, tile: 8, bump: 0.8 }, Slate: { roughness: 0.85, tile: 8, bump: 2.5 }, Marble: { roughness: 0.22, tile: 12 }, Cobblestone: { roughness: 0.92, tile: 8, bump: 4 }, Brick: { roughness: 0.9, tile: 8, bump: 3.5 }, Fabric: { roughness: 1, tile: 4, bump: 1 },
};
export const SURFACES = { Smooth: null, Studs: { tile: 1, bump: 5 }, Inlets: { tile: 1, bump: 5 }, Grid: { tile: 2, bump: 2 } };

const random = (n) => (a = 1, b) => { n = (n * 48271) % 2147483647; const r = n / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
const S = 256;
// Drawn in greys and multiplied by the part's color. Each returns nothing, or a second drawing for the height.
const speckle = (count, w, h, low) => (g, r) => { for (let i = 0; i < count; i++) { const v = r(low, 255); g.fillStyle = `rgba(${v},${v},${v},.6)`; g.fillRect(r(S), r(S), w, h(r)); } };
const PATTERNS = {
  Grass: speckle(6000, 1.6, (r) => r(2, 7), 170), Sand: speckle(9000, 1.5, () => 1.5, 195), Concrete: speckle(5000, 2, () => 2, 195),
  Ice: (g, r) => { g.strokeStyle = "#fff"; for (let i = 0; i < 26; i++) { g.lineWidth = r(0.5, 2); g.globalAlpha = 0.5; g.beginPath(); let x = r(S), y = r(S); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo((x += r(-40, 40)), (y += r(-40, 40))); g.stroke(); } g.globalAlpha = 1; },
  Metal: (g, r) => { for (let i = 0; i < 260; i++) { const v = r(195, 250); g.fillStyle = `rgba(${v},${v},${v},.4)`; g.fillRect(0, r(S), S, r(0.5, 2)); } },
  DiamondPlate: (g) => { g.fillStyle = grey(196); g.fillRect(0, 0, S, S); g.fillStyle = grey(250); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.save(); g.translate(x * 32 + 16, y * 32 + 16); g.rotate((x + y) % 2 ? 0.785 : -0.785); g.beginPath(); g.ellipse(0, 0, 13, 4, 0, 0, 7); g.fill(); g.restore(); } },
  Wood: (g, r) => { for (let i = 0; i < 110; i++) { const v = r(165, 235); g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(0, r(S), S, r(1, 4)); } },
  WoodPlanks: (g, r) => { for (let p = 0; p < 4; p++) { g.fillStyle = grey(r(200, 235)); g.fillRect(0, p * 64, S, 64); for (let i = 0; i < 26; i++) { const v = r(165, 225); g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(0, p * 64 + r(62), S, r(1, 3)); } g.fillStyle = grey(95); g.fillRect(0, p * 64, S, 3); g.fillRect((p * 97) % S, p * 64, 3, 64); } },
  Slate: (g, r) => { for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${r(150, 250)},${r(150, 250)},${r(150, 250)},.35)`.replace(/(\d+)\.\d+/g, "$1"); g.beginPath(); g.ellipse(r(S), r(S), r(20, 70), r(3, 12), r(-0.2, 0.2), 0, 7); g.fill(); } speckle(1500, 2, () => 1, 160)(g, r); },
  Marble: (g, r) => { g.fillStyle = grey(244); g.fillRect(0, 0, S, S); for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(120,124,132,${r(0.1, 0.4)})`; g.lineWidth = r(0.7, 3.5); g.beginPath(); let x = r(S), y = 0; g.moveTo(x, y); while (y < S) g.lineTo((x += r(-24, 24)), (y += r(12, 34))); g.stroke(); } },
  Cobblestone: (g, r) => { g.fillStyle = grey(110); g.fillRect(0, 0, S, S); for (let y = 0; y < 6; y++) for (let x = -1; x < 6; x++) { g.fillStyle = grey(r(185, 245)); g.beginPath(); g.roundRect(x * 42.7 + (y % 2) * 21 + 2, y * 42.7 + 2, 38, 38, 13); g.fill(); } },
  Brick: (g, r) => { g.fillStyle = grey(150); g.fillRect(0, 0, S, S); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = grey(r(212, 250)); g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } },
  Fabric: (g) => { for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) { g.fillStyle = grey((x + y) % 8 ? 235 : 200); g.fillRect(x, y, 4, 4); } },
  // Surfaces: one stud to a tile. The ring light and dark edges make them read as raised even far away.
  Studs: (g) => { g.fillStyle = grey(232); g.fillRect(0, 0, S, S); const e = g.createLinearGradient(60, 60, 196, 196); e.addColorStop(0, grey(255)); e.addColorStop(1, grey(170)); g.fillStyle = e; g.beginPath(); g.arc(128, 128, 82, 0, 7); g.fill(); g.fillStyle = grey(243); g.beginPath(); g.arc(128, 128, 72, 0, 7); g.fill(); return (h) => { h.fillStyle = "#000"; h.fillRect(0, 0, S, S); h.fillStyle = "#fff"; h.beginPath(); h.arc(128, 128, 80, 0, 7); h.fill(); }; },
  Inlets: (g) => { g.fillStyle = grey(238); g.fillRect(0, 0, S, S); const e = g.createLinearGradient(60, 60, 196, 196); e.addColorStop(0, grey(140)); e.addColorStop(1, grey(250)); g.fillStyle = e; g.beginPath(); g.arc(128, 128, 80, 0, 7); g.fill(); g.fillStyle = grey(200); g.beginPath(); g.arc(128, 128, 70, 0, 7); g.fill(); return (h) => { h.fillStyle = "#fff"; h.fillRect(0, 0, S, S); h.fillStyle = "#000"; h.beginPath(); h.arc(128, 128, 78, 0, 7); h.fill(); }; },
  Grid: (g) => { g.fillStyle = grey(236); g.fillRect(0, 0, S, S); g.fillStyle = grey(178); g.fillRect(0, 0, S, 6); g.fillRect(0, 0, 6, S); },
};

const textures = new Map();
// { map, bump } for a material or surface, made the first time it's needed.
export function texture(name) {
  if (!PATTERNS[name]) return null;
  if (textures.has(name)) return textures.get(name);
  const sheet = () => { const c = document.createElement("canvas"); c.width = c.height = S; return c; };
  const wrap = (c, color) => { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const c = sheet(), g = c.getContext("2d"); g.fillStyle = grey(228); g.fillRect(0, 0, S, S);
  const height = PATTERNS[name](g, random(11)), map = wrap(c, true); let bump = map;
  if (typeof height === "function") { const h = sheet(); height(h.getContext("2d")); bump = wrap(h); }
  const made = { map, bump }; textures.set(name, made); return made;
}

// ---- shapes ----
function wedge(x, y, z, tile) {
  const p = [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]].map(([a, b, c]) => [a * x, b * y, c * z]), slope = Math.hypot(y, z) / z;
  const flat = (v) => [v[0], v[2]], ramp = (v) => [v[0], v[2] * slope], side = (v) => [v[2], v[1]], back = (v) => [v[0], v[1]];
  const faces = [[0, 1, 5, ramp], [0, 5, 4, ramp], [3, 4, 5, back], [3, 5, 2, back], [0, 3, 2, flat], [0, 2, 1, flat], [0, 4, 3, side], [1, 2, 5, side]], pos = [], uv = [];
  for (const [a, b, c, at] of faces) for (const i of [a, b, c]) { pos.push(...p[i]); uv.push(...at(p[i]).map((v) => v / tile)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}
// A shape at its real size, with textures always the same scale whatever its size. unit: how big a stud is here.
export function shapeGeometry(kind, [x, y, z], material, unit = 1) {
  const look = MATERIALS[material] ?? MATERIALS.Plastic, tile = (look.tile ?? 4) * unit;
  if (kind === "Wedge") return wedge(x, y, z, tile);
  if (kind === "Ball" || kind === "Cylinder") {
    const g = kind === "Ball" ? new THREE.SphereGeometry(0.5, 36, 24) : new THREE.CylinderGeometry(0.5, 0.5, 1, 40).rotateZ(Math.PI / 2), uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
    g.scale(x, y, z);
    for (let i = 0; i < uv.count; i++) { if (kind === "Cylinder" && Math.abs(n.getX(i)) > 0.9) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile); else uv.setXY(i, (uv.getX(i) * Math.PI * Math.max(y, z)) / tile, (uv.getY(i) * (kind === "Ball" ? (Math.PI * y) / 2 : x)) / tile); }
    return g;
  }
  const small = Math.min(x, y, z), g = !look.tile && small > 0.3 * unit && Math.max(x, y, z) < 120 * unit ? new RoundedBoxGeometry(x, y, z, 2, Math.min(0.08 * unit, small * 0.1)) : new THREE.BoxGeometry(x, y, z);
  if (look.tile) {
    const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) { const side = Math.abs(n.getX(i)) > 0.5, top = Math.abs(n.getY(i)) > 0.5; uv.setXY(i, (side ? p.getZ(i) + z / 2 : p.getX(i) + x / 2) / tile, (top ? p.getZ(i) + z / 2 : p.getY(i) + y / 2) / tile); }
  }
  return g;
}

// Colors and textures for a material, set on a MeshStandardMaterial.
export function dressMaterial(m, { Color, Material, Transparency = 0 }) {
  const look = MATERIALS[Material] ?? MATERIALS.Plastic, clear = Math.min(1, Math.max(0, Math.max(Transparency, look.clear ?? 0))), t = texture(Material), fade = clear > 0;
  m.color.set(Color); m.roughness = look.roughness; m.metalness = look.metalness ?? 0; m.emissive.set(look.glow ? Color : "#000000"); m.emissiveIntensity = look.glow ?? 0;
  if (m.map !== (t?.map ?? null) || m.transparent !== fade || Boolean(m.bumpMap) !== Boolean(t && look.bump)) { m.map = t?.map ?? null; m.bumpMap = t && look.bump ? t.bump : null; m.transparent = fade; m.needsUpdate = true; }
  m.bumpScale = look.bump ?? 1; m.opacity = 1 - clear; m.depthWrite = clear < 0.5;
  return clear;
}

// Studs and other surfaces sit just above the top of a block (inlets just under the bottom too).
const covers = new Map();
export function coverSurface(mesh, name, [x, y, z], { Color, Transparency = 0 }, unit = 1) {
  const old = mesh.userData.cover; if (old) { mesh.remove(old); old.geometry.dispose(); mesh.userData.cover = null; }
  const spec = SURFACES[name]; if (!spec || Transparency >= 0.5) return;
  const key = `${name}${Color}`, tile = spec.tile * unit;
  if (!covers.has(key)) { const t = texture(name); if (covers.size > 300) covers.clear(); covers.set(key, new THREE.MeshStandardMaterial({ color: Color, map: t.map, bumpMap: t.bump, bumpScale: spec.bump, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); }
  const g = new THREE.PlaneGeometry(x, z).rotateX(-Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + x / 2) / tile, (p.getZ(i) + z / 2) / tile);
  const cover = new THREE.Mesh(g, covers.get(key)); cover.position.y = y / 2 + 0.004 * unit; cover.receiveShadow = true; cover.raycast = () => {};
  mesh.add(cover); mesh.userData.cover = cover;
}
