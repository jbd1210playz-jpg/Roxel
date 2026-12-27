// Plays a place: objects, services, scripts, movement and touch. Everything runs in the player's browser.
import * as THREE from "three";
import { dressPart, daylight, partMesh } from "./build";
import { LuaHost, LuaRef, Yield } from "./luahost";
import { CLASSES, SERVICES, defaultsOf } from "./tree";
import { C3, CF, LIBS, TweenSpec, U2, V3, num, readValue } from "./values";

const STUD = 0.35, R = 0.95, TALL = 5.1; // the figure is about 5 studs tall
const SIGNALS = new Set(["Touched", "TouchEnded", "ChildAdded", "ChildRemoved", "Changed", "MouseButton1Click", "Activated", "MouseClick", "PlayerAdded", "PlayerRemoving", "CharacterAdded", "Died", "HealthChanged", "Heartbeat", "Stepped", "RenderStepped", "InputBegan", "InputEnded", "OnServerEvent", "OnClientEvent", "Event", "Completed", "Destroying"]);
const EXTRA = { Player: {}, Humanoid: { WalkSpeed: 16, SprintSpeed: 0, JumpPower: 50, Health: 100, MaxHealth: 100 }, RunService: {}, UserInputService: {}, TweenService: {}, Debris: {}, PlayerGui: {}, Backpack: {}, StarterPlayerScripts: {}, StarterCharacterScripts: {}, DataModel: {}, Tween: {}, Sound: {} };

class Signal {
  constructor(game) { this.game = game; this.links = []; this.waits = []; }
  fire(...args) {
    for (const l of [...this.links]) if (l.on) { if (l.once) l.on = false; if (typeof l.fn === "function") l.fn(...args); else this.game.lua.call(l.fn, args, l.owner); }
    this.links = this.links.filter((l) => l.on);
    for (const w of this.waits.splice(0)) w(...args);
  }
}
class Link { constructor(fn, owner, once) { Object.assign(this, { fn, owner, once, on: true }); } }

class Inst {
  constructor(game, cls, name = cls, props = {}) { this.keep = true; Object.assign(this, { game, cls, name, props, children: [], parent: null, signals: {}, attributes: {} }); }
  get isPart() { return this.cls === "Part" || this.cls === "SpawnLocation" || this.cls === "MeshPart"; }
  signal(name) { return (this.signals[name] ??= new Signal(this.game)); }
  child(name) { return this.children.find((c) => c.name === name); }
  path() { return this.parent && this.parent.cls !== "DataModel" ? `${this.parent.path()}.${this.name}` : this.name; }
  *all() { for (const c of this.children) { yield c; yield* c.all(); } }
  inside(root) { for (let n = this; n; n = n.parent) if (n === root) return true; return false; }
  setParent(to) {
    if (to && to.inside(this)) throw new Error("can't put an object inside itself");
    if (this.gone && to) throw new Error(`${this.name} was destroyed`);
    if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent.signals.ChildRemoved?.fire(this); }
    this.parent = to ?? null;
    if (to) { to.children.push(this); to.signals.ChildAdded?.fire(this); }
    this.game.moved(this);
  }
  destroy() { if (this.gone) return; this.signals.Destroying?.fire(); for (const c of [...this.children]) c.destroy(); this.setParent(null); this.gone = true; this.signals = {}; }
  clone() { const c = new Inst(this.game, this.cls, this.name, structuredClone(this.props)); c.attributes = { ...this.attributes }; for (const k of this.children) { const x = k.clone(); x.parent = c; c.children.push(x); } return c; }
  set(key, value) { if (JSON.stringify(this.props[key]) === JSON.stringify(value)) return; const before = this.props; this.props = { ...before, [key]: value }; this.game.changed(this, key, before); }
}

const kinds = { v3: [V3, (v) => v.list, (v) => V3.from(v)], color: [C3, (v) => v.hex, (v) => C3.hex(v)], udim2: [U2, (v) => v.list, (v) => new U2(...v)], v2: [V3, (v) => [v.x, v.y], (v) => new V3(v[0], v[1])] };

