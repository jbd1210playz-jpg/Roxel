"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faXmark } from "@fortawesome/free-solid-svg-icons";

// A menu that can be styled, unlike a plain select. options: { value: name }.
// pill: a filter that turns white when set, with a cross that clears it.
export default function Dropdown({ label, value, options, onChange, pill = false, text, width = "w-[250px]", showLabel = false }) {
  const box = useRef(null), list = useRef(null), id = useId();
  const [open, setOpen] = useState(false);
  const keys = Object.keys(options), set = pill && value !== "";
  useEffect(() => {
    if (!open) return undefined;
    (list.current.querySelector("[aria-selected=true]") ?? list.current.firstChild)?.focus();
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const close = () => { setOpen(false); box.current.querySelector("[aria-haspopup]")?.focus(); };
  const pick = (key) => { close(); if (key !== value) onChange(key); };
  const keydown = (e) => {
    if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.preventDefault(); close(); return; }
    const to = { ArrowDown: e.target.nextSibling ?? list.current.firstChild, ArrowUp: e.target.previousSibling ?? list.current.lastChild, Home: list.current.firstChild, End: list.current.lastChild }[e.key];
    if (to) { e.preventDefault(); to.focus(); }
  };
  const shown = text ?? options[value] ?? value;
  return (
    <div ref={box} className={`relative ${pill ? "" : `${width} max-w-full`}`}>
      {showLabel && <span id={`${id}l`} className="block text-xs font-bold mb-1">{label}</span>}
      <div className={pill ? `flex items-center rounded-full h-6 text-xs font-bold whitespace-nowrap ${set ? "bg-white text-gray-900 px-3" : "text-gray-200"}` : ""}>
        <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${shown}`} onClick={() => setOpen(!open)}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}
          className={pill ? "flex items-center gap-2" : "w-full h-[38px] px-3 rounded-lg border flex items-center text-left text-gray-300 font-medium"} style={pill ? undefined : { borderColor: "var(--pf-line)" }}>
          <span className="flex-1 truncate">{shown}</span>{!set && <FontAwesomeIcon icon={faChevronDown} className="text-[11px]" />}
        </button>
        {set && <button type="button" aria-label={`Clear ${label}`} onClick={() => onChange("")} className="ml-2"><FontAwesomeIcon icon={faXmark} /></button>}
      </div>
      {open && (
        <div ref={list} role="listbox" aria-label={label} onKeyDown={keydown} className={`absolute left-0 top-full mt-1 z-30 rounded-md border max-h-[266px] overflow-y-auto shadow-xl ${pill ? "min-w-[180px]" : "w-full min-w-[250px]"}`} style={{ backgroundColor: "var(--pf-panel)", borderColor: "var(--pf-line)" }}>
          {keys.map((key) => <button key={key} type="button" role="option" aria-selected={key === value} onClick={() => pick(key)} className={`block w-full text-left px-3 font-medium text-white hover:bg-white hover:bg-opacity-10 focus:bg-white focus:bg-opacity-10 outline-none ${pill ? "py-2 text-sm" : "py-[9.5px]"}`}>{options[key]}</button>)}
        </div>
      )}
    </div>
  );
}
