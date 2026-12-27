"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faAnchor, faArrowPointer, faArrowsRotate, faArrowsUpDownLeftRight, faBoxesStacked, faCaretDown, faCircle, faCloudArrowUp, faCode, faCrosshairs, faCube, faDatabase, faDiagramProject, faDownLeftAndUpRightToCenter, faFileLines, faFloppyDisk, faFolder, faGripLines, faListUl, faObjectGroup, faPaintRoller, faPalette, faPause, faPlay, faRotateLeft, faRotateRight, faShapes, faSliders, faCheck, faStop, faTerminal, faTrowelBricks, faVectorSquare, faWindowMaximize,
} from "@fortawesome/free-solid-svg-icons";
import { CLASSES } from "@/app/_roxel/studio/tree";

const TABS = ["Home", "UI", "Script", "Model", "View"];
const TOOLS = [["select", "Select", faArrowPointer, "1"], ["move", "Move", faArrowsUpDownLeftRight, "2"], ["scale", "Scale", faDownLeftAndUpRightToCenter, "3"], ["rotate", "Rotate", faArrowsRotate, "4"]];
const SHAPES = { Block: [[4, 4, 4], faCube], Ball: [[4, 4, 4], faCircle], Cylinder: [[2, 4, 4], faDatabase], Wedge: [[4, 4, 8], faPlay] };
const { Material: [, , MATERIALS], Surface: [, , SURFACES] } = CLASSES.Part.props;

const hover = "hover:bg-[#32353f] disabled:opacity-35 disabled:hover:bg-transparent";
const Tool = ({ icon, name, on, tone = "", spin = "", ...rest }) => <button type="button" aria-pressed={on} {...rest} className={`w-[52px] h-[50px] shrink-0 rounded-md flex flex-col items-center justify-center gap-1.5 text-[11px] ${hover} ${on ? "bg-[#32353f]" : ""}`}><FontAwesomeIcon icon={icon} className={`text-[19px] ${tone} ${spin}`} /><span className="max-w-full truncate leading-none">{name}</span></button>;
const Tick = ({ on }) => <span className={`inline-flex w-[14px] h-[14px] rounded-[3px] items-center justify-center text-[10px] align-middle ${on ? "bg-[#f7f7f8] text-[#191a1f]" : "border border-gray-400"}`}>{on && <FontAwesomeIcon icon={faCheck} />}</span>;
const Line = () => <span className="w-px h-11 bg-[#32353f] mx-1.5 shrink-0" />;

// A button with a small arrow that opens a list. main: what pressing the button itself does.
function Menu({ label, className, trigger, children, wide = "w-48", disabled }) {
  const [at, setAt] = useState(null), box = useRef(null);
  useEffect(() => {
    if (!at) return undefined;
    const away = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !box.current?.contains(e.target)) setAt(null); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [at]);
  return (
    <span ref={box} className="relative shrink-0">
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={Boolean(at)} disabled={disabled} className={className} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(at ? null : [Math.min(r.left, window.innerWidth - 240), r.bottom + 2]); }}>{trigger}</button>
      {at && <div role="menu" aria-label={label} className={`fixed z-[75] ${wide} max-h-[70vh] overflow-y-auto rounded-lg border border-[#363a46] bg-[#202227] py-1 shadow-2xl text-[13px]`} style={{ left: at[0], top: at[1] }} onClick={(e) => { if (e.target.closest("[role^=menuitem]")) setAt(null); }}>{children}</div>}
    </span>
  );
}
const Pick = ({ icon, name, keys, tone = "", spin = "", on, ...rest }) => <button type="button" role={on === undefined ? "menuitem" : "menuitemcheckbox"} aria-checked={on} {...rest} className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#32353f] disabled:opacity-40 disabled:hover:bg-transparent"><span className="w-4 text-center">{on !== undefined ? <Tick on={on} /> : icon && <FontAwesomeIcon icon={icon} className={`${tone} ${spin}`} />}</span><span className="flex-1">{name}</span>{keys && <span className="text-xs text-gray-400">{keys}</span>}</button>;
const Split = () => <div className="my-1 border-t border-[#32353f]" />;
const Arrow = (props) => <Menu {...props} className={`w-4 h-[50px] rounded-md text-[10px] text-gray-300 ${hover}`} trigger={<FontAwesomeIcon icon={faCaretDown} />} />;

