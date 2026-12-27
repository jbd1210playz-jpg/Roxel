// Turns parts into meshes, for both the editor and the game. Sizes are in studs.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const textures = new Map();
function pattern(name) {
  if (textures.has(name)) return textures.get(name);
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); let n = 11;
  const r = (a) => { n = (n * 48271) % 2147483647; return (n / 2147483647) * a; };
  g.fillStyle = "#e4e4e4"; g.fillRect(0, 0, 256, 256);
  const speck = (count, w, h, low) => { for (let i = 0; i < count; i++) { const v = Math.floor(low + r(255 - low)); g.fillStyle = `rgba(${v},${v},${v},.6)`; g.fillRect(r(256), r(256), w, h()); } };
  if (name === "Grass") speck(6000, 1.6, () => 2 + r(5), 175);
  else if (name === "Wood") { for (let i = 0; i < 90; i++) { const v = Math.floor(170 + r(70)); g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(0, r(256), 256, 1 + r(3)); } g.fillStyle = "#8a8a8a"; for (let i = 0; i < 4; i++) g.fillRect(0, i * 64, 256, 2); }
  else if (name === "Brick") { g.fillStyle = "#a9a9a9"; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { const v = Math.floor(215 + r(35)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } }
  else if (name === "Fabric") for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) { const v = (x + y) % 8 ? 235 : 200; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); }
  else speck(5000, 2, () => 2, 195);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  textures.set(name, t);
  return t;
}
const LOOKS = {
  Plastic: { roughness: 0.55 }, SmoothPlastic: { roughness: 0.3 }, Neon: { roughness: 0.4, glow: 0.75 }, Metal: { roughness: 0.28, metalness: 0.85 }, Glass: { roughness: 0.05, metalness: 0.1 }, Ice: { roughness: 0.12 },
  Wood: { roughness: 0.8, map: 6 }, Grass: { roughness: 0.95, map: 10 }, Concrete: { roughness: 0.95, map: 8 }, Brick: { roughness: 0.9, map: 8 }, Fabric: { roughness: 1, map: 4 },
};

function wedge() {
  const p = [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]];
  const faces = [[0, 1, 5], [0, 5, 4], [3, 4, 5], [3, 5, 2], [0, 3, 2], [0, 2, 1], [0, 4, 3], [1, 2, 5]], pos = [], uv = [];
  for (const f of faces) for (const i of f) { pos.push(...p[i]); uv.push(p[i][0] + 0.5, p[i][2] + 0.5); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}
const shared = {};
const shape = (name) => (shared[name] ??= name === "Ball" ? new THREE.SphereGeometry(0.5, 32, 22) : name === "Cylinder" ? new THREE.CylinderGeometry(0.5, 0.5, 1, 36).rotateZ(Math.PI / 2) : name === "Wedge" ? wedge() : new THREE.BoxGeometry(1, 1, 1));
const RAD = Math.PI / 180;

// Boxes get their own geometry so the texture scale and edges stay right at any size.
function geometry(p) {
  const kind = p.Shape ?? "Block";
  if (kind !== "Block") return [shape(kind), p.Size];
  const [x, y, z] = p.Size.map((v) => Math.max(v, 0.05)), tile = LOOKS[p.Material].map;
  if (!tile) { const small = Math.min(x, y, z); return small > 0.3 && Math.max(x, y, z) < 120 ? [new RoundedBoxGeometry(x, y, z, 2, Math.min(0.1, small * 0.1)), [1, 1, 1]] : [shape("Block"), [x, y, z]]; }
  const g = new THREE.BoxGeometry(x, y, z), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const side = Math.abs(n.getX(i)) > 0.5, top = Math.abs(n.getY(i)) > 0.5; uv.setXY(i, (uv.getX(i) * (side ? z : x)) / tile, (uv.getY(i) * (top ? z : y)) / tile); }
  return [g, [1, 1, 1]];
}

export function dressPart(mesh, p, before = {}) {
  if (p.Size !== before.Size || p.Shape !== before.Shape || p.Material !== before.Material) {
    if (mesh.userData.own) mesh.geometry.dispose();
    const [g, s] = geometry(p);
    mesh.geometry = g; mesh.scale.set(...s.map((v) => Math.max(v, 0.05))); mesh.userData.own = !Object.values(shared).includes(g);
  }
  if (p.Position !== before.Position) mesh.position.set(...p.Position);
  if (p.Orientation !== before.Orientation) mesh.rotation.set(p.Orientation[0] * RAD, p.Orientation[1] * RAD, p.Orientation[2] * RAD, "YXZ");
  if (p.Color !== before.Color || p.Material !== before.Material || p.Transparency !== before.Transparency) {
    const look = LOOKS[p.Material], m = mesh.material, clear = Math.min(1, Math.max(0, p.Material === "Glass" ? Math.max(p.Transparency, 0.45) : p.Transparency));
    m.color.set(p.Color); m.roughness = look.roughness; m.metalness = look.metalness ?? 0; m.emissive.set(look.glow ? p.Color : "#000000"); m.emissiveIntensity = look.glow ?? 0;
    const map = look.map ? pattern(p.Material) : null, fade = clear > 0; if (m.map !== map || m.transparent !== fade) { m.map = map; m.transparent = fade; m.needsUpdate = true; }
    m.opacity = 1 - clear; m.depthWrite = clear < 0.5; mesh.visible = clear < 1; mesh.castShadow = clear < 0.5;
  }
}
export function partMesh(p) {
  const mesh = new THREE.Mesh(undefined, new THREE.MeshStandardMaterial());
  mesh.receiveShadow = true;
  dressPart(mesh, p);
  return mesh;
}

// Sun and sky colors for a time of day.
export function daylight(clock) {
  const h = ((clock % 24) + 24) % 24, height = Math.sin(((h - 6) / 12) * Math.PI), day = Math.min(1, Math.max(0, height * 2.2 + 0.25)), dusk = Math.max(0, 1 - Math.abs(height) * 3.2);
  const mixed = (night, noon, warm) => new THREE.Color(night).lerp(new THREE.Color(noon), day).lerp(new THREE.Color(warm), dusk * 0.6);
  return { day, sky: mixed("#0a1024", "#7db8ea", "#e58a5c"), low: mixed("#1a2340", "#cfe4f4", "#f4b183"), sun: mixed("#5f78b8", "#fff3df", "#ff9d5c"), angle: ((h - 6) / 12) * Math.PI };
}