class Place {
  constructor(g, place, { log, name }) {
    Object.assign(this, { g, log, queue: [], tweens: [], parts: new Set(), lights: new Map(), touching: new Set(), time: 0, loose: new Set(), modules: new Map(), dirtyGui: true });
    this.lua = new LuaHost({ read: (v, k) => this.read(v, k), write: (v, k, x) => this.write(v, k, x), describe: (v) => this.describe(v), log });
    this.root = new THREE.Group(); this.root.scale.setScalar(STUD); g.scene.add(this.root);
    this.model = new Inst(this, "DataModel", name);
    const plant = (node, parent) => { const i = new Inst(this, node.class, node.name, { ...(CLASSES[node.class] ? defaultsOf(node.class) : {}), ...structuredClone(node.props) }); i.parent = parent; parent.children.push(i); for (const c of node.children) plant(c, i); return i; };
    for (const s of place.services) plant(s, this.model);
    for (const s of ["RunService", "UserInputService", "TweenService", "Debris"]) this.service(s);
    const S = (n) => this.model.child(n);
    this.workspace = S("Workspace"); this.lighting = S("Lighting"); this.players = S("Players"); this.run = S("RunService"); this.keys = S("UserInputService");
    for (const n of ["StarterPlayerScripts", "StarterCharacterScripts"]) if (!S("StarterPlayer").child(n)) plant({ class: n, name: n, props: {}, children: [] }, S("StarterPlayer"));
    for (const i of this.workspace.all()) this.moved(i, true);
    this.light();
    this.globals();
  }
  service(name) { const found = this.model.child(name); if (found) return found; if (!SERVICES.includes(name) && !["RunService", "UserInputService", "TweenService", "Debris"].includes(name)) throw new Error(`"${name}" isn't a service Roxel has`); const i = new Inst(this, name); i.parent = this.model; this.model.children.push(i); return i; }

  // ---- drawing ----
  moved(inst) {
    const each = (i) => {
      const live = i.inside(this.workspace);
      if (i.isPart && !i.body) {
        if (live && !i.mesh) { i.mesh = partMesh(i.props); this.root.add(i.mesh); this.parts.add(i); this.fit(i); } else if (!live && i.mesh) { this.root.remove(i.mesh); i.mesh.geometry.dispose(); i.mesh.userData.cover?.geometry.dispose(); i.mesh.material.dispose(); i.mesh = null; this.parts.delete(i); this.loose.delete(i); this.touching.delete(i); }
        if (i.mesh) i.props.Anchored ? this.loose.delete(i) : this.loose.add(i);
      }
      if (i.cls === "PointLight") this.glow(i);
      if (CLASSES[i.cls]?.props.BackgroundColor3 || i.cls === "ScreenGui") this.dirtyGui = true;
      i.children.forEach(each);
    };
    each(inst);
    if (this.player && inst.name && (inst.name === "leaderstats" || inst.parent?.name === "leaderstats")) this.stats();
  }
  glow(i) {
    const on = i.parent?.mesh && i.parent.inside(this.workspace);
    let l = this.lights.get(i);
    if (!on) { if (l) { l.parent?.remove(l); this.lights.delete(i); } return; }
    if (!l) { if (this.lights.size >= 12) return; l = new THREE.PointLight(); this.lights.set(i, l); this.root.add(l); }
    l.color.set(i.props.Color); l.intensity = i.props.Enabled ? i.props.Brightness * 14 : 0; l.distance = i.props.Range * STUD; l.position.set(...i.parent.props.Position);
  }
  fit(i) { // numbers the collision code needs
    const m = i.mesh, [x, y, z] = i.props.Size; m.updateMatrix();
    i.turn = new THREE.Quaternion().copy(m.quaternion); i.back = i.turn.clone().invert(); i.half = new THREE.Vector3(x / 2, y / 2, z / 2); i.at = m.position; i.far = i.half.length();
    i.round = i.props.Shape === "Ball" ? Math.min(x, y, z) / 2 : 0;
  }
  changed(i, key, before) {
    if (i.mesh) { dressPart(i.mesh, i.props, before); if (key === "Position" || key === "Size" || key === "Orientation" || key === "Shape") this.fit(i); if (key === "Anchored") i.props.Anchored ? this.loose.delete(i) : this.loose.add(i); for (const c of i.children) if (c.cls === "PointLight") this.glow(c); }
    if (i.cls === "PointLight") this.glow(i);
    if (i === this.lighting) this.light();
    if (i.cls.endsWith("Value")) { i.signals.Changed?.fire(this.value(i, "Value")); if (i.parent?.name === "leaderstats") this.stats(); } else i.signals.Changed?.fire(key);
    if (CLASSES[i.cls]?.props.BackgroundColor3 || i.cls === "ScreenGui") this.dirtyGui = true;
    if (i === this.humanoid && key === "Health") { i.signals.HealthChanged?.fire(i.props.Health); if (i.props.Health <= 0) this.die(); this.g.setHud({ health: i.props.Health / i.props.MaxHealth }); }
  }
  light() {
    const p = this.lighting.props, d = daylight(p.ClockTime); this.day = d;
    this.g.setSky(d.sky, d.low, { color: p.FogColor, end: Math.max(5, p.FogEnd * STUD) });
    this.g.sun.color.copy(d.sun); this.g.sun.intensity = p.Brightness * (0.15 + 1.05 * d.day); this.g.hemi.color.set(p.Ambient); this.g.hemi.groundColor.set(p.Ambient); this.g.hemi.intensity = 0.35 + 0.9 * d.day; this.g.scene.environmentIntensity = 0.12 + 0.28 * d.day;
  }
  stats() { const s = this.player.child("leaderstats"); this.g.setHud({ progress: s ? s.children.filter((c) => c.cls.endsWith("Value")).map((c) => `${c.name}: ${c.props.Value}`).join(" · ") : "" }); }
  gui() {
    if (!this.playerGui) return;
    const flat = (i) => ({ id: (i.guiId ??= `g${(this.guiCount = (this.guiCount ?? 0) + 1)}`), cls: i.cls, p: i.props, kids: i.children.filter((c) => CLASSES[c.cls]?.props.BackgroundColor3).map(flat) });
    this.g.setHud({ gui: this.playerGui.children.filter((c) => c.cls === "ScreenGui" && c.props.Enabled).flatMap((c) => c.children.filter((k) => CLASSES[k.cls]?.props.BackgroundColor3).map(flat)) });
  }
  press(id) { for (const i of this.playerGui.all()) if (i.guiId === id) { i.signals.MouseButton1Click?.fire(); i.signals.Activated?.fire(); return; } }

