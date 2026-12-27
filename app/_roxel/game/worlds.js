// One set of rules per genre. Each builds its world from the experience's id, so every experience is a
// different layout, and returns { update, fall, floor, control, pose, cameraFloor }.
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Flat ground with texture, repeating every 4 metres.
function turf({ THREE }, radius) {
  const top = new THREE.CircleGeometry(radius, 72), p = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getY(i) / 4);
  return top.rotateX(-Math.PI / 2);
}

function island(g, radius, y = 0) {
  const { THREE, colors } = g;
  g.mesh(new THREE.CylinderGeometry(radius, radius * 0.86, 3, 64), new THREE.Color(colors.ground).offsetHSL(0, -0.1, -0.14).getStyle(), [0, y - 1.52, 0]).castShadow = false;
  g.mesh(turf(g, radius), colors.ground, [0, y, 0], { map: g.grass }).castShadow = false;
  const water = g.mesh(new THREE.CircleGeometry(260, 48), new THREE.MeshStandardMaterial({ color: "#2f7fa8", roughness: 0.18, metalness: 0.35 }), [0, y - 2.6, 0]);
  water.rotation.x = -Math.PI / 2; water.castShadow = false;
  // Round ground made of thin slabs, which keeps the collision simple.
  const n = 13;
  for (let i = 0; i < n; i++) {
    const z = ((i + 0.5) / n * 2 - 1) * radius, w = Math.sqrt(Math.max(0, radius ** 2 - z ** 2));
    g.solids.push({ mesh: { position: new THREE.Vector3(0, y - 1.5, z) }, w, h: 1.5, d: radius / n + 0.01, v: new THREE.Vector3(), on: true });
  }
}
const scatter = (g, n, min, max, place) => { for (let i = 0; i < n; i++) { const a = g.random(Math.PI * 2), r = Math.sqrt(g.random(min * min, max * max)); place(Math.cos(a) * r, Math.sin(a) * r, i); } };
const spin = (g, meshes) => g.updates.push((dt) => { for (const m of meshes) m.rotation.z += dt * 2.4; });

function Obby(g) {
  const { THREE, colors, random, player } = g;
  g.setHud({ goal: "Reach the finish", hint: "Falling sends you back to the last checkpoint" });
  g.scene.fog.far = 120;
  const pos = new THREE.Vector3(0, 0, 0);
  g.block(0, -0.5, 0, 6, 1, 6, colors.solid);
  g.spawn = new THREE.Vector3(0, 0.1, 0);
  let heading = Math.PI, reached = 0;
  const total = 30;
  const kill = (b) => { if (b === player) world.fall(); };
  const add = (gap, rise) => { heading += random(-0.5, 0.5); heading = Math.PI + Math.max(-1.1, Math.min(1.1, heading - Math.PI)); pos.x += Math.sin(heading) * gap; pos.z += Math.cos(heading) * gap; pos.y += rise; };
  for (let i = 1; i <= total; i++) {
    const kind = i % 6 === 0 ? "check" : i < 4 ? "plain" : ["plain", "plain", "move", "small", "bounce", "bar", "crumble"][Math.floor(random(7))];
    add(kind === "check" ? 4.6 : 3.7 + random(0.7), kind === "check" ? 0.2 : random(-0.3, 0.75));
    const { x, y, z } = pos;
    if (kind === "check") {
      const pad = g.block(x, y - 0.3, z, 4, 0.6, 4, "#3f8f6b", { onStand: (b) => { if (b === player && i > reached) { reached = i; g.spawn.set(x, y + 0.1, z); pad.mesh.material = g.material("#39d98a", { emissive: "#39d98a", emissiveIntensity: 0.5 }); g.say(i === total ? "" : "Checkpoint!"); g.setHud({ progress: `${Math.round((i / total) * 100)}%` }); if (i === total) g.end(10000 - g.time * 25, "You finished!"); } } });
      if (i === total) for (const s of [-1.8, 1.8]) g.mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 12), colors.warm, [x + s, y + 2, z], { metalness: 0.6, roughness: 0.3 });
    } else if (kind === "move") {
      const pad = g.block(x, y - 0.25, z, 2.8, 0.5, 2.8, colors.accent), t0 = random(6), side = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
      g.updates.push((dt) => { const s = Math.cos(g.time * 1.15 + t0) * 1.15 * 1.5; pad.v.copy(side).multiplyScalar(g.over ? 0 : s); pad.mesh.position.addScaledVector(pad.v, dt); });
      pad.mesh.position.addScaledVector(side, Math.sin(t0) * 1.5);
    } else if (kind === "small") g.block(x, y - 0.25, z, 1.5, 0.5, 1.5, colors.solid);
    else if (kind === "bounce") { g.block(x, y - 0.25, z, 2.4, 0.5, 2.4, colors.warm, { onStand: (b) => { b.v.y = 12.5; b.ground = null; } }); pos.y += 1.6; }
    else if (kind === "bar") {
      g.block(x, y - 0.25, z, 3.6, 0.5, 3.6, colors.solid);
      const bar = g.mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.9, 14), "#e23b3b", [x, y + 0.5, z], { emissive: "#e23b3b", emissiveIntensity: 0.6 });
      bar.rotation.z = Math.PI / 2;
      const post = new THREE.Group(); post.position.set(x, y + 0.5, z); g.scene.add(post); bar.position.set(0, 0, 0); post.add(bar);
      g.updates.push((dt) => { post.rotation.y += dt * 1.35; const dx = player.p.x - x, dz = player.p.z - z, r = Math.hypot(dx, dz); if (r < 1.6 && Math.abs(player.p.y - y) < 0.62 && Math.abs(dx * Math.sin(post.rotation.y) + dz * Math.cos(post.rotation.y)) < 0.36) kill(player); });
    } else if (kind === "crumble") {
      const pad = g.block(x, y - 0.25, z, 2.6, 0.5, 2.6, "#b98a5e", { made: "WoodPlanks" }); let gone = 0;
      pad.onStand = () => { if (!gone) gone = 0.001; };
      g.updates.push((dt) => { if (!gone) return; gone += dt; pad.mesh.rotation.z = gone < 0.8 ? Math.sin(gone * 60) * 0.02 : 0; if (gone > 0.8) { pad.on = false; pad.mesh.visible = false; } if (gone > 3.4) { gone = 0; pad.on = true; pad.mesh.visible = true; } });
    } else g.block(x, y - 0.25, z, 3, 0.5, 3, colors.solid);
    if (random(1) < 0.5) g.mesh(new THREE.DodecahedronGeometry(random(1, 3), 1), colors.ground, [x + random(-22, 22), y - random(6, 14), z + random(-10, 10)]);
  }
  player.p.copy(g.spawn);
  const world = {
    get floor() { return g.spawn.y - 14; },
    fall() { player.p.copy(g.spawn); player.v.set(0, 0, 0); player.push.set(0, 0, 0); if (!g.over) g.say("Try again!", 1); },
    update() { g.setHudEvery(0.2, { time: clock(g.time) }); },
  };
  g.setHud({ progress: "0%" });
  return world;
}

