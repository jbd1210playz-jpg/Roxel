"use client";

import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleQuestion, faCommentSlash, faFlag, faGear, faHeadphones, faImage, faList, faTableCells, faUserGroup, faUserPlus, faXmark } from "@fortawesome/free-solid-svg-icons";
import Avatar from "@/app/_roxel/Avatar";
import { GAME_REPORTS } from "@/app/lib/catalog";
import { listInvites, sendMessage, sendReport, setFriend } from "@/app/lib/roxel-actions";

const TABS = { people: ["People", faUserGroup], settings: ["Settings", faGear], gallery: ["Gallery", faImage], report: ["Report", faFlag], help: ["Help", faCircleQuestion] };
const row = "rounded-md bg-[#202228]", blue = "rounded-md bg-[#1a3cc4] hover:brightness-110 font-bold text-sm disabled:opacity-50";

function Friends({ experience, onBack }) {
  const [friends, setFriends] = useState(null), [sent, setSent] = useState({});
  useEffect(() => { listInvites().then((r) => setFriends(r?.friends ?? [])).catch(() => setFriends([])); }, []);
  const invite = async (id) => {
    setSent((s) => ({ ...s, [id]: "…" }));
    const r = await sendMessage({ userId: id, body: `Come play ${experience.name} with me! ${window.location.origin}/games/${experience.id}` }).catch(() => null);
    setSent((s) => ({ ...s, [id]: r?.ok ? "Invited" : "Try again" }));
  };
  return (
    <>
      <div className="flex items-center mb-3"><h3 className="font-bold flex-1">Join or Invite</h3><button type="button" aria-label="Back" onClick={onBack} className={`${row} w-8 h-8`}><FontAwesomeIcon icon={faXmark} /></button></div>
      {friends === null && <p className="text-gray-400 text-sm">Loading…</p>}
      {friends?.length === 0 && <p className="text-gray-400 text-sm">Add some friends first, then you can invite them here.</p>}
      {friends?.map((f) => (
        <div key={f.id} className={`${row} flex items-center gap-3 px-2.5 py-2 mb-2`}>
          <span className="w-8 h-8 rounded-full overflow-hidden bg-[#33506b] shrink-0"><Avatar view="head" skin={f.skin_color} className="w-full h-full" label="" /></span>
          <span className="flex-1 min-w-0 text-sm leading-tight"><b className="block truncate">{f.display_name}</b><span className="text-xs text-gray-400">{f.playing ? `Playing ${f.playing}` : f.online ? "Online" : "Offline"}</span></span>
          <button type="button" disabled={sent[f.id] === "…" || sent[f.id] === "Invited"} onClick={() => invite(f.id)} className={`${blue} h-9 w-[84px]`}>{sent[f.id] ?? "Invite"}</button>
        </div>
      ))}
    </>
  );
}

function People({ room, look, signedIn, experience }) {
  const [inviting, setInviting] = useState(false), [grid, setGrid] = useState(true), [asked, setAsked] = useState({});
  if (inviting) return <Friends experience={experience} onBack={() => setInviting(false)} />;
  const everyone = [{ id: 0, name: look.display ?? look.name, username: look.name, skin: look.skin, items: look.items, me: true }, ...room.people];
  const others = room.people.map((p) => p.id), allMuted = others.length > 0 && others.every((id) => room.muted.has(id));
  const add = async (id) => { const r = await setFriend({ userId: id, on: true }).catch(() => null); setAsked((a) => ({ ...a, [id]: r?.ok ? "Sent" : "Can't add" })); };
  const tools = (p) => !p.me && (
    <span className="flex gap-1.5">
      <button type="button" aria-label={`${room.muted.has(p.id) ? "Unmute" : "Mute"} ${p.name}`} aria-pressed={room.muted.has(p.id)} onClick={() => room.mute([p.id], !room.muted.has(p.id))} className={`w-9 h-9 rounded-md ${room.muted.has(p.id) ? "bg-red-700" : "bg-[#33363d]"}`}><FontAwesomeIcon icon={faCommentSlash} /></button>
      {signedIn && !p.friend && (asked[p.id] ? <span className="text-xs self-center">{asked[p.id]}</span> : <button type="button" aria-label={`Add ${p.name} as a friend`} onClick={() => add(p.id)} className="w-9 h-9 rounded-md bg-[#33363d]"><FontAwesomeIcon icon={faUserPlus} /></button>)}
    </span>
  );
  const big = `${row} h-12 px-5 flex items-center gap-3 text-sm font-medium text-left hover:brightness-125 disabled:opacity-50`;
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <button type="button" disabled={!signedIn} className={big} onClick={() => setInviting(true)}><FontAwesomeIcon icon={faUserPlus} />Join or Invite</button>
        <button type="button" disabled={!others.length} className={big} onClick={() => room.mute(others, !allMuted)}><FontAwesomeIcon icon={faHeadphones} />{allMuted ? "Unmute All" : "Mute All"}</button>
      </div>
      <div className="flex items-center mt-5 mb-4"><h3 className="font-bold text-[17px] flex-1">In this server</h3><div className="rounded-lg bg-[#141519] p-1 flex">{[[true, faTableCells, "Grid"], [false, faList, "List"]].map(([on, icon, name]) => <button key={name} type="button" aria-label={name} aria-pressed={grid === on} onClick={() => setGrid(on)} className={`w-10 h-9 rounded-md ${grid === on ? "bg-[#33363d]" : ""}`}><FontAwesomeIcon icon={icon} /></button>)}</div></div>
      <div className={grid ? "flex flex-wrap gap-3" : "flex flex-col gap-2"}>
        {everyone.map((p) => (grid ? (
          <div key={p.id} className={`${row} w-[170px] p-2.5`}><div className="h-[126px] rounded bg-gradient-to-b from-[#6db7ea] to-[#57a663]"><Avatar skin={p.skin} items={p.items} className="w-full h-full" label={p.name} /></div><div className="flex items-center gap-1 mt-2 h-11"><span className="flex-1 min-w-0 text-[13px] leading-snug"><b className="block truncate">{p.name}</b><span className="block truncate text-gray-400">@{p.username}</span></span>{tools(p)}</div></div>
        ) : <div key={p.id} className={`${row} flex items-center gap-3 p-2`}><span className="w-9 h-9 rounded-full overflow-hidden bg-[#33506b]"><Avatar view="head" skin={p.skin} items={p.items} className="w-full h-full" label="" /></span><span className="flex-1 min-w-0 text-sm truncate"><b>{p.name}</b> <span className="text-gray-400">@{p.username}</span></span>{tools(p)}</div>))}
      </div>
      {!signedIn && <p className="text-sm text-gray-400 mt-4">Log in to see and chat with the other players.</p>}
      {room.offline && <p className="text-sm text-amber-300 mt-4">Can&apos;t reach the other players right now. Trying again…</p>}
    </>
  );
}

