"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFaceSmile, faMicrophone } from "@fortawesome/free-solid-svg-icons";

const TABS = { here: "Here", global: "Global", friends: "Friends" };
const HELLO = { here: "👋 Say hi to everyone playing now!", global: "🌍 Everyone on Roxel can see this.", friends: "🫂 Only your friends can see this." };
const EMOJI = ["😀", "😂", "😎", "😭", "😡", "👍", "👋", "🎉", "❤️", "🔥", "💀", "🏆"];
const NAMES = ["#ff8a80", "#ffd180", "#80d8ff", "#b9f6ca", "#ea80fc", "#ffff8d", "#a7ffeb"];

export default function Chat({ room, canChat, signedIn, onVoice, inputRef }) {
  const [tab, setTab] = useState("here"), [text, setText] = useState(""), [emoji, setEmoji] = useState(false), [error, setError] = useState(null), list = useRef(null);
  const shown = room.chat.filter((m) => m.channel === tab && !room.muted.has(m.user));
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [shown.length, tab]);
  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) { inputRef.current?.blur(); return; }
    setText(""); setEmoji(false); setError(null);
    const result = await room.say(tab, body);
    if (result?.error) { setError(result.error); setText(body); } else inputRef.current?.blur();
  };
  return (
    <section aria-label="Chat" className="absolute left-3 top-[66px] w-[min(475px,calc(100vw-24px))] rounded-md overflow-hidden bg-[#4a4d52] bg-opacity-75 select-text" onPointerDown={(e) => e.stopPropagation()}>
      <div role="tablist" className="flex bg-[#33363a]">{Object.entries(TABS).map(([key, name]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`flex-1 h-9 font-bold text-sm border-b-[3px] ${tab === key ? "border-white" : "border-transparent text-gray-300"}`}>{name}</button>)}</div>
      <div ref={list} className="h-[clamp(90px,24vh,180px)] overflow-y-auto px-2 py-1.5 text-[15px] leading-snug font-semibold [text-shadow:0_1px_2px_#000a]" aria-live="polite">
        <div>{HELLO[tab]}</div>
        {shown.map((m) => <div key={m.id} className="break-words"><span style={{ color: NAMES[m.user % NAMES.length] }}>{m.name}:</span> {m.body}</div>)}
      </div>
      {error && <div role="alert" className="px-2 text-sm font-bold text-red-200">{error}</div>}
      {emoji && <div className="px-2 flex flex-wrap gap-1">{EMOJI.map((e) => <button key={e} type="button" className="text-xl w-8 h-8" onClick={() => { setText((t) => (t + e).slice(0, 200)); inputRef.current?.focus(); }}>{e}</button>)}</div>}
      {canChat ? (
        <form onSubmit={send} className="flex items-center gap-1.5 p-2">
          <button type="button" aria-label="Emoji" aria-expanded={emoji} onClick={() => setEmoji(!emoji)} className="w-9 h-9 text-xl text-gray-200"><FontAwesomeIcon icon={faFaceSmile} /></button>
          <div className="flex-1 flex items-center rounded-full bg-[#2b2e33] h-[38px] px-4 min-w-0"><input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="To chat click here or press / key" aria-label="Chat message" autoComplete="off" className="bg-transparent outline-none flex-1 min-w-0 text-sm placeholder:text-gray-400" /><button type="button" aria-label="Voice chat" onClick={onVoice} className="ml-2 text-gray-300"><FontAwesomeIcon icon={faMicrophone} /></button></div>
        </form>
      ) : <div className="p-3 text-sm font-medium">{signedIn ? "Chat is off for this account." : <><Link href="/login" className="underline">Log in</Link> to chat.</>}</div>}
    </section>
  );
}