function Social(g) {
  const { THREE, colors, random, player } = g, R = 30, LIMIT = 120;
  island(g, R);
  g.setHud({ goal: "Grab as many coins as you can in 2 minutes" });
  g.spawn = new THREE.Vector3(0, 0.1, 6); player.p.copy(g.spawn);
  g.mesh(new THREE.CylinderGeometry(7, 7, 0.06, 48), "#c9c2b4", [0, 0.02, 0]);
  g.block(0, 0.35, 0, 3.4, 0.7, 3.4, colors.solid); g.block(0, 1.5, 0, 1.2, 1.6, 1.2, colors.accent);
  scatter(g, 16, 17, 27, (x, z) => g.tree(x, 0, z, random(0.9, 1.5)));
  scatter(g, 9, 8, 16, (x, z, i) => { const h = 1 + (i % 4) * 1.1; g.block(x, h / 2, z, 3, h, 3, i % 2 ? colors.solid : colors.accent); });
  scatter(g, 4, 10, 20, (x, z) => { g.block(x, 0.12, z, 1.8, 0.24, 1.8, colors.warm, { onStand: (b) => { b.v.y = 15.5; b.ground = null; } }); });
  const coins = [];
  const place = (m) => { const a = random(Math.PI * 2), r = Math.sqrt(random()) * 25; let y = 0; const x = Math.cos(a) * r, z = Math.sin(a) * r; for (const s of g.solids) if (s.w < 5 && Math.abs(s.mesh.position.x - x) < s.w + 0.4 && Math.abs(s.mesh.position.z - z) < s.d + 0.4) y = Math.max(y, s.mesh.position.y + s.h); m.position.set(x, y + 0.9 + (random() < 0.18 ? 2.4 : 0), z); };
  for (let i = 0; i < 26; i++) { const m = g.coin(0, 0, 0); place(m); coins.push(m); }
  spin(g, coins);
  let got = 0;
  return { cameraFloor: 0, floor: -2.2, fall() { player.p.copy(g.spawn); player.v.set(0, 0, 0); g.say("Splash!", 1); },
    update() {
      if (g.over) return;
      for (const m of coins) if (g.near(player.p, m.position, 0.95)) { got++; place(m); g.setHud({ progress: `${got} ${got === 1 ? "coin" : "coins"}` }); }
      g.setHudEvery(0.2, { time: clock(Math.max(0, LIMIT - g.time)) });
      if (g.time >= LIMIT) g.end(got * 100, "Time's up!");
    } };
}

