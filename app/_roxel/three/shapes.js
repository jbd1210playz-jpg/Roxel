// Geometry helpers for the Roxel figure. Everything is generated in code.
import * as THREE from "three";

const cache = new Map();
export const cached = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, c, d, t) => {
  // Catmull-Rom, so a few key rings give a smooth body.
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
};

// keys: [[y, halfWidth, halfDepth, zOffset], ...] from bottom to top
export function ringAt(keys, y) {
  let i = 0;
  while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
  const [k0, k1, k2, k3] = [keys[Math.max(i - 1, 0)], keys[i], keys[i + 1], keys[Math.min(i + 2, keys.length - 1)]];
  const t = Math.min(Math.max((y - k1[0]) / (k2[0] - k1[0]), 0), 1);
  return [1, 2, 3].map((n) => (n < 3 ? Math.max(mix(k0[n], k1[n], k2[n], k3[n], t), 0.0001) : lerp(k1[3] ?? 0, k2[3] ?? 0, t)));
}

const pow = (v, p) => Math.sign(v) * Math.abs(v) ** p;

// Turns a point function (u around, v along; both 0..1) into a smooth surface.
export function surface(point, nu, nv, { closed = true } = {}) {
  const pos = [], uv = [], index = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    pos.push(...point(i / nu, j / nv));
    uv.push(i / nu, j / nv);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    index.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  if (closed) {
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1), b = a + nu;
      const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

// A body part lofted through rings. u = 0 is the back, u = 0.5 the front.
export function loft(keys, { off = 0, from, to, square = 2.2, folds = 0, nu = 40, nv = 28 } = {}) {
  const y0 = from ?? keys[0][0], y1 = to ?? keys[keys.length - 1][0];
  return surface((u, v) => {
    const y = lerp(y0, y1, v), a = u * Math.PI * 2;
    const [rx, rz, z] = ringAt(keys, y);
    const o = off + folds * (Math.sin(a * 5 + y * 40) * 0.5 + Math.sin(a * 3 - y * 63) * 0.5);
    return [-pow(Math.sin(a), 2 / square) * (rx + o), y, z - pow(Math.cos(a), 2 / square) * (rz + o)];
  }, nu, nv);
}

// A tapered limb hanging from its joint at y = 0. bulge: [position 0..1, extra radius]
export function limb(r0, r1, len, bulge = [0.35, 0], { from = 0, to = 1, caps = true, folds = 0 } = {}) {
  const pts = [];
  const r = (t) => lerp(r0, r1, t) + bulge[1] * Math.exp(-(((t - bulge[0]) / 0.28) ** 2));
  if (caps && from === 0) for (let i = 0; i < 8; i++) pts.push([r(0) * Math.sin((i / 8) * Math.PI / 2), r(0) * Math.cos((i / 8) * Math.PI / 2)]);
  for (let i = 0; i <= 18; i++) { const t = lerp(from, to, i / 18); pts.push([r(t), -t * len]); }
  if (caps && to === 1) for (let i = 1; i <= 8; i++) pts.push([r(1) * Math.cos((i / 8) * Math.PI / 2), -len - r(1) * Math.sin((i / 8) * Math.PI / 2)]);
  return surface((u, v) => {
    const f = (1 - v) * (pts.length - 1), i = Math.min(Math.floor(f), pts.length - 2), a = u * Math.PI * 2;
    const rad = lerp(pts[i][0], pts[i + 1][0], f - i), y = lerp(pts[i][1], pts[i + 1][1], f - i);
    const o = rad + folds * (Math.sin(y * 85 + a * 2) * 0.6 + Math.sin(y * 47 - a * 3) * 0.6);
    return [-Math.sin(a) * o, y, -Math.cos(a) * o];
  }, 28, 40);
}