const Switch = ({ on, label, onChange }) => <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`w-8 h-5 rounded-full p-0.5 transition-colors ${on ? "bg-[#1a3cc4]" : "bg-[#3a3d45]"}`}><span className={`block w-4 h-4 rounded-full bg-white transition-transform ${on ? "translate-x-3" : ""}`} /></button>;

function Settings({ settings, onChange }) {
  const line = `${row} h-9 px-3 mb-1.5 flex items-center gap-4 text-sm font-medium`;
  const slider = (key, name, min, max, step, show, off) => (
    <label key={key} className={`${line} ${off ? "text-gray-500" : ""}`}><span className="flex-1">{name}</span><input type="range" min={min} max={max} step={step} disabled={off} value={off ? min : settings[key]} aria-label={name} onChange={(e) => onChange({ [key]: Number(e.target.value) })} className="roxel-slider w-[45%] max-w-[210px]" style={{ "--fill": `${off ? 0 : ((settings[key] - min) / (max - min)) * 100}%` }} /><span className="w-12 text-right text-xs text-gray-400 shrink-0">{off ? "Soon" : show(settings[key])}</span></label>
  );
  return (
    <>
      {slider("volume", "Volume", 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`)}
      {slider("voice", "Voice volume", 0, 1, 0.05, () => "", true)}
      {slider("turn", "Mouse sensitivity", 0.2, 3, 0.1, (v) => v.toFixed(1))}
      <div className={line}><span className="flex-1">Fullscreen (F11)</span><button type="button" onClick={() => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }} className="rounded-md bg-[#33363d] h-6 px-6 font-bold">Switch</button></div>
      <div className={line}><span className="flex-1">Shadows</span><Switch label="Shadows" on={settings.shadows} onChange={(shadows) => onChange({ shadows })} /></div>
      <div className={line}><span className="flex-1">Frames per second and ping</span><Switch label="Frames per second and ping" on={settings.stats} onChange={(stats) => onChange({ stats })} /></div>
    </>
  );
}

function Gallery({ photos, onPhoto, onDelete, name }) {
  const [android] = useState(() => /Android/.test(navigator.userAgent) && /RoxelApp/.test(navigator.userAgent));
  return (
    <>
      <button type="button" onClick={onPhoto} className={`${blue} h-10 px-5 mb-2`}>Take a picture</button>
      <p className="text-xs text-gray-400 mb-4">{android ? "Pictures stay here until you leave the game." : "Pictures stay here until you leave the game. Save the ones you want to keep."}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {photos.map((p, i) => (
          <figure key={p.at} className={`${row} p-2`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`Picture ${i + 1}`} className="w-full rounded" />
            <figcaption className="flex gap-4 text-xs font-bold mt-2">{!android && <a href={p.url} download={`Roxel ${name.replace(/[^\p{L}\p{N} ]/gu, "").trim()} ${i + 1}.jpg`} className="underline">Save</a>}<button type="button" className="underline" onClick={() => onDelete(p.at)}>Delete</button></figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}

function Report({ room, experience, signedIn }) {
  const [who, setWho] = useState(null), [what, setWhat] = useState(null), [text, setText] = useState(""), [state, setState] = useState(null);
  const recent = new Map(room.people.map((p) => [p.id, p.name]));
  for (const m of room.chat) if (m.channel !== "friends" && !recent.has(m.user) && m.user !== experience.meId) recent.set(m.user, m.name);
  if (!signedIn) return <p className="text-sm text-gray-400">Log in to send a report.</p>;
  if (state === "sent") return <p role="status" className="font-medium">Thanks. The admins will look at your report.</p>;
  const send = async () => { setState("…"); const r = await sendReport({ userId: who, subject: what, comment: `In ${experience.name}: ${text.trim() || "No details given."}` }).catch(() => null); setState(r?.ok ? "sent" : r?.error ?? "Couldn't send that. Try again."); };
  const option = (on) => `${row} w-full text-left h-6 px-2.5 mb-1.5 text-xs font-medium border ${on ? "border-white" : "border-transparent"}`;
  return (
    <>
      <div className="grid grid-cols-2 gap-5 h-[150px]">
        <div className="overflow-y-auto"><h3 className="font-bold text-sm mb-2">Who?</h3>{recent.size === 0 && <p className="text-xs text-gray-400">Nobody else is here.</p>}{[...recent].map(([id, name]) => <button key={id} type="button" aria-pressed={who === id} onClick={() => setWho(id)} className={option(who === id)}>{name}</button>)}</div>
        <div className="flex flex-col min-h-0"><h3 className="font-bold text-sm mb-2">What happened?</h3><div className="overflow-y-auto pr-2">{GAME_REPORTS.map((r) => <button key={r} type="button" aria-pressed={what === r} onClick={() => setWhat(r)} className={option(what === r)}>{r}</button>)}</div></div>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2} placeholder="Details (optional)" aria-label="Details" className={`${row} w-full p-2.5 mt-2 text-sm outline-none placeholder:text-gray-400`} />
      {state && state !== "…" && <p role="alert" className="text-sm text-red-300">{state}</p>}
      <button type="button" disabled={!who || !what || state === "…"} onClick={send} className={`${blue} w-full h-8 mt-1`}>Send report</button>
    </>
  );
}

function Help({ genre }) {
  const racing = genre === "Racing";
  const keys = [[racing ? "Drive" : "Move", "W A S D"], ["Run", "Hold Shift"], ["Jump", "Space"], ...(racing ? [["Get in or out", "E"]] : []), ["Turn the camera", "Drag the mouse"], ["Zoom", "Mouse wheel (all the way in for first person)"], ...(genre === "Battle" ? [["Push", "E or click"]] : []), ["Chat", "/"], ["People", "Tab"], ["This menu", "Esc"], ["Respawn", "R in this menu"], ["Leave", "L in this menu"], ["Fullscreen", "F11"]];
  return <><h3 className="font-bold mb-3">Controls</h3><div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-x-2.5">{keys.map(([name, key]) => <div key={name} className={`${row} h-9 px-3 flex items-center text-sm`}><span className="flex-1 font-medium">{name}</span><span className="text-xs text-gray-400">{key}</span></div>)}</div></>;
}

export default function GameMenu({ tab, onTab, onLeave, onRespawn, onResume, canRespawn, ...rest }) {
  const foot = "h-12 rounded-lg flex items-center justify-center gap-3 font-bold text-sm";
  const key = "border-2 border-current rounded px-1 min-w-[24px] h-6 text-[10px] inline-flex items-center justify-center";
  return (
    <div className="absolute inset-0 bg-black bg-opacity-40 flex items-start justify-center pt-[46px] p-3" onPointerDown={(e) => { if (e.target === e.currentTarget) onResume(); }}>
      <div role="dialog" aria-modal="true" aria-label="Game menu" className="bg-black rounded-xl w-full max-w-[784px] max-h-full flex flex-col p-3 sm:px-5 sm:pt-3 sm:pb-5 select-text">
        <div role="tablist" className="flex border-b border-[#2a2c31] shrink-0">{Object.entries(TABS).map(([id, [name, icon]]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => onTab(id)} className={`flex-1 h-12 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-3 text-[11px] sm:text-sm font-medium border-b-2 -mb-px ${tab === id ? "border-white" : "border-transparent text-gray-300"}`}><FontAwesomeIcon icon={icon} />{name}</button>)}</div>
        <div role="tabpanel" className="overflow-y-auto h-[360px] py-4 px-1 sm:px-3 min-h-0">
          {tab === "people" && <People {...rest} />}{tab === "settings" && <Settings {...rest} />}{tab === "gallery" && <Gallery {...rest} name={rest.experience.name} />}{tab === "report" && <Report {...rest} />}{tab === "help" && <Help genre={rest.experience.place ? null : rest.experience.genre} />}
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2 shrink-0">
          <button type="button" onClick={onLeave} className={`${foot} bg-[#111214]`}><span className={key}>L</span>Leave</button>
          <button type="button" disabled={!canRespawn} onClick={onRespawn} className={`${foot} bg-[#111214] disabled:text-gray-600`}><span className={key}>R</span>Respawn</button>
          <button type="button" autoFocus onClick={onResume} className={`${foot} bg-[#1a3cc4] border-[3px] border-white`}><span className={key}>ESC</span>Resume</button>
        </div>
      </div>
    </div>
  );
}