export default function Ribbon({ name, status, isPublic, playing, paused, tool, setTool, snap, setSnap, turn, setTurn, wall, setWall, node, part: first, many, clip, panels, setPanels, do: act }) {
  const [tab, setTab] = useState("Home"), [help, setHelp] = useState(false);
  const busy = Boolean(playing), none = busy || !many, part = busy ? null : first, isGroup = ["Model", "Folder"].includes(node?.class);
  const last = useRef({ snap: 1, turn: 15 }); if (snap) last.current.snap = snap; if (turn) last.current.turn = turn;
  const toggle = (key) => setPanels({ ...panels, [key]: !panels[key] });
  const top = "h-6 px-2.5 rounded text-[12.5px] hover:bg-[#32353f]";
  const tools = TOOLS.map(([key, label, icon, k]) => <Tool key={key} icon={icon} name={label} title={`${label} (${k})`} on={tool === key} disabled={busy} onClick={() => setTool(key)} />);
  const shape = (s) => act.insert("Part", { Shape: s, Size: SHAPES[s][0] });
  const box = (on, label, go) => <button type="button" role="checkbox" aria-checked={on} aria-label={label} disabled={busy} onClick={go} className="text-[15px] leading-none disabled:opacity-40"><Tick on={on} /></button>;
  const step = "h-5 w-[86px] rounded bg-[#272930] text-[12px] px-1 disabled:opacity-40";
  const snaps = (
    <div className="flex flex-col gap-1 shrink-0 px-1">
      <div className="flex items-center gap-1.5">{box(snap > 0, "Snap moving", () => setSnap(snap ? 0 : last.current.snap))}<FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="text-[12px] w-4" /><select aria-label="Snap" disabled={busy || !snap} value={snap || last.current.snap} onChange={(e) => setSnap(Number(e.target.value))} className={step}>{[0.25, 0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v} studs</option>)}</select></div>
      <div className="flex items-center gap-1.5">{box(turn > 0, "Snap turning", () => setTurn(turn ? 0 : last.current.turn))}<FontAwesomeIcon icon={faArrowsRotate} className="text-[12px] w-4" /><select aria-label="Turn by" disabled={busy || !turn} value={turn || last.current.turn} onChange={(e) => setTurn(Number(e.target.value))} className={step}>{[1, 5, 15, 30, 45, 90].map((v) => <option key={v} value={v}>{v}°</option>)}</select></div>
    </div>
  );
  const color = <label title="Color" className={`w-[52px] h-[50px] shrink-0 rounded-md flex flex-col items-center justify-center gap-1.5 text-[11px] focus-within:outline focus-within:outline-2 focus-within:outline-[#335fff] ${part ? "hover:bg-[#32353f] cursor-pointer" : "opacity-35"}`}><span className="relative"><FontAwesomeIcon icon={faPalette} className="text-[19px]" /><span className="absolute -bottom-1 inset-x-0 h-[3px] rounded" style={{ backgroundColor: part ? part.props.Color : "#888" }} /></span><span className="leading-none">Color</span><input type="color" aria-label="Part color" disabled={!part} value={part ? part.props.Color : "#888888"} onChange={(e) => act.set({ Color: e.target.value })} className="sr-only" /></label>;
  const big = `w-[60px] h-[50px] rounded-md flex flex-col items-center justify-center gap-1.5 text-[11px] ${hover}`, face = (icon, text, tone = "") => <><span className="flex items-center gap-1"><FontAwesomeIcon icon={icon} className={`text-[19px] ${tone}`} /><FontAwesomeIcon icon={faCaretDown} className="text-[9px] text-gray-400" /></span><span className="leading-none">{text}</span></>;
  const looks = (
    <>
      <Menu label="Material and surface" wide="w-44" disabled={!part} className={big} trigger={face(faPaintRoller, "Material")}>
        {MATERIALS.map((m) => <Pick key={m} name={m} on={part?.props.Material === m} onClick={() => act.set({ Material: m })} />)}<Split /><div className="px-3 pt-1 pb-0.5 text-xs text-gray-400">Surface</div>{SURFACES.map((m) => <Pick key={m} name={m} on={(part?.props.Surface ?? "Smooth") === m} onClick={() => act.set({ Surface: m })} />)}
      </Menu>
      {color}
      <Menu label="Group" disabled={none} className={big} trigger={face(faObjectGroup, "Group")}><Pick name="Group" keys="Ctrl+G" onClick={act.group} /><Pick name="Ungroup" keys="Ctrl+U" disabled={!isGroup} onClick={act.ungroup} /></Menu>
      <Tool icon={faAnchor} name={part?.props.Anchored ? "Anchored" : "Anchor"} title="Anchored parts don't fall" on={Boolean(part?.props.Anchored)} disabled={!part} onClick={() => act.set({ Anchored: !part.props.Anchored })} />
    </>
  );
  const parts = <><Tool icon={faCube} name="Part" tone="text-[#a78bfa]" disabled={busy} onClick={() => shape("Block")} /><Arrow label="Part shapes" wide="w-40" disabled={busy}>{Object.keys(SHAPES).map((s) => <Pick key={s} icon={SHAPES[s][1]} spin={s === "Wedge" ? "-rotate-90" : ""} tone="text-[#a78bfa]" name={s} onClick={() => shape(s)} />)}<Split /><Pick icon={faCrosshairs} tone="text-[#7ee0a3]" name="Spawn" onClick={() => act.insert("SpawnLocation")} /></Arrow></>;
  const gui = <><Tool icon={faWindowMaximize} name="GUI" tone="text-[#f472b6]" disabled={busy} onClick={() => act.insert("ScreenGui")} /><Arrow label="GUI objects" disabled={busy}>{Object.keys(CLASSES).filter((c) => CLASSES[c].props?.BackgroundColor3 || c === "ScreenGui").map((c) => <Pick key={c} icon={faWindowMaximize} tone="text-[#f472b6]" name={c} onClick={() => act.insert(c)} />)}</Arrow></>;
  const scripts = <><Tool icon={faFileLines} name="Script" tone="text-[#a3e635]" disabled={busy} onClick={() => act.insert("Script")} /><Arrow label="Script kinds" disabled={busy}>{[["Script", faFileLines], ["LocalScript", faCode], ["ModuleScript", faFileLines], ["RemoteEvent", faDiagramProject]].map(([c, icon]) => <Pick key={c} icon={icon} tone="text-[#a3e635]" name={c} onClick={() => act.insert(c)} />)}</Arrow></>;
  const pickOf = (key, label, list) => <label className="flex items-center gap-1.5 text-[11px]"><span className="w-11 text-gray-300">{label}</span><select aria-label={`Wall ${label.toLowerCase()}`} value={wall[key]} onChange={(e) => setWall({ ...wall, [key]: typeof wall[key] === "number" ? Number(e.target.value) : e.target.value })} className="bg-[#272930] rounded px-1 h-5 w-[78px]">{list.map((v) => <option key={v}>{v}</option>)}</select></label>;
  const walls = <><Tool icon={faTrowelBricks} name="Wall" tone="text-[#fb923c]" title="Draw walls (5)" on={tool === "wall"} disabled={busy} onClick={() => setTool("wall")} /><Tool icon={faVectorSquare} name="Floor" tone="text-[#fb923c]" title="Draw floors (6)" on={tool === "floor"} disabled={busy} onClick={() => setTool("floor")} /></>;
  const pane = (key, label, icon) => <Tool key={key} icon={icon} name={label} on={panels[key]} onClick={() => toggle(key)} />;
  const panes = <>{pane("explorer", "Explorer", faListUl)}{pane("properties", "Properties", faSliders)}{pane("toolbox", "Toolbox", faBoxesStacked)}{pane("output", "Output", faTerminal)}</>;
  const small = `w-7 h-7 rounded-md ${hover}`;

  return (
    <div className="shrink-0 bg-[#191a1f] border-b border-[#2d3039] select-none">
      <div className="h-7 bg-[#202227] flex items-center px-1.5" role="menubar" aria-label="Menus">
        <Link href="/create" aria-label="Back to Creations" className="mx-2 shrink-0"><Image src="/roxel-logo-dark.svg" width={70} height={14} alt="Roxel" /></Link>
        <Menu label="File" className={top} trigger="File"><Pick icon={faFloppyDisk} name="Save" keys="Ctrl+S" onClick={act.save} /><Pick icon={faCloudArrowUp} name={isPublic ? "Update game" : "Publish"} onClick={act.publish} /><Split /><Link role="menuitem" href="/create" className="block pl-[38px] pr-3 py-1.5 hover:bg-[#32353f] hover:no-underline">Back to Creations</Link></Menu>
        <Menu label="Edit" wide="w-52" className={top} trigger="Edit">{[["Undo", "Ctrl+Z", act.undo, busy], ["Redo", "Ctrl+Y", act.redo, busy], null, ["Cut", "Ctrl+X", act.cut, none], ["Copy", "Ctrl+C", act.copy, none], ["Paste", "Ctrl+V", act.paste, busy || !clip], ["Duplicate", "Ctrl+D", act.duplicate, none], ["Delete", "Del", act.remove, none], null, ["Group ", "Ctrl+G", act.group, none], ["Ungroup ", "Ctrl+U", act.ungroup, none || !isGroup]].map((x, i) => (x ? <Pick key={x[0]} name={x[0]} keys={x[1]} disabled={x[3]} onClick={x[2]} /> : <Split key={i} />))}</Menu>
        <Menu label="View" wide="w-52" className={top} trigger="View">{["explorer", "properties", "toolbox", "output", "grid"].map((k) => <Pick key={k} name={k[0].toUpperCase() + k.slice(1)} on={panels[k]} onClick={() => toggle(k)} />)}<Split /><Pick name="Zoom to selection" keys="F" disabled={!part} onClick={act.focus} /></Menu>
        <Menu label="Test" className={top} trigger="Test"><Pick icon={faPlay} name="Start test" keys="F5" disabled={busy} onClick={act.play} /><Pick icon={faStop} name="Stop test" keys="F5" disabled={!busy} onClick={act.stop} /><Split /><Pick name="Clear output" onClick={act.clear} /></Menu>
        <Menu label="Window" className={top} trigger="Window"><Pick name="Show every panel" onClick={() => setPanels({ toolbox: true, explorer: true, properties: true, output: true, grid: panels.grid })} /><Pick name="Only the view" onClick={() => setPanels({ toolbox: false, explorer: false, properties: false, output: false, grid: panels.grid })} /></Menu>
        <button type="button" className={top} onClick={() => setHelp(true)}>Help</button>
        <span className="flex-1 text-center text-xs text-gray-400 truncate px-4">{name} - Roxel Studio</span>
        <span className="text-xs text-gray-400 px-2 whitespace-nowrap" role="status">{status}</span>
      </div>
      <div className="h-[38px] grid grid-cols-[1fr_auto_1fr] items-center px-2 border-b border-[#2d3039]">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Play" title="Play (F5)" disabled={busy} className={small} onClick={act.play}><FontAwesomeIcon icon={faPlay} className="text-[#4c7dff]" /></button>
          <button type="button" aria-label={paused ? "Resume" : "Pause"} title={paused ? "Resume" : "Pause"} disabled={!busy} aria-pressed={paused} className={`${small} ${paused ? "bg-[#32353f]" : ""}`} onClick={act.pause}><FontAwesomeIcon icon={faPause} /></button>
          <button type="button" aria-label="Stop" title="Stop (F5)" disabled={!busy} className={small} onClick={act.stop}><FontAwesomeIcon icon={faStop} className="text-[#ef3e36]" /></button>
          <span className="w-px h-5 bg-[#32353f] mx-1" />
          <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={busy} className={small} onClick={act.undo}><FontAwesomeIcon icon={faRotateLeft} /></button>
          <button type="button" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={busy} className={small} onClick={act.redo}><FontAwesomeIcon icon={faRotateRight} /></button>
        </div>
        <div role="tablist" aria-label="Ribbon" className="flex gap-1">{TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-w-[80px] h-6 rounded text-[13px] ${tab === t ? "bg-[#32353f]" : "text-gray-300 hover:bg-[#272930]"}`}>{t}</button>)}</div>
        <div className="flex items-center gap-1 justify-end">
          <button type="button" aria-label="Save" title="Save (Ctrl+S)" className={small} onClick={act.save}><FontAwesomeIcon icon={faFloppyDisk} /></button>
          <button type="button" className="h-7 px-3 rounded-md text-[13px] font-semibold bg-[#335fff] hover:brightness-90 whitespace-nowrap" onClick={act.publish}><FontAwesomeIcon icon={faCloudArrowUp} className="mr-2" />{isPublic ? "Update game" : "Publish"}</button>
        </div>
      </div>
      <div className="h-[58px] flex items-center px-2 overflow-x-auto overflow-y-hidden" role="tabpanel" style={{ scrollbarWidth: "none" }}>
        {tab === "Home" && <>{tools}<Line />{snaps}<Line />{parts}{walls}{gui}{scripts}<Line />{looks}<Line />{panes}</>}
        {tab === "UI" && <>{gui}<Line />{["Frame", "TextLabel", "TextButton"].filter((c) => CLASSES[c]).map((c) => <Tool key={c} icon={faWindowMaximize} name={c} tone="text-[#f472b6]" disabled={busy} onClick={() => act.insert(c)} />)}</>}
        {tab === "Script" && <>{[["Script", faFileLines], ["LocalScript", faCode], ["ModuleScript", faFileLines], ["RemoteEvent", faDiagramProject]].map(([c, icon]) => <Tool key={c} icon={icon} name={c} title={c} tone="text-[#a3e635]" disabled={busy} onClick={() => act.insert(c)} />)}<Line />{pane("output", "Output", faTerminal)}<Tool icon={faGripLines} name="Clear" title="Clear output" onClick={act.clear} /></>}
        {tab === "Model" && <>{tools}<Line />{snaps}<Line />{Object.keys(SHAPES).map((s) => <Tool key={s} icon={SHAPES[s][1]} name={s} tone="text-[#a78bfa]" spin={s === "Wedge" ? "-rotate-90" : ""} disabled={busy} onClick={() => shape(s)} />)}<Tool icon={faCrosshairs} name="Spawn" tone="text-[#7ee0a3]" disabled={busy} onClick={() => act.insert("SpawnLocation")} /><Tool icon={faShapes} name="Model" tone="text-[#f2b866]" disabled={busy} onClick={() => act.insert("Model")} /><Tool icon={faFolder} name="Folder" tone="text-[#f2d066]" disabled={busy} onClick={() => act.insert("Folder")} /><Line />{walls}
          <div className="flex gap-3 shrink-0 px-2"><div className="flex flex-col gap-1">{pickOf("height", "Height", [2, 4, 6, 8, 10, 12, 16, 20])}{pickOf("thick", "Thick", [0.5, 1, 2, 3, 4])}</div><div className="flex flex-col gap-1">{pickOf("material", "Material", MATERIALS)}{pickOf("surface", "Surface", SURFACES)}</div><label className="flex flex-col items-center gap-1 text-[11px] text-gray-300">Color<input type="color" aria-label="Wall color" value={wall.color} onChange={(e) => setWall({ ...wall, color: e.target.value })} className="w-9 h-6 bg-transparent" /></label></div></>}
        {tab === "View" && <>{panes}<Line /><Tool icon={faVectorSquare} name="Grid" on={panels.grid} onClick={() => toggle("grid")} /><Tool icon={faCrosshairs} name="Zoom to" title="Zoom to selection (F)" disabled={!part} onClick={act.focus} /></>}
      </div>
      {help && (
        <div className="fixed inset-0 z-[80] bg-[#0a0a0ea6] flex items-center justify-center p-4" onClick={() => setHelp(false)}>
          <div role="dialog" aria-modal="true" aria-label="Help" className="bg-[#191a1f] border border-[#363a46] rounded-2xl p-6 w-full max-w-md text-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex mb-3"><h2 className="text-xl font-bold flex-1">Shortcuts</h2><button type="button" autoFocus aria-label="Close" onClick={() => setHelp(false)}>✕</button></div>
            <dl className="grid grid-cols-[130px_1fr] gap-y-1.5">{[["1 2 3 4", "Select, move, scale, rotate"], ["5 6", "Draw walls, draw floors"], ["Shift+click", "Select more than one"], ["F", "Zoom to selection"], ["F5", "Start or stop a test"], ["Drag", "Turn the camera"], ["Right drag", "Slide the camera"], ["Ctrl+Enter", "Run the command bar"], ["Double-click", "Open a script in Explorer"]].map(([k, v]) => <div key={k} className="contents"><dt className="text-gray-400">{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
        </div>
      )}
    </div>
  );
}
