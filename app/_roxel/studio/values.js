// Value types that scripts use. Plain classes; the Lua side only ever reaches what "read" allows.
export class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  static from([x, y, z]) { return new V3(x, y, z); }
  get list() { return [this.x, this.y, this.z]; }
  plus(o, k = 1) { return new V3(this.x + o.x * k, this.y + o.y * k, this.z + o.z * k); }
  times(o) { return o instanceof V3 ? new V3(this.x * o.x, this.y * o.y, this.z * o.z) : new V3(this.x * o, this.y * o, this.z * o); }
  get size() { return Math.hypot(this.x, this.y, this.z); }
  toString() { return this.list.map((v) => +v.toFixed(3)).join(", "); }
}
export class C3 {
  constructor(r = 0, g = 0, b = 0) { this.r = r; this.g = g; this.b = b; }
  static hex(h) { return new C3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)); }
  get hex() { return `#${[this.r, this.g, this.b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`; }
  toString() { return [this.r, this.g, this.b].map((v) => +v.toFixed(3)).join(", "); }
}
export class U2 {
  constructor(a = 0, b = 0, c = 0, d = 0) { this.list = [a, b, c, d]; }
  toString() { const [a, b, c, d] = this.list; return `{${a}, ${b}}, {${c}, ${d}}`; }
}
export class CF { // position and turn (degrees)
  constructor(p = new V3(), turn = new V3()) { this.p = p; this.turn = turn; }
  toString() { return `${this.p}`; }
}
export class TweenSpec { constructor(time = 1, style = "Quad", way = "Out", repeat = 0, reverses = false) { Object.assign(this, { time, style, way, repeat, reverses }); } toString() { return "TweenInfo"; } }

const num = (v, what = "a number") => { const n = typeof v === "string" ? Number(v) : v; if (typeof n !== "number" || Number.isNaN(n)) throw new Error(`expected ${what}, got ${v === undefined || v === null ? "nil" : typeof v}`); return n; };
const nums = (a) => a.map((v) => num(v ?? 0));
export { num };

export const LIBS = {
  Vector3: { new: (...a) => new V3(...nums(a)), zero: new V3(), one: new V3(1, 1, 1), xAxis: new V3(1), yAxis: new V3(0, 1), zAxis: new V3(0, 0, 1) },
  Vector2: { new: (x, y) => new V3(num(x ?? 0), num(y ?? 0), 0) },
  Color3: {
    new: (...a) => new C3(...nums(a)), fromRGB: (r, g, b) => new C3(num(r ?? 0) / 255, num(g ?? 0) / 255, num(b ?? 0) / 255),
    fromHSV: (h, s, v) => { const f = (n) => { const k = (n + num(h) * 6) % 6; return num(v) - num(v) * num(s) * Math.max(0, Math.min(k, 4 - k, 1)); }; return new C3(f(5), f(3), f(1)); },
    fromHex: (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) throw new Error("expected a hex color"); return C3.hex(`#${m[1]}`); },
  },
  UDim2: { new: (...a) => new U2(...nums(a)), fromScale: (x, y) => new U2(num(x), 0, num(y), 0), fromOffset: (x, y) => new U2(0, num(x), 0, num(y)) },
  CFrame: { new: (a, b, c) => (a instanceof V3 ? new CF(a) : new CF(new V3(num(a ?? 0), num(b ?? 0), num(c ?? 0)))), Angles: (x, y, z) => new CF(new V3(), new V3(num(x ?? 0), num(y ?? 0), num(z ?? 0)).times(180 / Math.PI)) },
  TweenInfo: { new: (...a) => new TweenSpec(...a.map((v) => v ?? undefined)) },
};

export function readValue(v, key) {
  if (v instanceof V3) {
    switch (key) {
      case "X": case "x": return v.x; case "Y": case "y": return v.y; case "Z": case "z": return v.z;
      case "Magnitude": case "magnitude": return v.size; case "Unit": case "unit": return v.size ? v.times(1 / v.size) : new V3();
      case "Dot": return (s, o) => s.x * o.x + s.y * o.y + s.z * o.z; case "Cross": return (s, o) => new V3(s.y * o.z - s.z * o.y, s.z * o.x - s.x * o.z, s.x * o.y - s.y * o.x);
      case "Lerp": return (s, o, t) => s.plus(o.plus(s, -1), num(t));
    }
  } else if (v instanceof C3) {
    if (key === "R" || key === "G" || key === "B") return v[key.toLowerCase()];
    if (key === "Lerp") return (s, o, t) => new C3(s.r + (o.r - s.r) * t, s.g + (o.g - s.g) * t, s.b + (o.b - s.b) * t);
    if (key === "ToHex") return (s) => s.hex.slice(1);
  } else if (v instanceof CF) { if (key === "Position" || key === "p") return v.p; if (key === "X" || key === "Y" || key === "Z") return v.p[key.toLowerCase()]; }
  return undefined;
}
export function arithmetic(op, a, b) {
  if (a instanceof CF || b instanceof CF) {
    if (op === "+" && b instanceof V3) return new CF(a.p.plus(b), a.turn); if (op === "-" && b instanceof V3) return new CF(a.p.plus(b, -1), a.turn);
    if (op === "*" && a instanceof CF && b instanceof CF) { // turn b's offset by a's yaw, which covers the common uses
      const t = (a.turn.y * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return new CF(a.p.plus(new V3(b.p.x * c + b.p.z * s, b.p.y, -b.p.x * s + b.p.z * c)), a.turn.plus(b.turn));
    }
  } else if (a instanceof V3 || b instanceof V3) {
    if (op === "neg") return a.times(-1);
    if (op === "*") return a instanceof V3 ? a.times(b instanceof V3 ? b : num(b)) : b.times(num(a));
    if (op === "/" && a instanceof V3) return b instanceof V3 ? new V3(a.x / b.x, a.y / b.y, a.z / b.z) : a.times(1 / num(b));
    if (a instanceof V3 && b instanceof V3) { if (op === "+") return a.plus(b); if (op === "-") return a.plus(b, -1); }
  }
  throw new Error("these values can't be used together in math");
}
