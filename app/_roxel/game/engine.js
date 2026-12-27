// The Roxel game engine: physics, camera, lighting and the loop. Each genre's rules live in worlds.js.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildFigure } from "../three/figure";
import { coverSurface, dressMaterial, shapeGeometry } from "../three/materials";
import { loadModels } from "../three/models";
import { WORLDS } from "./worlds";
import { makeCrowd } from "./crowd";
import { makeSounds } from "./sounds";

const GRAVITY = 25, JUMP = 9.4, WALK = 6.3, SPRINT = 1.45, STUD = 0.5, HALF = 0.3, TALL = 1.75;
export const PALETTES = [
  { sky: "#9cc9ee", fog: "#c9e1f2", ground: "#6f9a5b", solid: "#d9dee5", accent: "#2f6fde", warm: "#f2a541" },
  { sky: "#f3b58c", fog: "#f4cfae", ground: "#a77f55", solid: "#efe3d3", accent: "#c4502f", warm: "#ffd166" },
  { sky: "#223055", fog: "#33446e", ground: "#3c5361", solid: "#8fa0bd", accent: "#7c6cf0", warm: "#ffc857" },
  { sky: "#a8dcd9", fog: "#cfeeea", ground: "#4f8f7a", solid: "#e5ece9", accent: "#0f8b8d", warm: "#ec9a29" },
  { sky: "#c3b7e6", fog: "#dcd4f1", ground: "#6d7f9c", solid: "#eceaf5", accent: "#8a4fbf", warm: "#ff8fa3" },
];