function Survival(g) {
  const { THREE, colors, random, player } = g, R = 15;
  island(g, R);
  g.setHud({ goal: "Dodge the falling rocks and stay alive", progress: "3 lives" });
  g.spawn = new THREE.Vector3(0, 0.1, 0); player.p.copy(g.spawn);
  scatter(g, 7, 11.5, 14, (x, z) => g.tree(x, 0, z, 0.9));
  const rocks = [], shape = new THREE.DodecahedronGeometry(1, 1), mark = new THREE.CircleGeometry(1, 32);
  let wait = 1.5, lives = 3, safe = 0;
  const hurt = (from) => { if (safe > 0 || g.over) return; lives--; safe = 1.6; player.push.set(player.p.x - from.x, 0, player.p.z - from.z).normalize().multiplyScalar(9); g.setHud({ progress: `${lives} ${lives === 1 ? "life" : "lives"}`, health: Math.max(0, lives) / 3 }); if (lives <= 0) g.end(g.time * 50, "You got squashed!"); else g.say("Ouch!", 0.8); };
  return { cameraFloor: 0, floor: -2.2, fall() { player.p.copy(g.spawn); player.v.set(0, 0, 0); hurt({ x: 1, z: 1 }); },
    update(dt) {
      safe -= dt; player.figure.group.visible = safe <= 0 || Math.floor(safe * 12) % 2 === 0;
      if (g.over) { player.figure.group.visible = true; return; }
      wait -= dt;
      if (wait <= 0) {
        wait = Math.max(0.16, 1.05 - g.time * 0.011);
        const aimed = random() < 0.35, a = random(Math.PI * 2), r = Math.sqrt(random()) * (R - 1), s = random(0.7, 1.5 + Math.min(1, g.time / 80));
        const x = aimed ? player.p.x + random(-1, 1) : Math.cos(a) * r, z = aimed ? player.p.z + random(-1, 1) : Math.sin(a) * r;
        const m = g.mesh(shape, "#6d625b", [x, 24, z], { roughness: 0.95 }); m.scale.setScalar(s);
        const spot = g.mesh(mark, new THREE.MeshBasicMaterial({ color: "#d62828", transparent: true, opacity: 0.35, depthWrite: false }), [x, 0.05, z]); spot.rotation.x = -Math.PI / 2; spot.scale.setScalar(s * 1.05); spot.castShadow = false;
        rocks.push({ m, spot, s, v: 0, rest: 0 });
      }
      for (let i = rocks.length - 1; i >= 0; i--) {
        const k = rocks[i];
        if (k.rest) { k.rest += dt; k.m.position.y -= dt * 1.6 * k.s; if (k.rest > 1.3) { g.scene.remove(k.m); rocks.splice(i, 1); } continue; }
        k.v += 16 * dt; k.m.position.y -= k.v * dt; k.m.rotation.x += dt * 2;
        k.spot.material.opacity = 0.25 + 0.4 * (1 - k.m.position.y / 24);
        const flat = Math.hypot(player.p.x - k.m.position.x, player.p.z - k.m.position.z);
        if (flat < k.s + 0.3 && k.m.position.y - k.s < player.p.y + 1.7 && k.m.position.y > player.p.y - 0.2) hurt(k.m.position);
        if (k.m.position.y < k.s * 0.5) { k.rest = 0.01; g.scene.remove(k.spot); k.spot.material.dispose(); }
      }
      g.setHudEvery(0.2, { time: clock(g.time) });
    } };
}

