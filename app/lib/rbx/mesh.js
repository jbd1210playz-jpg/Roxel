// Reads Roblox's own mesh format, versions 1 to 7. Returns { position, normal, uv, index } for the most detailed level.
import { RbxError } from "./rbxm.js";

const bad = (message = "A mesh in this item is damaged or in a format Roxel can't read.") => { throw new RbxError(message); };
const MAX_FACES = 60000;

function text(data, version) {
  const [, count, ...rest] = data.toString("latin1").split(/\r?\n/), n = Number(count), body = rest.join("");
  if (!Number.isInteger(n) || n < 1) bad();
  if (n > MAX_FACES) bad(`A mesh can have up to ${MAX_FACES.toLocaleString("en-US")} triangles.`);
  const v = [...body.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1].split(",").map(Number));
  if (v.length < n * 9) bad();
  const m = { position: new Float32Array(n * 9), normal: new Float32Array(n * 9), uv: new Float32Array(n * 6), index: new Uint32Array(n * 3) }, half = version === "1.00" ? 0.5 : 1;
  for (let i = 0; i < n * 3; i++) {
    const [p, q, t] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
    for (let a = 0; a < 3; a++) { m.position[i * 3 + a] = p[a] * half; m.normal[i * 3 + a] = q[a]; }
    m.uv[i * 2] = t[0]; m.uv[i * 2 + 1] = 1 - t[1]; m.index[i] = i;
  }
  return m;
}

// Only the first level of detail is kept.
function finish(m, lods) {
  let from = 0, to = m.index.length / 3;
  if (lods?.length >= 2 && lods[1] > lods[0] && lods[1] <= to) [from, to] = lods;
  if (to - from > MAX_FACES) bad(`A mesh can have up to ${MAX_FACES.toLocaleString("en-US")} triangles.`);
  m.index = m.index.slice(from * 3, to * 3);
  const n = m.position.length / 3;
  if (!m.index.length || m.index.some((i) => i >= n) || m.position.some((v) => !Number.isFinite(v))) bad();
  return m;
}

function vertices(data, at, n, size) {
  if (size < 32 || at + n * size > data.length) bad();
  const m = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2) };
  for (let i = 0; i < n; i++) {
    const p = at + i * size;
    for (let a = 0; a < 3; a++) { m.position[i * 3 + a] = data.readFloatLE(p + a * 4); m.normal[i * 3 + a] = data.readFloatLE(p + 12 + a * 4); }
    m.uv[i * 2] = data.readFloatLE(p + 24); m.uv[i * 2 + 1] = data.readFloatLE(p + 28);
  }
  return m;
}
const longs = (data, at, n) => { if (at + n * 4 > data.length) bad(); return Uint32Array.from({ length: n }, (_, i) => data.readUInt32LE(at + i * 4)); };

let decoder;
async function draco(data) {
  decoder ??= import("draco3d").then((d) => (d.default ?? d).createDecoderModule({})).catch((error) => { decoder = undefined; throw error; });
  const d = await decoder, reader = new d.Decoder(), buffer = new d.DecoderBuffer(), mesh = new d.Mesh();
  try {
    buffer.Init(new Int8Array(data.buffer, data.byteOffset, data.length), data.length);
    if (reader.GetEncodedGeometryType(buffer) !== d.TRIANGULAR_MESH || !reader.DecodeBufferToMesh(buffer, mesh).ok()) bad();
    const n = mesh.num_points(), faces = mesh.num_faces(), found = {};
    const all = Array.from({ length: mesh.num_attributes() }, (_, i) => reader.GetAttribute(mesh, i));
    // Named attributes first. Meshes that don't name them keep the order position, normal, texture.
    const pick = (type, wide, taken) => { const id = reader.GetAttributeId(mesh, type); return id >= 0 ? reader.GetAttribute(mesh, id) : all.find((a) => a.num_components() === wide && !taken.includes(a.unique_id())); };
    for (const [key, type, wide] of [["position", d.POSITION, 3], ["normal", d.NORMAL, 3], ["uv", d.TEX_COORD, 2]]) {
      const attribute = pick(type, wide, Object.values(found).map((f) => f.id));
      if (!attribute || attribute.num_components() !== wide) { if (key === "position") bad(); continue; }
      const values = new d.DracoFloat32Array();
      reader.GetAttributeFloatForAllPoints(mesh, attribute, values);
      found[key] = { id: attribute.unique_id(), data: Float32Array.from({ length: n * wide }, (_, i) => values.GetValue(i)) };
      d.destroy(values);
    }
    const index = new Uint32Array(faces * 3), face = new d.DracoInt32Array();
    for (let i = 0; i < faces; i++) { reader.GetFaceFromMesh(mesh, i, face); for (let a = 0; a < 3; a++) index[i * 3 + a] = face.GetValue(a); }
    d.destroy(face);
    return { position: found.position.data, normal: found.normal?.data ?? null, uv: found.uv?.data ?? null, index };
  } finally { d.destroy(mesh); d.destroy(buffer); d.destroy(reader); }
}

