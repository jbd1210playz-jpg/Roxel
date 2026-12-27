"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faAnchor, faArrowPointer, faArrowsUpDownLeftRight, faArrowsRotate, faBoxesStacked, faChevronUp, faCircle, faClone, faCloudArrowUp, faCode, faCopy, faCrosshairs, faCube, faDatabase, faDiagramProject, faDownLeftAndUpRightToCenter, faFileLines, faFloppyDisk, faFolder, faGrip, faListUl, faObjectGroup, faObjectUngroup, faPaintRoller, faPalette, faPaste, faPlay, faRotateLeft, faRotateRight, faScissors, faShapes, faSliders, faStop, faTerminal, faTrash, faTrowelBricks, faVectorSquare, faWindowMaximize,
} from "@fortawesome/free-solid-svg-icons";
import { CLASSES } from "@/app/_roxel/studio/tree";

const TABS = ["Home", "Model", "Script", "Test", "View"];
const TOOLS = [["select", "Select", faArrowPointer, "1"], ["move", "Move", faArrowsUpDownLeftRight, "2"], ["scale", "Scale", faDownLeftAndUpRightToCenter, "3"], ["rotate", "Rotate", faArrowsRotate, "4"]];
const SHAPES = { Block: [[4, 4, 4], faCube], Ball: [[4, 4, 4], faCircle], Cylinder: [[2, 4, 4], faDatabase], Wedge: [[4, 4, 8], faPlay] };

const Big = ({ icon, name, on, tone = "", ...rest }) => <button type="button" aria-pressed={on} {...rest} className={`min-w-[44px] px-1 h-[56px] rounded flex flex-col items-center justify-center gap-1.5 text-[11px] whitespace-nowrap hover:bg-[#3a3d45] disabled:opacity-35 disabled:hover:bg-transparent ${on ? "bg-[#3a4a6b] hover:bg-[#3a4a6b]" : ""}`}><FontAwesomeIcon icon={icon} className={`text-xl ${tone}`} />{name}</button>;
const Small = ({ icon, name, ...rest }) => <button type="button" {...rest} className="h-[18px] px-1.5 rounded flex items-center gap-1.5 text-[11px] whitespace-nowrap hover:bg-[#3a3d45] disabled:opacity-35"><FontAwesomeIcon icon={icon} className="w-3.5" />{name}</button>;
const Group = ({ name, children }) => <div className="flex flex-col border-r border-[#1b1c20] px-1.5 shrink-0"><div className="flex items-center gap-0.5 h-[58px]">{children}</div><div className="text-[10px] text-gray-400 text-center leading-4">{name}</div></div>;
const Stack = ({ children }) => <div className="flex flex-col justify-center">{children}</div>;

