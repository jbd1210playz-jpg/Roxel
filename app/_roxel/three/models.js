// Uploaded meshes (.obj or .glb) for accessories, and for body parts from avatars/avatars.json.
import * as THREE from "three";

const ready = new Map(), loading = new Map();
const keyOf = (i) => `${i.type}|${i.mesh_id}|${i.texture_id}`;

// Where each kind of item sits: size to fit, then which edge to line up. [width, height, place(box, group)]
const FIT = {
  hat: [0.3, 0.36, (b, g) => { g.position.y += 0.058 - b.min.y; }],
  hair: [0.27, 0.34, (b, g) => { g.position.y += 0.155 - b.max.y; }],
  face: [0.19, 0.2, (b, g) => { g.position.y += 0.015 - (b.min.y + b.max.y) / 2; g.position.z += 0.122 - b.max.z; }],
  glasses: [0.24, 0.1, (b, g) => { g.position.y += 0.033 - (b.min.y + b.max.y) / 2; g.position.z += 0.128 - b.max.z; }],
  back: [0.75, 0.8, (b, g) => { g.position.y += 0.32 - (b.min.y + b.max.y) / 2; g.position.z += -0.125 - b.max.z; }],
};
// Body parts are made as tall as the part they replace and line up with its joint: [tallest width, height, bottom].
const PART_FIT = { head: [0.27, 0.232, -0.093], torso: [0.52, 0.54, 0], arm: [0.2, 0.52, -0.49], leg: [0.24, 0.76, -0.76] };
// Items from Roblox files already know their place: how big a stud is here, and how high the middle of the head or torso is.
const ROBLOX = { head: [0.188, 0.02], chest: [0.25, 0.27] };
const partFit = (type) => PART_FIT[type.replace(/[LR]$/, "")];
const fits = (type) => Boolean(FIT[type] || partFit(type));

async function load(item) {
  const file = await fetch(`/api/assets/${item.mesh_id}`);
  if (!file.ok) throw new Error(`mesh ${file.status}`);
  const data = await file.arrayBuffer(), glb = new DataView(data).getUint32(0, true) === 0x46546c67;
  let root, on;
  if (glb) {
    const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
    const model = await new GLTFLoader().parseAsync(data, "");
    root = model.scene; on = model.asset.extras?.roxel;
  } else {
    const { OBJLoader } = await import("three/examples/jsm/loaders/OBJLoader.js");
    root = new OBJLoader().parse(new TextDecoder().decode(data));
    root.rotation.y = Math.PI; // OBJ exports usually face away from us
  }
  let map = null;
  if (item.texture_id) {
    map = await new THREE.TextureLoader().loadAsync(`/api/assets/${item.texture_id}`);
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = !glb; map.anisotropy = 4;
  }
  const holder = new THREE.Group();
  holder.add(root);
  root.traverse((m) => {
    if (!m.isMesh) return;
    if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
    m.castShadow = m.receiveShadow = true;
    if (map || !glb) m.material = new THREE.MeshStandardMaterial({ map, color: map ? "#ffffff" : "#b8bdc6", roughness: 0.6, alphaTest: map ? 0.4 : 0, side: THREE.DoubleSide });
  });
  const box = new THREE.Box3().setFromObject(holder), size = box.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.x) || size.length() === 0) throw new Error("empty mesh");
  const part = partFit(item.type);
  if (part) { // full height always, so it meets the parts next to it; only squeezed if it's very wide
    const [wide, high, bottom] = part, mid = box.getCenter(new THREE.Vector3()), up = high / size.y, across = Math.min(up, wide / Math.max(size.x, size.z));
    const inner = new THREE.Group(); inner.add(root); root.position.sub(mid); inner.scale.set(across, up, across); inner.position.y = bottom + high / 2; holder.add(inner);
    return holder;
  }
  if (ROBLOX[on]) { const [scale, y] = ROBLOX[on]; root.scale.setScalar(scale); root.position.y = y; return holder; }
  const [wide, high, place] = FIT[item.type];
  root.scale.multiplyScalar(Math.min(wide / Math.max(size.x, size.z), high / size.y));
  box.setFromObject(holder);
  const mid = box.getCenter(new THREE.Vector3());
  root.position.x -= mid.x; root.position.z -= mid.z;
  place(new THREE.Box3().setFromObject(holder), root);
  return holder;
}

export async function loadModels(items) {
  await Promise.all(items.filter((i) => i.mesh_id && fits(i.type) && !ready.has(keyOf(i))).map((i) => {
    const key = keyOf(i);
    if (!loading.has(key)) loading.set(key, load(i).then((m) => ready.set(key, m)).catch((error) => { console.warn("Could not load item model:", error.message); }).finally(() => loading.delete(key)));
    return loading.get(key);
  }));
}
// How far an uploaded accessory reaches on a standing figure: its top, its bottom, and sideways.
const STANDS = { head: [1.387, 1.5], chest: [0.836, 1] };
export function extent(item) {
  const m = FIT[item.type] && ready.get(keyOf(item));
  if (!m) return null;
  const [y, scale] = STANDS[item.type === "back" ? "chest" : "head"], b = new THREE.Box3().setFromObject(m);
  return { top: y + b.max.y * scale, low: y + b.min.y * scale, out: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * scale };
}
export const model = (item) => ready.get(keyOf(item))?.clone() ?? null;
