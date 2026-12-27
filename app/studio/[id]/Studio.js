"use client";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Player from "@/app/play/[id]/Player";
import { savePlace } from "@/app/lib/roxel-actions";
import { CLASSES, SERVICES, TOOLBOX, emptyPlace, isPart, isScript, make, newId, propsOf } from "@/app/_roxel/studio/tree";

const Viewport = dynamic(() => import("./Viewport"), { ssr: false });
const TOOLS = [["select", "Select", "1"], ["move", "Move", "2"], ["scale", "Scale", "3"], ["rotate", "Rotate", "4"]];
const SERVICE_ICONS = { Workspace: ["◍", "#7ee0a3"], Players: ["☻", "#f2b866"], Lighting: ["☀", "#ffe08a"], ReplicatedFirst: ["▦", "#f2866f"], ReplicatedStorage: ["▦", "#8ab4f8"], ServerScriptService: ["≣", "#8ab4f8"], ServerStorage: ["▦", "#c0c4cc"], StarterGui: ["▭", "#8ae0e0"], StarterPack: ["✚", "#f2b866"], StarterPlayer: ["☻", "#8ab4f8"], SoundService: ["♪", "#d59cf2"] };

const find = (nodes, id) => { for (const n of nodes) { if (n.id === id) return n; const f = find(n.children, id); if (f) return f; } return null; };
const parentOf = (nodes, id, up = null) => { for (const n of nodes) { if (n.id === id) return up; const f = parentOf(n.children, id, n); if (f) return f; } return null; };
const edit = (nodes, id, fn) => nodes.map((n) => (n.id === id ? fn(n) : n.children.length ? (() => { const kids = edit(n.children, id, fn); return kids.some((k, i) => k !== n.children[i]) || kids.length !== n.children.length ? { ...n, children: kids } : n; })() : n)).filter(Boolean);
const copy = (n) => ({ ...structuredClone(n), id: newId(), children: n.children.map(copy) });