  // ---- what scripts can see ----
  describe(v) { return v instanceof Inst ? v.name : v instanceof LuaRef ? v.kind : v === undefined || v === null ? "nil" : v instanceof Signal ? "Signal" : v instanceof Link ? "Connection" : String(v); }
  schema(i, key) { return CLASSES[i.cls]?.props[key]?.[0]; }
  value(i, key) { const v = i.props[key], kind = kinds[this.schema(i, key)] ?? (key === "Ambient" || key === "FogColor" ? kinds.color : null); return kind ? kind[2](v) : v; }
  read(v, key) {
    if (typeof key !== "string") throw new Error("expected a name");
    if (v instanceof Inst) {
      if (key === "Name") return v.name; if (key === "ClassName") return v.cls; if (key === "Parent") return v.parent ?? undefined;
      if (Object.hasOwn(METHODS, key)) return METHODS[key];
      if (v.body) { // the player's own parts follow the figure
        const p = this.p; if (key === "Position") return new V3(p.x, p.y + (v.name === "Head" ? 4.6 : 2.6), p.z); if (key === "CFrame") return new CF(new V3(p.x, p.y + 2.6, p.z), new V3(0, (this.g.player.yaw * 180) / Math.PI + 180, 0));
        if (key === "AssemblyLinearVelocity" || key === "Velocity") return new V3(this.v.x, this.v.y, this.v.z);
      }
      if (v.isPart) { if (key === "CFrame") return new CF(this.value(v, "Position"), this.value(v, "Orientation")); if (key === "AssemblyLinearVelocity" || key === "Velocity") return new V3(...(v.vel ?? [0, 0, 0])); if (key === "Rotation") return this.value(v, "Orientation"); if (key === "BrickColor") return this.value(v, "Color"); }
      if (v.cls === "Player") { if (key === "Character") return v.character ?? undefined; if (key === "UserId") return this.g.look.id ?? 0; if (key === "DisplayName") return v.name; }
      if (v === this.players && key === "LocalPlayer") return this.player; if (v === this.model && (key === "Workspace" || key === "workspace")) return this.workspace;
      if (v === this.workspace && key === "CurrentCamera") return undefined;
      if (Object.hasOwn(v.props, key) && key !== "Source") return this.value(v, key);
      if (SIGNALS.has(key)) return v.signal(key);
      const child = v.child(key); if (child) return child;
      if (v === this.model) return this.service(key);
      throw new Error(`${key} is not a valid member of ${v.cls} "${v.path()}"`);
    }
    if (v instanceof Signal) {
      if (key === "Connect" || key === "connect") return CONNECT; if (key === "Once") return ONCE; if (key === "Wait" || key === "wait") return WAIT;
    } else if (v instanceof Link) { if (key === "Disconnect" || key === "disconnect") return DISCONNECT; if (key === "Connected") return v.on; } else { const out = readValue(v, key); if (out !== undefined) return out; }
    throw new Error(`${key} is not a valid member`);
  }
  write(v, key, x) {
    if (!(v instanceof Inst)) throw new Error("this can't be changed");
    if (key === "Name") { v.name = String(x).slice(0, 60); if (v.parent?.name === "leaderstats" || v.name === "leaderstats") this.player && this.stats(); return; }
    if (key === "Parent") { if (x !== undefined && !(x instanceof Inst)) throw new Error("Parent must be an object or nil"); v.setParent(x); return; }
    if (v.body) {
      if ((key === "CFrame" && x instanceof CF) || (key === "Position" && x instanceof V3)) { const p = x instanceof CF ? x.p : x; this.p.set(p.x, p.y - 2.6, p.z); this.v.set(0, 0, 0); this.ground = null; return; }
      if ((key === "AssemblyLinearVelocity" || key === "Velocity") && x instanceof V3) { this.v.set(x.x, x.y, x.z); this.ground = null; this.flung = 0.35; return; }
    }
    if (v.isPart) {
      if (key === "CFrame" && x instanceof CF) { v.set("Position", x.p.list); v.set("Orientation", x.turn.list); return; }
      if (key === "AssemblyLinearVelocity" || key === "Velocity") { v.vel = x.list; return; } if (key === "Rotation") key = "Orientation"; if (key === "BrickColor") key = "Color";
    }
    if (!Object.hasOwn(v.props, key)) throw new Error(`${key} is not a valid member of ${v.cls} "${v.path()}"`);
    const type = this.schema(v, key), kind = kinds[type] ?? (key === "Ambient" || key === "FogColor" ? kinds.color : null), old = v.props[key];
    if (kind) { if (!(x instanceof kind[0])) throw new Error(`${key} needs a ${{ v3: "Vector3", color: "Color3", udim2: "UDim2", v2: "Vector2" }[type] ?? "Color3"}`); const next = kind[1](x); if (Array.isArray(next) && !next.every(Number.isFinite)) throw new Error(`${key} must be real numbers`); v.set(key, next); return; }
    if (type === "enum") { if (!CLASSES[v.cls].props[key][2].includes(x)) throw new Error(`${x} isn't a valid ${key}`); v.set(key, x); return; }
    if (typeof old === "number") { let n = num(x, `${key} to be a number`); if (!Number.isFinite(n)) throw new Error(`${key} must be a real number`); if (v.cls === "IntValue") n = Math.round(n); if (v === this.humanoid && key === "Health") n = Math.min(Math.max(n, 0), v.props.MaxHealth); v.set(key, n); return; }
    if (typeof old === "boolean") { v.set(key, Boolean(x)); return; }
    v.set(key, x === undefined ? "" : String(x).slice(0, 2000));
  }
  globals() {
    const L = this.lua, later = (s, go) => { this.queue.push({ at: this.time + Math.max(0, s || 0), go }); };
    const pause = (s) => new Yield((go) => { const t0 = this.time; later(s, () => go(this.time - t0)); });
    const say = (kind) => (...a) => { this.log(kind, a.map((v) => this.describe(v)).join(" ")); };
    const start = (fn, ...a) => { L.call(fn, a); };
    const task = { wait: pause, spawn: start, defer: (fn, ...a) => { later(0, () => L.call(fn, a)); }, delay: (s, fn, ...a) => { const owner = L.current?.owner; later(num(s), () => L.call(fn, a, owner)); } };
    L.table("task", task); for (const [k, v] of Object.entries({ wait: pause, spawn: start, delay: task.delay, print: say("print"), warn: say("warn"), tick: () => Date.now() / 1000, time: () => this.time, elapsedTime: () => this.time })) L.global(k, v);
    L.table("os", { time: () => Math.floor(Date.now() / 1000), clock: () => performance.now() / 1000 });
    for (const [n, lib] of Object.entries(LIBS)) L.table(n, lib);
    L.table("Random", { new: () => new Inst(this, "Random") });
    L.extend("math", { clamp: (v, a, b) => Math.min(Math.max(v, a), b), round: (v) => Math.round(v), sign: (v) => Math.sign(v), pow: (a, b) => a ** b, noise: (x = 0, y = 0, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; } });
    L.extend("table", { find: (t, v) => { const i = L.list(t).indexOf(v); return i < 0 ? undefined : i + 1; } });
    L.table("Instance", { new: (cls, parent) => { if (!CLASSES[cls]) throw new Error(`Roxel can't make a "${cls}"`); if ((this.made = (this.made ?? 0) + 1) > 20000) throw new Error("too many objects were made"); const i = new Inst(this, cls, cls, defaultsOf(cls)); if (cls === "Part") i.props.Anchored = false; if (parent) i.setParent(parent); return i; } });
    // Enum.Material.Neon and friends are simply their names.
    const group = { keep: true }; const names = { keep: true }; this.enums = [group, names]; const read = this.read.bind(this);
    this.read = (v, k) => (v === group ? names : v === names ? k : read(v, k)); L.global("Enum", group);
    L.global("require", (m) => { if (!(m instanceof Inst) || m.cls !== "ModuleScript") throw new Error("require needs a ModuleScript"); if (!this.modules.has(m)) this.modules.set(m, L.module(m.name, m.props.Source, { script: m })); return this.modules.get(m); });
    L.global("game", this.model); L.global("workspace", this.workspace);
  }
  start(root, kinds) { for (const i of [root, ...root.all()]) if (kinds.includes(i.cls) && i.props.Enabled) this.lua.run(i.name, i.props.Source, { script: i }, i); }

