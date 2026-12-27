"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { daylight, dressPart, partMesh } from "@/app/_roxel/studio/build";
import { isPart } from "@/app/_roxel/studio/tree";

const DEG = 180 / Math.PI, tidy = (v) => Math.round(v * 1000) / 1000;

export default function Viewport({ place, picked, tool, snap, turn = 15, wall, grid = true, onSelect, onMany, onDraw, spot }) {
  const holder = useRef(null), view = useRef(null);
  const live = useRef({}); live.current = { onSelect, onMany, onDraw, tool, snap, wall };

  useEffect(() => {
    const el = holder.current, renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.5, 4000);
    camera.position.set(28, 22, 38);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; pm.dispose();
    const hemi = new THREE.HemisphereLight("#ffffff", "#888888", 1), sun = new THREE.DirectionalLight("#ffffff", 2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, far: 400 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.1;
    const grid = new THREE.GridHelper(400, 100, "#8a93a6", "#5b6270"); grid.material.transparent = true; grid.material.opacity = 0.25; grid.position.y = 0.02;
    const outlines = new THREE.Group(), pivot = new THREE.Object3D(), handles = new THREE.Group(); handles.visible = false;
    const AXES = [[1, 0, 0, "#ff5a5a"], [0, 1, 0, "#63e06a"], [0, 0, 1, "#5a9bff"]];
    for (const [i, [x, y, z, color]] of AXES.entries()) for (const way of [1, -1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true })); h.renderOrder = 9; h.userData = { i, way, dir: new THREE.Vector3(x, y, z).multiplyScalar(way) }; handles.add(h); }
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#5aa9ff", transparent: true, opacity: 0.45, depthWrite: false })); ghost.visible = false;
    scene.add(hemi, sun, grid, outlines, pivot, handles, ghost);
    const orbit = new OrbitControls(camera, renderer.domElement); orbit.target.set(0, 2, 0); orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }; orbit.maxDistance = 900;
    const gizmo = new TransformControls(camera, renderer.domElement); scene.add(gizmo.getHelper());
    let dirty = 30, frame = 0, dragged = false;
    const draw = () => { dirty = Math.max(dirty, 2); };
    orbit.addEventListener("change", draw); gizmo.addEventListener("change", draw);
    // Moving and turning work on everything selected at once, around one pivot.
    let grabbed = null;
    gizmo.addEventListener("dragging-changed", (e) => {
      orbit.enabled = !e.value;
      if (e.value) { pivot.updateMatrix(); grabbed = { p: pivot.position.clone(), back: pivot.matrix.clone().invert(), parts: view.current.chosen.map((id) => meshes.get(id)).filter(Boolean).map((m) => { m.updateMatrix(); return [m, m.matrix.clone()]; }) }; return; }
      dragged = true; setTimeout(() => { dragged = false; }, 50);
      const out = {}; for (const [m] of grabbed?.parts ?? []) { const r = new THREE.Euler().setFromQuaternion(m.quaternion, "YXZ"); out[m.userData.id] = live.current.tool === "rotate" ? { Position: m.position.toArray().map(tidy), Orientation: [r.x, r.y, r.z].map((v) => tidy(v * DEG)) } : { Position: m.position.toArray().map(tidy) }; }
      grabbed = null; live.current.onMany(out);
    });
    gizmo.addEventListener("objectChange", () => {
      if (!grabbed) return;
      const s = live.current.snap; if (s && live.current.tool === "move") for (const a of ["x", "y", "z"]) pivot.position[a] = grabbed.p[a] + Math.round((pivot.position[a] - grabbed.p[a]) / s) * s;
      pivot.updateMatrix(); const change = pivot.matrix.clone().multiply(grabbed.back);
      for (const [m, was] of grabbed.parts) change.clone().multiply(was).decompose(m.position, m.quaternion, new THREE.Vector3());
      for (const o of outlines.children) o.update(); draw();
    });
    const meshes = new Map(), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); let start = null, pull = null, line = null;
    const aim = (e) => { const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); return ray; };
    const cast = (e) => aim(e).intersectObjects([...meshes.values()], false)[0];
    // How far along a line through "at" the mouse is.
    const along = (e, at, dir) => { const r = aim(e).ray, w = at.clone().sub(r.origin), b = dir.dot(r.direction), k = 1 - b * b; return k < 1e-4 ? 0 : (b * w.dot(r.direction) - w.dot(dir)) / k; };
    // Starting from the side of a wall joins it: same ground, and the middle of its thickness. On top of something, builds on top.
    const joined = ({ point: p, face, object: m }) => {
      const out = face.normal.clone().applyQuaternion(m.quaternion); if (out.y > 0.5) return p;
      const [x, , z] = m.userData.props.Size, deep = Math.abs(face.normal.x) > 0.5 ? x : z;
      if (deep <= 4) p.addScaledVector(out, -deep / 2);
      p.y = new THREE.Box3().setFromObject(m).min.y; return p;
    };
    const point = (e, level) => { if (level === undefined) { const hit = cast(e); if (hit) return joined(hit); } ground.constant = -(level ?? 0); return aim(e).ray.intersectPlane(ground, new THREE.Vector3()); };
    const grid1 = (v) => { const s = live.current.snap || 0.25; return Math.round(v / s) * s; };
    const shape = (to) => { // the wall or floor being drawn
      const { from } = line, { height, thick } = live.current.wall, dx = to.x - from.x, dz = to.z - from.z;
      if (live.current.tool === "floor") return { Size: [Math.abs(dx), 1, Math.abs(dz)], Position: [from.x + dx / 2, from.y + 0.5, from.z + dz / 2], Orientation: [0, 0, 0] };
      const step = Math.PI / 12, turn = Math.round(Math.atan2(-dz, dx) / step) * step, long = grid1(Math.hypot(dx, dz)); // walls turn in 15 degree steps, and overlap by half their thickness so corners close
      return { Size: [long < 0.5 ? 0 : long + thick, height, thick], Position: [from.x + (Math.cos(turn) * long) / 2, from.y + height / 2, from.z - (Math.sin(turn) * long) / 2], Orientation: [0, tidy(turn * DEG), 0] };
    };
    const down = (e) => {
      start = [e.clientX, e.clientY]; if (e.button) return;
      if (["wall", "floor"].includes(live.current.tool)) { const p = point(e); if (!p) return; line = { from: new THREE.Vector3(grid1(p.x), tidy(p.y), grid1(p.z)) }; renderer.domElement.setPointerCapture(e.pointerId); return; }
      const hit = handles.visible && aim(e).intersectObjects(handles.children, false)[0];
      if (hit) { const m = meshes.get(view.current.chosen[0]), { i, way, dir } = hit.object.userData, out = dir.clone().applyQuaternion(m.quaternion); pull = { m, i, way, out, at: m.position.clone(), size: m.userData.props.Size, t: along(e, m.position, out) }; pull.next = pull.size[i]; orbit.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); }
    };
    const move = (e) => {
      if (line) { const p = point(e, line.from.y); if (!p) return; p.x = grid1(p.x); p.z = grid1(p.z); line.part = shape(p); ghost.visible = line.part.Size.every((v) => v > 0); ghost.scale.set(...line.part.Size.map((v) => Math.max(v, 0.01))); ghost.position.set(...line.part.Position); ghost.rotation.y = line.part.Orientation[1] / DEG; draw(); return; }
      if (!pull) return;
      const s = live.current.snap || 0.05, by = Math.round((along(e, pull.at, pull.out) - pull.t) / s) * s; pull.next = Math.max(Math.min(s, pull.size[pull.i]), tidy(pull.size[pull.i] + by));
      pull.m.scale.setComponent(pull.i, pull.next / pull.size[pull.i]); pull.m.position.copy(pull.at).addScaledVector(pull.out, (pull.next - pull.size[pull.i]) / 2); view.current.place(); for (const o of outlines.children) o.update(); draw();
    };
    const up = (e) => {
      if (line) { const part = line.part; line = null; ghost.visible = false; draw(); if (part && part.Size.every((v) => v > 0)) live.current.onDraw(part); return; }
      if (pull) { const p = pull; pull = null; orbit.enabled = true; p.m.scale.set(1, 1, 1); if (p.next !== p.size[p.i]) live.current.onMany({ [p.m.userData.id]: { Size: p.size.map((v, i) => (i === p.i ? p.next : v)), Position: p.m.position.toArray().map(tidy) } }); dragged = true; setTimeout(() => { dragged = false; }, 50); return; }
      if (!start || e.button || dragged || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return; live.current.onSelect(cast(e)?.object.userData.id ?? null, e.shiftKey || e.ctrlKey || e.metaKey);
    };
    // Before OrbitControls sees it, so pulling a handle doesn't turn the camera too.
    renderer.domElement.addEventListener("pointerdown", down, true); renderer.domElement.addEventListener("pointermove", move); renderer.domElement.addEventListener("pointerup", up);
    const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); draw(); };
    const watch = new ResizeObserver(size); watch.observe(el); size();
    const tick = () => { frame = requestAnimationFrame(tick); if (dirty <= 0) return; dirty--; if (handles.visible) for (const h of handles.children) h.scale.setScalar(Math.max(0.25, camera.position.distanceTo(h.position) * 0.022)); renderer.render(scene, camera); };
    tick();
    // Puts the resize handles on the six faces of the selected part.
    const settle = () => { const m = meshes.get(view.current.chosen[0]); if (!m) return; const s = m.userData.props.Size; for (const h of handles.children) { const { i, dir } = h.userData; h.position.copy(dir).multiplyScalar((s[i] * m.scale.getComponent(i)) / 2 + 0.6).applyQuaternion(m.quaternion).add(m.position); } };
    view.current = { grid, scene, camera, orbit, gizmo, meshes, outlines, pivot, handles, hemi, sun, draw, chosen: [], place: settle };
    if (window.location.hash === "#test") window.roxelView = view.current;
    return () => { cancelAnimationFrame(frame); watch.disconnect(); gizmo.dispose(); orbit.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); view.current = null; };
  }, []);

  useEffect(() => {
    const v = view.current, seen = new Set();
    const walk = (n) => {
      if (isPart(n)) {
        seen.add(n.id); let m = v.meshes.get(n.id);
        if (!m) { m = partMesh(n.props); v.meshes.set(n.id, m); v.scene.add(m); } else if (m.userData.props !== n.props) { m.scale.set(1, 1, 1); dressPart(m, n.props, m.userData.props); m.position.set(...n.props.Position); }
        m.userData.id = n.id; m.userData.props = n.props; if (n.props.Transparency >= 1) { m.visible = true; m.material.opacity = 0.15; }
      }
      n.children.forEach(walk);
    };
    place.services.find((s) => s.class === "Workspace").children.forEach(walk);
    for (const [id, m] of v.meshes) if (!seen.has(id)) { v.scene.remove(m); m.material.dispose(); m.geometry.dispose(); m.userData.cover?.geometry.dispose(); v.meshes.delete(id); }
    const p = place.services.find((s) => s.class === "Lighting").props, d = daylight(p.ClockTime);
    v.scene.background = d.low.clone().lerp(d.sky, 0.4); v.sun.color.copy(d.sun); v.sun.intensity = p.Brightness * (0.15 + 1.05 * d.day); v.sun.position.set(70, 150, 55); v.hemi.color.set(p.Ambient); v.hemi.intensity = 0.35 + 0.9 * d.day;
    v.draw();
  }, [place]);

  useEffect(() => {
    const v = view.current, list = picked.map((id) => v.meshes.get(id)).filter(Boolean), drawing = tool === "wall" || tool === "floor";
    v.chosen = picked.filter((id) => v.meshes.has(id));
    for (const o of [...v.outlines.children]) { v.outlines.remove(o); o.dispose(); }
    for (const m of list.slice(0, 200)) v.outlines.add(new THREE.BoxHelper(m, "#5aa9ff"));
    v.orbit.mouseButtons = drawing ? { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    v.handles.visible = tool === "scale" && list.length === 1; if (v.handles.visible) v.place();
    if (list.length && (tool === "move" || tool === "rotate")) {
      const box = new THREE.Box3(); for (const m of list) box.expandByObject(m);
      v.pivot.scale.set(1, 1, 1); if (list.length === 1) { v.pivot.position.copy(list[0].position); v.pivot.quaternion.copy(list[0].quaternion); } else { box.getCenter(v.pivot.position); v.pivot.quaternion.identity(); }
      v.gizmo.attach(v.pivot); v.gizmo.setMode(tool === "move" ? "translate" : "rotate"); v.gizmo.setSpace(tool === "move" ? "world" : "local"); v.gizmo.setTranslationSnap(null); v.gizmo.setRotationSnap(turn ? (turn * Math.PI) / 180 : null);
    } else v.gizmo.detach();
    v.draw();
  }, [picked, tool, snap, turn, place]);

  useEffect(() => { const v = view.current; v.grid.visible = grid; v.draw(); }, [grid]);

  // Where new parts go: in front of the camera's focus. focus() jumps to something.
  useEffect(() => {
    spot.current = { at: () => view.current.orbit.target.toArray().map((v) => Math.round(v)), focus: (id) => { const m = view.current.meshes.get(id); if (!m) return; const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).length(), dir = view.current.camera.position.clone().sub(view.current.orbit.target).normalize(); view.current.orbit.target.copy(m.position); view.current.camera.position.copy(m.position).addScaledVector(dir, Math.max(8, Math.min(150, s * 1.6))); view.current.orbit.update(); } };
  }, [spot]);

  return <div ref={holder} className="absolute inset-0 [&>canvas]:block" data-viewport />;
}
