// Turns a Roblox accessory or part into one .glb that Roxel can draw.
// 1 unit in the result is 1 stud, facing +z, measured from the middle of the head or the torso.
import { RbxError, readRbx } from "./rbxm.js";
import { readMesh } from "./mesh.js";

const bad = (message) => { throw new RbxError(message); };
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const spin = (r, v) => [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]];
const times = (a, b) => ({ p: spin(a.r, b.p).map((v, i) => v + a.p[i]), r: [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => a.r[y * 3] * b.r[x] + a.r[y * 3 + 1] * b.r[3 + x] + a.r[y * 3 + 2] * b.r[6 + x])) });
const undo = ({ p, r }) => { const t = [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]]; return { p: spin(t, p).map((v) => -v), r: t }; };
const HERE = { p: [0, 0, 0], r: I };

// Where Roblox puts each attachment, from the middle of the head or torso, and which Roxel slot it goes in.
const SPOTS = {
  HatAttachment: ["head", [0, 0.6, 0], "hat"], HairAttachment: ["head", [0, 0.6, 0], "hair"], FaceFrontAttachment: ["head", [0, 0, -0.6], "glasses"], FaceCenterAttachment: ["head", [0, 0, 0], "glasses"],
  NeckAttachment: ["chest", [0, 1, 0], "back"], BodyFrontAttachment: ["chest", [0, 0, -0.5], "back"], BodyBackAttachment: ["chest", [0, 0, 0.5], "back"],
  LeftCollarAttachment: ["chest", [-1, 1, 0], "back"], RightCollarAttachment: ["chest", [1, 1, 0], "back"], LeftShoulderAttachment: ["chest", [-1.1, 1, 0], "back"], RightShoulderAttachment: ["chest", [1.1, 1, 0], "back"],
  WaistFrontAttachment: ["chest", [0, -1, -0.5], "back"], WaistCenterAttachment: ["chest", [0, -1, 0], "back"], WaistBackAttachment: ["chest", [0, -1, 0.5], "back"],
};
const KINDS = { 1: "hat", 2: "hair", 3: "glasses", 4: "back", 5: "back", 6: "back", 7: "back", 8: "back" }; // Enum.AccessoryType. 9 and up is clothing.
const WEARABLE = ["Accessory", "Accoutrement", "Hat"], PARTS = ["Part", "MeshPart", "WedgePart", "CornerWedgePart"], UNIONS = ["UnionOperation", "NegateOperation", "IntersectOperation"];

const link = (o, ...names) => names.map((n) => o?.props[n]).find((v) => typeof v === "string" && v) ?? "";
const within = (o) => o.children.flatMap((c) => [c, ...within(c)]);
const child = (o, type) => o.children.find((c) => c.class === type);
const nameOf = (o) => String(o.props.Name ?? o.class).slice(0, 50);
function idOf(text, what) {
  if (!text) return null;
  if (/^rbxasset:/i.test(text)) return bad(`${what} is built into Roblox, so it can't be used outside it. Use your own.`);
  const id = /(?:^rbxassetid:\/\/|[?&]id=)(\d{1,18})/i.exec(text)?.[1] ?? /^\d{1,18}$/.exec(text)?.[0];
  return id ?? bad(`${what} has a link Roxel doesn't understand.`);
}