  begin(look) {
    this.g.look = look;
    const make = (cls, name, parent) => { const i = new Inst(this, cls, name, { ...(EXTRA[cls] ?? {}) }); i.parent = parent; parent?.children.push(i); return i; };
    this.make = make;
    this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.ground = null;
    this.player = new Inst(this, "Player", look.name ?? "Player"); this.playerGui = make("PlayerGui", "PlayerGui", this.player); make("Backpack", "Backpack", this.player);
    this.start(this.model.child("ReplicatedFirst"), ["LocalScript"]);
    this.start(this.model.child("ServerScriptService"), ["Script"]); this.start(this.workspace, ["Script"]);
    this.player.setParent(this.players); this.players.signals.PlayerAdded?.fire(this.player);
    for (const s of this.model.child("StarterPlayer").children) if (s.cls === "LocalScript") this.player.children.push(Object.assign(s.clone(), { parent: this.player }));
    this.start(this.player, ["LocalScript"]);
    this.spawn(); this.stats();
  }
  spawn() {
    const pads = [...this.workspace.all()].filter((i) => i.cls === "SpawnLocation"), pad = pads[Math.floor(Math.random() * pads.length)];
    const at = pad ? pad.props.Position : [0, 5, 0], up = pad ? pad.props.Size[1] / 2 : 0;
    this.p.set(at[0], at[1] + up + 0.05, at[2]); this.v.set(0, 0, 0); this.ground = null; this.dead = false; this.touching.clear();
    this.player.character?.destroy();
    const c = this.make("Model", this.player.name, null); this.player.character = c;
    const sp = this.model.child("StarterPlayer").props, h = this.humanoid = this.make("Humanoid", "Humanoid", c); Object.assign(h.props, { WalkSpeed: sp.CharacterWalkSpeed, JumpPower: sp.CharacterJumpPower, SprintSpeed: sp.CharacterSprintSpeed ?? 0 });
    for (const n of ["HumanoidRootPart", "Head", "Torso"]) { const part = this.make("Part", n, c); part.body = true; part.props = { ...defaultsOf("Part"), Anchored: false }; }
    c.parent = this.workspace; this.workspace.children.push(c);
    this.playerGui.children.slice().forEach((k) => k.destroy());
    for (const s of this.model.child("StarterGui").children) s.clone().setParent(this.playerGui);
    this.start(this.playerGui, ["LocalScript"]);
    this.player.signals.CharacterAdded?.fire(c); this.g.setHud({ health: 1 }); this.dirtyGui = true;
  }
  die() { if (this.dead) return; this.dead = true; this.humanoid.signals.Died?.fire(); this.queue.push({ at: this.time + Math.max(0.2, this.players.props.RespawnTime), go: () => this.spawn() }); }