export default function Studio({ experience, saved, look }) {
  const [place, setPlace] = useState(() => saved ?? emptyPlace());
  const past = useRef([]), future = useRef([]), clip = useRef(null), spot = useRef(null);
  const [selected, setSelected] = useState(null);
  const [tool, setTool] = useState("move");
  const [snap, setSnap] = useState(1);
  const [tabs, setTabs] = useState([]); // open scripts
  const [tab, setTab] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [log, setLog] = useState([]);
  const [status, setStatus] = useState(saved ? "Saved" : "Not saved yet");
  const [isPublic, setPublic] = useState(experience.isPublic);
  const [open, setOpen] = useState(() => new Set(["Workspace", "ServerScriptService"]));
  const [menu, setMenu] = useState(null);
  const node = useMemo(() => find(place.services, selected), [place, selected]);
  const script = tab && find(place.services, tab);

  const commit = useCallback((next) => { setPlace((now) => { const services = next(now.services); if (services === now.services) return now; past.current = [...past.current.slice(-79), now]; future.current = []; return { ...now, services }; }); setStatus("Unsaved changes"); }, []);
  const step = (from, to) => { if (!from.current.length) return; const next = from.current[from.current.length - 1]; from.current = from.current.slice(0, -1); setPlace((now) => { to.current = [...to.current, now]; return next; }); setStatus("Unsaved changes"); };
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
  const remove = (id) => { const n = find(place.services, id); if (!n || n.service) return; commit((s) => edit(s, id, () => null)); setSelected(null); setTabs((t) => t.filter((x) => x !== id)); if (tab === id) setTab(null); };
  const duplicate = () => { if (!node || node.service) return; const c = copy(node); add(parentOf(place.services, node.id).id, c); };
  const paste = () => { if (clip.current) add(node?.service || (node && !isPart(node)) ? node.id : "Workspace", copy(clip.current)); };

  const save = async (publish = false) => {
    setStatus("Saving…");
    const result = await savePlace({ id: experience.id, place: JSON.stringify(place), publish }).catch(() => ({ error: "Couldn't reach Roxel. Your work is still open here." }));
    if (result.error) { setStatus(result.error); return; }
    setStatus(publish ? "Published" : "Saved"); if (publish) setPublic(true);
  };
  const play = () => { setLog([]); setTab(null); setPlaying({ ...experience, place }); };
  const addLog = useCallback((kind, text) => setLog((l) => { const last = l[l.length - 1]; return last && last.text === text && last.kind === kind ? [...l.slice(0, -1), { ...last, n: last.n + 1 }] : [...l.slice(-299), { kind, text, n: 1, id: newId() }]; }), []);

  const keys = useRef(null);
  keys.current = (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName), cmd = e.ctrlKey || e.metaKey;
    if (cmd && e.key === "s") { e.preventDefault(); save(); return; }
    if (e.key === "F5") { e.preventDefault(); playing ? setPlaying(null) : play(); return; }
    if (playing || typing) return;
    if (cmd && e.key === "z") { e.preventDefault(); e.shiftKey ? step(future, past) : step(past, future); } else if (cmd && e.key === "y") { e.preventDefault(); step(future, past); } else if (cmd && e.key === "d") { e.preventDefault(); duplicate(); } else if (cmd && e.key === "c") { if (node && !node.service) clip.current = node; } else if (cmd && e.key === "v") paste();
    else if (e.key === "Delete" || e.key === "Backspace") { if (node) remove(node.id); } else if (e.key === "f" && node) spot.current?.focus(node.id); else { const t = TOOLS.find(([, , k]) => k === e.key); if (t && !cmd) setTool(t[0]); }
  };
  useEffect(() => { const on = (e) => keys.current(e); window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, []);
  useEffect(() => { if (status !== "Unsaved changes") return; const warn = (e) => e.preventDefault(); window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [status]);

  const top = "px-3 py-1.5 rounded text-sm font-medium hover:bg-[#33363d] disabled:opacity-40", on = "bg-[#3a4152] text-white";
  const Item = ({ onClick, children }) => <button type="button" onClick={onClick} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-[#3a4152]">{children}</button>;

  return (
    <div className="fixed inset-0 z-[55] bg-[#1b1c20] flex flex-col text-[14px]" onClick={() => setMenu(null)}>
      <div className="h-11 shrink-0 bg-[#25272c] border-b border-black flex items-center gap-1 px-3 overflow-x-auto">
        <Link href="/create" aria-label="Back to Creations" className="mr-2 shrink-0"><Image src="/roxel-logo-dark.svg" width={84} height={16} alt="Roxel" /></Link>
        <span className="text-gray-400 mr-3 truncate max-w-[180px]">{experience.name}</span>
        {playing ? <button type="button" className={`${top} bg-red-600 hover:bg-red-500`} onClick={() => setPlaying(null)}>■ Stop</button> : <button type="button" className={`${top} bg-emerald-600 hover:bg-emerald-500`} onClick={play}>▶ Play</button>}
        <span className="w-px h-6 bg-[#3a3d45] mx-2" />
        {TOOLS.map(([key, name, k]) => <button key={key} type="button" title={`${name} (${k})`} aria-pressed={tool === key} disabled={Boolean(playing)} className={`${top} ${tool === key ? on : ""}`} onClick={() => setTool(key)}>{name}</button>)}
        <label className="flex items-center gap-1 text-xs text-gray-300 ml-2">Snap<select value={snap} onChange={(e) => setSnap(Number(e.target.value))} className="bg-[#1b1c20] rounded px-1 py-1">{[0, 0.25, 0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v || "Off"}</option>)}</select></label>
        <span className="w-px h-6 bg-[#3a3d45] mx-2" />
        {["Block", "Ball", "Cylinder", "Wedge"].map((s) => <button key={s} type="button" disabled={Boolean(playing)} className={top} onClick={() => insert("Part", { Shape: s, ...(s === "Ball" ? { Size: [4, 4, 4] } : s === "Wedge" ? { Size: [4, 4, 8] } : s === "Cylinder" ? { Size: [2, 4, 4] } : { Size: [4, 4, 4] }) })}>{s}</button>)}
        <button type="button" disabled={Boolean(playing)} className={top} onClick={(e) => { e.stopPropagation(); setMenu(menu ? null : { kind: "tools", x: e.currentTarget.getBoundingClientRect().left, y: 44 }); }}>Toolbox ▾</button>
        <span className="ml-auto text-xs text-gray-400 px-2 whitespace-nowrap" role="status">{status}</span>
        <button type="button" className={top} onClick={() => step(past, future)} aria-label="Undo">↶</button><button type="button" className={top} onClick={() => step(future, past)} aria-label="Redo">↷</button>
        <button type="button" className={top} onClick={() => save()}>Save</button>
        <button type="button" className={`${top} bg-blue-600 hover:bg-blue-500`} onClick={() => save(true)}>{isPublic ? "Update game" : "Publish"}</button>
      </div>

      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="h-8 shrink-0 bg-[#1f2025] flex text-xs overflow-x-auto" role="tablist">
            <button type="button" role="tab" aria-selected={!tab} className={`px-4 ${!tab ? "bg-[#2b2e34]" : "text-gray-400"}`} onClick={() => setTab(null)}>{playing ? "Playing" : experience.name}</button>
            {tabs.map((id) => { const n = find(place.services, id); return n && <span key={id} className={`flex items-center ${tab === id ? "bg-[#2b2e34]" : "text-gray-400"}`}><button type="button" role="tab" aria-selected={tab === id} className="pl-4 pr-1 h-full" onClick={() => setTab(id)}>{n.name}</button><button type="button" aria-label={`Close ${n.name}`} className="px-2 h-full" onClick={() => { setTabs(tabs.filter((t) => t !== id)); if (tab === id) setTab(null); }}>✕</button></span>; })}
          </div>
          <div className="flex-1 relative min-h-0">
            {playing ? <Player key="run" experience={playing} look={look} back="/create" signedIn inside onLog={addLog} /> : <Viewport place={place} selected={selected} tool={tool} snap={snap} spot={spot} onChange={change} onSelect={(id) => { setSelected(id); if (id) show(id); }} />}
            {script && <Editor key={script.id} source={script.props.Source} onChange={(Source) => change(script.id, { Source })} />}
          </div>
          <div className="h-36 shrink-0 border-t border-black bg-[#17181b] flex flex-col">
            <div className="px-3 py-1 text-xs font-bold text-gray-400 flex">Output<button type="button" className="ml-auto font-normal hover:text-white" onClick={() => setLog([])}>Clear</button></div>
            <div className="flex-1 overflow-y-auto px-3 pb-2 font-mono text-xs flex flex-col-reverse"><div>{log.map((l) => <div key={l.id} className={`whitespace-pre-wrap break-words ${{ error: "text-red-400", warn: "text-yellow-400" }[l.kind] ?? "text-gray-200"}`}>{l.text}{l.n > 1 && <span className="text-gray-500"> (x{l.n})</span>}</div>)}{!log.length && <div className="text-gray-500">Press Play to test. print() shows up here.</div>}</div></div>
          </div>
        </div>

        <div className="w-[300px] shrink-0 border-l border-black bg-[#25272c] flex flex-col">
          <div className="px-3 py-1.5 text-xs font-bold text-gray-400 border-b border-black">Explorer</div>
          <div className="flex-1 min-h-0 overflow-y-auto py-1" role="tree" aria-label="Explorer">
            {place.services.map((s) => <Branch key={s.id} node={s} depth={0} open={open} setOpen={setOpen} selected={selected} onSelect={setSelected} onOpen={(n) => (isScript(n) ? openScript(n.id) : spot.current?.focus(n.id))}
              onAdd={(n, e) => { e.stopPropagation(); setSelected(n.id); setMenu({ kind: "add", into: n.id, x: Math.min(window.innerWidth - 210, e.clientX), y: Math.min(window.innerHeight - 380, e.clientY) }); }}
              onDrop={(id, into) => { const n = find(place.services, id); if (!n || n.service || id === into || find(n.children, into)) return; commit((all) => edit(edit(all, id, () => null), into, (t) => ({ ...t, children: [...t.children, n] }))); }} />)}
          </div>
          <div className="px-3 py-1.5 text-xs font-bold text-gray-400 border-y border-black flex">Properties{node && <span className="ml-2 font-normal truncate">{node.class} “{node.name}”</span>}{node && !node.service && <button type="button" className="ml-auto text-red-400 font-normal" onClick={() => remove(node.id)}>Delete</button>}</div>
          <div className="h-[42%] overflow-y-auto">{node ? <Properties key={node.id} node={node} onName={(name) => commit((s) => edit(s, node.id, (n) => ({ ...n, name: name || n.class })))} onChange={(p) => change(node.id, p)} /> : <div className="p-4 text-gray-500 text-xs">Select something to see its properties.</div>}</div>
        </div>
      </div>

      {menu && (
        <div className="fixed z-[70] w-[200px] max-h-[370px] overflow-y-auto bg-[#2b2e34] border border-black rounded-lg py-1 shadow-xl" style={{ left: menu.x, top: menu.y }} onClick={(e) => e.stopPropagation()}>
          {menu.kind === "tools" ? Object.keys(TOOLBOX).map((name) => <Item key={name} onClick={() => drop(name)}>{name}</Item>) : Object.keys(CLASSES).map((cls) => <Item key={cls} onClick={() => { const [x, y, z] = spot.current?.at() ?? [0, 0, 0]; add(menu.into, make(cls, isPart({ class: cls }) ? { Position: [x, Math.max(0, y) + 3, z] } : {})); setMenu(null); }}><span className="inline-block w-5" style={{ color: CLASSES[cls].color }}>{CLASSES[cls].icon}</span>{cls}</Item>)}
        </div>
      )}
      <div className="md:hidden absolute inset-0 top-11 bg-[#1b1c20] flex items-center justify-center p-8 text-center">Roxel Studio needs a bigger screen. Open it on a computer or tablet.</div>
    </div>
  );
}

function Branch({ node, depth, open, setOpen, selected, onSelect, onOpen, onAdd, onDrop }) {
  const isOpen = open.has(node.id), [icon, color] = node.service ? SERVICE_ICONS[node.class] : [CLASSES[node.class].icon, CLASSES[node.class].color];
  const row = useRef(null);
  useEffect(() => { if (selected === node.id) row.current?.scrollIntoView({ block: "nearest" }); }, [selected, node.id]);
  const toggle = () => { const next = new Set(open); isOpen ? next.delete(node.id) : next.add(node.id); setOpen(next); };
  return (
    <div role="treeitem" aria-expanded={node.children.length ? isOpen : undefined} aria-selected={selected === node.id}>
      <div ref={row} draggable={!node.service} onDragStart={(e) => e.dataTransfer.setData("text/plain", node.id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDrop(e.dataTransfer.getData("text/plain"), node.id); }}
        className={`group flex items-center h-6 pr-2 cursor-default ${selected === node.id ? "bg-[#2f4f8f]" : "hover:bg-[#30333a]"}`} style={{ paddingLeft: 6 + depth * 14 }} onClick={() => onSelect(node.id)} onDoubleClick={() => onOpen(node)}>
        <button type="button" tabIndex={-1} aria-label={isOpen ? "Collapse" : "Expand"} className={`w-4 text-[10px] text-gray-400 ${node.children.length ? "" : "invisible"}`} onClick={(e) => { e.stopPropagation(); toggle(); }}>{isOpen ? "▼" : "▶"}</button>
        <span className="w-5 text-center" style={{ color }}>{icon}</span><span className="truncate flex-1 text-[13px]">{node.name}</span>
        <button type="button" aria-label={`Add to ${node.name}`} className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-1 text-gray-300 hover:text-white" onClick={(e) => onAdd(node, e)}>＋</button>
      </div>
      {isOpen && node.children.map((c) => <Branch key={c.id} node={c} depth={depth + 1} {...{ open, setOpen, selected, onSelect, onOpen, onAdd, onDrop }} />)}
    </div>
  );
}

const cell = "bg-[#1b1c20] border border-[#3a3d45] rounded px-1.5 py-0.5 text-xs w-full min-w-0";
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
function Properties({ node, onName, onChange }) {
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
  return <div><Row name="Name">{node.service ? node.name : <TextCell label="Name" value={node.name} onCommit={onName} />}</Row>{Object.entries(propsOf(node)).map(([k, s]) => field(k, s))}</div>;
}
const Row = ({ name, children }) => <div className="grid grid-cols-[108px_1fr] items-center gap-2 px-3 py-1 border-b border-[#1f2025]"><span className="text-xs text-gray-300 truncate" title={name}>{name}</span><div>{children}</div></div>;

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
    <div className="absolute inset-0 bg-[#1e2025] z-10">
      <pre ref={back} aria-hidden="true" className={`${same} absolute inset-0 overflow-hidden text-gray-200 pointer-events-none`} style={{ tabSize: 4 }}>{paint(text)}{"\n"}</pre>
      <pre ref={lines} aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-11 overflow-hidden text-right pr-2 py-3 m-0 font-mono text-[13px] leading-5 text-gray-600 bg-[#1e2025] border-r border-[#2b2e34]">{text.split("\n").map((_, i) => `${i + 1}\n`)}</pre>
      <textarea aria-label="Script" spellCheck={false} autoCapitalize="off" value={text} maxLength={60000} onChange={(e) => put(e.target.value)} onKeyDown={key} onScroll={(e) => { back.current.scrollTop = lines.current.scrollTop = e.currentTarget.scrollTop; back.current.scrollLeft = e.currentTarget.scrollLeft; }} className={`${same} absolute inset-0 w-full h-full resize-none bg-transparent text-transparent caret-white outline-none overflow-auto`} style={{ tabSize: 4 }} />
    </div>
  );
}