export function seeded(seed) {
  let s = (seed * 48271 + 11) % 2147483647;
  return (a = 1, b) => { s = (s * 48271) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
}

export async function startGame({ holder, experience, look, onHud, cancelled, onLog }) {
  await loadModels(look.items);
  if (cancelled()) return null;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const phone = window.matchMedia("(pointer: coarse)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  holder.appendChild(renderer.domElement);

  const colors = PALETTES[experience.id % PALETTES.length];
  const scene = new THREE.Scene();
  const paint = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  let skyPaint;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false, map: paint(4, 512, (c) => {
    skyPaint = c;
    const f = c.createLinearGradient(0, 0, 0, 512), top = new THREE.Color(colors.sky).offsetHSL(0.01, 0.08, -0.16);
    f.addColorStop(0, top.getStyle()); f.addColorStop(0.32, colors.sky); f.addColorStop(0.5, colors.fog); f.addColorStop(1, colors.fog); c.fillStyle = f; c.fillRect(0, 0, 4, 512);
  }) }));
  sky.renderOrder = -1;
  scene.add(sky);
  const grass = paint(256, 256, (c) => { const r = seeded(5); c.fillStyle = "#e6e6e6"; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = Math.floor(r(190, 256)); c.fillStyle = `rgba(${v},${v},${v},.7)`; c.fillRect(r(256), r(256), 1.6, r(2, 5)); } });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  scene.fog = new THREE.Fog(colors.fog, 45, 170);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
  const hemi = new THREE.HemisphereLight(colors.sky, colors.ground, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff1dc", 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);

  const input = { x: 0, y: 0, jump: false, act: false, use: false, sprint: false };
  const cam = { yaw: 0, pitch: 0.3, distance: 6.2 };
  const solids = [], updates = [], materials = new Map(), partLooks = new Map();
  const material = (color, extra = {}) => {
    const key = color + JSON.stringify({ ...extra, map: extra.map?.uuid });
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }));
    return materials.get(key);
  };

  const puff = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, opacity: 0.85, fog: false }), drift = seeded(experience.id + 3);
  const clouds = new THREE.Group();
  for (let i = 0; i < 12; i++) { const a = drift(Math.PI * 2), far = drift(130, 230); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), puff); m.position.set(Math.cos(a) * far + drift(-14, 14), drift(48, 56) + (i % 4) * 9, Math.sin(a) * far + drift(-14, 14)); m.scale.set(drift(9, 17), drift(2.4, 4.4), drift(7, 12)); clouds.add(m); } }
  scene.add(clouds);

  const game = {
    grass, sun, hemi, held: new Set(),
    setSky(high, low, fog) {
      const f = skyPaint.createLinearGradient(0, 0, 0, 512), top = high.clone().offsetHSL(0.01, 0.05, -0.12);
      f.addColorStop(0, top.getStyle()); f.addColorStop(0.32, high.getStyle()); f.addColorStop(0.5, low.getStyle()); f.addColorStop(1, low.getStyle());
      skyPaint.fillStyle = f; skyPaint.fillRect(0, 0, 4, 512); sky.material.map.needsUpdate = true;
      scene.fog.color.set(fog.color).lerp(low, 0.6); scene.fog.near = fog.end * 0.45; scene.fog.far = fog.end; puff.color.copy(low);
    },
    THREE, scene, camera, cam, input, colors, material, updates, solids, experience, look, random: seeded(experience.id), time: 0, over: false, hud: {}, WALK,
    mesh(geometry, color, position, extra = {}) {
      const m = new THREE.Mesh(geometry, color.isMaterial ? color : material(color, extra));
      m.position.set(...position); m.castShadow = m.receiveShadow = true;
      scene.add(m);
      return m;
    },
    // A box you can stand on. onTouch runs when the player lands on or bumps it.
    block(x, y, z, w, h, d, color, options = {}) {
      const { made = "Plastic", surface = Math.min(w, d) >= 1 && !options.look ? "Studs" : "Smooth" } = options, key = `${color}${made}`;
      if (!options.look && !partLooks.has(key)) { const own = new THREE.MeshStandardMaterial(); dressMaterial(own, { Color: color, Material: made }); partLooks.set(key, own); }
      const m = game.mesh(shapeGeometry("Block", [w, h, d], made, STUD), options.look ? color : partLooks.get(key), [x, y, z], options.look);
      if (surface !== "Smooth") coverSurface(m, surface, [w, h, d], { Color: color }, STUD);
      const solid = { mesh: m, w: w / 2, h: h / 2, d: d / 2, v: new THREE.Vector3(), on: true, ...options };
      solids.push(solid);
      return solid;
    },
    body(items, skin) {
      const figure = buildFigure({ skin, items });
      scene.add(figure.group);
      const b = { figure, p: new THREE.Vector3(), v: new THREE.Vector3(), push: new THREE.Vector3(), yaw: Math.PI, ground: null, speed: 0 };
      return b;
    },
    setHud(changes) { Object.assign(game.hud, changes); onHud({ ...game.hud }); },
    setHudEvery(seconds, changes) { const now = performance.now(); if (now - (game.hudAt ?? 0) > seconds * 1000) { game.hudAt = now; game.setHud(changes); } },
    end(points, title) { if (game.over) return; game.over = true; game.setHud({ over: true, points: Math.max(0, Math.round(points)), title }); },
    say(message, seconds = 2) { game.setHud({ message }); clearTimeout(game.quiet); game.quiet = setTimeout(() => game.setHud({ message: "" }), seconds * 1000); },
    // Walks, falls and collides. wish is the direction wanted, in world space.
    step(b, wish, dt, jump, speed = WALK) {
      if (b.ground) b.p.addScaledVector(b.ground.v, dt);
      const grip = b.ground ? 14 : 5;
      b.v.x += (wish.x * speed - b.v.x) * Math.min(1, grip * dt); b.v.z += (wish.z * speed - b.v.z) * Math.min(1, grip * dt);
      b.push.multiplyScalar(Math.max(0, 1 - 3.2 * dt));
      if (b.ground) b.late = 0.1; else b.late = (b.late ?? 0) - dt;
      if (jump && b.late > 0) { b.v.y = JUMP; b.late = 0; b.jumped = true; if (b === game.player) sounds.play("jump"); }
      b.v.y = Math.max(b.v.y - GRAVITY * dt, -38);
      b.ground = null;
      for (const [axis, size] of [["x", "w"], ["z", "d"], ["y", "h"]]) {
        const move = (b.v[axis] + (axis === "y" ? 0 : b.push[axis])) * dt;
        b.p[axis] += move;
        for (const s of solids) {
          if (!s.on) continue;
          const q = s.mesh.position, dx = Math.abs(b.p.x - q.x) - s.w - HALF, dz = Math.abs(b.p.z - q.z) - s.d - HALF;
          if (dx >= 0 || dz >= 0) continue;
          const top = q.y + s.h, low = q.y - s.h;
          if (b.p.y >= top - 1e-4 || b.p.y + TALL <= low) continue;
          if (axis === "y") {
            if (move <= 0) { b.p.y = top; b.ground = s; b.v.y = 0; s.onStand?.(b); } else { b.p.y = low - TALL; b.v.y = 0; }
          } else if (top - b.p.y < 0.42 && b.v.y <= 0.1) b.p.y = top;
          else { b.p[axis] = q[axis] + Math.sign(b.p[axis] - q[axis]) * (s[size] + HALF + 1e-3); b.push[axis] = 0; }
          s.onTouch?.(b);
        }
      }
      const pace = Math.hypot(b.v.x, b.v.z);
      if (wish.lengthSq() > 0.01) { const to = Math.atan2(wish.x, wish.z); b.yaw += Math.atan2(Math.sin(to - b.yaw), Math.cos(to - b.yaw)) * Math.min(1, 13 * dt); }
      b.speed += (Math.min(1.45, pace / WALK) - b.speed) * Math.min(1, 10 * dt);
    },
    show(b, dt, extra = {}) {
      b.figure.group.position.copy(b.p); b.figure.group.rotation.y = b.yaw;
      const air = !b.ground && Math.abs(b.v.y) > 1.2; if (air) b.drop = Math.min(b.drop ?? 0, b.v.y);
      b.figure.animator.update(dt, { speed: b.speed, air, rising: b.v.y > 1, hard: (b.drop ?? 0) < -11, ...extra });
      if (!air) b.drop = 0;
    },
    tree(x, y, z, s = 1) {
      game.mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 2.2 * s, 8), "#6b4a33", [x, y + 1.1 * s, z]);
      for (const [a, b, c, r] of [[0, 2.9, 0, 1.25], [0.7, 2.4, 0.3, 0.85], [-0.6, 2.5, -0.4, 0.9]]) game.mesh(new THREE.IcosahedronGeometry(r * s, 2), new THREE.Color(colors.ground).offsetHSL(game.random(-0.02, 0.02), 0.06, game.random(-0.07, 0.02)).getStyle(), [x + a * s, y + b * s, z + c * s]);
    },
    coin(x, y, z, color = colors.warm) {
      const m = game.mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 28), color, [x, y, z], { metalness: 0.75, roughness: 0.25, emissive: color, emissiveIntensity: 0.15 });
      m.rotation.x = Math.PI / 2;
      return m;
    },
    near: (a, b, r) => Math.abs(a.y + 0.8 - b.y) < 1.6 && Math.hypot(a.x - b.x, a.z - b.z) < r,
  };

  const player = game.player = game.body(look.items, look.skin);
  const sounds = makeSounds(), crowd = makeCrowd(game, { sit: experience.genre === "Racing" });
  const wish = new THREE.Vector3();
  const world = experience.place ? (await import("../studio/runtime")).PlaceWorld(game, { place: experience.place, look, log: onLog, name: experience.name }) : WORLDS[experience.genre](game) ?? {};
  if (cancelled()) { world.stop?.(); renderer.dispose(); renderer.domElement.remove(); return null; }

  const size = () => { const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 74 : 62; camera.updateProjectionMatrix(); };
  const watch = new ResizeObserver(size); watch.observe(holder); size();

  let fps = 0, since = performance.now(), drawn = 0, shadowsOn = true;
  let lag = 0, count = 0, quality = 2; // steps down on slow devices
  let last = performance.now(), left = 0, frame = 0, paused = false;
  const STEP = 1 / 60, eye = new THREE.Vector3(), aim = new THREE.Vector3(), toEye = new THREE.Vector3(), probe = new THREE.Raycaster(); let reach = cam.distance;
  const walls = () => solids.filter((s) => s.on && s.mesh.isMesh).map((s) => s.mesh);
  function advance() {
    if (!game.over) game.time += STEP;
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
    wish.set(-s * input.y + c * input.x, 0, -c * input.y - s * input.x);
    if (wish.lengthSq() > 1) wish.normalize();
    if (game.over) wish.set(0, 0, 0);
    for (const u of updates) u(STEP);
    if (world.control && !world.onFoot?.()) world.control(STEP, wish); else game.step(player, wish, STEP, input.jump && !game.over, (game.playerSpeed ?? WALK) * (input.sprint ? SPRINT : 1));
    world.update?.(STEP);
    if (player.p.y < (world.floor ?? -12) && (!world.control || world.onFoot?.())) world.fall ? world.fall() : player.p.copy(game.spawn);
    input.act = input.use = false;
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (paused) { last = now; return; }
    drawn++; if (now - since > 1000) { fps = Math.round((drawn * 1000) / (now - since)); drawn = 0; since = now; }
    lag += now - last; if (++count === 40) { if (quality && lag / count > 34) { quality--; renderer.setPixelRatio(quality ? 1 : 0.7); sun.shadow.mapSize.set(512, 512); sun.shadow.map?.dispose(); sun.shadow.map = null; if (!quality) sun.castShadow = false; size(); } lag = count = 0; }
    left = Math.min(left + (now - last) / 1000, 0.1); last = now;
    let ran = 0;
    while (left >= STEP) { advance(); left -= STEP; ran += STEP; }
    game.show(player, ran, world.onFoot?.() ? {} : world.pose ?? {});
    crowd.update(ran, now / 1000);
    aim.set(player.p.x, player.p.y + 1.45, player.p.z);
    const k = Math.cos(cam.pitch) * cam.distance;
    eye.set(aim.x + Math.sin(cam.yaw) * k, aim.y + Math.sin(cam.pitch) * cam.distance, aim.z + Math.cos(cam.yaw) * k);
    // Walls and floors push the camera in, so it never looks through them.
    toEye.copy(eye).sub(aim); const far = toEye.length(); probe.set(aim, toEye.normalize()); probe.near = 0; probe.far = far + 0.25;
    const wall = probe.intersectObjects(world.blockers?.() ?? walls(), false)[0], room = wall ? Math.max(0.25, wall.distance - 0.25) : far;
    reach += (room - reach) * (room < reach ? 1 : 1 - Math.exp(-7 * Math.max(ran, 0.001)));
    eye.copy(aim).addScaledVector(toEye, Math.min(reach, far));
    camera.position.lerp(eye, wall ? 1 : 1 - Math.exp(-16 * Math.max(ran, 0.001)));
    player.figure.group.visible = Math.min(reach, far) > 0.75 && !player.hidden;
    if (world.cameraFloor !== undefined) camera.position.y = Math.max(camera.position.y, world.cameraFloor + 0.35);
    camera.lookAt(aim);
    sky.position.copy(player.p); clouds.position.set(player.p.x, player.p.y * 0.8, player.p.z); clouds.rotation.y += ran * 0.002;
    sun.position.set(player.p.x + 14, player.p.y + 30, player.p.z + 11); sun.target.position.copy(player.p);
    renderer.render(scene, camera);
  }
  camera.position.set(player.p.x, player.p.y + 4, player.p.z + 7);
  frame = requestAnimationFrame(tick);

  return {
    input, cam, game,
    press(id) { game.place?.press(id); },
    key(name, down) { if (down) game.held.add(name); else game.held.delete(name); game.place?.key(name, down); },
    tap(x, y) { if (!game.place) return; const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera); game.place.click(ray); },
    pause(on) { paused = on; },
    // Where the player is, for the others in this game.
    spot() { const g = player.figure.group; return { x: g.position.x, y: g.position.y, z: g.position.z, r: g.rotation.y, s: Math.min(2, Math.hypot(player.v.x, player.v.z) / WALK), a: !player.ground && Math.abs(player.v.y) > 2.5 }; },
    crowd, sounds,
    canRespawn: !world.control || Boolean(world.die) || Boolean(world.fall),
    doing: () => player.figure.animator.doing,
    respawn() { if (game.over) return; if (world.die) world.die(); else if (world.fall) world.fall(); else { player.p.copy(game.spawn); player.v.set(0, 0, 0); } },
    shadows(on) { shadowsOn = on; sun.castShadow = on; scene.traverse((o) => { if (o.material) for (const m of [o.material].flat()) m.needsUpdate = true; }); },
    photo() { renderer.render(scene, camera); return renderer.domElement.toDataURL("image/jpeg", 0.9); },
    fps: () => fps,
    stop() {
      world.stop?.(); sounds.stop(); cancelAnimationFrame(frame); watch.disconnect(); clearTimeout(game.quiet);
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