  // ---- every step ----
  step(dt, wish, input) {
    this.time += dt;
    const due = this.queue.filter((q) => q.at <= this.time); if (due.length) { this.queue = this.queue.filter((q) => q.at > this.time); for (const q of due) q.go(); }
    this.run.signals.Stepped?.fire(this.time, dt); this.run.signals.RenderStepped?.fire(dt);
    for (const t of [...this.tweens]) {
      t.t += dt; let k = t.spec.time <= 0 ? 1 : t.t / t.spec.time; const end = k >= 1; k = Math.min(1, k); if (t.back) k = 1 - k;
      const e = t.spec.style === "Linear" ? k : t.spec.way === "In" ? k * k : t.spec.way === "InOut" ? (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2) : 1 - (1 - k) ** 2;
      for (const [key, [a, b]] of Object.entries(t.goals)) t.inst.gone || t.inst.set(key, typeof a === "number" ? a + (b - a) * e : typeof a === "string" ? new C3(...["r", "g", "b"].map((c) => C3.hex(a)[c] + (C3.hex(b)[c] - C3.hex(a)[c]) * e)).hex : a.map((v, i) => v + (b[i] - v) * e));
      if (end || t.inst.gone) { if (t.spec.reverses && !t.back) { t.back = true; t.t = 0; } else if (t.spec.repeat !== 0 && !t.inst.gone) { t.spec.repeat--; t.back = false; t.t = 0; } else { this.tweens.splice(this.tweens.indexOf(t), 1); t.tween.signals.Completed?.fire("Completed"); } }
    }
    this.fallLoose(dt);
    for (const i of this.parts) { i.moveX = i.at.x - (i.lastX ?? i.at.x); i.moveY = i.at.y - (i.lastY ?? i.at.y); i.moveZ = i.at.z - (i.lastZ ?? i.at.z); i.lastX = i.at.x; i.lastY = i.at.y; i.lastZ = i.at.z; }
    const h = this.humanoid.props, p = this.p, v = this.v;
    if (!this.dead) {
      if (this.ground && this.parts.has(this.ground)) { p.x += this.ground.moveX; p.y += Math.max(0, this.ground.moveY); p.z += this.ground.moveZ; }
      this.flung = (this.flung ?? 0) - dt; const grip = this.flung > 0 ? 0 : this.ground ? 14 : 6;
      const pace = input.sprint && h.SprintSpeed > 0 ? h.SprintSpeed : h.WalkSpeed;
      v.x += (wish.x * pace - v.x) * Math.min(1, grip * dt); v.z += (wish.z * pace - v.z) * Math.min(1, grip * dt);
      this.late = this.ground ? 0.1 : (this.late ?? 0) - dt;
      if (input.jump && this.late > 0 && h.JumpPower > 0) { v.y = h.JumpPower; this.late = 0; }
      v.y = Math.max(v.y - this.workspace.props.Gravity * dt, -260);
      this.ground = null;
      const hops = Math.min(6, Math.ceil((v.length() * dt) / 0.7) || 1), now = new Set();
      for (let i = 0; i < hops; i++) { p.addScaledVector(v, dt / hops); this.collide(now); }
      for (const i of now) if (!this.touching.has(i)) { const root = this.player.character.child("HumanoidRootPart"); i.signals.Touched?.fire(root); }
      for (const i of this.touching) if (!now.has(i)) i.signals.TouchEnded?.fire(this.player.character.child("HumanoidRootPart"));
      this.touching = now;
      if (p.y < -120) { this.humanoid.set("Health", 0); this.die(); }
      if (h.Health < h.MaxHealth && h.Health > 0) { this.heal = (this.heal ?? 0) + dt; if (this.heal > 1) { this.heal = 0; this.humanoid.set("Health", Math.min(h.MaxHealth, h.Health + h.MaxHealth / 100)); } }
    }
    this.run.signals.Heartbeat?.fire(dt);
    if (this.dirtyGui) { this.dirtyGui = false; this.gui(); }
  }
  collide(now) {
    const c = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3(), heights = [R, TALL / 2, TALL - R];
    for (const i of this.parts) {
      const reach = i.far + TALL; if (Math.abs(this.p.x - i.at.x) > reach || Math.abs(this.p.z - i.at.z) > reach || Math.abs(this.p.y + 2.5 - i.at.y) > reach) continue;
      for (const y of heights) {
        c.set(this.p.x, this.p.y + y, this.p.z).sub(i.at); let gap;
        if (i.round) { gap = c.length() - i.round; n.copy(c).normalize(); } else {
          c.applyQuaternion(i.back); const { x: hx, y: hy, z: hz } = i.half;
          let done = false;
          if (i.props.Shape === "Wedge") { // the slope runs from low at +z to high at -z
            n.set(0, hz, hy).normalize(); const over = c.dot(n);
            if (over > -R && Math.abs(c.x) < hx + R * 0.5 && c.z > -hz && c.z < hz + R * 0.6 && c.y > -hy) { gap = over; done = true; } else if (over > 0) continue;
          }
          if (!done) {
            q.set(Math.min(Math.max(c.x, -hx), hx), Math.min(Math.max(c.y, -hy), hy), Math.min(Math.max(c.z, -hz), hz)); n.copy(c).sub(q); gap = n.length();
            if (gap > 1e-6) n.divideScalar(gap); else { const dx = hx - Math.abs(c.x), dy = hy - Math.abs(c.y), dz = hz - Math.abs(c.z), least = Math.min(dx, dy, dz); n.set(0, 0, 0); if (least === dy) n.y = Math.sign(c.y) || 1; else if (least === dx) n.x = Math.sign(c.x) || 1; else n.z = Math.sign(c.z) || 1; gap = -least; }
          }
          n.applyQuaternion(i.turn);
        }
        if (gap > R + 0.12) continue;
        now.add(i);
        if (!i.props.CanCollide || gap >= R) { if (i.props.CanCollide && n.y > 0.6 && this.v.y <= 0.5) this.ground = i; continue; }
        // A low lip in front of the feet is stepped over instead of blocking.
        const top = i.at.y + i.half.y; if (y === R && Math.abs(n.y) < 0.5 && !i.round && i.props.Shape !== "Wedge" && Math.abs(i.turn.w) > 0.999 && top - this.p.y > 0 && top - this.p.y < 1.15 && this.v.y < 1) { this.p.y = top; continue; }
        this.p.addScaledVector(n, R - gap);
        if (n.y > 0.6) { this.ground = i; if (this.v.y < 0) this.v.y = 0; } else { const into = this.v.dot(n); if (into < 0) this.v.addScaledVector(n, -into); }
        if (!i.props.Anchored && n.y < 0.5) { i.vel ??= [0, 0, 0]; i.vel[0] -= n.x * 3; i.vel[2] -= n.z * 3; i.asleep = 0; }
      }
    }
  }
  fallLoose(dt) { // unanchored parts fall and slide, without tumbling
    for (const i of this.loose) {
      const vel = (i.vel ??= [0, 0, 0]); if (i.asleep > 40 && !vel[0] && !vel[2] && vel[1] <= 0) { if ((i.nap = (i.nap ?? 0) + 1) % 30) continue; }
      vel[1] = Math.max(vel[1] - this.workspace.props.Gravity * dt, -200); vel[0] *= 1 - 2.5 * dt; vel[2] *= 1 - 2.5 * dt; if (Math.hypot(vel[0], vel[2]) < 0.05) vel[0] = vel[2] = 0;
      const pos = [...i.props.Position], h = i.half, from = pos.join(); let rest = false;
      for (const a of [0, 2, 1]) {
        pos[a] += vel[a] * dt;
        for (const o of this.parts) {
          if (o === i || !o.props.CanCollide || !i.props.CanCollide) continue; const q = o.props.Position, k = o.half;
          if (Math.abs(pos[0] - q[0]) >= h.x + k.x - 1e-3 || Math.abs(pos[1] - q[1]) >= h.y + k.y - 1e-3 || Math.abs(pos[2] - q[2]) >= h.z + k.z - 1e-3) continue;
          const side = Math.sign(pos[a] - q[a]) || 1, half = [h.x + k.x, h.y + k.y, h.z + k.z][a]; pos[a] = q[a] + side * half; if (a === 1 && side > 0) rest = true; vel[a] = 0;
        }
      }
      if (pos[1] < -500) { i.destroy(); continue; }
      i.asleep = rest && pos.join() === from ? (i.asleep ?? 0) + 1 : 0; if (pos.join() !== from) i.set("Position", pos);
    }
  }
  click(ray) {
    const hits = ray.intersectObjects([...this.parts].map((i) => i.mesh), false); if (!hits.length) return;
    for (let i = [...this.parts].find((x) => x.mesh === hits[0].object); i && i !== this.workspace; i = i.parent) { const d = i.children.find((c) => c.cls === "ClickDetector"); if (d) { if (hits[0].distance / STUD < d.props.MaxActivationDistance + 25) d.signals.MouseClick?.fire(this.player); return; } }
  }
  key(name, down) { const event = new Inst(this, "InputObject", name, { KeyCode: name, UserInputType: "Keyboard" }); this.keys.signals[down ? "InputBegan" : "InputEnded"]?.fire(event, false); }
  stop() { this.lua.stop(); this.queue = []; this.tweens = []; }
}