function Tycoon(g) {
  const { THREE, colors, random, player } = g;
  island(g, 26);
  let cash = 0, rate = 0;
  g.spawn = new THREE.Vector3(0, 0.1, 9); player.p.copy(g.spawn);
  g.block(0, 0.06, 0, 26, 0.12, 14, "#b9b3a7", { made: "Concrete", surface: "Smooth" });
  scatter(g, 12, 18, 24, (x, z) => g.tree(x, 0, z, random(0.9, 1.4)));
  const steps = [["First counter", 0, 2], ["Bigger sign", 40, 3], ["Second floor", 120, 7], ["Delivery bay", 320, 16], ["Sky garden", 800, 38], ["Golden tower", 2000, 0]];
  const drops = [];
  const build = [
    () => g.block(-8, 0.7, -2, 4, 1.2, 1.6, colors.warm),
    () => { g.block(-8, 2.9, -4.5, 5, 3.2, 1, colors.accent); g.mesh(new THREE.TorusGeometry(0.8, 0.14, 12, 32), "#ffffff", [-8, 3, -3.9], { emissive: "#ffffff", emissiveIntensity: 0.6 }); },
    () => { g.block(0, 2, -4, 9, 3.8, 4, "#b06a4f", { made: "Brick", surface: "Smooth" }); for (let i = 0; i < 4; i++) g.mesh(new THREE.BoxGeometry(1.3, 1.6, 0.1), "#5fb3d9", [-3.2 + i * 2.1, 2.2, -1.97], { metalness: 0.5, roughness: 0.1 }); },
    () => { g.block(8.5, 1.4, -3, 5, 2.7, 5, colors.accent, { made: "WoodPlanks", surface: "Smooth" }); g.block(8.5, 0.5, 1.6, 3, 0.8, 2, "#444b55"); },
    () => { g.block(0, 4.1, -4, 9.6, 0.4, 4.6, "#5d8a4e"); g.tree(-2.6, 4.3, -4, 0.7); g.tree(2.6, 4.3, -4, 0.8); },
    () => { g.block(0, 8.4, -4, 3, 8.2, 3, "#e0b13c", { look: { metalness: 0.85, roughness: 0.25 } }); },
  ];
  let next = 0, pad = null;
  const offer = () => {
    if (next >= steps.length) { g.end(20000 - g.time * 20, "Your empire is complete!"); return; }
    const [name, price] = steps[next], x = -10 + next * 4;
    pad = g.mesh(new THREE.CylinderGeometry(1, 1, 0.12, 36), "#39d98a", [x, 0.17, 4.2], { emissive: "#39d98a", emissiveIntensity: 0.45 });
    g.setHud({ goal: `Step on the green pad: ${name} (${price ? `$${price}` : "free"})` });
  };
  const collect = g.mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.12, 36), colors.warm, [10, 0.17, 4.2], { emissive: colors.warm, emissiveIntensity: 0.3 });
  let bank = 0;
  offer(); g.setHud({ progress: "$0", hint: "Stand on the yellow pad to collect what you've earned" });
  return { cameraFloor: 0, floor: -2.2, fall() { player.p.copy(g.spawn); player.v.set(0, 0, 0); },
    update(dt) {
      if (g.over) return;
      bank += rate * dt;
      if (g.near(player.p, collect.position, 1.4) && bank >= 1) { cash += Math.floor(bank); bank -= Math.floor(bank); }
      if (pad && g.near(player.p, pad.position, 1.2) && cash >= steps[next][1]) { cash -= steps[next][1]; rate += steps[next][2]; build[next](); g.scene.remove(pad); g.say(`${steps[next][0]} built!`); next++; pad = null; offer(); }
      if (rate && Math.floor(g.time * 1.5) !== drops.beat) { drops.beat = Math.floor(g.time * 1.5); const m = g.coin(-8, 1.9, -2); drops.push([m, 0]); }
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d[1] += dt; d[0].position.set(-8 + 18 * Math.min(1, d[1] / 1.8), 1.9 + Math.sin(Math.min(1, d[1] / 1.8) * Math.PI) * 3, -2 + 6.2 * Math.min(1, d[1] / 1.8)); if (d[1] > 1.8) { g.scene.remove(d[0]); drops.splice(i, 1); } }
      g.setHudEvery(0.15, { progress: `$${cash}`, time: clock(g.time), hint: bank >= 1 ? `$${Math.floor(bank)} waiting on the yellow pad` : `Earning $${rate} a second` });
    } };
}

function Simulator(g) {
  const { THREE, colors, random, player } = g, LIMIT = 180;
  island(g, 27);
  g.spawn = new THREE.Vector3(0, 0.1, 0); player.p.copy(g.spawn);
  scatter(g, 12, 21, 25.5, (x, z) => g.tree(x, 0, z, random(0.9, 1.4)));
  let bag = 0, room = 8, honey = 0, total = 0, worth = 3;
  const hive = g.block(0, 1.3, -6, 2.6, 2.6, 2.6, colors.warm); g.mesh(new THREE.ConeGeometry(2.3, 1.4, 4), "#8a5a2b", [0, 3.3, -6]).rotation.y = Math.PI / 4;
  const sell = g.mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.1, 36), "#39d98a", [0, 0.05, -3.2], { emissive: "#39d98a", emissiveIntensity: 0.4 });
  const flowers = [];
  scatter(g, 55, 6, 20, (x, z) => { const c = [colors.accent, "#e85d75", "#f4d35e", "#ffffff"][Math.floor(random(4))]; g.mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 6), "#3f7d3a", [x, 0.35, z]); const head = g.mesh(new THREE.SphereGeometry(0.24, 14, 10), c, [x, 0.75, z]); head.scale.y = 0.5; flowers.push({ head, back: 0 }); });
  const shop = [{ name: "Bigger bag", x: -5, price: 40, buy: () => { room = Math.round(room * 1.8); } }, { name: "Sweeter honey", x: 5, price: 60, buy: () => { worth += 2; } }, { name: "Faster boots", x: 8.5, price: 80, buy: () => { g.playerSpeed = Math.min(11, (g.playerSpeed ?? g.WALK) + 1.3); } }];
  for (const s of shop) s.pad = g.mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 32), colors.accent, [s.x, 0.05, -5], { emissive: colors.accent, emissiveIntensity: 0.3 });
  g.setHud({ goal: "Walk through flowers, then sell at the hive", hint: "Blue pads are upgrades" });
  let cool = 0;
  return { cameraFloor: 0, floor: -2.2, fall() { player.p.copy(g.spawn); player.v.set(0, 0, 0); },
    update(dt) {
      if (g.over) return;
      cool -= dt;
      for (const f of flowers) { if (f.back > 0) { f.back -= dt; f.head.scale.setScalar(Math.max(0.01, 1 - f.back / 6)); f.head.scale.y *= 0.5; } else if (bag < room && Math.hypot(player.p.x - f.head.position.x, player.p.z - f.head.position.z) < 0.85 && player.p.y < 1) { bag++; f.back = 6; if (bag === room) g.say("Bag full! Go sell."); } }
      if (bag && g.near(player.p, sell.position, 1.6)) { honey += bag * worth; total += bag * worth; bag = 0; }
      let tip = "Upgrades: ";
      for (const s of shop) { if (cool <= 0 && g.near(player.p, s.pad.position, 1)) { if (honey >= s.price) { honey -= s.price; s.buy(); g.say(`${s.name}!`); s.price = Math.round(s.price * 1.9); } else g.say(`${s.name} costs $${s.price}`, 1); cool = 1.2; } tip += `${s.name} $${s.price}  `; }
      hive.mesh.scale.y = 1 + Math.sin(g.time * 3) * 0.01;
      g.setHudEvery(0.15, { progress: `$${honey} · bag ${bag}/${room}`, time: clock(Math.max(0, LIMIT - g.time)), hint: tip });
      if (g.time >= LIMIT) g.end(total * 10, "The day is over!");
    } };
}

