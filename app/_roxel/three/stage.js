// Lighting plus still pictures. One shared renderer draws every thumbnail on the site.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildFigure, pose } from "./figure";
import { extent, loadModels } from "./models";

export function setUpLight(scene, renderer, { shadows = false } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  const key = new THREE.DirectionalLight("#fff4e6", 2.1);
  key.position.set(1.6, 3.2, 2.6);
  if (shadows) {
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.01;
    Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 2.2, bottom: -0.6, near: 0.5, far: 8 });
  }
  const rim = new THREE.DirectionalLight("#bcd4ff", 1.5);
  rim.position.set(-2.2, 2.4, -2.4);
  scene.add(key, rim);
  return { key, rim };
}

export function makeRenderer(options) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, ...options });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0, 0);
  return renderer;
}

// view: [look-at height, distance out, half height shown, turn, camera lift, sideways]
const VIEWS = {
  full: [0.85, 0.92, 0.32, 0.12], head: [1.5, 0.27, 0.32, 0.08], hat: [1.56, 0.29, 0.45, 0.14], hair: [1.52, 0.27, 0.5, 0.12],
  face: [1.49, 0.21, 0.2, 0.02], glasses: [1.5, 0.2, 0.35, 0.06], shirt: [1.07, 0.38, 0.4, 0.12], pants: [0.5, 0.52, 0.4, 0.1], back: [1.05, 0.72, Math.PI - 0.45, 0.12],
  torso: [1.07, 0.38, 0.4, 0.12], armL: [1.05, 0.4, 0.9, 0.1], armR: [1.05, 0.4, -0.9, 0.1], legL: [0.45, 0.5, 0.7, 0.1], legR: [0.45, 0.5, -0.7, 0.1],
};
const TALL = { wizard: 0.24, antenna: 0.17, party: 0.17, crown: 0.03, bun: 0.12, spikes: 0.03, beanie: 0.05 }; // metres above an ordinary hat
const MANNEQUIN = "#8d939c";
const PARTS = { hat: ["head"], hair: ["head"], face: ["head", "face"], glasses: ["head"], shirt: ["body", "arms", "head"], pants: ["legs", "body"], back: ["body", "arms", "head", "legs"] };

let shared;
function studio() {
  if (shared) return shared;
  const renderer = makeRenderer({ preserveDrawingBuffer: true });
  renderer.setSize(320, 320, false);
  const scene = new THREE.Scene();
  setUpLight(scene, renderer);
  shared = { renderer, scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20) };
  return shared;
}

const pictures = new Map(), waiting = [];
let busy = false;

function draw({ skin, items, view, item }) {
  const { renderer, scene, camera } = studio();
  const figure = item ? buildFigure({ skin: MANNEQUIN, items: [item], only: PARTS[item.type] ?? ["head", "body", "arms", "legs"] }) : buildFigure({ skin, items });
  const [y, half, turn, lift] = VIEWS[item ? item.type : view];
  pose(figure, { t: 0.4 });
  // Tall hats and hair need more room above the head.
  const tall = Math.max(0, ...(item ? [item] : items).map((i) => (i.mesh_id || i.adjust ? 0 : TALL[i.style] ?? 0))), wings = item?.type === "back" && item.style === "wings";
  const near = item || view === "head";
  let h = half * (wings ? 1.05 : 1) + (near ? tall * 0.5 : tall * 0.35), cy = y + (near ? tall * 0.5 : tall * 0.35) + (wings ? 0.08 : 0);
  // Uploaded items can be any size, so step back until all of it fits.
  for (const i of view === "head" ? [] : item ? [item] : items) {
    const size = i.mesh_id && !i.adjust && extent(i);
    if (!size) continue;
    const top = Math.max(cy + h, size.top * 1.01), low = Math.min(cy - h, size.low - 0.01);
    h = Math.max((top - low) / 2, size.out * 1.04); cy = (top + low) / 2;
  }
  Object.assign(camera, { left: -h, right: h, top: h, bottom: -h });
  camera.position.set(Math.sin(turn) * 4, cy + lift * 4, Math.cos(turn) * 4);
  camera.lookAt(0, cy, 0);
  camera.updateProjectionMatrix();
  scene.add(figure.group);
  renderer.render(scene, camera);
  scene.remove(figure.group);
  return renderer.domElement.toDataURL("image/webp", 0.92);
}

async function next() {
  const job = waiting.shift();
  if (!job) { busy = false; return; }
  const [key, spec, done] = job;
  try {
    if (!pictures.has(key)) {
      await loadModels(spec.item ? [spec.item] : spec.items);
      if (pictures.size > 400) pictures.delete(pictures.keys().next().value);
      pictures.set(key, draw(spec));
    }
    done(pictures.get(key));
  } catch (error) {
    console.error("Could not draw picture:", error.message);
    done(null);
  }
  setTimeout(next, 0);
}

export function picture(spec, done) {
  const slim = (i) => [i.type, i.style, i.color, i.color2, i.mesh_id, i.texture_id, JSON.stringify(i.adjust ?? 0)].join();
  const key = spec.item ? `i${slim(spec.item)}` : `a${spec.skin}|${spec.view}|${spec.items.map(slim).sort().join(";")}`;
  if (pictures.has(key)) { done(pictures.get(key)); return () => {}; }
  const job = [key, spec, done];
  waiting.push(job);
  if (!busy) { busy = true; setTimeout(next, 0); }
  return () => { const i = waiting.indexOf(job); if (i >= 0) waiting.splice(i, 1); };
}