const want = (v) => { if (!(v instanceof Inst)) throw new Error("use a colon here, as in part:Destroy()"); return v; };
const later = (i, s, go) => i.game.queue.push({ at: i.game.time + s, go });
const METHODS = {
  FindFirstChild: (i, name, deep) => (deep ? [...want(i).all()].find((c) => c.name === name) : want(i).child(name)),
  FindFirstChildOfClass: (i, cls) => want(i).children.find((c) => c.cls === cls), FindFirstChildWhichIsA: (i, cls) => want(i).children.find((c) => METHODS.IsA(c, cls)),
  FindFirstAncestor: (i, name) => { for (let n = want(i).parent; n; n = n.parent) if (n.name === name) return n; return undefined; },
  WaitForChild: (i, name, limit) => { const c = want(i).child(name); if (c) return c; const end = i.game.time + (limit ?? 1e9); let told = false; return new Yield((go) => { const t0 = i.game.time, look = () => { const f = i.child(name); if (f || i.game.time >= end) { go(f); return; } if (!told && i.game.time - t0 > 5) { told = true; i.game.log("warn", `Still waiting for "${name}" in ${i.path()}`); } later(i, 0.05, look); }; look(); }); },
  GetChildren: (i) => [...want(i).children], GetDescendants: (i) => [...want(i).all()], Destroy: (i) => { want(i).destroy(); }, Remove: (i) => { want(i).destroy(); }, Clone: (i) => want(i).clone(), ClearAllChildren: (i) => { for (const c of [...want(i).children]) c.destroy(); },
  IsA: (i, cls) => want(i).cls === cls || cls === "Instance" || (cls === "BasePart" && i.isPart) || (cls === "GuiObject" && Boolean(CLASSES[i.cls]?.props.BackgroundColor3)) || (cls === "LuaSourceContainer" && i.cls.endsWith("Script")),
  IsDescendantOf: (i, o) => i !== o && want(i).inside(want(o)), GetFullName: (i) => want(i).path(),
  SetAttribute: (i, k, v) => { want(i).attributes[String(k)] = v; }, GetAttribute: (i, k) => { const a = want(i).attributes; return Object.hasOwn(a, k) ? a[k] : undefined; },
  GetPropertyChangedSignal: (i, key) => { const s = new Signal(i.game); want(i).signal("Changed").links.push(new Link((k) => { if (k === key || i.cls.endsWith("Value")) s.fire(); }, null)); return s; },
  GetService: (i, name) => want(i).game.service(String(name)),
  GetPlayers: (i) => (want(i).game.player?.parent ? [i.game.player] : []), GetPlayerFromCharacter: (i, c) => (c && c === want(i).game.player?.character ? i.game.player : undefined), LoadCharacter: (i) => { want(i).game.spawn(); }, Kick: (i, why) => { want(i).game.g.end(0, String(why ?? "You were kicked")); },
  TakeDamage: (i, n) => { want(i).game.write(i, "Health", i.props.Health - num(n)); }, MoveTo: (i, at) => { if (want(i) === i.game.player?.character) i.game.write(i.child("HumanoidRootPart"), "Position", at.plus(new V3(0, 2.6, 0))); else METHODS.PivotTo(i, new CF(at)); },
  PivotTo: (i, cf) => { if (want(i) === i.game.player?.character) { i.game.write(i.child("HumanoidRootPart"), "CFrame", cf); return; } const parts = i.isPart ? [i] : [...i.all()].filter((c) => c.isPart); if (!parts.length) return; const d = cf.p.plus(V3.from(parts[0].props.Position), -1); for (const p of parts) p.set("Position", V3.from(p.props.Position).plus(d).list); },
  GetPivot: (i) => { const p = want(i).isPart ? i : [...i.all()].find((c) => c.isPart); return p ? i.game.read(p, "CFrame") : new CF(); },
  FireServer: (i, ...a) => { want(i).signals.OnServerEvent?.fire(i.game.player, ...a); }, FireClient: (i, p, ...a) => { want(i).signals.OnClientEvent?.fire(...a); }, FireAllClients: (i, ...a) => { want(i).signals.OnClientEvent?.fire(...a); }, Fire: (i, ...a) => { want(i).signals.Event?.fire(...a); },
  AddItem: (i, thing, s) => { later(want(i), num(s ?? 10), () => thing.destroy()); }, IsKeyDown: (i, k) => want(i).game.g.held?.has(k) ?? false, NextNumber: (i, a = 0, b = 1) => a + Math.random() * (b - a), NextInteger: (i, a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  Create: (i, inst, spec, goals) => {
    want(inst); if (!(spec instanceof TweenSpec)) throw new Error("Create needs a TweenInfo"); const tween = new Inst(i.game, "Tween", "Tween"), raw = i.game.lua.fields(goals);
    for (const k of Object.keys(raw)) if (!Object.hasOwn(inst.props, k) && k !== "CFrame") throw new Error(`${k} can't be tweened`);
    tween.plan = [inst, spec, raw]; return tween;
  },
  Play: (i) => { if (!want(i).plan) return; const [inst, spec, raw] = i.plan, goals = {}; for (const [k0, v] of Object.entries(raw)) { const k = k0 === "CFrame" ? "Position" : k0, to = v instanceof CF ? v.p.list : v instanceof V3 || v instanceof U2 ? v.list : v instanceof C3 ? v.hex : num(v); goals[k] = [inst.props[k], to]; } i.game.tweens = i.game.tweens.filter((t) => t.inst !== inst || !Object.keys(goals).some((k) => t.goals[k])); i.game.tweens.push({ inst, spec: { ...spec }, goals, t: 0, tween: i }); },
  Cancel: (i) => { i.game.tweens = i.game.tweens.filter((t) => t.tween !== i); }, Stop: () => {},
};
const link = (s, fn, once) => { if (!(fn instanceof LuaRef) || fn.kind !== "function") throw new Error("Connect needs a function"); const l = new Link(fn, s.game.lua.current?.owner, once); s.links.push(l); return l; };
const CONNECT = (s, fn) => link(s, fn, false), ONCE = (s, fn) => link(s, fn, true), DISCONNECT = (l) => { l.on = false; }, WAIT = (s) => new Yield((go) => { s.waits.push(go); });

export function PlaceWorld(g, { place, look, log = () => {}, name }) {
  const world = new Place(g, place, { log, name });
  const { player } = g;
  g.place = world; g.cam.distance = 7;
  world.begin(look); player.p.copy(world.p).multiplyScalar(STUD);
  g.setHud({ ready: true });
  const hidden = { was: false };
  return {
    blockers: () => [...world.parts].filter((i) => i.props.CanCollide && i.props.Transparency < 0.5).map((i) => i.mesh),
    control(dt, wish) {
      world.step(dt, wish, g.input);
      player.p.copy(world.p).multiplyScalar(STUD); player.ground = world.ground; player.v.copy(world.v).multiplyScalar(STUD);
      if (wish.lengthSq() > 0.01 && !world.dead) { const to = Math.atan2(wish.x, wish.z); player.yaw += Math.atan2(Math.sin(to - player.yaw), Math.cos(to - player.yaw)) * Math.min(1, 13 * dt); }
      const pace = Math.hypot(world.v.x, world.v.z) / 16; player.speed += (Math.min(1.4, pace) - player.speed) * Math.min(1, 10 * dt);
      if (hidden.was !== world.dead) { hidden.was = world.dead; player.hidden = world.dead; }
    },
    die() { if (!world.dead) { world.humanoid.set("Health", 0); world.die(); } },
    stop: () => world.stop(),
  };
}