async function chunks(data, at) {
  let m, lods;
  while (at + 16 <= data.length) {
    const name = data.toString("latin1", at, at + 8).replace(/\0+$/, ""), version = data.readUInt32LE(at + 8), size = data.readUInt32LE(at + 12), body = data.subarray(at + 16, at + 16 + size);
    if (body.length !== size) bad();
    at += 16 + size;
    if (name === "COREMESH" && version === 1) {
      const n = body.readUInt32LE(0);
      // A vertex is 40 bytes, or 36 without colors. Whichever makes the rest line up is right.
      const wide = [40, 36].find((w) => { const f = 4 + n * w; return f + 4 <= size && f + 4 + body.readUInt32LE(f) * 12 === size; });
      if (!wide) bad();
      m = vertices(body, 4, n, wide);
      m.index = longs(body, 8 + n * wide, body.readUInt32LE(4 + n * wide) * 3);
    } else if (name === "COREMESH" && version === 2) {
      const n = body.readUInt32LE(0);
      if (4 + n > size) bad();
      m = await draco(Buffer.from(body.subarray(4, 4 + n)));
    } else if (name === "LODS" && size >= 7) {
      const n = body.readUInt32LE(3);
      if (n < 100 && 7 + n * 4 <= size) lods = longs(body, 7, n);
    }
  }
  if (!m) bad();
  return finish(m, lods);
}

export async function readMesh(input) {
  const data = Buffer.from(input), version = /^version (\d\.\d\d)/.exec(data.toString("latin1", 0, 12))?.[1];
  if (!version) bad();
  try {
    if (version[0] === "1") return finish(text(data, version));
    const at = data[12] === 13 ? 14 : 13, head = data.readUInt16LE(at);
    if (Number(version[0]) >= 6) return await chunks(data, at);
    if (version[0] === "2" || version[0] === "3") {
      const three = version[0] === "3", size = data[at + 2], levels = three ? data.readUInt16LE(at + 6) : 0, n = data.readUInt32LE(at + (three ? 8 : 4)), faces = data.readUInt32LE(at + (three ? 12 : 8));
      const m = vertices(data, at + head, n, size), after = at + head + n * size;
      m.index = longs(data, after, faces * 3);
      return finish(m, levels ? longs(data, after + faces * 12, levels) : null);
    }
    const n = data.readUInt32LE(at + 4), faces = data.readUInt32LE(at + 8), levels = data.readUInt16LE(at + 12), bones = data.readUInt16LE(at + 14);
    const m = vertices(data, at + head, n, 40), after = at + head + n * 40 + (bones ? n * 8 : 0);
    m.index = longs(data, after, faces * 3);
    return finish(m, levels ? longs(data, after + faces * 12, levels) : null);
  } catch (error) {
    if (error instanceof RbxError || !(error instanceof RangeError)) throw error;
    return bad();
  }
}
