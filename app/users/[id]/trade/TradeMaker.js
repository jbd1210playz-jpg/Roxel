"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowDownWideShort, faBarsStaggered, faCircleInfo, faMagnifyingGlass, faXmark } from "@fortawesome/free-solid-svg-icons";
import { ItemArt } from "@/app/_roxel/Avatar";
import { RoxIcon } from "@/app/_roxel/Rox";
import { Spark } from "@/app/_roxel/cards";
import { ErrorText, useAction } from "@/app/_roxel/ui";
import { sendTrade } from "@/app/lib/roxel-actions";
import { ITEM_TYPES, commas } from "@/app/lib/catalog";

const TABS = { All: null, Hats: ["hat"], Accessories: ["hair", "face", "glasses", "back"], Clothing: ["shirt", "pants"] };
const SORTS = {
  high: ["Value: High to Low", (a, b) => b.price - a.price], low: ["Value: Low to High", (a, b) => a.price - b.price],
  serial: ["Serial: Low to High", (a, b) => a.serial - b.serial], name: ["Name: A to Z", (a, b) => a.name.localeCompare(b.name)],
};
const PER_PAGE = 10, MAX = 4;
const box = "bg-transparent border border-[#3a3c42] rounded-lg h-8 text-sm";

function Inventory({ title, placeholder, items, picked, taken, onPick }) {
  const [text, setText] = useState(""), [type, setType] = useState(""), [sort, setSort] = useState("high"), [tab, setTab] = useState("All");
  const [more, setMore] = useState(false), [low, setLow] = useState(""), [high, setHigh] = useState(""), [page, setPage] = useState(1);
  const change = (set) => (e) => { set(e.target.value); setPage(1); };
  const found = items.filter((i) => i.name.toLowerCase().includes(text.trim().toLowerCase()) && (!type || i.type === type) && (!low || i.price >= Number(low)) && (!high || i.price <= Number(high)));
  const inTab = (key) => found.filter((i) => !TABS[key] || TABS[key].includes(i.type));
  const shown = inTab(tab).sort(SORTS[sort][1]), pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const turn = "w-7 h-7 rounded-md bg-[#1d1e21] disabled:text-gray-600";
  return (
    <section>
      <h2 className="font-bold mb-2">{title}</h2>
      <div className="flex flex-wrap gap-2">
        <label className={`${box} flex-1 min-w-[180px] flex items-center gap-2 px-3 text-gray-400`}><FontAwesomeIcon icon={faMagnifyingGlass} /><input value={text} onChange={change(setText)} placeholder={placeholder} aria-label={placeholder} className="bg-transparent outline-none flex-1 min-w-0 text-white placeholder:text-gray-500" /></label>
        <select aria-label="Item type" value={type} onChange={change(setType)} className={`${box} px-2 w-[114px] [&>option]:bg-[#1d1e21]`}><option value="">All Items</option>{Object.entries(ITEM_TYPES).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}</select>
        <label className={`${box} flex items-center gap-2 pl-3`}><FontAwesomeIcon icon={faArrowDownWideShort} className="text-gray-400" /><select aria-label="Sort" value={sort} onChange={change(setSort)} className="bg-transparent outline-none h-full pr-1 [&>option]:bg-[#1d1e21]">{Object.entries(SORTS).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}</select></label>
        <button type="button" aria-label="More filters" aria-expanded={more} onClick={() => setMore(!more)} className={`${box} w-8 ${more ? "bg-white bg-opacity-10" : ""}`}><FontAwesomeIcon icon={faBarsStaggered} /></button>
      </div>
      {more && <div className="flex gap-2 mt-2">{[["Lowest value", low, setLow], ["Highest value", high, setHigh]].map(([name, value, set]) => <input key={name} type="number" min={0} value={value} onChange={change(set)} placeholder={name} aria-label={name} className={`${box} px-3 w-36 placeholder:text-gray-500`} />)}</div>}
      <div className="flex gap-6 mt-3 border-b border-[#2a2c30] text-sm font-bold overflow-x-auto" role="tablist">
        {Object.keys(TABS).map((key) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => { setTab(key); setPage(1); }} className={`pb-2 whitespace-nowrap border-b-2 -mb-px ${tab === key ? "border-white" : "border-transparent text-gray-400"}`}>{key} ({inTab(key).length})</button>)}
      </div>
      {shown.length === 0 ? <div className="text-sm text-gray-400 mt-4">No Limited items found.</div> : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-3 mt-4">
          {shown.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((i) => {
            const on = picked.includes(i.id), blocked = taken.has(i.id);
            return (
              <button key={i.id} type="button" aria-pressed={on} disabled={blocked || (!on && picked.length >= MAX)} title={blocked ? "Both of you own this item" : i.name} onClick={() => onPick(i.id)} className="text-left max-w-[150px] disabled:opacity-40">
                <span className={`block aspect-square rounded-lg bg-[#393b43] p-2 relative border-2 ${on ? "border-white" : "border-transparent"}`}><ItemArt item={i} className="w-full h-full" /><span className="absolute bottom-1 left-1 rounded-full bg-black bg-opacity-60 px-2 text-xs font-bold flex items-center gap-1"><Spark />#{i.serial}</span></span>
                <span className="block text-sm font-bold mt-2 truncate">{i.name}</span>
                <span className="flex items-center gap-1 text-sm text-gray-300 mt-1"><RoxIcon className="w-3.5 h-3.5" />{commas(i.price)}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="flex justify-center items-center gap-3 mt-5 text-sm font-bold">
        <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)} className={turn}>‹</button>Page {page}<button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)} className={turn}>›</button>
      </div>
    </section>
  );
}

