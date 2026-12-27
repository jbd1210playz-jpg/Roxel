"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Player from "@/app/play/[id]/Player";
import { savePlace } from "@/app/lib/roxel-actions";
import Ribbon from "./Ribbon";
import ObjectIcon from "./icons";
import { CLASSES, TOOLBOX, emptyPlace, isPart, isScript, make, newId, propsOf } from "@/app/_roxel/studio/tree";

const Viewport = dynamic(() => import("./Viewport"), { ssr: false });
const TOOLS = [["select", "Select", "1"], ["move", "Move", "2"], ["scale", "Scale", "3"], ["rotate", "Rotate", "4"]];

const find = (nodes, id) => { for (const n of nodes) { if (n.id === id) return n; const f = find(n.children, id); if (f) return f; } return null; };
const parentOf = (nodes, id, up = null) => { for (const n of nodes) { if (n.id === id) return up; const f = parentOf(n.children, id, n); if (f) return f; } return null; };
const edit = (nodes, id, fn) => nodes.map((n) => (n.id === id ? fn(n) : n.children.length ? (() => { const kids = edit(n.children, id, fn); return kids.some((k, i) => k !== n.children[i]) || kids.length !== n.children.length ? { ...n, children: kids } : n; })() : n)).filter(Boolean);
const copy = (n) => ({ ...structuredClone(n), id: newId(), children: n.children.map(copy) });

