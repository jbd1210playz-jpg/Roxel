// Makes the 3D files of the two example avatars (Rusty Robot and Mossy Golem). Only needed to change them.
import { mkdir, writeFile } from "node:fs/promises";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const OUT = new URL("../avatars/files/", import.meta.url);
const rgb = (hex) => new THREE.Color(hex).toArray();

// parts: [geometry, material name, position, rotation]
async function save(name, looks, parts) {
  const groups = {};
  for (const [geometry, look, p = [0, 0, 0], r = [0, 0, 0]] of parts) {
    const g = (geometry.index ? geometry.toNonIndexed() : geometry.clone()); g.deleteAttribute("uv");
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)));
    (groups[look] ??= []).push(g);
  }
  const chunks = [], views = [], accessors = [], primitives = [], materials = []; let size = 0;
  const put = (array, count) => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < array.length; i++) { min[i % 3] = Math.min(min[i % 3], array[i]); max[i % 3] = Math.max(max[i % 3], array[i]); }
    const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength); views.push({ buffer: 0, byteOffset: size, byteLength: b.length }); chunks.push(b); size += b.length;
    accessors.push({ bufferView: views.length - 1, componentType: 5126, count, type: "VEC3", min, max }); return accessors.length - 1;
  };
  for (const [look, list] of Object.entries(groups)) {
    const g = mergeGeometries(list), n = g.attributes.position.count, [color, metalness = 0, roughness = 0.6, glow = 0] = looks[look];
    materials.push({ name: look, pbrMetallicRoughness: { baseColorFactor: [...rgb(color), 1], metallicFactor: metalness, roughnessFactor: roughness }, ...(glow && { emissiveFactor: rgb(color).map((v) => v * glow) }) });
    primitives.push({ attributes: { POSITION: put(new Float32Array(g.attributes.position.array), n), NORMAL: put(new Float32Array(g.attributes.normal.array), n) }, material: materials.length - 1 });
  }
  let json = Buffer.from(JSON.stringify({ asset: { version: "2.0", generator: "Roxel" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives }], materials, accessors, bufferViews: views, buffers: [{ byteLength: size }] }));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const word = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeUInt32LE(x, i * 4)); return b; };
  const file = new URL(name, OUT); await mkdir(new URL(".", file), { recursive: true });
  await writeFile(file, Buffer.concat([word(0x46546c67, 2, 28 + json.length + size, json.length, 0x4e4f534a), json, word(size, 0x004e4942), ...chunks]));
}
const box = (x, y, z, r = 0.02) => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2, y / 2, z / 2)), tube = (r, h, r2 = r) => new THREE.CylinderGeometry(r, r2, h, 18), ball = (r) => new THREE.SphereGeometry(r, 18, 12);
const flat = Math.PI / 2;

const robot = { steel: ["#9aa6b4", 0.6, 0.42], rust: ["#b0643a", 0.35, 0.7], dark: ["#2f343c", 0.4, 0.5], light: ["#6be0ff", 0, 0.3, 0.9], red: ["#ff5a4a", 0, 0.4, 0.7] };
await save("rusty-robot/head.glb", robot, [
  [box(0.34, 0.27, 0.28, 0.035), "steel"], [box(0.28, 0.12, 0.03, 0.012), "dark", [0, 0.03, 0.137]], [ball(0.036), "light", [-0.07, 0.035, 0.145]], [ball(0.036), "light", [0.07, 0.035, 0.145]],
  ...[-0.06, -0.02, 0.02, 0.06].map((x) => [box(0.018, 0.04, 0.02, 0.004), "dark", [x, -0.08, 0.137]]), [box(0.35, 0.03, 0.29, 0.008), "rust", [0, 0.115, 0]],
  ...[-1, 1].map((s) => [tube(0.045, 0.04), "rust", [s * 0.18, 0.01, 0], [0, 0, flat]]), [tube(0.008, 0.09), "dark", [0, 0.17, 0]], [ball(0.024), "red", [0, 0.22, 0]]]);
