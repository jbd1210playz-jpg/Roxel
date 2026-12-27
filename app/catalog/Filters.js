"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { ITEM_TYPES } from "../lib/catalog";
import { clearSearches } from "../lib/roxel-actions";
import Dropdown from "../_roxel/Dropdown";
import { button } from "../_roxel/ui";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faXmark } from "@fortawesome/free-solid-svg-icons";

const PRICES = { "": "Any Price", free: "Free", "1-50": "1 to 50", "51-150": "51 to 150", "151-": "Over 150" };
const SORTS = { "": "Sort by Relevance", newest: "Recently Added", favorites: "Most Favorited", "price-low": "Price: Low to High", "price-high": "Price: High to Low" };
export default function Filters({ recent }) {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const get = (key) => params.get(key) ?? "";
  const [creator, setCreator] = useState(get("creator"));

  const go = (changes) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    start(() => router.push(`${path}?${next}`));
  };
  const types = { "": "All", ...Object.fromEntries(Object.entries(ITEM_TYPES).map(([key, t]) => [key, t.label])) };
  const kinds = ITEM_TYPES[get("type")] ? ITEM_TYPES[get("type")].styles : Object.values(ITEM_TYPES).flatMap((t) => t.styles);
  const styles = { "": "All", ...Object.fromEntries(kinds.map((k) => [k, k[0].toUpperCase() + k.slice(1)])) };
  const limited = get("limited") === "1";
  const pill = (key, label, options) => <Dropdown pill label={label} value={get(key)} options={options} onChange={(value) => go({ [key]: value })} />;

  return (
    <div className={pending ? "opacity-70" : ""}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-black text-2xl flex-1">Marketplace</h1>
        <form role="search" className="order-last md:order-none w-full md:w-[230px] h-9 rounded-lg border flex items-center px-3 gap-2" style={{ borderColor: "var(--pf-line)", backgroundColor: "var(--pf-panel)" }} onSubmit={(e) => { e.preventDefault(); go({ keyword: e.currentTarget.keyword.value.trim() }); }}>
          <FontAwesomeIcon icon={faMagnifyingGlass} className="text-gray-300 text-sm" />
          <input key={get("keyword")} name="keyword" defaultValue={get("keyword")} maxLength={60} placeholder="Search" aria-label="Search Marketplace" className="bg-transparent outline-none flex-1 min-w-0 text-sm" />
        </form>
        <Dropdown label="Category" value={get("type")} options={types} onChange={(type) => go({ type, style: "" })} width="w-[104px] md:w-[142px]" />
        <Link href="/upgrades/robux" className="bg-[#335fff] rounded-lg px-2.5 h-9 inline-flex items-center font-bold text-sm hover:no-underline hover:brightness-110">Buy Rox</Link>
      </div>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 mt-4">
        {pill("style", "Style", styles)}
        {get("creator") ? <Dropdown pill label="Creator" value={get("creator")} text={`By ${get("creator")}`} options={{ "": "All Creators" }} onChange={() => { setCreator(""); go({ creator: "" }); }} /> : (
          <form onSubmit={(e) => { e.preventDefault(); go({ creator: creator.trim() }); }}>
            <input value={creator} onChange={(e) => setCreator(e.target.value)} maxLength={40} placeholder="All Creators" aria-label="Creator name" className="bg-transparent text-xs font-bold w-24 h-6 outline-none border-b border-transparent focus:border-white placeholder:text-gray-200" />
          </form>
        )}
        {pill("price", "Price", PRICES)}
        {pill("sort", "Sort", SORTS)}
        <button type="button" aria-pressed={limited} onClick={() => go({ limited: limited ? "" : "1" })} className={`h-6 rounded-full text-xs font-bold ${limited ? "bg-white text-gray-900 px-3" : "text-gray-200"}`}>Limited{limited && <FontAwesomeIcon icon={faXmark} className="ml-2" />}</button>
        {pill("offsale", "Unavailable items", { "": "Unavailable Items", 1: "Showing Unavailable" })}
        {[...params.keys()].length > 0 && <Link href={path} onClick={() => setCreator("")} className="text-xs text-gray-300">Clear all</Link>}
      </div>
      {recent.length > 0 && (
        <div className="flex items-center flex-wrap gap-2 mt-4 text-sm">
          <span className="text-gray-400 font-medium">Recent searches</span>
          {recent.map((word) => <button key={word} type="button" className={button.chip} onClick={() => go({ keyword: word })}>{word}</button>)}
          <button type="button" className="text-gray-400 hover:underline" onClick={() => start(async () => { await clearSearches(); })}>Clear</button>
        </div>
      )}
    </div>
  );
}