// Reads the file and lists what it needs, without downloading anything.
// body: it's a body part, so it doesn't need an accessory or an attachment, and a head made of Roblox's built-in shape becomes a ball.
export function plan(data, { body = false } = {}) {
  const tops = readRbx(data), all = tops.flatMap((o) => [o, ...within(o)]);
  const worn = all.filter((o) => WEARABLE.includes(o.class));
  if (worn.length > 1) bad("There's more than one accessory in this file. Save them one at a time.");
  const root = worn[0], pool = root ? within(root) : all;
  if (root?.props.AccessoryType >= 9) bad("This is Roblox layered clothing, which needs Roblox's own stretchy body. Only hats, hair, face, neck, shoulder, front, back and waist accessories work.");
  if (pool.some((o) => UNIONS.includes(o.class))) bad("Roxel can't read unions. In Roblox Studio, right-click it, choose Export Selection, and upload the .obj it makes.");
  const parts = pool.filter((o) => PARTS.includes(o.class) && !(o.props.Transparency >= 0.99));
  if (!parts.length) bad("There's no part or mesh to show in this file.");
  if (parts.length > 60) bad("An item can have up to 60 parts.");
  const handle = pool.find((o) => PARTS.includes(o.class) && nameOf(o) === "Handle") ?? parts[0];
  const point = root && handle.children.find((c) => c.class === "Attachment" && SPOTS[c.props.Name]), spot = point && SPOTS[point.props.Name];
  const base = undo(times(handle.props.CFrame ?? HERE, point?.props.CFrame ?? HERE));

  const pieces = parts.map((o) => {
    const mesh = child(o, "SpecialMesh") ?? child(o, "FileMesh"), size = o.props.size ?? o.props.Size ?? [1, 1, 1], name = `"${nameOf(o)}"`;
    const piece = { at: times(base, o.props.CFrame ?? HERE), size, move: [0, 0, 0], color: o.props.Color3uint8 ?? o.props.Color ?? [0.64, 0.64, 0.65], mesh: null, texture: null };
    if (o.class === "MeshPart") {
      piece.mesh = idOf(link(o, "MeshContent", "MeshId", "MeshID"), `The mesh on ${name}`) ?? bad(`${name} has no mesh picked.`);
      piece.from = o.props.InitialSize ?? null;
      piece.texture = idOf(link(child(o, "SurfaceAppearance"), "ColorMapContent", "ColorMap") || link(o, "TextureContent", "TextureID", "TextureId"), `The texture on ${name}`);
      return piece;
    }
    if (mesh) {
      const kind = mesh.class === "FileMesh" ? 5 : mesh.props.MeshType ?? 5, scale = mesh.props.Scale ?? [1, 1, 1];
      piece.move = mesh.props.Offset ?? [0, 0, 0];
      if (kind === 5) {
        piece.mesh = idOf(link(mesh, "MeshContent", "MeshId"), `The mesh on ${name}`) ?? bad(`${name} has no mesh picked.`);
        piece.texture = idOf(link(mesh, "TextureContent", "TextureId"), `The texture on ${name}`);
        piece.scale = scale;
        return piece;
      }
      if (kind === 0 && !body) bad(`${name} uses Roblox's built-in head shape, so it can't be used here. Use your own mesh.`);
      piece.size = size.map((v, i) => v * scale[i]);
      if (kind === 0) piece.size = Array(3).fill(Math.min(...piece.size));
      piece.shape = { 0: "ball", 2: "wedge", 3: "ball", 4: "cylinder" }[kind] ?? "block";
      return piece;
    }
    piece.shape = o.class === "WedgePart" ? "wedge" : o.class === "CornerWedgePart" ? "corner" : { 0: "ball", 2: "cylinder", 3: "wedge", 4: "corner" }[o.props.shape ?? o.props.Shape] ?? "block";
    if (piece.shape === "ball") piece.size = Array(3).fill(Math.min(...size)); // a ball part stays round
    return piece;
  });
  const numbers = pieces.flatMap((p) => [...p.at.p, ...p.at.r, ...p.size, ...p.move, ...p.color, ...(p.scale ?? []), ...(p.from ?? [])]);
  if (numbers.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e5)) bad("This Roblox file is damaged. Save it again in Roblox Studio.");
  return {
    name: root ? nameOf(root) : nameOf(tops[0]), type: spot?.[2] ?? KINDS[root?.props.AccessoryType] ?? null, on: spot?.[0] ?? null, shift: spot?.[1] ?? [0, 0, 0], pieces,
    meshes: [...new Set(pieces.map((p) => p.mesh).filter(Boolean))], textures: [...new Set(pieces.map((p) => p.texture).filter(Boolean))],
  };
}