export default function Studio({ experience, saved, look }) {
  const [place, setPlace] = useState(() => saved ?? emptyPlace());
  const past = useRef([]), future = useRef([]), clip = useRef(null), spot = useRef(null);
  const [selected, setMain] = useState(null), [others, setOthers] = useState([]); // more than one with Shift
  const setSelected = useCallback((id) => { setMain(id); setOthers([]); }, []);
  const [wall, setWall] = useState({ height: 10, thick: 1, material: "Brick", surface: "Smooth", color: "#b06a4f" });
  const [tool, setTool] = useState("move");
  const [snap, setSnap] = useState(1), [turn, setTurn] = useState(15);
  const control = useRef(null), [paused, setPaused] = useState(false);
  const [tabs, setTabs] = useState([]); // open scripts
  const [tab, setTab] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [log, setLog] = useState([]);
  const [status, setStatus] = useState(saved ? "Saved" : "Not saved yet");
  const [isPublic, setPublic] = useState(experience.isPublic);
  const [open, setOpen] = useState(() => new Set(["Workspace", "ServerScriptService"]));
  const [menu, setMenu] = useState(null);
  const [panels, setPanels] = useState({ toolbox: false, explorer: true, properties: true, output: false, grid: true });
  const [seek, setSeek] = useState(""), [copied, setCopied] = useState(false);
  const node = useMemo(() => find(place.services, selected), [place, selected]);
  const script = tab && find(place.services, tab);
  // Everything selected, leaving out things already inside something else that's selected.
  const chosen = useMemo(() => { const all = [selected, ...others].map((id) => id && find(place.services, id)).filter((n) => n && !n.service); return all.filter((n) => !all.some((o) => o !== n && find(o.children, n.id))); }, [place, selected, others]);
  const picked = useMemo(() => { const out = [], walk = (n) => { if (isPart(n)) out.push(n.id); n.children.forEach(walk); }; chosen.forEach(walk); return out; }, [chosen]);
  const pick = (id, add) => { if (!add || !id || !selected) { setSelected(id); return; } if (id === selected) { setMain(others[0] ?? null); setOthers(others.slice(1)); } else if (others.includes(id)) setOthers(others.filter((x) => x !== id)); else { setOthers([selected, ...others]); setMain(id); } };

  const commit = useCallback((next) => { setPlace((now) => { const services = next(now.services); if (services === now.services) return now; past.current = [...past.current.slice(-79), now]; future.current = []; return { ...now, services }; }); setStatus("Unsaved changes"); }, []);
  const TOOLKEYS = [...TOOLS, ["wall", "Wall", "5"], ["floor", "Floor", "6"]];
  const step = (from, to) => { if (!from.current.length) return; const next = from.current[from.current.length - 1]; from.current = from.current.slice(0, -1); setPlace((now) => { to.current = [...to.current, now]; return next; }); setStatus("Unsaved changes"); };
  const changeMany = useCallback((all) => { if (Object.keys(all).length) commit((s) => { const walk = (list) => list.map((n) => { const kids = walk(n.children), same = kids.every((k, i) => k === n.children[i]); return all[n.id] ? { ...n, props: { ...n.props, ...all[n.id] }, children: kids } : same ? n : { ...n, children: kids }; }); return walk(s); }); }, [commit]);
  const change = useCallback((id, props) => commit((s) => edit(s, id, (n) => ({ ...n, props: { ...n.props, ...props } }))), [commit]);
  const show = (id) => { const up = new Set(open); for (let p = parentOf(place.services, id); p; p = parentOf(place.services, p.id)) up.add(p.id); setOpen(up); };
  const add = (into, thing) => { commit((s) => edit(s, into, (n) => ({ ...n, children: [...n.children, thing] }))); setOpen((o) => new Set(o).add(into)); setSelected(thing.id); if (isScript(thing)) openScript(thing.id); };
  const openScript = (id) => { setTabs((t) => (t.includes(id) ? t : [...t, id])); setTab(id); };
  const insert = (cls, extra = {}) => {
    const service = { Script: "ServerScriptService", LocalScript: "StarterGui", ModuleScript: "ReplicatedStorage", ScreenGui: "StarterGui", RemoteEvent: "ReplicatedStorage" }[cls] ?? "Workspace";
    const [x, y, z] = spot.current?.at() ?? [0, 0, 0], thing = make(cls, isPart({ class: cls }) ? { Position: [x, Math.max(y, 0) + 3, z], ...extra } : extra);
    const solid = isPart(thing);
    add(node && !solid && !(cls === "ScreenGui" && node.class !== "StarterGui") ? node.id : solid && node && ["Model", "Folder"].includes(node.class) ? node.id : service, thing); setMenu(null);
  };
  const drop = (name) => { const [into, thing] = TOOLBOX[name](); add(into, thing); setMenu(null); };
  const without = (s, ids) => ids.reduce((all, id) => edit(all, id, () => null), s);
  const remove = (ids = chosen.map((n) => n.id)) => { if (!ids.length) return; const gone = ids.flatMap((id) => { const n = find(place.services, id), list = [], walk = (x) => { list.push(x.id); x.children.forEach(walk); }; if (n) walk(n); return list; }); commit((s) => without(s, ids)); setSelected(null); setTabs((t) => t.filter((x) => !gone.includes(x))); if (gone.includes(tab)) setTab(null); };
  const addMany = (pairs) => { if (!pairs.length) return; commit((s) => pairs.reduce((all, [into, thing]) => edit(all, into, (n) => ({ ...n, children: [...n.children, thing] })), s)); setMain(pairs[0][1].id); setOthers(pairs.slice(1).map(([, t]) => t.id)); };
  const duplicate = () => addMany(chosen.map((n) => [parentOf(place.services, n.id).id, copy(n)]));
  const keep = () => { if (chosen.length) { clip.current = chosen; setCopied(true); } };
  const cut = () => { keep(); remove(); };
  const group = () => { if (!chosen.length) return; const model = { ...make("Model"), children: chosen }, into = parentOf(place.services, chosen[0].id).id; commit((s) => edit(without(s, chosen.map((n) => n.id)), into, (n) => ({ ...n, children: [...n.children, model] }))); setOpen((o) => new Set(o).add(model.id)); setSelected(model.id); };
  const ungroup = () => { if (!node || !["Model", "Folder"].includes(node.class)) return; const up = parentOf(place.services, node.id); commit((s) => edit(s, up.id, (n) => ({ ...n, children: n.children.flatMap((c) => (c.id === node.id ? c.children : [c])) }))); setMain(node.children[0]?.id ?? null); setOthers(node.children.slice(1).map((c) => c.id)); };
  const paste = () => { if (!clip.current) return; const into = node?.service || (node && !isPart(node)) ? node.id : "Workspace"; addMany(clip.current.map((n) => [into, copy(n)])); };
  const drawn = (part) => add(node && ["Model", "Folder"].includes(node.class) ? node.id : "Workspace", make("Part", { Name: tool === "floor" ? "Floor" : "Wall", ...part, Color: wall.color, Material: wall.material, Surface: wall.surface }));

  const save = async (publish = false) => {
    setStatus("Saving…");
    const result = await savePlace({ id: experience.id, place: JSON.stringify(place), publish }).catch(() => ({ error: "Couldn't reach Roxel. Your work is still open here." }));
    if (result.error) { setStatus(result.error); return; }
    setStatus(publish ? "Published" : "Saved"); if (publish) setPublic(true);
  };
  const play = () => { setLog([]); setTab(null); setPaused(false); setPanels((p) => ({ ...p, output: true })); setPlaying({ ...experience, place }); };
  const pause = () => { control.current?.pause(!paused); setPaused(!paused); };
  // Runs Lua inside the test that's playing, the same way a script would.
  const command = (source) => { addLog("command", `> ${source}`); const lua = control.current?.game.place?.lua; if (lua) lua.run("Command", source, {}, null); else addLog("warn", "Press Play first. Commands run inside the test."); };
  const addLog = useCallback((kind, text) => setLog((l) => { const last = l[l.length - 1]; return last && last.text === text && last.kind === kind ? [...l.slice(0, -1), { ...last, n: last.n + 1 }] : [...l.slice(-299), { kind, text, n: 1, id: newId() }]; }), []);

  const keys = useRef(null);
  keys.current = (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName), cmd = e.ctrlKey || e.metaKey;
    if (cmd && e.key === "s") { e.preventDefault(); save(); return; }
    if (e.key === "F5") { e.preventDefault(); playing ? setPlaying(null) : play(); return; }
    if (playing || typing) return;
    if (cmd && e.key === "z") { e.preventDefault(); e.shiftKey ? step(future, past) : step(past, future); } else if (cmd && e.key === "y") { e.preventDefault(); step(future, past); } else if (cmd && e.key === "d") { e.preventDefault(); duplicate(); } else if (cmd && e.key === "c") { keep(); } else if (cmd && e.key === "x") cut(); else if (cmd && e.key === "v") paste(); else if (cmd && e.key === "g") { e.preventDefault(); group(); } else if (cmd && e.key === "u") { e.preventDefault(); ungroup(); }
    else if (e.key === "Delete" || e.key === "Backspace") { remove(); } else if (e.key === "f" && node) spot.current?.focus(node.id); else { const t = TOOLKEYS.find(([, , k]) => k === e.key); if (t && !cmd) setTool(t[0]); }
  };
  useEffect(() => { const on = (e) => keys.current(e); window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, []);
  useEffect(() => { if (status !== "Unsaved changes") return; const warn = (e) => e.preventDefault(); window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [status]);

  const Item = ({ onClick, children }) => <button type="button" onClick={onClick} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-[#32353f]">{children}</button>;

  return (
    <div className="fixed inset-0 z-[55] bg-[#191a1f] flex flex-col text-[14px]" onClick={() => setMenu(null)}>
      <Ribbon name={experience.name} status={status} isPublic={isPublic} playing={playing} paused={paused} turn={turn} setTurn={setTurn} tool={tool} setTool={setTool} snap={snap} setSnap={setSnap} wall={wall} setWall={setWall} node={node} part={picked.length ? find(place.services, picked[0]) : null} many={chosen.length} clip={copied} panels={panels} setPanels={setPanels}
        do={{ paste, copy: keep, cut, duplicate, remove: () => remove(), group, ungroup, insert, play, pause, stop: () => setPlaying(null), save: () => save(), publish: () => save(true), undo: () => step(past, future), redo: () => step(future, past), set: (p) => changeMany(Object.fromEntries(picked.map((id) => [id, p]))), focus: () => spot.current?.focus(node.id), clear: () => setLog([]) }} />

      <div className="flex-1 min-h-0 flex">
        {panels.toolbox && !playing && <Toolbox onPick={drop} onClose={() => setPanels({ ...panels, toolbox: false })} />}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="h-8 shrink-0 bg-[#191a1f] flex text-xs overflow-x-auto" role="tablist">
            <button type="button" role="tab" aria-selected={!tab} className={`px-4 ${!tab ? "bg-[#272930]" : "text-gray-400"}`} onClick={() => setTab(null)}>{playing ? "Playing" : experience.name}</button>
            {tabs.map((id) => { const n = find(place.services, id); return n && <span key={id} className={`flex items-center ${tab === id ? "bg-[#272930]" : "text-gray-400"}`}><button type="button" role="tab" aria-selected={tab === id} className="pl-4 pr-1 h-full" onClick={() => setTab(id)}>{n.name}</button><button type="button" aria-label={`Close ${n.name}`} className="px-2 h-full" onClick={() => { setTabs(tabs.filter((t) => t !== id)); if (tab === id) setTab(null); }}>✕</button></span>; })}
          </div>
          <div className="flex-1 relative min-h-0">
            {playing ? <Player key="run" experience={playing} look={look} back="/create" signedIn inside control={control} onLog={addLog} /> : <Viewport place={place} picked={picked} tool={tool} snap={snap} turn={turn} wall={wall} grid={panels.grid} spot={spot} onMany={changeMany} onDraw={drawn} onSelect={(id, more) => { pick(id, more); if (id) show(id); }} />}
            {script && <Editor key={script.id} source={script.props.Source} onChange={(Source) => change(script.id, { Source })} />}
          </div>
          {panels.output && <div className="h-36 shrink-0 border-t border-[#2d3039] bg-[#121215] flex flex-col">
            <Bar name="Output" onClose={() => setPanels({ ...panels, output: false })}><button type="button" className="font-normal hover:text-white" onClick={() => setLog([])}>Clear</button></Bar>
            <div className="flex-1 overflow-y-auto px-3 pb-2 font-mono text-xs flex flex-col-reverse"><div>{log.map((l) => <div key={l.id} className={`whitespace-pre-wrap break-words ${{ error: "text-red-400", warn: "text-yellow-400", command: "text-[#8ab4f8]" }[l.kind] ?? "text-gray-200"}`}>{l.text}{l.n > 1 && <span className="text-gray-500"> (x{l.n})</span>}</div>)}{!log.length && <div className="text-gray-500">Press Play to test. print() shows up here.</div>}</div></div>
          </div>}
        </div>

        {(panels.explorer || panels.properties) && <div className="w-[300px] shrink-0 border-l border-[#2d3039] bg-[#191a1f] flex flex-col">
          {panels.explorer && <>
          <Bar name="Explorer" onClose={() => setPanels({ ...panels, explorer: false })} />
          <input value={seek} onChange={(e) => setSeek(e.target.value)} placeholder="Search Explorer" aria-label="Search objects" className={`${cell} !w-auto m-2 !py-1`} />
          <div className="flex-1 min-h-0 overflow-y-auto pb-1" role="tree" aria-label="Explorer">
            {seek.trim() ? <Found nodes={place.services} text={seek.trim().toLowerCase()} selected={selected} onSelect={(id) => { setSelected(id); show(id); }} /> :
            place.services.map((s) => <Branch key={s.id} node={s} depth={0} open={open} setOpen={setOpen} selected={selected} others={others} onSelect={pick} onOpen={(n) => (isScript(n) ? openScript(n.id) : spot.current?.focus(n.id))}
              onAdd={(n, e) => { e.stopPropagation(); setSelected(n.id); setMenu({ kind: "add", into: n.id, x: Math.min(window.innerWidth - 210, e.clientX), y: Math.min(window.innerHeight - 380, e.clientY) }); }}
              onDrop={(id, into) => { const n = find(place.services, id); if (!n || n.service || id === into || find(n.children, into)) return; commit((all) => edit(edit(all, id, () => null), into, (t) => ({ ...t, children: [...t.children, n] }))); }} />)}
          </div>
          </>}
          {panels.properties && <>
          <Bar name={`Properties${node ? ` - ${node.class} "${node.name}"` : ""}`} onClose={() => setPanels({ ...panels, properties: false })} />
          <div className={`${panels.explorer ? "h-[45%]" : "flex-1"} overflow-y-auto`}>{node ? <Properties key={node.id} node={node} onName={(name) => commit((s) => edit(s, node.id, (n) => ({ ...n, name: name || n.class })))} onChange={(p) => change(node.id, p)} /> : <div className="p-4 text-gray-500 text-xs">Select something to see its properties.</div>}</div>
          </>}
        </div>}
      </div>
      <CommandBar playing={Boolean(playing)} onRun={command} />
      <div className="h-6 shrink-0 bg-[#191a1f] border-t border-[#2d3039] flex items-center gap-5 px-3 text-[11px] text-gray-400"><span>{playing ? "Testing. Press F5 to stop." : chosen.length > 1 ? `${chosen.length} selected` : node ? `Selected: ${node.name}` : "Nothing selected"}</span><span className="ml-auto">{tool === "wall" ? "Drag on the ground to draw a wall · right drag to turn the camera" : tool === "floor" ? "Drag on the ground to draw a floor · right drag to turn the camera" : "Drag to turn · right drag to pan · wheel to zoom · Shift+click to select more · F to focus"}</span></div>

      {menu && (
        <div className="fixed z-[70] insert-menu w-[200px] max-h-[370px] overflow-y-auto bg-[#272930] border border-[#2d3039] rounded-lg py-1 shadow-xl" style={{ left: menu.x, top: menu.y }} onClick={(e) => e.stopPropagation()}>
          {Object.keys(CLASSES).map((cls) => <Item key={cls} onClick={() => { const [x, y, z] = spot.current?.at() ?? [0, 0, 0]; add(menu.into, make(cls, isPart({ class: cls }) ? { Position: [x, Math.max(0, y) + 3, z] } : {})); setMenu(null); }}><span className="inline-block w-6"><ObjectIcon cls={cls} /></span>{cls}</Item>)}
        </div>
      )}
      <div className="md:hidden absolute inset-0 z-20 bg-[#191a1f] flex items-center justify-center p-8 text-center"><div>Roxel Studio needs a bigger screen. Open it on a computer or tablet.<br /><a href="/create" className="underline">Back to Creations</a></div></div>
    </div>
  );
}

// The line at the bottom: type Lua, press Enter or Run. Up and Down go through what you ran before.
function CommandBar({ playing, onRun }) {
  const [text, setText] = useState(""), past = useRef([]), at = useRef(0);
  const run = () => { const t = text.trim(); if (!t || !playing) return; past.current = [...past.current.filter((x) => x !== t), t].slice(-50); at.current = past.current.length; onRun(t); setText(""); };
  const key = (e) => {
    if (e.key === "Enter") { e.preventDefault(); run(); return; }
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault(); at.current = Math.max(0, Math.min(past.current.length, at.current + (e.key === "ArrowUp" ? -1 : 1))); setText(past.current[at.current] ?? "");
  };
  return (
    <div className="h-9 shrink-0 bg-[#191a1f] border-t border-[#2d3039] flex items-center gap-2 px-2">
      <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} maxLength={2000} spellCheck={false} aria-label="Command bar" placeholder={playing ? "Run a command with Enter, or use Up and Down for history" : "Press Play to run commands here"} className="flex-1 h-7 px-2 rounded bg-[#202227] font-mono text-xs placeholder:font-sans placeholder:text-[13px] placeholder:text-gray-400 outline-none border border-transparent focus:border-[#335fff]" />
      <button type="button" disabled={!playing || !text.trim()} onClick={run} className="h-7 px-3 rounded bg-[#272930] text-[13px] font-semibold hover:bg-[#32353f] disabled:opacity-50">▶ Run</button>
    </div>
  );
}

const Bar = ({ name, onClose, children }) => <div className="h-6 shrink-0 px-3 flex items-center gap-3 text-xs text-gray-200 bg-[#202227] border-y border-[#2d3039]"><span className="flex-1 truncate">{name}</span>{children}<button type="button" aria-label={`Close ${name.split(" ")[0]}`} onClick={onClose} className="text-gray-400 hover:text-white">✕</button></div>;

function Toolbox({ onPick, onClose }) {
  const [text, setText] = useState("");
  const names = Object.keys(TOOLBOX).filter((n) => n.toLowerCase().includes(text.trim().toLowerCase()));
  const top = (n) => { const thing = TOOLBOX[n]()[1]; return { cls: thing.class, color: thing.props.Color }; };
  return (
    <aside aria-label="Toolbox" className="w-[220px] shrink-0 border-r border-[#2d3039] bg-[#191a1f] flex flex-col max-lg:hidden">
      <Bar name="Toolbox" onClose={onClose} />
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search models" aria-label="Search models" className={`${cell} !w-auto m-2 !py-1`} />
      <div className="overflow-y-auto grid grid-cols-2 gap-2 px-2 pb-2">
        {names.map((n) => { const t = top(n); return <button key={n} type="button" onClick={() => onPick(n)} className="rounded bg-[#191a1f] hover:bg-[#202227] p-1.5 text-[11px] text-center"><span className="h-16 rounded flex items-center justify-center text-3xl mb-1" style={{ backgroundColor: `${t.color ?? "#5a6b8a"}33` }}><span className="scale-[2.2] leading-none flex"><ObjectIcon cls={t.cls} /></span></span><span>{n}</span></button>; })}
        {!names.length && <p className="col-span-2 text-xs text-gray-500">No matches.</p>}
      </div>
    </aside>
  );
}

function Found({ nodes, text, selected, onSelect }) {
  const all = []; const walk = (n) => { if (n.name.toLowerCase().includes(text) || n.class.toLowerCase().includes(text)) all.push(n); n.children.forEach(walk); }; nodes.forEach(walk);
  if (!all.length) return <p className="px-3 text-xs text-gray-500">No matches.</p>;
  return all.slice(0, 200).map((n) => <button key={n.id} type="button" role="treeitem" aria-selected={selected === n.id} onClick={() => onSelect(n.id)} className={`w-full flex items-center h-6 px-3 text-[13px] text-left ${selected === n.id ? "bg-[#2b4bb8]" : "hover:bg-[#272930]"}`}><span className="w-6"><ObjectIcon cls={n.class} service={n.service} /></span><span className="truncate">{n.name}</span></button>);
}

function Branch({ node, depth, open, setOpen, selected, others, onSelect, onOpen, onAdd, onDrop }) {
  const isOpen = open.has(node.id);
  const row = useRef(null);
  useEffect(() => { if (selected === node.id) row.current?.scrollIntoView({ block: "nearest" }); }, [selected, node.id]);
  const toggle = () => { const next = new Set(open); isOpen ? next.delete(node.id) : next.add(node.id); setOpen(next); };
  return (
    <div role="treeitem" aria-expanded={node.children.length ? isOpen : undefined} aria-selected={selected === node.id || others.includes(node.id)}>
      <div ref={row} draggable={!node.service} onDragStart={(e) => e.dataTransfer.setData("text/plain", node.id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDrop(e.dataTransfer.getData("text/plain"), node.id); }}
        className={`group flex items-center h-6 pr-2 cursor-default ${selected === node.id || others.includes(node.id) ? "bg-[#2b4bb8]" : "hover:bg-[#272930]"}`} style={{ paddingLeft: 6 + depth * 14 }} onClick={(e) => onSelect(node.id, e.shiftKey || e.ctrlKey || e.metaKey)} onDoubleClick={() => onOpen(node)}>
        <button type="button" tabIndex={-1} aria-label={isOpen ? "Collapse" : "Expand"} className={`w-4 text-[10px] text-gray-400 ${node.children.length ? "" : "invisible"}`} onClick={(e) => { e.stopPropagation(); toggle(); }}>{isOpen ? "▼" : "▶"}</button>
        <span className="w-5 text-center"><ObjectIcon cls={node.class} service={node.service} /></span><span className="truncate flex-1 text-[13px]">{node.name}</span>
        <button type="button" aria-label={`Add to ${node.name}`} className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-1 text-gray-300 hover:text-white" onClick={(e) => onAdd(node, e)}>＋</button>
      </div>
      {isOpen && node.children.map((c) => <Branch key={c.id} node={c} depth={depth + 1} {...{ open, setOpen, selected, others, onSelect, onOpen, onAdd, onDrop }} />)}
    </div>
  );
}

const cell = "bg-[#191a1f] border border-[#363a46] rounded px-1.5 py-0.5 text-xs w-full min-w-0";
function NumberCell({ value, onCommit, label }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const done = () => { const n = Number(text); if (text.trim() && Number.isFinite(n)) { if (n !== value) onCommit(n); } else setText(String(value)); };
  return <input className={cell} aria-label={label} value={text} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === "Enter" && done()} />;
}
function TextCell({ value, onCommit, label }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <input className={cell} aria-label={label} value={text} maxLength={label === "Name" ? 60 : 2000} onChange={(e) => setText(e.target.value)} onBlur={() => text !== value && onCommit(text)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
}
const CATEGORY = { Color: "Appearance", Material: "Appearance", Transparency: "Appearance", Shape: "Appearance", Brightness: "Appearance", Ambient: "Appearance", FogColor: "Appearance", FogEnd: "Appearance", ClockTime: "Appearance", BackgroundColor3: "Appearance", BackgroundTransparency: "Appearance", CornerRadius: "Appearance", TextColor3: "Appearance", TextSize: "Appearance", Visible: "Appearance", Range: "Appearance", Position: "Transform", Size: "Transform", Orientation: "Transform", AnchorPoint: "Transform", Anchored: "Behavior", CanCollide: "Behavior", Enabled: "Behavior", Gravity: "Behavior", RespawnTime: "Behavior", CharacterWalkSpeed: "Behavior", CharacterJumpPower: "Behavior", CharacterSprintSpeed: "Behavior", Surface: "Appearance", MaxActivationDistance: "Behavior" };
function Properties({ node, onName, onChange }) {
  const [text, setText] = useState(""), [shut, setShut] = useState(() => new Set());
  const field = (key, [type, , options]) => {
    const v = node.props[key], put = (x) => onChange({ [key]: x });
    if (type === "source") return null;
    let input;
    if (["v3", "v2", "udim2"].includes(type)) input = <div className={`grid gap-1 ${v.length === 4 ? "grid-cols-4" : v.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>{v.map((n, i) => <NumberCell key={i} label={`${key} ${type === "udim2" ? ["X scale", "X offset", "Y scale", "Y offset"][i] : "XYZ"[i]}`} value={n} onCommit={(x) => put(v.map((o, k) => (k === i ? x : o)))} />)}</div>;
    else if (type === "color") input = <input type="color" aria-label={key} className="w-full h-6 bg-transparent" value={v} onChange={(e) => put(e.target.value)} />;
    else if (type === "bool") input = <input type="checkbox" aria-label={key} checked={v} onChange={(e) => put(e.target.checked)} />;
    else if (type === "enum") input = <select className={cell} aria-label={key} value={v} onChange={(e) => put(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>;
    else input = type === "number" ? <NumberCell label={key} value={v} onCommit={put} /> : <TextCell label={key} value={v} onCommit={put} />;
    return <Row key={key} name={key}>{input}</Row>;
  };
  const all = Object.entries(propsOf(node)).filter(([k]) => k.toLowerCase().includes(text.trim().toLowerCase())), groups = {};
  for (const [k, spec] of all) (groups[CATEGORY[k] ?? "Data"] ??= []).push([k, spec]);
  const head = (name, body) => <div key={name}><button type="button" aria-expanded={!shut.has(name)} onClick={() => setShut((o) => { const n = new Set(o); if (!n.delete(name)) n.add(name); return n; })} className="w-full text-left px-3 h-6 bg-[#272930] text-xs font-bold"><span className="inline-block w-4 text-[9px] text-gray-400">{shut.has(name) ? "▶" : "▼"}</span>{name}</button>{!shut.has(name) && body}</div>;
  return (
    <div>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Filter Properties" aria-label="Search properties" className={`${cell} !w-[calc(100%-16px)] m-2 !py-1`} />
      {["Appearance", "Data", "Transform", "Behavior"].map((name) => (groups[name] || name === "Data") && head(name, <>{name === "Data" && <><Row name="ClassName"><span className="text-xs text-gray-400">{node.class}</span></Row><Row name="Name">{node.service ? <span className="text-xs">{node.name}</span> : <TextCell label="Name" value={node.name} onCommit={onName} />}</Row></>}{(groups[name] ?? []).map(([k, spec]) => field(k, spec))}</>))}
    </div>
  );
}
const Row = ({ name, children }) => <div className="grid grid-cols-[108px_1fr] items-center gap-2 px-3 py-1 border-b border-[#191a1f]"><span className="text-xs text-gray-300 truncate" title={name}>{name}</span><div>{children}</div></div>;

const WORDS = /(--\[\[[\s\S]*?\]\]|--[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\[\[[\s\S]*?\]\])|\b(and|break|do|else|elseif|end|false|for|function|if|in|local|nil|not|or|repeat|return|then|true|until|while)\b|\b(game|workspace|script|Instance|Vector3|Vector2|Color3|UDim2|CFrame|TweenInfo|Enum|task|wait|print|warn|math|string|table|require|pairs|ipairs|pcall|tostring|tonumber)\b|\b(\d+(?:\.\d+)?)\b/g;
function paint(source) {
  const out = []; let at = 0, k = 0;
  for (const m of source.matchAll(WORDS)) { out.push(source.slice(at, m.index)); out.push(<span key={k++} style={{ color: m[1] ? "#6b7a6b" : m[2] ? "#b5e08a" : m[3] ? "#f2866f" : m[4] ? "#7cc4f5" : "#f2c97a" }}>{m[0]}</span>); at = m.index + m[0].length; }
  out.push(source.slice(at)); return out;
}
function Editor({ source, onChange }) {
  const [text, setText] = useState(source), back = useRef(null), lines = useRef(null), timer = useRef(null), last = useRef(source);
  const latest = useRef(onChange); latest.current = onChange;
  useEffect(() => () => { clearTimeout(timer.current); if (last.current !== source) latest.current(last.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (t) => { setText(t); last.current = t; clearTimeout(timer.current); timer.current = setTimeout(() => latest.current(t), 250); };
  const key = (e) => {
    const el = e.currentTarget, { selectionStart: a, selectionEnd: b } = el;
    const type = (s) => { e.preventDefault(); put(text.slice(0, a) + s + text.slice(b)); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + s.length; }); };
    if (e.key === "Tab") type("\t"); else if (e.key === "Enter") { const line = text.slice(text.lastIndexOf("\n", a - 1) + 1, a), pad = /^\s*/.exec(line)[0]; type(`\n${pad}${/(\bthen|\bdo|\belse|\brepeat|\bfunction\b.*\))\s*$/.test(line) ? "\t" : ""}`); }
  };
  const same = "font-mono text-[13px] leading-5 whitespace-pre p-3 pl-14 m-0";
  return (
    <div className="absolute inset-0 bg-[#16171b] z-10">
      <pre ref={back} aria-hidden="true" className={`${same} absolute inset-0 overflow-hidden text-gray-200 pointer-events-none`} style={{ tabSize: 4 }}>{paint(text)}{"\n"}</pre>
      <pre ref={lines} aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-11 overflow-hidden text-right pr-2 py-3 m-0 font-mono text-[13px] leading-5 text-gray-600 bg-[#16171b] border-r border-[#272930]">{text.split("\n").map((_, i) => `${i + 1}\n`)}</pre>
      <textarea aria-label="Script" spellCheck={false} autoCapitalize="off" value={text} maxLength={60000} onChange={(e) => put(e.target.value)} onKeyDown={key} onScroll={(e) => { back.current.scrollTop = lines.current.scrollTop = e.currentTarget.scrollTop; back.current.scrollLeft = e.currentTarget.scrollLeft; }} className={`${same} absolute inset-0 w-full h-full resize-none bg-transparent text-transparent caret-white outline-none overflow-auto`} style={{ tabSize: 4 }} />
    </div>
  );
}