function Offer({ title, items, rox, onRox, onDrop }) {
  const total = items.reduce((sum, i) => sum + i.price, 0) + (Number(rox) || 0), left = MAX - items.length;
  return (
    <section>
      <div className="flex items-center mb-2"><h2 className="font-bold flex-1">{title}</h2><span className="text-xs text-gray-400">{items.length}/{MAX}</span></div>
      <div className="flex flex-col gap-2">
        {items.map((i) => (
          <div key={i.id} className="border border-[#2f3136] rounded-lg p-2 flex items-center gap-3">
            <ItemArt item={i} className="w-10 h-10 shrink-0" />
            <div className="flex-1 min-w-0 text-sm"><div className="font-bold truncate">{i.name} <span className="text-gray-400">#{i.serial}</span></div><div className="flex items-center gap-1 text-gray-300"><RoxIcon className="w-3.5 h-3.5" />{commas(i.price)}</div></div>
            <button type="button" aria-label={`Remove ${i.name}`} onClick={() => onDrop(i.id)} className="w-8 h-8 text-gray-300"><FontAwesomeIcon icon={faXmark} /></button>
          </div>
        ))}
        {left > 0 && (
          <div className="border border-dashed border-[#3a3c42] rounded-lg h-[53px] px-3 flex items-center gap-3 text-sm">
            <span aria-hidden="true" className="w-7 h-7 rounded-full bg-[#22242a] flex items-center justify-center text-gray-400">+</span>
            <div className="leading-tight"><div className="font-medium">Add Item</div><div className="text-gray-400">Add up to {left} more {left === 1 ? "item" : "items"}</div></div>
          </div>
        )}
        <label className="border border-[#2f3136] rounded-lg h-10 pl-3 pr-2 flex items-center gap-2 text-sm"><RoxIcon className="w-3.5 h-3.5" /><span className="flex-1 text-gray-300">Plus Rox amount</span><input type="number" min={0} step={1} value={rox} onChange={(e) => onRox(e.target.value)} placeholder="Enter amount" aria-label={`${title}: Rox amount`} className={`${box} !h-7 w-28 text-center placeholder:text-gray-500`} /></label>
      </div>
      <div className="flex font-bold text-sm mt-3"><span className="flex-1">Total Value:</span><span className="flex items-center gap-1"><RoxIcon />{commas(total)}</span></div>
    </section>
  );
}

export default function TradeMaker({ them, mine, theirs, balance }) {
  const router = useRouter();
  const { run, pending, error, setError } = useAction();
  const [give, setGive] = useState([]), [want, setWant] = useState([]), [giveRox, setGiveRox] = useState(""), [wantRox, setWantRox] = useState("");
  const [info, setInfo] = useState(false);
  const flip = (list, set) => (id) => { setError(null); set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]); };
  const has = (list) => new Set(list.map((i) => i.id));
  const send = () => {
    if (Number(giveRox) > balance) return setError(`You only have ${commas(balance)} Rox.`);
    return run(() => sendTrade({ userId: them.id, give, want, giveRox: Number(giveRox) || 0, wantRox: Number(wantRox) || 0 }), () => router.push("/trades?box=outbound"));
  };
  const chosen = (list, ids) => ids.map((id) => list.find((i) => i.id === id)).filter(Boolean);
  return (
    <>
      <div className="flex flex-wrap items-end gap-3 mt-1 mb-4">
        <h1 className="text-[26px] leading-tight font-extrabold flex-1">Trade with {them.name} <span className="text-gray-400">@{them.username}</span></h1>
        <button type="button" aria-expanded={info} onClick={() => setInfo(!info)} className="text-sm font-bold flex items-center gap-2">Holding Period <FontAwesomeIcon icon={faCircleInfo} /></button>
      </div>
      {info && <p className="text-sm text-gray-300 -mt-2 mb-4 md:text-right">Roxel has no holding period. You can trade a limited as soon as you own it.</p>}
      <div className="flex flex-col md:flex-row gap-6">
        <div className="flex-1 min-w-0 flex flex-col gap-6">
          <Inventory title="Your Inventory" placeholder="Search your inventory" items={mine} picked={give} taken={has(theirs)} onPick={flip(give, setGive)} />
          <div className="border-t border-[#2a2c30]" />
          <Inventory title={`${them.name}'s Inventory`} placeholder={`Search ${them.name}'s inventory`} items={theirs} picked={want} taken={has(mine)} onPick={flip(want, setWant)} />
        </div>
        <aside className="md:w-[350px] shrink-0 md:border-l border-[#2a2c30] md:pl-6 flex flex-col gap-5 h-fit">
          <Offer title="Your Offer" items={chosen(mine, give)} rox={giveRox} onRox={setGiveRox} onDrop={flip(give, setGive)} />
          <div className="border-t border-[#2a2c30]" />
          <Offer title="Your Request" items={chosen(theirs, want)} rox={wantRox} onRox={setWantRox} onDrop={flip(want, setWant)} />
          <div>
            <button type="button" disabled={pending || !give.length || !want.length} onClick={send} className="w-full h-9 rounded-lg bg-white text-gray-900 font-bold text-sm disabled:opacity-60">{pending ? "Sending…" : "Make Offer"}</button>
            {(!give.length || !want.length) && <div className="text-xs text-gray-400 mt-2">Pick at least one item from each side.</div>}
            <ErrorText>{error}</ErrorText>
          </div>
        </aside>
      </div>
    </>
  );
}
