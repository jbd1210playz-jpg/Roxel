"use client";

// The live figure: drag to turn it. It waves when what it's wearing changes.
import { drawable } from "../lib/catalog";
import { useEffect, useRef, useState } from "react";

export default function Avatar3D({ skin, items, className = "", label = "Avatar", aside = false, wave = true }) {
  const holder = useRef(null), stage = useRef(null);
  const [ready, setReady] = useState(false);
  const look = JSON.stringify([skin, items.map(drawable)]);

  const setup = useRef({ aside, wave });
  useEffect(() => {
    const { aside } = setup.current;
    let gone = false, stop = () => {};
    (async () => {
      const [THREE, { makeRenderer, setUpLight }, { buildFigure, pose }, { loadModels }] = await Promise.all([import("three"), import("./three/stage"), import("./three/figure"), import("./three/models")]);
      if (gone || !holder.current) return;
      const el = holder.current, renderer = makeRenderer();
      renderer.shadowMap.enabled = true;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
      setUpLight(scene, renderer, { shadows: true });
      const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const turn = { now: -0.3, to: -0.3 };
      let figure = null, waveUntil = 0, frame = 0, zoom = 1, raise = 0;
      const size = () => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false); camera.aspect = w / h;
        const d = 5.1 * zoom * Math.max(1, 0.62 / camera.aspect);
        camera.position.set(0, 1.12 + raise, d); camera.lookAt(0, 0.93 + raise, 0);
        if (aside && w > 720) camera.setViewOffset(w, h, -w * 0.24, 0, w, h); else if (aside) camera.setViewOffset(w, h, 0, h * 0.17, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix();
      };
      const watch = new ResizeObserver(size); watch.observe(el); size();
      let latest = "";
      const api = { async dress(json, wave) {
        const [s, i] = JSON.parse(json);
        latest = json;
        if (i.some((x) => x.mesh_id)) { await loadModels(i); if (gone || latest !== json) return; }
        if (figure) scene.remove(figure.group);
        figure = buildFigure({ skin: s, items: i }); scene.add(figure.group);
        // Step back for tall or wide uploads.
        const b = new THREE.Box3().setFromObject(figure.group), over = Math.max(0, b.max.y - 1.9), out = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z);
        zoom = Math.min(3, Math.max(1 + over / 2.1, out / 0.68)); raise = over / 2; size();
        if (wave && !calm) waveUntil = performance.now() + 1700;
      } };
      stage.current = api;
      api.dress(el.dataset.look, false);
      let grab = null;
      const down = (e) => { grab = [e.clientX, turn.to]; el.setPointerCapture(e.pointerId); };
      const move = (e) => { if (grab) turn.to = grab[1] + (e.clientX - grab[0]) * 0.012; };
      const up = () => { grab = null; };
      const keys = (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { turn.to += e.key === "ArrowLeft" ? -0.4 : 0.4; e.preventDefault(); } };
      el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("keydown", keys);
      // Slow devices get a smaller picture without shadows, drawn less often.
      let cost = 0, frames = 0, slow = false, drawn = 0, prior = 0;
      const seen = { on: true };
      const eye = new IntersectionObserver(([entry]) => { seen.on = entry.isIntersecting; }); eye.observe(el);
      const tick = (now) => {
        frame = requestAnimationFrame(tick);
        if (!seen.on || document.hidden) { prior = 0; return; }
        if (slow && now - drawn < (Math.abs(turn.to - turn.now) > 0.01 ? 120 : 400)) return;
        if (prior && !slow) { cost += now - prior; if (++frames === 12) { if (cost / frames > 70) { slow = true; renderer.shadowMap.enabled = false; renderer.setPixelRatio(0.75); size(); scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } cost = frames = 0; } }
        prior = drawn = now;
        turn.now += (turn.to - turn.now) * (slow ? 0.6 : 0.16);
        if (!figure) return;
        figure.group.rotation.y = turn.now;
        const left = (waveUntil - now) / 1700, wave = left > 0 ? Math.min(1, Math.sin(Math.min(1, left) * Math.PI) * 1.8) : 0;
        pose(figure, { t: calm ? 0.4 : now / 1000, wave });
        renderer.render(scene, camera);
      };
      frame = requestAnimationFrame(tick);
      setReady(true);
      stop = () => { cancelAnimationFrame(frame); eye.disconnect(); watch.disconnect(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); stage.current = null; };
    })().catch((error) => console.error("Could not start the 3D view:", error.message));
    return () => { gone = true; stop(); };
  }, []);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    stage.current?.dress(look, setup.current.wave);
  }, [look]);

  return (
    <div ref={holder} data-look={look} data-ready={ready || undefined} tabIndex={0} role="img" aria-label={`${label}. Drag, or use the left and right arrow keys, to turn.`}
      className={`relative cursor-grab active:cursor-grabbing touch-pan-y [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:w-full [&>canvas]:h-full ${className}`} />
  );
}
