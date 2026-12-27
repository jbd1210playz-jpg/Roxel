"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUp, faBars, faCommentDots, faHand, faMicrophoneSlash } from "@fortawesome/free-solid-svg-icons";
import Chat from "./Chat";
import GameMenu from "./GameMenu";
import useRoom from "./useRoom";
import GameGui from "@/app/_roxel/game/GameGui";
import { button } from "@/app/_roxel/styles";
import { commas } from "@/app/lib/catalog";
import { recordVisit, saveScore } from "@/app/lib/roxel-actions";

const KEYS = { KeyW: ["y", 1], ArrowUp: ["y", 1], KeyS: ["y", -1], ArrowDown: ["y", -1], KeyA: ["x", -1], ArrowLeft: ["x", -1], KeyD: ["x", 1], ArrowRight: ["x", 1] };

const keyName = (code) => code.replace(/^Key|^Digit/, "").replace(/^Arrow(.*)$/, "$1").replace("ShiftLeft", "LeftShift").replace("ControlLeft", "LeftControl").replace("Enter", "Return");

// inside = running in the Studio, which has its own buttons and output.
export default function Player({ experience, look, back, signedIn, inside = false, control, onLog = () => {} }) {
  const router = useRouter();
  const holder = useRef(null), run = useRef(null), counted = useRef(false);
  const [round, setRound] = useState(0);
  const [hud, setHud] = useState({});
  const [menu, setMenu] = useState(false);
  const [best, setBest] = useState(null);
  const [touch, setTouch] = useState(false);
  const [stick, setStick] = useState(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState("people"), [chatOpen, setChatOpen] = useState(false), [goal, setGoal] = useState(true), [notice, setNotice] = useState(""), [photos, setPhotos] = useState([]), [fps, setFps] = useState(0);
  const [settings, setSettings] = useState({ volume: 1, turn: 1, shadows: true, stats: false });
  const chatBox = useRef(null), live = useRef({});
  const started = Boolean(hud.goal || hud.ready);
  const room = useRoom({ experienceId: experience.id, on: signedIn && !inside && started, meId: look.id, run });
  const start = useRef({ experience, look }); // the game keeps its first copy, so a page refresh can't restart it

  useEffect(() => { // saved on this device
    try { const saved = JSON.parse(localStorage.getItem("roxel-game") ?? "null"); if (saved) setSettings((s) => ({ ...s, ...saved })); } catch { /* storage can be off */ }
    setChatOpen(window.innerWidth > 900 && !window.matchMedia("(pointer: coarse)").matches);
  }, []);
  const change = (part) => setSettings((s) => { const next = { ...s, ...part }; try { localStorage.setItem("roxel-game", JSON.stringify(next)); } catch { /* storage can be off */ } return next; });
  useEffect(() => { const g = run.current; if (!g || !started) return; g.sounds.volume(settings.volume); g.shadows(settings.shadows); }, [settings.volume, settings.shadows, started]);
  useEffect(() => { if (!settings.stats) return undefined; const t = setInterval(() => setFps(run.current?.fps() ?? 0), 1000); return () => clearInterval(t); }, [settings.stats]);
  useEffect(() => { if (!notice) return undefined; const t = setTimeout(() => setNotice(""), 2500); return () => clearTimeout(t); }, [notice]);
  const leave = () => router.push(back);
  const respawn = () => { setMenu(false); if (run.current?.canRespawn) { run.current.respawn(); run.current.sounds.play("respawn"); } else setRound((r) => r + 1); };
  const voice = () => setNotice("Voice chat isn't on Roxel yet.");
  useEffect(() => { live.current = { menu, over: hud.over, leave, respawn }; });

  useEffect(() => { setTouch(window.matchMedia("(pointer: coarse)").matches); if (!counted.current && !inside) { counted.current = true; recordVisit(experience.id); } }, [experience.id, inside]);

  const logger = useRef(onLog);
  useEffect(() => { logger.current = onLog; });

  useEffect(() => {
    let gone = false;
    setHud({}); setBest(null); setMenu(false);
    import("@/app/_roxel/game/engine").then(({ startGame }) => startGame({ holder: holder.current, ...start.current, onHud: setHud, cancelled: () => gone, onLog: (...a) => logger.current(...a) })).then((game) => {
      if (!game) return;
      run.current = game; if (control) control.current = game;
      if (process.env.NODE_ENV !== "production" || window.location.hash === "#test") window.roxelGame = run.current;
    }).catch((error) => { console.error("Could not start the game:", error.message); setFailed(true); });
    return () => { gone = true; run.current?.stop(); run.current = null; if (control) control.current = null; };
  }, [round, control]);

  useEffect(() => {
    const held = new Set();
    const apply = () => { const input = run.current?.input; if (!input) return; const sum = { x: 0, y: 0 }; held.forEach((k) => { const [axis, way] = KEYS[k] ?? []; if (axis) sum[axis] += way; }); input.sprint = held.has("ShiftLeft") || held.has("ShiftRight"); input.x = Math.sign(sum.x); input.y = Math.sign(sum.y); input.jump = held.has("Space"); };
    const down = (e) => {
      if (e.target.closest?.("input,textarea,select")) { if (e.code === "Escape") e.target.blur(); return; }
      if (e.target.closest?.("button,a") && (e.code === "Space" || e.code === "Enter")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!inside) {
        if (e.code === "Escape") { setMenu((m) => !m); return; }
        if (e.code === "Tab" && !live.current.menu) { e.preventDefault(); setTab("people"); setMenu(true); return; }
        if (live.current.menu) { if (e.code === "KeyL") live.current.leave(); else if (e.code === "KeyR") live.current.respawn(); return; }
        if (e.key === "/") { e.preventDefault(); if (chatBox.current) chatBox.current.focus(); else { setChatOpen(true); setTimeout(() => chatBox.current?.focus(), 50); } return; }
      }
      if (!e.repeat) run.current?.key(keyName(e.code), true);
      if (e.code === "KeyE" && run.current && !e.repeat) run.current.input.act = run.current.input.use = true;
      if (KEYS[e.code] || e.code === "Space" || e.code.startsWith("Shift")) { held.add(e.code); apply(); e.preventDefault(); }
    };
    const up = (e) => { run.current?.key(keyName(e.code), false); held.delete(e.code); apply(); };
    const clear = () => { held.clear(); apply(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", clear);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", clear); };
  }, [inside]);

  // The game keeps going behind the menu, since other people are in it too. You just stop walking.
  useEffect(() => { if (menu && run.current) Object.assign(run.current.input, { x: 0, y: 0, jump: false }); }, [menu]);
  useEffect(() => {
    if (!hud.over || !signedIn || inside || experience.place) return;
    saveScore({ experienceId: experience.id, points: hud.points }).then((r) => { if (r?.ok) setBest(r.best); }).catch(() => {});
  }, [hud.over, hud.points, signedIn, inside, experience.id, experience.place]);

  // Left side of a touch screen is the joystick, everything else turns the camera.
  const fingers = useRef(new Map());
  const pointerDown = (e) => {
    const left = e.pointerType !== "mouse" && e.clientX < window.innerWidth * 0.42;
    fingers.current.set(e.pointerId, { left, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (left) setStick({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  };
  const pointerMove = (e) => {
    const f = fingers.current.get(e.pointerId), r = run.current;
    if (!f || !r) return;
    if (f.left) {
      const dx = e.clientX - f.x0, dy = e.clientY - f.y0, d = Math.hypot(dx, dy) || 1, k = Math.min(d, 48) / d;
      r.input.x = (dx * k) / 48; r.input.y = (-dy * k) / 48;
      r.input.sprint = d > 80; // push the stick well past its edge to run
      setStick({ x: f.x0, y: f.y0, dx: dx * k, dy: dy * k });
    } else {
      r.cam.yaw -= (e.clientX - f.x) * 0.0055 * settings.turn; r.cam.pitch = Math.max(-0.25, Math.min(1.25, r.cam.pitch + (e.clientY - f.y) * 0.004 * settings.turn));
      f.x = e.clientX; f.y = e.clientY;
    }
  };
  const pointerUp = (e) => {
    const f = fingers.current.get(e.pointerId);
    fingers.current.delete(e.pointerId);
    if (!f || !run.current) return;
    if (performance.now() - f.t < 260 && Math.hypot(e.clientX - f.x0, e.clientY - f.y0) < 9) { const r = e.currentTarget.getBoundingClientRect(); run.current.tap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }
    if (f.left) { run.current.input.x = run.current.input.y = 0; run.current.input.sprint = false; setStick(null); } else if (e.pointerType === "mouse" && performance.now() - f.t < 220) run.current.input.act = true;
  };
  const zoom = (e) => { if (run.current) run.current.cam.distance = Math.max(0.5, Math.min(14, run.current.cam.distance + e.deltaY * 0.005)); };
  const hold = (on) => (e) => { e.preventDefault(); if (run.current) run.current.input.jump = on; };
  const racing = experience.genre === "Racing";

  return (
    <div className={`${inside ? "absolute" : "fixed z-[60]"} inset-0 bg-black select-none overflow-hidden touch-none`} data-game>
      <div ref={holder} className="absolute inset-0 [&>canvas]:block" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onWheel={zoom} onContextMenu={(e) => e.preventDefault()} />
      {!hud.goal && !hud.ready && !failed && <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#191a1f]"><div className="text-2xl font-bold">{experience.name}</div><div className="text-gray-400 mt-2">Loading…</div></div>}
      {failed && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#191a1f] p-6 text-center"><div>This device couldn&apos;t start 3D graphics.</div><button type="button" className={button.outline} onClick={() => router.push(back)}>Go back</button></div>}

      <div className="absolute top-0 inset-x-0 p-3 pt-[max(12px,env(safe-area-inset-top))] flex items-start gap-2.5 pointer-events-none">
        {!inside && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <button type="button" aria-label="Menu" onClick={() => setMenu(true)} className="pointer-events-auto w-11 h-11 rounded-full bg-black bg-opacity-70 shrink-0 p-2.5"><img src="/icon-192.png" alt="" className="w-full h-full rounded" /></button>
            <div className="pointer-events-auto h-11 rounded-full bg-black bg-opacity-70 flex items-center px-1.5 text-lg shrink-0">
              <button type="button" aria-label="Show or hide the goal" aria-pressed={goal} onClick={(e) => { e.currentTarget.blur(); setGoal(!goal); }} className="w-10 h-10"><FontAwesomeIcon icon={faBars} /></button>
              <button type="button" aria-label="Show or hide chat" aria-pressed={chatOpen} onClick={(e) => { e.currentTarget.blur(); setChatOpen(!chatOpen); }} className="w-10 h-10"><FontAwesomeIcon icon={faCommentDots} /></button>
              <button type="button" aria-label="Voice chat" onClick={(e) => { e.currentTarget.blur(); voice(); }} className="w-10 h-10 text-red-400"><FontAwesomeIcon icon={faMicrophoneSlash} /></button>
            </div>
          </>
        )}
        {(hud.time || hud.progress) && <div className="ml-auto text-right bg-black bg-opacity-55 rounded-lg px-3 py-2 shrink-0" aria-live="off">{hud.time && <div className="font-black text-lg leading-tight tabular-nums">{hud.time}</div>}{hud.progress && <div className="text-sm">{hud.progress}</div>}{settings.stats && <div className="text-xs text-gray-300">{fps} fps{room.ping !== null && ` · ${room.ping} ms`}</div>}</div>}
        {settings.stats && !hud.time && !hud.progress && <div className="ml-auto text-xs bg-black bg-opacity-55 rounded px-2 py-1">{fps} fps{room.ping !== null && ` · ${room.ping} ms`}</div>}
      </div>
      {started && (
        <div className="absolute top-[max(16px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 max-sm:top-[62px] flex flex-col items-center gap-2 pointer-events-none w-[220px]">
          <div role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((hud.health ?? 1) * 100)} className="relative w-full h-5 rounded-md bg-[#26292e] bg-opacity-90 p-1"><div className="h-full rounded-sm bg-[#4be02f]" style={{ width: `${(hud.health ?? 1) * 100}%` }} /><span className="absolute inset-0 text-center text-xs font-bold leading-5 [text-shadow:0_1px_2px_#000]">{Math.round((hud.health ?? 1) * 100)} / 100</span></div>
        </div>
      )}
      {started && goal && hud.goal && <div className="bg-black bg-opacity-55 absolute right-3 top-[86px] rounded-lg px-3 py-1.5 text-right w-max max-w-[min(260px,45vw)] pointer-events-none"><div className="font-bold text-sm">{hud.goal}</div>{hud.hint && <div className="text-xs text-gray-300">{hud.hint}</div>}</div>}
      {notice && <div role="status" className="absolute top-20 inset-x-0 flex justify-center pointer-events-none z-10"><span className="bg-black bg-opacity-80 rounded-lg px-4 py-2 text-sm font-medium">{notice}</span></div>}
      {hud.gui?.length > 0 && <GameGui nodes={hud.gui} onPress={(id) => run.current?.press(id)} />}
      {hud.message && !hud.over && <div className="absolute top-1/4 inset-x-0 text-center text-4xl font-black pointer-events-none" style={{ textShadow: "0 2px 12px #000a" }}>{hud.message}</div>}

      {touch && !hud.over && (
        <>
          <div className="absolute pointer-events-none w-28 h-28 rounded-full border-2 border-white border-opacity-50 bg-black bg-opacity-25" style={stick ? { left: stick.x - 56, top: stick.y - 56 } : { left: 32, bottom: 40 }}>
            <div className="absolute w-12 h-12 rounded-full bg-white bg-opacity-60 left-8 top-8" style={{ transform: `translate(${stick?.dx ?? 0}px,${stick?.dy ?? 0}px)` }} />
          </div>
          <div className="absolute right-6 bottom-10 flex items-end gap-4">
            {hud.canAct && <button type="button" aria-label="Use" className="w-16 h-16 rounded-full bg-white bg-opacity-30 text-2xl" onPointerDown={(e) => { e.preventDefault(); if (run.current) run.current.input.act = run.current.input.use = true; }}><FontAwesomeIcon icon={faHand} /></button>}
            {!racing && <button type="button" aria-label="Jump" className="w-20 h-20 rounded-full bg-white bg-opacity-30 text-3xl" onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onPointerLeave={hold(false)}><FontAwesomeIcon icon={faArrowUp} /></button>}
          </div>
        </>
      )}
      {!inside && chatOpen && started && !menu && !hud.over && <Chat room={room} canChat={signedIn && look.canChat} signedIn={signedIn} onVoice={voice} inputRef={chatBox} />}

      {menu && !hud.over && (
        <GameMenu tab={tab} onTab={setTab} onLeave={leave} onRespawn={respawn} onResume={() => setMenu(false)} canRespawn room={room} look={look} signedIn={signedIn} experience={{ ...experience, meId: look.id }} settings={settings} onChange={change}
          photos={photos} onPhoto={() => { const url = run.current?.photo(); if (url) { setPhotos((p) => [{ url, at: Date.now() }, ...p].slice(0, 12)); run.current.sounds.play("photo"); } }} onDelete={(at) => setPhotos((p) => p.filter((x) => x.at !== at))} />
      )}
      {hud.over && (
        <div className="absolute inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-label="Game over" className="bg-[#2b2e33] rounded-xl p-6 w-full max-w-sm text-center">
            <div className="text-2xl font-black">{hud.title}</div>
            {!experience.place && <><div className="text-5xl font-black my-3">{commas(hud.points)}</div><div className="text-gray-300 text-sm">{signedIn ? (best === null ? "Saving score…" : best > hud.points ? `Your best is ${commas(best)}` : "Your best score!") : "Log in to save your scores."}</div></>}
            <div className="flex flex-col gap-2 mt-5">
              <button type="button" autoFocus className={button.primary} onClick={() => setRound(round + 1)}>Play again</button>
              <button type="button" className={button.outline} onClick={leave}>Leave</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