export default function Ribbon({ name, status, isPublic, playing, tool, setTool, snap, setSnap, wall, setWall, node, part: first, many, clip, panels, setPanels, do: act }) {
  const [tab, setTab] = useState("Home"), [shut, setShut] = useState(false);
  const busy = Boolean(playing), none = busy || !many, part = busy ? null : first;
  const drag = <Group name="Tools">{TOOLS.map(([key, label, icon, k]) => <Big key={key} icon={icon} name={label} title={`${label} (${k})`} on={tool === key} disabled={busy} onClick={() => setTool(key)} />)}</Group>;
  const clips = (
    <Group name="Clipboard">
      <Big icon={faPaste} name="Paste" title="Paste (Ctrl+V)" disabled={busy || !clip} onClick={act.paste} />
      <Stack><Small icon={faCopy} name="Copy" title="Ctrl+C" disabled={none} onClick={act.copy} /><Small icon={faScissors} name="Cut" title="Ctrl+X" disabled={none} onClick={act.cut} /><Small icon={faClone} name="Duplicate" title="Ctrl+D" disabled={none} onClick={act.duplicate} /></Stack>
    </Group>
  );
  const test = <Group name="Test">{busy ? <Big icon={faStop} name="Stop" title="Stop (F5)" tone="text-red-400" onClick={act.stop} /> : <Big icon={faPlay} name="Play" title="Play (F5)" tone="text-[#5fd38a]" onClick={act.play} />}</Group>;
  const shapes = (list) => list.map((s) => <Big key={s} icon={SHAPES[s][1]} name={list.length === 1 ? "Part" : s} tone={s === "Wedge" ? "-rotate-90" : ""} disabled={busy} onClick={() => act.insert("Part", { Shape: s, Size: SHAPES[s][0] })} />);
  const looks = (
    <Group name="Edit">
      <label title="Color" className={`min-w-[52px] h-[56px] rounded flex flex-col items-center justify-center gap-1.5 text-[11px] ${part ? "hover:bg-[#3a3d45] cursor-pointer" : "opacity-35"}`}><span className="relative"><FontAwesomeIcon icon={faPalette} className="text-xl" /><span className="absolute -bottom-1 left-0 right-0 h-1 rounded" style={{ backgroundColor: part ? part.props.Color : "#888" }} /></span>Color<input type="color" aria-label="Part color" disabled={!part} value={part ? part.props.Color : "#888888"} onChange={(e) => act.set({ Color: e.target.value })} className="sr-only" /></label>
      <Stack>
        <label className={`flex items-center gap-1.5 text-[11px] px-1.5 h-5 ${part ? "" : "opacity-35"}`}><FontAwesomeIcon icon={faPaintRoller} className="w-3.5" /><select aria-label="Part material" disabled={!part} value={part ? part.props.Material : "Plastic"} onChange={(e) => act.set({ Material: e.target.value })} className="bg-[#1b1c20] rounded px-1 h-5">{CLASSES.Part.props.Material[2].map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className={`flex items-center gap-1.5 text-[11px] px-1.5 h-5 ${part ? "" : "opacity-35"}`}><FontAwesomeIcon icon={faGrip} className="w-3.5" /><select aria-label="Part surface" disabled={!part} value={part?.props.Surface ?? "Smooth"} onChange={(e) => act.set({ Surface: e.target.value })} className="bg-[#1b1c20] rounded px-1 h-5">{CLASSES.Part.props.Surface[2].map((m) => <option key={m}>{m}</option>)}</select></label>
      </Stack>
      <Stack>
        <Small icon={faAnchor} name={part && part.props.Anchored ? "Anchored" : "Anchor"} aria-pressed={Boolean(part && part.props.Anchored)} title="Anchored parts don't fall" disabled={!part} onClick={() => act.set({ Anchored: !part.props.Anchored })} />
        <Small icon={faTrash} name="Delete" title="Delete" disabled={none} onClick={act.remove} />
      </Stack>
    </Group>
  );
  const pickOf = (key, name, list) => <label className="flex items-center gap-1.5 text-[11px] h-5"><span className="w-11 text-gray-300">{name}</span><select aria-label={`Wall ${name.toLowerCase()}`} value={wall[key]} onChange={(e) => setWall({ ...wall, [key]: typeof wall[key] === "number" ? Number(e.target.value) : e.target.value })} className={`bg-[#1b1c20] rounded px-1 h-[18px] ${list.length > 8 || key === "surface" ? "w-[88px]" : "w-[46px]"}`}>{list.map((v) => <option key={v}>{v}</option>)}</select></label>;
  const build = (
    <Group name="Build">
      <Big icon={faTrowelBricks} name="Wall" title="Draw walls (5)" on={tool === "wall"} disabled={busy} onClick={() => setTool("wall")} /><Big icon={faVectorSquare} name="Floor" title="Draw floors (6)" on={tool === "floor"} disabled={busy} onClick={() => setTool("floor")} />
      <div className="flex flex-col pl-1">{pickOf("height", "Height", [2, 4, 6, 8, 10, 12, 16, 20])}{pickOf("thick", "Thick", [0.5, 1, 2, 3, 4])}</div>
      <div className="flex flex-col pl-2">{pickOf("material", "Material", CLASSES.Part.props.Material[2])}{pickOf("surface", "Surface", CLASSES.Part.props.Surface[2])}<label className="flex items-center gap-1.5 text-[11px] h-[17px]"><span className="w-11 text-gray-300">Color</span><input type="color" aria-label="Wall color" value={wall.color} onChange={(e) => setWall({ ...wall, color: e.target.value })} className="w-[88px] h-4 bg-transparent" /></label></div>
    </Group>
  );
  const group = <Group name="Group"><Big icon={faObjectGroup} name="Group" title="Group (Ctrl+G)" disabled={none} onClick={act.group} /><Big icon={faObjectUngroup} name="Ungroup" title="Ungroup (Ctrl+U)" disabled={none || !["Model", "Folder"].includes(node?.class)} onClick={act.ungroup} /></Group>;
  const object = (cls, label, icon, tone) => <Big key={cls} icon={icon} name={label} tone={tone} disabled={busy} onClick={() => act.insert(cls)} />;
  const pane = (key, label, icon) => <Big key={key} icon={icon} name={label} on={panels[key]} onClick={() => setPanels({ ...panels, [key]: !panels[key] })} />;

  return (
    <div className="shrink-0 bg-[#2b2d33] border-b border-black select-none">
      <div className="h-9 bg-[#1f2025] flex items-center gap-1 px-3 text-[13px]">
        <Link href="/create" aria-label="Back to Creations" className="mr-2 shrink-0"><Image src="/roxel-logo-dark.svg" width={84} height={16} alt="Roxel" /></Link>
        <button type="button" aria-label="Save" title="Save (Ctrl+S)" className="w-7 h-7 rounded hover:bg-[#3a3d45]" onClick={act.save}><FontAwesomeIcon icon={faFloppyDisk} /></button>
        <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={busy} className="w-7 h-7 rounded hover:bg-[#3a3d45] disabled:opacity-40" onClick={act.undo}><FontAwesomeIcon icon={faRotateLeft} /></button>
        <button type="button" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={busy} className="w-7 h-7 rounded hover:bg-[#3a3d45] disabled:opacity-40" onClick={act.redo}><FontAwesomeIcon icon={faRotateRight} /></button>
        <span className="flex-1 text-center text-gray-300 truncate px-4">{name} - Roxel Studio</span>
        <span className="text-xs text-gray-400 px-2 whitespace-nowrap" role="status">{status}</span>
        <button type="button" className="h-7 px-3 rounded font-bold bg-[#335fff] hover:brightness-110 whitespace-nowrap" onClick={act.publish}><FontAwesomeIcon icon={faCloudArrowUp} className="mr-2" />{isPublic ? "Update game" : "Publish"}</button>
      </div>
      <div className="flex h-7 px-2 bg-[#25272c]" role="tablist" aria-label="Ribbon">
        {TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setShut(false); }} className={`px-4 text-[12px] font-bold uppercase tracking-wide ${tab === t ? "bg-[#2b2d33] border-t-2 border-[#5a8bff]" : "text-gray-400 hover:text-white"}`}>{t}</button>)}
        <button type="button" aria-label={shut ? "Show the ribbon" : "Hide the ribbon"} aria-expanded={!shut} onClick={() => setShut(!shut)} className="ml-auto w-8 text-gray-400"><FontAwesomeIcon icon={faChevronUp} className={shut ? "rotate-180" : ""} /></button>
      </div>
      {!shut && (
        <div className="flex h-[78px] pt-1 overflow-x-auto overflow-y-hidden" role="tabpanel">
          {tab === "Home" && <>{clips}{drag}<Group name="Build"><Big icon={faTrowelBricks} name="Wall" title="Draw walls (5). More options in the Model tab." on={tool === "wall"} disabled={busy} onClick={() => setTool("wall")} /></Group><Group name="Insert">{pane("toolbox", "Toolbox", faBoxesStacked)}{shapes(["Block"])}{object("Script", "Script", faFileLines, "text-[#8ab4f8]")}{object("ScreenGui", "UI", faWindowMaximize, "text-[#8ae0e0]")}</Group>{looks}{group}{test}</>}
          {tab === "Model" && <>
            {drag}{build}
            <Group name="Snap to Grid"><label className="text-[11px] flex flex-col gap-1.5 px-2"><span><FontAwesomeIcon icon={faGrip} className="mr-1.5" />Move by</span><select aria-label="Snap" value={snap} onChange={(e) => setSnap(Number(e.target.value))} className="bg-[#1b1c20] rounded px-1 h-6">{[0, 0.25, 0.5, 1, 2, 4].map((v) => <option key={v} value={v}>{v ? `${v} studs` : "Off"}</option>)}</select></label></Group>
            <Group name="Parts">{shapes(Object.keys(SHAPES))}</Group>
            <Group name="Gameplay">{object("SpawnLocation", "Spawn", faCrosshairs, "text-[#7ee0a3]")}</Group>
            <Group name="Containers">{object("Model", "Model", faShapes, "text-[#f2b866]")}{object("Folder", "Folder", faFolder, "text-[#f2d066]")}</Group>{group}{looks}
          </>}
          {tab === "Script" && <Group name="Insert">{object("Script", "Script", faFileLines, "text-[#8ab4f8]")}{object("LocalScript", "LocalScript", faCode, "text-[#9ee07e]")}{object("ModuleScript", "ModuleScript", faFileLines, "text-[#d59cf2]")}{object("RemoteEvent", "RemoteEvent", faDiagramProject, "text-[#f2b866]")}</Group>}
          {tab === "Test" && <>{test}<Group name="Results">{pane("output", "Output", faTerminal)}<Big icon={faTrash} name="Clear" onClick={act.clear} /></Group></>}
          {tab === "View" && <><Group name="Show">{pane("explorer", "Explorer", faListUl)}{pane("properties", "Properties", faSliders)}{pane("output", "Output", faTerminal)}{pane("toolbox", "Toolbox", faBoxesStacked)}</Group><Group name="Camera"><Big icon={faCrosshairs} name="Zoom to" title="Zoom to selection (F)" disabled={!part} onClick={act.focus} /></Group><Group name="Interface"><Big icon={faGrip} name="Grid" on={panels.grid} onClick={() => setPanels({ ...panels, grid: !panels.grid })} /></Group></>}
        </div>
      )}
    </div>
  );
}