// ---- simple shapes, 1 stud across ----
function flat(faces) {
  const m = { position: [], normal: [], uv: [], index: [] };
  for (const f of faces) {
    const [a, b, c] = f, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n), at = m.position.length / 3;
    f.forEach((p, i) => { m.position.push(...p); m.normal.push(...n.map((v) => v / l)); m.uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); });
    for (let i = 1; i < f.length - 1; i++) m.index.push(at, at + i, at + i + 1);
  }
  return m;
}
function round(rings, sides, at) { // at(row, angle) gives [position, normal]
  const m = { position: [], normal: [], uv: [], index: [] };
  for (let y = 0; y <= rings; y++) for (let x = 0; x <= sides; x++) { const [p, n] = at(y / rings, (x / sides) * Math.PI * 2); m.position.push(...p); m.normal.push(...n); m.uv.push(x / sides, y / rings); }
  for (let y = 0; y < rings; y++) for (let x = 0; x < sides; x++) { const a = y * (sides + 1) + x, b = a + sides + 1; m.index.push(a, a + 1, b, b, a + 1, b + 1); }
  return m;
}
const h = 0.5, V = (x, y, z) => [x * h, y * h, z * h];
const SHAPES = {
  block: () => flat([[V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), V(-1, 1, 1)], [V(1, -1, -1), V(-1, -1, -1), V(-1, 1, -1), V(1, 1, -1)], [V(1, -1, 1), V(1, -1, -1), V(1, 1, -1), V(1, 1, 1)], [V(-1, -1, -1), V(-1, -1, 1), V(-1, 1, 1), V(-1, 1, -1)], [V(-1, 1, 1), V(1, 1, 1), V(1, 1, -1), V(-1, 1, -1)], [V(-1, -1, -1), V(1, -1, -1), V(1, -1, 1), V(-1, -1, 1)]]),
  wedge: () => flat([[V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), V(-1, 1, 1)], [V(-1, -1, -1), V(1, -1, -1), V(1, -1, 1), V(-1, -1, 1)], [V(1, -1, -1), V(-1, -1, -1), V(-1, 1, 1), V(1, 1, 1)], [V(1, -1, 1), V(1, -1, -1), V(1, 1, 1)], [V(-1, -1, -1), V(-1, -1, 1), V(-1, 1, 1)]]),
  corner: () => flat([[V(-1, -1, -1), V(1, -1, -1), V(1, -1, 1), V(-1, -1, 1)], [V(1, -1, -1), V(-1, -1, -1), V(1, 1, -1)], [V(1, -1, 1), V(1, -1, -1), V(1, 1, -1)], [V(-1, -1, -1), V(-1, -1, 1), V(1, 1, -1)], [V(-1, -1, 1), V(1, -1, 1), V(1, 1, -1)]]),
  ball: () => round(16, 28, (v, a) => { const s = Math.sin(v * Math.PI), n = [s * Math.cos(a), Math.cos(v * Math.PI), -s * Math.sin(a)]; return [n.map((x) => x * h), n]; }),
  cylinder: () => { // lies along x
    const side = round(1, 28, (v, a) => { const n = [0, Math.cos(a), Math.sin(a)]; return [[h - v, n[1] * h, n[2] * h], n]; });
    for (const s of [1, -1]) { const at = side.position.length / 3; side.position.push(s * h, 0, 0); side.normal.push(s, 0, 0); side.uv.push(0.5, 0.5); for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2; side.position.push(s * h, Math.cos(a) * h, Math.sin(a) * h); side.normal.push(s, 0, 0); side.uv.push(0.5, 0.5); if (i) side.index.push(at, ...(s > 0 ? [at + i, at + i + 1] : [at + i + 1, at + i])); } }
    return side;
  },
};

function smooth(m) {
  const n = new Float32Array(m.position.length), P = m.position;
  for (let i = 0; i < m.index.length; i += 3) {
    const [a, b, c] = [m.index[i] * 3, m.index[i + 1] * 3, m.index[i + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), w = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]].forEach((v, k) => { n[a + k] += v; n[b + k] += v; n[c + k] += v; });
  }
  return n;
}

