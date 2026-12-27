// Reads Roblox model files: .rbxm (binary) and .rbxmx (XML). Returns the top objects as { class, props, children }.
import { decompress as unzstd } from "fzstd";

export class RbxError extends Error {}
const MAX_CHUNK = 32 * 1024 * 1024, MAX_TOTAL = 64 * 1024 * 1024, MAX_OBJECTS = 20000;
const bad = (message = "This Roblox file is damaged. Save it again in Roblox Studio.") => { throw new RbxError(message); };

function lz4(src, size) {
  const out = Buffer.alloc(size);
  let i = 0, o = 0;
  const more = (n) => { let b; do { if (i >= src.length) bad(); b = src[i++]; n += b; } while (b === 255); return n; };
  while (i < src.length) {
    const token = src[i++];
    let n = token >> 4;
    if (n === 15) n = more(n);
    if (i + n > src.length || o + n > size) bad();
    src.copy(out, o, i, i + n); i += n; o += n;
    if (i >= src.length) break;
    if (i + 2 > src.length) bad();
    const back = src.readUInt16LE(i); i += 2;
    n = token & 15;
    if (n === 15) n = more(n);
    n += 4;
    if (!back || back > o || o + n > size) bad();
    for (; n; n--, o++) out[o] = out[o - back];
  }
  if (o !== size) bad();
  return out;
}

class Reader {
  constructor(data) { this.d = data; this.p = 0; }
  take(n) { if (n < 0 || this.p + n > this.d.length) bad(); this.p += n; return this.d.subarray(this.p - n, this.p); }
  u8() { return this.take(1)[0]; }
  u32() { return this.take(4).readUInt32LE(0); }
  bytes() { return this.take(this.u32()); }
  text() { return this.bytes().toString("utf8"); }
  // Numbers are stored byte by byte: every first byte, then every second byte...
  words(n) { const b = this.take(n * 4), out = new Array(n); for (let i = 0; i < n; i++) out[i] = ((b[i] << 24) | (b[i + n] << 16) | (b[i + 2 * n] << 8) | b[i + 3 * n]) >>> 0; return out; }
  ints(n) { return this.words(n).map((v) => (v >>> 1) ^ -(v & 1)); }
  refs(n) { let at = 0; return this.ints(n).map((v) => (at += v)); }
  floats(n) { const f = new DataView(new ArrayBuffer(4)); return this.words(n).map((v) => { f.setUint32(0, ((v >>> 1) | (v << 31)) >>> 0); return f.getFloat32(0); }); }
  vectors(n) { const x = this.floats(n), y = this.floats(n), z = this.floats(n); return x.map((v, i) => [v, y[i], z[i]]); }
}

const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Right-angle turns are stored as one number. The result is nine numbers, row by row.
function turn(id) {
  const x = AXES[Math.floor((id - 1) / 6)], y = AXES[(id - 1) % 6];
  if (!x || !y) bad();
  const z = cross(x, y);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

const READ = {
  0x01: (r, n) => Array.from({ length: n }, () => r.text()),
  0x02: (r, n) => Array.from(r.take(n), Boolean),
  0x03: (r, n) => r.ints(n),
  0x04: (r, n) => r.floats(n),
  0x0c: (r, n) => r.vectors(n),
  0x0e: (r, n) => r.vectors(n),
  0x10: (r, n) => { const turns = Array.from({ length: n }, () => { const id = r.u8(); if (id) return turn(id); const b = r.take(36); return Array.from({ length: 9 }, (_, i) => b.readFloatLE(i * 4)); }); return r.vectors(n).map((p, i) => ({ p, r: turns[i] })); },
  0x12: (r, n) => r.words(n),
  0x1a: (r, n) => { const b = r.take(n * 3); return Array.from({ length: n }, (_, i) => [b[i] / 255, b[i + n] / 255, b[i + 2 * n] / 255]); },
  // Links to meshes and pictures: which kind each one is, then the links themselves.
  0x22: (r, n) => { const kinds = r.ints(n), links = Array.from({ length: Math.min(r.u32(), n) }, () => r.text()); let i = 0; return kinds.map((k) => (k === 1 ? links[i++] ?? "" : "")); },
};

function readBinary(data) {
  if (data.length < 32) bad();
  const r = new Reader(data), kinds = new Map(), all = new Map();
  r.p = 32;
  let total = 0;
  for (;;) {
    const name = r.take(4).toString("latin1"), packed = r.u32(), size = r.u32();
    r.take(4);
    total += size;
    if (size > MAX_CHUNK || total > MAX_TOTAL) bad("This Roblox file is too big.");
    let body = r.take(packed || size);
    if (packed) {
      try { body = body.readUInt32LE(0) === 0xfd2fb528 ? Buffer.from(unzstd(body, new Uint8Array(size))) : lz4(body, size); } catch (error) { if (error instanceof RbxError) throw error; bad(); }
    }
    if (name === "END\0") break;
    const c = new Reader(body);
    if (name === "INST") {
      const id = c.u32(), type = c.text(); c.u8();
      const count = c.u32();
      if (all.size + count > MAX_OBJECTS) bad("There are too many objects in this file. Save only the accessory.");
      const list = c.refs(count).map((ref) => { const o = { class: type, props: {}, children: [], parent: null }; all.set(ref, o); return o; });
      kinds.set(id, list);
    } else if (name === "PROP") {
      const list = kinds.get(c.u32()), prop = c.text();
      if (!list || c.p >= c.d.length) continue;
      const values = READ[c.u8()]?.(c, list.length);
      if (values) list.forEach((o, i) => { o.props[prop] = values[i]; });
    } else if (name === "PRNT") {
      c.u8();
      const count = c.u32();
      if (count > MAX_OBJECTS) bad();
      const kids = c.refs(count), parents = c.refs(count);
      kids.forEach((k, i) => { const o = all.get(k), p = all.get(parents[i]); if (o && p) { o.parent = p; p.children.push(o); } });
    }
  }
  return check([...all.values()].filter((o) => !o.parent));
}

const ENTITY = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const plain = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e) => (e[0] === "#" ? String.fromCodePoint(Math.min(parseInt(e.slice(/x/i.test(e[1]) ? 2 : 1), /x/i.test(e[1]) ? 16 : 10) || 0, 0x10ffff)) : ENTITY[e] ?? all));