function Racing(g) {
  const { THREE, colors, random, player, input, cam } = g, LAPS = 3, WIDTH = 5.2;
  const pts = []; const n = 11;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 38 + random(-13, 13); pts.push(new THREE.Vector3(Math.cos(a) * r * 1.25, 0, Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(pts, true), N = 420, line = curve.getSpacedPoints(N).slice(0, N);
  g.mesh(turf(g, 200), colors.ground, [0, -0.02, 0], { map: g.grass }).castShadow = false;
  const ribbon = (w0, w1, y, color, dash) => {
    const p = [], idx = [];
    for (let i = 0; i <= N; i++) { const c = line[i % N], t = line[(i + 1) % N].clone().sub(line[(i - 1 + N) % N]).normalize(); p.push(c.x + t.z * w0, y, c.z - t.x * w0, c.x + t.z * w1, y, c.z - t.x * w1); if (i < N && (!dash || Math.floor(i / 3) % 2)) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = g.mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }), [0, 0, 0]); m.castShadow = false;
  };
  ribbon(-WIDTH, WIDTH, 0.02, "#3c4149"); ribbon(-0.12, 0.12, 0.035, "#e8e4da", true); ribbon(WIDTH - 0.5, WIDTH, 0.035, "#d84343", true); ribbon(-WIDTH, -WIDTH + 0.5, 0.035, "#d84343", true); ribbon(-WIDTH, -WIDTH + 0.5, 0.03, "#f2f2f2"); ribbon(WIDTH - 0.5, WIDTH, 0.03, "#f2f2f2");
  const start = line[0], dir = line[1].clone().sub(line[0]).normalize(), heading0 = Math.atan2(dir.x, dir.z);
  const arch = new THREE.Group(); arch.position.copy(start); arch.rotation.y = heading0; g.scene.add(arch);
  for (const [x, y, w, h] of [[-WIDTH - 0.6, 2.5, 0.5, 5], [WIDTH + 0.6, 2.5, 0.5, 5], [0, 5.2, WIDTH * 2 + 1.7, 0.9]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), g.material(colors.accent)); m.position.set(x, y, 0); m.castShadow = true; arch.add(m); }
  for (let i = 0; i < 70; i++) { const x = random(-85, 85), z = random(-75, 75); if (line.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 > (WIDTH + 3.5) ** 2)) g.tree(x, 0, z, random(1, 1.9)); }
  const makeKart = (color) => {
    const k = new THREE.Group(), part = (geo, c, p, r = [0, 0, 0], extra = {}) => { const m = new THREE.Mesh(geo, g.material(c, extra)); m.position.set(...p); m.rotation.set(...r); m.castShadow = true; k.add(m); return m; };
    part(new THREE.CapsuleGeometry(0.42, 1.5, 6, 16), color, [0, 0.36, 0.05], [Math.PI / 2, 0, 0], { roughness: 0.25, metalness: 0.3 }).scale.set(1.25, 1, 0.55);
    part(new THREE.BoxGeometry(0.62, 0.62, 0.12), "#1d2025", [0, 0.72, -0.42], [-0.2, 0, 0]); part(new THREE.TorusGeometry(0.19, 0.025, 10, 28), "#1d2025", [0, 0.86, 0.36], [-0.9, 0, 0]); part(new THREE.BoxGeometry(1.25, 0.05, 0.3), "#1d2025", [0, 0.98, -1.02]);
    k.wheels = [[-0.68, 0.72], [0.68, 0.72], [-0.7, -0.72], [0.7, -0.72]].map(([x, z]) => part(new THREE.CylinderGeometry(0.29, 0.29, 0.27, 24), "#17191c", [x, 0.29, z], [0, 0, Math.PI / 2], { roughness: 0.95 }));
    g.scene.add(k); return k;
  };
  const kart = makeKart(colors.accent);
  let speed = 0, yaw = heading0, at = 0, progress = 0, count = 3.2;
  player.p.copy(start).addScaledVector(dir, -3); player.yaw = yaw; cam.yaw = yaw + Math.PI; cam.pitch = 0.24; cam.distance = 7; g.time = 0;
  const rivals = ["#d9a441", "#7a4fbf", "#3f8f6b"].map((c, i) => ({ kart: makeKart(c), d: 2 + i * 3.5, v: 15.4 + i * 1.1 + random(0.5), lane: [-2.6, 2.6, -0.4][i], body: g.body([{ type: "shirt", style: "tee", color: c, color2: "#222222" }, { type: "pants", style: "jeans", color: "#33383f", color2: "#222222" }, { type: "hat", style: "beanie", color: c, color2: "#ffffff" }], ["#8d5a3b", "#f0c9a4", "#c98a5e"][i]) }));
  const length = curve.getLength();
  g.setHud({ goal: `Finish ${LAPS} laps first`, progress: `Lap 1/${LAPS}`, hint: "", canAct: true });
  // The ground, for walking around once you get out.
  g.solids.push({ mesh: { position: new THREE.Vector3(0, -1, 0) }, w: 400, h: 1, d: 400, v: new THREE.Vector3(), on: true });
  let out = false; const hop = { held: false };
  g.spawn = new THREE.Vector3(start.x, 0.05, start.z);
  const driveRival = (r, dt, place) => {
        const f = ((r.d / length) * N) % N, i = Math.floor(f), a = line[i], b = line[(i + 1) % N], t = b.clone().sub(a).normalize(), q = a.clone().lerp(b, f - i);
        const x = q.x + t.z * r.lane, z = q.z - t.x * r.lane, ry = Math.atan2(t.x, t.z);
        r.kart.position.set(x, 0, z); r.kart.rotation.y = ry; r.kart.wheels.forEach((w) => { w.rotation.x += r.v * dt / 0.29; });
        r.body.p.set(x, -0.42, z); r.body.yaw = ry; r.body.ground = true; g.show(r.body, dt, { sit: true });
        const dx = player.p.x - x, dz = player.p.z - z, gap = Math.hypot(dx, dz); if (!out && gap < 1.7 && gap > 0.01) { player.p.x += dx / gap * (1.7 - gap); player.p.z += dz / gap * (1.7 - gap); speed *= 0.97; }
        return r.d / length * N > progress ? place + 1 : place;
  };
  const race = (dt) => { let place = 1; for (const r of rivals) { if (count <= 0 && !g.over) r.d += r.v * dt * (0.9 + 0.1 * Math.sin(g.time * 0.7 + r.lane)); place = driveRival(r, dt, place); } return place; };
  const world = { pose: { sit: true, speed: 0 }, cameraFloor: 0, floor: -20, onFoot: () => out,
    fall() { player.p.copy(g.spawn); player.v.set(0, 0, 0); },
    update(dt) {
      if (out) { // on foot: the race goes on without you
        race(dt); const near = Math.hypot(player.p.x - kart.position.x, player.p.z - kart.position.z) < 2.6;
        g.setHudEvery(0.2, { time: clock(g.time), hint: near ? "Press E to drive" : "Your kart is waiting" });
        if (g.input.use && near && !g.over) { out = false; speed = 0; player.p.copy(kart.position); player.v.set(0, 0, 0); cam.yaw = yaw + Math.PI; }
      } else if (g.input.use && !hop.held && count <= 0 && Math.abs(speed) < 4 && !g.over) {
        out = true; speed = 0; player.p.set(kart.position.x + Math.cos(yaw) * 1.6, 0.05, kart.position.z - Math.sin(yaw) * 1.6); player.v.set(0, 0, 0); player.ground = null; g.say("Out of the kart", 1);
      }
      hop.held = g.input.use;
    },
    control(dt) {
      count -= dt;
      if (count > 0) { g.time = 0; g.setHudEvery(0.1, { message: String(Math.ceil(count - 0.2) || "Go!") }); }
      else if (count > -0.1) g.say("Go!", 0.8);
      const go = count <= 0 && !g.over, gas = go ? input.y : 0;
      const off = Math.hypot(player.p.x - line[at].x, player.p.z - line[at].z) > WIDTH, top = off ? 8 : 19.5;
      speed += (gas > 0.05 ? gas * 11 : gas < -0.05 ? gas * 18 : 0) * dt; speed -= speed * (off ? 1.6 : 0.42) * dt;
      speed = Math.max(-5, Math.min(speed, Math.max(top, speed - 14 * dt)));
      const steer = go ? -input.x : 0; yaw += steer * 1.75 * dt * Math.min(1, Math.abs(speed) / 6) * Math.sign(speed || 1);
      player.p.x += Math.sin(yaw) * speed * dt; player.p.z += Math.cos(yaw) * speed * dt; player.p.y = -0.42;
      const far = Math.hypot(player.p.x, player.p.z); if (far > 120) { player.p.multiplyScalar(120 / far); player.p.y = -0.42; speed *= 0.5; }
      player.yaw = yaw; player.speed = 0; player.ground = true;
      let best = at, dist = Infinity; for (let k = -14; k <= 14; k++) { const i = (at + k + N) % N, d = (player.p.x - line[i].x) ** 2 + (player.p.z - line[i].z) ** 2; if (d < dist) { dist = d; best = i; } }
      let jump = best - at; if (jump > N / 2) jump -= N; if (jump < -N / 2) jump += N; progress += jump; at = best;
      if (Math.sqrt(dist) > 24 && !g.over) { player.p.copy(line[at]); const f = line[(at + 1) % N].clone().sub(line[at]); yaw = Math.atan2(f.x, f.z); speed = 0; g.say("Back on track!", 1); }
      kart.position.set(player.p.x, 0, player.p.z); kart.rotation.set(0, yaw, -steer * 0.03 * Math.min(1, speed / 10));
      kart.wheels.forEach((w, i) => { w.rotation.x += speed * dt / 0.29; w.rotation.y = i < 2 ? steer * 0.35 : 0; });
      cam.yaw += Math.atan2(Math.sin(yaw + Math.PI - cam.yaw), Math.cos(yaw + Math.PI - cam.yaw)) * Math.min(1, 5 * dt);
      const place = race(dt);
      if (go) {
        const lap = Math.min(LAPS, Math.max(1, Math.floor(progress / N) + 1));
        g.setHudEvery(0.12, { time: clock(g.time), progress: `Lap ${lap}/${LAPS} · ${["1st", "2nd", "3rd", "4th"][place - 1]}`, hint: Math.abs(speed) < 4 && g.time > 2 ? "Press E to get out" : `${Math.round(Math.abs(speed) * 6)} km/h${off ? " · off the track" : ""}` });
        if (progress >= N * LAPS) g.end(Math.max(500, 9000 - g.time * 30) + (4 - place) * 1000, place === 1 ? "You won!" : `You came ${["1st", "2nd", "3rd", "4th"][place - 1]}`);
      }
    } };
  return world;
}

