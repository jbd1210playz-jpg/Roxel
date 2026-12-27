"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { daylight, dressPart, partMesh } from "@/app/_roxel/studio/build";
import { isPart } from "@/app/_roxel/studio/tree";

const DEG = 180 / Math.PI, tidy = (v) => Math.round(v * 1000) / 1000;

export default function Viewport({ place, selected, tool, snap, grid = true, onSelect, onChange, spot }) {
  const holder = useRef(null), view = useRef(null);
  const live = useRef({}); live.current = { onSelect, onChange, tool, snap };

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
    const outline = new THREE.BoxHelper(new THREE.Mesh(new THREE.BoxGeometry()), "#5aa9ff"); outline.visible = false;
    scene.add(hemi, sun, grid, outline);
    const orbit = new OrbitControls(camera, renderer.domElement); orbit.target.set(0, 2, 0); orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }; orbit.maxDistance = 900;
    const gizmo = new TransformControls(camera, renderer.domElement); scene.add(gizmo.getHelper());
    let dirty = 30, frame = 0, dragged = false;
    const draw = () => { dirty = Math.max(dirty, 2); };
    orbit.addEventListener("change", draw); gizmo.addEventListener("change", draw);
    gizmo.addEventListener("dragging-changed", (e) => {
      orbit.enabled = !e.value; const m = gizmo.object;
      if (e.value) { m.userData.from = m.scale.clone(); return; }
      dragged = true; setTimeout(() => { dragged = false; }, 50);
      const { id, props } = m.userData, k = m.scale.clone().divide(m.userData.from), min = (v) => Math.max(0.05, tidy(v));
      live.current.onChange(id, live.current.tool === "scale" ? { Size: [min(props.Size[0] * Math.abs(k.x)), min(props.Size[1] * Math.abs(k.y)), min(props.Size[2] * Math.abs(k.z))] } : live.current.tool === "rotate" ? { Orientation: (() => { const r = new THREE.Euler().setFromQuaternion(m.quaternion, "YXZ"); return [tidy(r.x * DEG), tidy(r.y * DEG), tidy(r.z * DEG)]; })() } : { Position: m.position.toArray().map(tidy) });
    });
    const meshes = new Map(), ray = new THREE.Raycaster(); let start = null;
    const cast = (e) => { const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); return ray.intersectObjects([...meshes.values()], false)[0]; };
    const down = (e) => { start = [e.clientX, e.clientY]; }, up = (e) => { if (!start || e.button || dragged || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return; live.current.onSelect(cast(e)?.object.userData.id ?? null); };
    renderer.domElement.addEventListener("pointerdown", down); renderer.domElement.addEventListener("pointerup", up);
    const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); draw(); };
    const watch = new ResizeObserver(size); watch.observe(el); size();
    const tick = () => { frame = requestAnimationFrame(tick); if (dirty <= 0) return; dirty--; if (outline.visible) outline.update(); renderer.render(scene, camera); };
    tick();
    view.current = { grid, scene, camera, orbit, gizmo, meshes, outline, hemi, sun, draw };
    return () => { cancelAnimationFrame(frame); watch.disconnect(); gizmo.dispose(); orbit.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); view.current = null; };
  }, []);

  useEffect(() => {
    const v = view.current, seen = new Set();
    const walk = (n) => {
      if (isPart(n)) {
        seen.add(n.id); let m = v.meshes.get(n.id);
        if (!m) { m = partMesh(n.props); v.meshes.set(n.id, m); v.scene.add(m); } else if (m.userData.props !== n.props) { m.scale.copy(m.userData.from ?? m.scale); dressPart(m, n.props, { ...m.userData.props, ...(m.userData.from && { Size: null }) }); }
        m.userData.from = null; m.userData.id = n.id; m.userData.props = n.props; if (n.props.Transparency >= 1) { m.visible = true; m.material.opacity = 0.15; }
      }
      n.children.forEach(walk);
    };
    place.services.find((s) => s.class === "Workspace").children.forEach(walk);
    for (const [id, m] of v.meshes) if (!seen.has(id)) { if (v.gizmo.object === m) v.gizmo.detach(); v.scene.remove(m); m.material.dispose(); if (m.userData.own) m.geometry.dispose(); v.meshes.delete(id); }
    const p = place.services.find((s) => s.class === "Lighting").props, d = daylight(p.ClockTime);
    v.scene.background = d.low.clone().lerp(d.sky, 0.4); v.sun.color.copy(d.sun); v.sun.intensity = p.Brightness * (0.15 + 1.05 * d.day); v.sun.position.set(70, 150, 55); v.hemi.color.set(p.Ambient); v.hemi.intensity = 0.35 + 0.9 * d.day;
    v.draw();
  }, [place]);

  useEffect(() => {
    const v = view.current, m = v.meshes.get(selected);
    v.outline.visible = Boolean(m); if (m) v.outline.setFromObject(m);
    if (m && tool !== "select") { v.gizmo.attach(m); v.gizmo.setMode({ move: "translate", scale: "scale", rotate: "rotate" }[tool]); v.gizmo.setSpace(tool === "move" ? "world" : "local"); v.gizmo.setTranslationSnap(snap || null); v.gizmo.setRotationSnap(snap ? Math.PI / 12 : null); v.gizmo.setScaleSnap(null); } else v.gizmo.detach();
    v.draw();
  }, [selected, tool, snap, place]);

  useEffect(() => { const v = view.current; v.grid.visible = grid; v.draw(); }, [grid]);

  // Where new parts go: in front of the camera's focus. focus() jumps to something.
  useEffect(() => {
    spot.current = { at: () => view.current.orbit.target.toArray().map((v) => Math.round(v)), focus: (id) => { const m = view.current.meshes.get(id); if (!m) return; const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).length(), dir = view.current.camera.position.clone().sub(view.current.orbit.target).normalize(); view.current.orbit.target.copy(m.position); view.current.camera.position.copy(m.position).addScaledVector(dir, Math.max(8, Math.min(150, s * 1.6))); view.current.orbit.update(); } };
  }, [spot]);

  return <div ref={holder} className="absolute inset-0 [&>canvas]:block" data-viewport />;
}