function readXml(text) {
  const root = { tag: "", at: {}, kids: [], text: "" }, stack = [root];
  const token = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<[!?][^>]*>|<\/([\w:]+)\s*>|<([\w:]+)((?:\s+[\w:]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let count = 0;
  for (const m of text.matchAll(token)) {
    const top = stack.at(-1);
    if (m[1] !== undefined) top.text += m[1];
    else if (m[2]) { if (stack.length < 2 || top.tag !== m[2]) bad(); stack.pop(); }
    else if (m[3]) {
      if (++count > 400000 || stack.length > 200) bad("There are too many objects in this file. Save only the accessory.");
      const node = { tag: m[3], at: Object.fromEntries([...m[4].matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1], plain(a[2] ?? a[3])])), kids: [], text: "" };
      top.kids.push(node);
      if (!m[5]) stack.push(node);
    } else if (m[6]) top.text += plain(m[6]);
  }
  const get = (n, tag) => n.kids.find((k) => k.tag === tag), num = (n, tag, or = 0) => { const v = parseFloat(get(n, tag)?.text); return Number.isFinite(v) ? v : or; };
  const value = (n) => {
    switch (n.tag) {
      case "CoordinateFrame": return { p: [num(n, "X"), num(n, "Y"), num(n, "Z")], r: ["R00", "R01", "R02", "R10", "R11", "R12", "R20", "R21", "R22"].map((k, i) => num(n, k, i % 4 ? 0 : 1)) };
      case "Vector3": return [num(n, "X"), num(n, "Y"), num(n, "Z")];
      case "Color3": return n.kids.length ? [num(n, "R"), num(n, "G"), num(n, "B")] : undefined;
      case "Color3uint8": { const v = Number(n.text) >>> 0; return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; }
      case "Content": case "ContentId": return ((get(n, "url") ?? get(n, "uri") ?? get(n, "Uri"))?.text ?? "").trim();
      case "string": return n.text;
      case "bool": return n.text.trim() === "true";
      case "token": case "int": case "float": case "double": return Number(n.text);
      default: return undefined;
    }
  };
  let objects = 0;
  const build = (n, parent) => {
    if (++objects > MAX_OBJECTS) bad("There are too many objects in this file. Save only the accessory.");
    const o = { class: n.at.class ?? "", props: {}, children: [], parent };
    for (const p of get(n, "Properties")?.kids ?? []) { const v = value(p); if (v !== undefined && p.at.name) o.props[p.at.name] = v; }
    o.children = n.kids.filter((k) => k.tag === "Item").map((k) => build(k, o));
    return o;
  };
  const top = get(root, "roblox");
  if (!top) bad();
  return check(top.kids.filter((k) => k.tag === "Item").map((k) => build(k, null)));
}
const check = (tops) => { if (!tops.length) bad("This Roblox file is empty."); return tops; };

export const isRbx = (data) => Buffer.from(data.subarray(0, 512)).toString("latin1").replace(/^\xef\xbb\xbf/, "").trimStart().startsWith("<roblox");
export function readRbx(input) {
  const data = Buffer.from(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength);
  return data.subarray(0, 8).toString("latin1") === "<roblox!" ? readBinary(data) : readXml(data.toString("utf8"));
}