await save("rusty-robot/torso.glb", robot, [
  [box(0.4, 0.4, 0.22, 0.03), "steel", [0, 0.07, 0]], [box(0.34, 0.08, 0.18, 0.02), "dark", [0, -0.15, 0]], [box(0.38, 0.1, 0.21, 0.025), "rust", [0, -0.22, 0]], [box(0.24, 0.16, 0.02, 0.01), "dark", [0, 0.1, 0.112]],
  ...[-0.07, 0, 0.07].map((x, i) => [ball(0.02), ["red", "light", "light"][i], [x, 0.135, 0.12]]), [box(0.18, 0.025, 0.02, 0.006), "light", [0, 0.07, 0.116]],
  ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => [tube(0.014, 0.02), "rust", [x * 0.17, 0.07 + y * 0.17, 0.11], [flat, 0, 0]])]);
await save("rusty-robot/arm.glb", robot, [
  [ball(0.075), "rust", [0, 0.185, 0]], [tube(0.045, 0.2), "steel", [0, 0.08, 0]], [ball(0.05), "dark", [0, -0.03, 0]], [box(0.115, 0.15, 0.13, 0.02), "steel", [0, -0.12, 0]], [box(0.122, 0.025, 0.137, 0.008), "rust", [0, -0.09, 0]],
  ...[-1, 1].map((s) => [box(0.03, 0.07, 0.09, 0.01), "dark", [s * 0.036, -0.225, 0.005]])]);
await save("rusty-robot/leg.glb", robot, [
  [tube(0.075, 0.07), "rust", [0, 0.345, 0]], [tube(0.05, 0.26), "steel", [0, 0.2, 0]], [ball(0.066), "dark", [0, 0.05, 0]], [box(0.14, 0.3, 0.15, 0.025), "steel", [0, -0.13, 0]], [box(0.147, 0.03, 0.157, 0.008), "rust", [0, -0.02, 0]], [box(0.165, 0.1, 0.24, 0.025), "dark", [0, -0.33, 0.025]]]);

const golem = { stone: ["#868c80", 0, 0.95], deep: ["#5d6359", 0, 1], moss: ["#5f8f3f", 0, 1], eye: ["#ffd76b", 0, 0.4, 0.9] };
// A lumpy boulder with flat faces.
const rock = (x, y, z, seed) => { const g = new THREE.IcosahedronGeometry(0.5, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + 0.09 * Math.sin(v.x * 9 + seed) * Math.cos(v.y * 8 - seed) + 0.06 * Math.sin(v.z * 13 + seed * 2), f = (n) => Math.sign(n) * Math.abs(n * 2) ** 0.62 * 0.5; p.setXYZ(i, f(v.x) * k * x, f(v.y) * k * y, f(v.z) * k * z); } g.computeVertexNormals(); return g; };
await save("mossy-golem/head.glb", golem, [[rock(0.32, 0.27, 0.29, 1), "stone"], [rock(0.3, 0.07, 0.1, 4), "deep", [0, 0.05, 0.12]], ...[-1, 1].map((s) => [ball(0.026), "eye", [s * 0.065, 0.002, 0.142]]), [rock(0.26, 0.08, 0.24, 7), "moss", [0.01, 0.125, -0.01]], [rock(0.15, 0.05, 0.05, 2), "deep", [0, -0.075, 0.135]]]);
await save("mossy-golem/torso.glb", golem, [[rock(0.46, 0.34, 0.28, 3), "stone", [0, 0.1, 0]], [rock(0.36, 0.28, 0.24, 5), "deep", [0, -0.13, 0]], [rock(0.2, 0.1, 0.2, 6), "moss", [-0.13, 0.25, 0]], [rock(0.16, 0.08, 0.16, 8), "moss", [0.15, 0.255, -0.02]], [rock(0.13, 0.13, 0.06, 9), "deep", [0.06, 0.1, 0.13]]]);
await save("mossy-golem/arm.glb", golem, [[rock(0.17, 0.2, 0.19, 11), "stone", [0, 0.17, 0]], [rock(0.13, 0.18, 0.14, 12), "deep", [0, 0.02, 0]], [rock(0.18, 0.24, 0.19, 13), "stone", [0, -0.15, 0.01]], [rock(0.13, 0.05, 0.14, 14), "moss", [0, 0.26, 0]]]);
await save("mossy-golem/leg.glb", golem, [[rock(0.18, 0.34, 0.2, 21), "deep", [0, 0.21, 0]], [rock(0.2, 0.34, 0.21, 22), "stone", [0, -0.07, 0]], [rock(0.2, 0.16, 0.26, 23), "deep", [0, -0.29, 0.02]], [rock(0.14, 0.06, 0.05, 24), "moss", [0.01, 0.03, 0.1]]]);