// Puts a piece where it belongs and turns it to face +z.
function place(m, piece, shift) {
  let scale = piece.size, middle = [0, 0, 0];
  if (piece.mesh) {
    if (piece.scale) scale = piece.scale;
    else {
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < m.position.length; i++) { const a = i % 3; low[a] = Math.min(low[a], m.position[i]); high[a] = Math.max(high[a], m.position[i]); }
      const from = piece.from?.every((v) => v > 0) ? piece.from : high.map((v, a) => v - low[a]);
      if (!piece.from) middle = high.map((v, a) => (v + low[a]) / 2);
      scale = piece.size.map((v, a) => (from[a] > 1e-6 ? v / from[a] : 1));
    }
  }
  const N = m.normal ?? smooth(m), count = m.position.length / 3, position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const p = spin(piece.at.r, [0, 1, 2].map((a) => (m.position[i * 3 + a] - middle[a]) * scale[a] + piece.move[a])).map((v, a) => v + piece.at.p[a] + shift[a]);
    const n = spin(piece.at.r, [0, 1, 2].map((a) => N[i * 3 + a] / (scale[a] || 1))), l = Math.hypot(...n) || 1;
    position.set([-p[0], p[1], -p[2]], i * 3); normal.set(l > 0 && n.some(Boolean) ? [-n[0] / l, n[1] / l, -n[2] / l] : [0, 1, 0], i * 3);
  }
  const index = Uint32Array.from(m.index);
  if (scale[0] * scale[1] * scale[2] < 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  return { position, normal, uv: m.uv ? Float32Array.from(m.uv) : null, index };
}

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function glb(pieces, pictures, extras) {
  const json = { asset: { version: "2.0", generator: "Roxel", extras }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [] }], materials: [], accessors: [], bufferViews: [], buffers: [{}] }, blobs = [];
  let size = 0;
  const view = (data, target) => { const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength); json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...(target && { target }) }); const pad = (4 - (b.length % 4)) % 4; blobs.push(b, Buffer.alloc(pad)); size += b.length + pad; return json.bufferViews.length - 1; };
  const accessor = (data, type, wide, componentType, target, extra) => { json.accessors.push({ bufferView: view(data, target), componentType, count: data.length / wide, type, ...extra }); return json.accessors.length - 1; };
  const images = new Map();
  for (const [id, { data, mime }] of pictures) { (json.images ??= []).push({ bufferView: view(data), mimeType: mime }); (json.textures ??= []).push({ source: json.images.length - 1 }); images.set(id, json.textures.length - 1); }
  for (const p of pieces) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    p.position.forEach((v, i) => { min[i % 3] = Math.min(min[i % 3], v); max[i % 3] = Math.max(max[i % 3], v); });
    const attributes = { POSITION: accessor(p.position, "VEC3", 3, 5126, 34962, { min, max }), NORMAL: accessor(p.normal, "VEC3", 3, 5126, 34962) };
    if (p.uv) attributes.TEXCOORD_0 = accessor(p.uv, "VEC2", 2, 5126, 34962);
    const picture = p.uv ? images.get(p.texture) : undefined;
    json.materials.push({ doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.6, ...(picture === undefined ? { baseColorFactor: [...p.color.map(linear), 1] } : { baseColorTexture: { index: picture } }) }, ...(picture !== undefined && { alphaMode: "MASK", alphaCutoff: 0.4 }) });
    json.meshes[0].primitives.push({ attributes, indices: accessor(p.index, "SCALAR", 1, 5125, 34963), material: json.materials.length - 1 });
  }
  json.buffers[0].byteLength = size;
  let head = Buffer.from(JSON.stringify(json)); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
  const top = Buffer.alloc(20), mid = Buffer.alloc(8);
  top.writeUInt32LE(0x46546c67, 0); top.writeUInt32LE(2, 4); top.writeUInt32LE(28 + head.length + size, 8); top.writeUInt32LE(head.length, 12); top.writeUInt32LE(0x4e4f534a, 16);
  mid.writeUInt32LE(size, 0); mid.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([top, head, mid, ...blobs]);
}

export function pictureType(data) {
  const head = Buffer.from(data.subarray(0, 12)).toString("latin1");
  return head.startsWith("\x89PNG") ? "image/png" : head.startsWith("\xff\xd8\xff") ? "image/jpeg" : null;
}

export const MAX_GLB = 3 * 1024 * 1024;
// files: a Map from asset number to its bytes.
export async function build(planned, files) {
  const pieces = [], pictures = new Map(), meshes = new Map();
  for (const id of planned.meshes) meshes.set(id, await readMesh(files.get(id)));
  for (const id of planned.textures) { const data = files.get(id), mime = pictureType(data); if (!mime) bad("A texture in this item isn't a PNG or JPG."); pictures.set(id, { data, mime }); }
  for (const p of planned.pieces) pieces.push({ ...place(p.mesh ? meshes.get(p.mesh) : SHAPES[p.shape](), p, planned.shift), color: p.color, texture: p.texture });
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) p.position.forEach((v, i) => { low[i % 3] = Math.min(low[i % 3], v); high[i % 3] = Math.max(high[i % 3], v); });
  const wide = Math.max(...high.map((v, i) => v - low[i]));
  if (!(wide > 0.01) || (planned.on && wide > 16)) bad(wide > 16 ? "This item is over 16 studs. Make it smaller first." : "This item is too small to see.");
  const out = glb(pieces, pictures, planned.on ? { roxel: planned.on } : {});
  if (out.length > MAX_GLB) bad("This item is over 3 MB with its textures. Use smaller textures, such as 512 by 512.");
  return out;
}