function Battle(g) {
  const { THREE, colors, random, player } = g, R = 12;
  island(g, R);
  g.spawn = new THREE.Vector3(0, 0.1, 0); player.p.copy(g.spawn);
  g.block(0, 0.4, -5, 3, 0.8, 1.2, colors.solid); g.block(-5, 0.4, 3, 1.2, 0.8, 3, colors.solid); g.block(5, 0.8, 3, 2, 1.6, 2, colors.accent);
  g.setHud({ goal: "Push everyone off the island", hint: "Push: E, click or the hand button", canAct: true });
  const skins = ["#8d5a3b", "#f0c9a4", "#c98a5e", "#5f3b26", "#fbe0c8"], bots = []; let round = 0, lives = 3, out = 0, cool = 0, between = 0.5;
  const swing = (from, targets, power) => { let hit = false; for (const t of targets) { const dx = t.p.x - from.p.x, dz = t.p.z - from.p.z, d = Math.hypot(dx, dz); if (d < 2.1 && Math.abs(t.p.y - from.p.y) < 1.4 && (dx * Math.sin(from.yaw) + dz * Math.cos(from.yaw)) / (d || 1) > 0.2) { t.push.set(dx / d * power, 0, dz / d * power); t.v.y = 4; t.stun = 0.45; hit = true; } } from.swing = 0.3; return hit; };
  const spawn = () => { round++; for (let i = 0; i < Math.min(2 + round, 7); i++) { const c = ["#c4502f", "#33658a", "#5d8a4e", "#8a4fbf", "#d9a441"][(i + round) % 5], b = g.body([{ type: "shirt", style: i % 2 ? "hoodie" : "stripes", color: c, color2: "#f2f2f2" }, { type: "pants", style: "joggers", color: "#2f343b", color2: c }, { type: "hair", style: ["bob", "spikes", "curls", "bun"][i % 4], color: ["#2c2320", "#c4622d", "#e8c14c"][i % 3], color2: "#463833" }], skins[i % 5]); const a = (i / Math.min(2 + round, 7)) * Math.PI * 2; b.p.set(Math.cos(a) * 8, 1.5, Math.sin(a) * 8); b.cool = random(0.6, 2); bots.push(b); } g.say(`Round ${round}`); g.setHud({ progress: `Round ${round} · ${lives} lives` }); };
  const wish = new THREE.Vector3();
  const arms = (b) => { if (b.swing > 0) for (const n of ["L", "R"]) { b.figure.joints[`arm${n}`].rotation.x = -1.5; } };
  return { cameraFloor: 0, floor: -2.4,
    fall() { player.p.copy(g.spawn).setY(3); player.v.set(0, 0, 0); player.push.set(0, 0, 0); if (g.over) return; lives--; g.setHud({ progress: `Round ${round} · ${lives} ${lives === 1 ? "life" : "lives"}`, health: Math.max(0, lives) / 3 }); if (lives <= 0) g.end(out * 250 + round * 100, "Knocked out!"); else g.say("You fell!", 1); },
    update(dt) {
      cool -= dt; player.swing = (player.swing ?? 0) - dt; arms(player);
      if (g.input.act && cool <= 0 && !g.over) { cool = 0.5; swing(player, bots, 12.5); }
      if (!bots.length && !g.over) { between -= dt; if (between <= 0) { spawn(); between = 1.4; } }
      for (let i = bots.length - 1; i >= 0; i--) {
        const b = bots[i]; b.stun = (b.stun ?? 0) - dt; b.cool -= dt; b.swing = (b.swing ?? 0) - dt;
        const dx = player.p.x - b.p.x, dz = player.p.z - b.p.z, d = Math.hypot(dx, dz) || 1; wish.set(0, 0, 0);
        if (b.stun <= 0 && !g.over) { const near = d < 1.5 ? -0.2 : 1; wish.set(dx / d * near, 0, dz / d * near); for (const o of bots) if (o !== b) { const ex = b.p.x - o.p.x, ez = b.p.z - o.p.z, e = Math.hypot(ex, ez); if (e < 1.3 && e > 0.01) { wish.x += ex / e * 0.7; wish.z += ez / e * 0.7; } } const edge = Math.hypot(b.p.x, b.p.z); if (edge > R - 2.2) { wish.x -= b.p.x / edge; wish.z -= b.p.z / edge; } if (wish.lengthSq() > 1) wish.normalize(); }
        g.step(b, wish, dt, b.stun <= 0 && random() < 0.004, 3.3 + round * 0.22);
        if (b.stun <= 0 && d < 1.9 && b.cool <= 0 && !g.over) { b.yaw = Math.atan2(dx, dz); swing(b, [player], 7 + round * 0.6); b.cool = random(1, 2); }
        g.show(b, dt); arms(b);
        if (b.p.y < -2.4) { g.scene.remove(b.figure.group); bots.splice(i, 1); out++; g.say(`${out} out!`, 0.8); }
      }
      g.setHudEvery(0.2, { time: clock(g.time) });
    } };
}

