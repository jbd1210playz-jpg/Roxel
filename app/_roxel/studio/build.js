// Turns parts into meshes, for both the editor and the game. Sizes are in studs.
import * as THREE from "three";
import { coverSurface, dressMaterial, shapeGeometry } from "../three/materials";

const RAD = Math.PI / 180, real = (size) => size.map((v) => Math.max(v, 0.05));

export function dressPart(mesh, p, before = {}) {
  const shaped = p.Size !== before.Size || p.Shape !== before.Shape || p.Material !== before.Material;
  if (shaped) { mesh.geometry?.dispose(); mesh.geometry = shapeGeometry(p.Shape ?? "Block", real(p.Size), p.Material); mesh.scale.set(1, 1, 1); mesh.userData.own = true; }
  if (p.Position !== before.Position) mesh.position.set(...p.Position);
  if (p.Orientation !== before.Orientation) mesh.rotation.set(p.Orientation[0] * RAD, p.Orientation[1] * RAD, p.Orientation[2] * RAD, "YXZ");
  if (p.Color !== before.Color || p.Material !== before.Material || p.Transparency !== before.Transparency) { const clear = dressMaterial(mesh.material, p); mesh.visible = clear < 1; mesh.castShadow = clear < 0.5; }
  if ((p.Shape ?? "Block") === "Block" ? shaped || p.Surface !== before.Surface || p.Color !== before.Color || p.Transparency !== before.Transparency : mesh.userData.cover) coverSurface(mesh, (p.Shape ?? "Block") === "Block" ? p.Surface : "Smooth", real(p.Size), p);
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