function Puzzle(g) {
  const { THREE, colors, random, player } = g, COLS = 5, SIZE = 2.2;
  g.spawn = new THREE.Vector3(0, 0.1, 9); player.p.copy(g.spawn);
  g.block(0, -0.5, 9.5, 12, 1, 5, colors.solid);
  let rows = 4, round = 0, path = [], tiles = [], phase = "show", clockIn = 1, step = 0, lives = 3, goal = null;
  g.setHud({ goal: "Remember the glowing path, then walk it", progress: "Round 1 · 3 lives" });
  const status = () => g.setHud({ progress: `Round ${round} · ${lives} ${lives === 1 ? "life" : "lives"}`, health: Math.max(0, lives) / 3 });
  const lit = (t, color, power = 0.8) => { t.mesh.material = g.material(color, { emissive: color, emissiveIntensity: power }); };
  const make = () => {
    round++; rows = Math.min(4 + Math.floor(round / 2), 9);
    for (const t of [...tiles.flat(), goal].filter(Boolean)) { g.scene.remove(t.mesh); t.mesh.geometry.dispose(); g.solids.splice(g.solids.indexOf(t), 1); }
    tiles = []; path = [];
    let c = Math.floor(random(COLS));
    for (let r = 0; r < rows; r++) { path.push([r, c]); const to = Math.max(0, Math.min(COLS - 1, c + Math.floor(random(3)) - 1)); if (r < rows - 1 && to !== c) { path.push([r, to]); c = to; } }
    for (let r = 0; r < rows; r++) tiles.push(Array.from({ length: COLS }, (_, k) => { const t = g.block((k - 2) * SIZE, -0.2, 5.6 - r * SIZE, SIZE - 0.16, 0.4, SIZE - 0.16, "#8b95a3"); t.good = path.some(([a, b]) => a === r && b === k); t.onStand = (b) => { if (b !== player || phase !== "walk") return; if (t.good) lit(t, "#39d98a"); else { lit(t, "#e23b3b"); t.on = false; phase = "drop"; g.say("Wrong tile!", 1); } }; return t; }));
    goal = g.block(0, -0.5, 5.6 - rows * SIZE - 1.6, 12, 1, 4, colors.accent, { onStand: (b) => { if (b === player && phase === "walk") { phase = "won"; clockIn = 1; g.say("Nice!"); } } });
    phase = "show"; clockIn = 0.8; step = 0; player.p.copy(g.spawn); player.v.set(0, 0, 0); status();
  };
  make();
  return { floor: -9,
    fall() { player.p.copy(g.spawn); player.v.set(0, 0, 0); if (g.over) return; if (phase === "drop" || phase === "walk") { lives--; status(); if (lives <= 0) { g.end((round - 1) * 500, "Out of lives!"); return; } } for (const t of tiles.flat()) { t.on = true; t.mesh.material = g.material("#8b95a3"); } phase = "show"; clockIn = 0.6; step = 0; },
    update(dt) {
      g.setHudEvery(0.2, { time: clock(g.time) });
      if (g.over) return;
      clockIn -= dt;
      if (phase === "show") {
        player.p.z = Math.max(player.p.z, 7.2);
        if (clockIn <= 0) { if (step < path.length) { const [r, c] = path[step++]; lit(tiles[r][c], colors.warm, 1); clockIn = Math.max(0.16, 0.36 - round * 0.015); } else if (clockIn < -0.8) { for (const t of tiles.flat()) t.mesh.material = g.material("#8b95a3"); phase = "walk"; g.say("Your turn!"); } }
      } else if (phase === "won" && clockIn <= 0) make();
    } };
}

export const WORLDS = { Obby, Social, Survival, Tycoon, Simulator, Racing, Battle, Puzzle };
