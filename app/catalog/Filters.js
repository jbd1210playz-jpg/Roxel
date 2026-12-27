"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { ITEM_TYPES } from "../lib/catalog";
import { clearSearches } from "../lib/roxel-actions";
import { button, input } from "../_roxel/ui";

const PRICES = { "": "Any Price", free: "Free", "1-50": "1 to 50", "51-150": "51 to 150", "151-": "Over 150" };
const SORTS = { "": "Sort by Relevance", newest: "Recently Added", favorites: "Most Favorited", "price-low": "Price: Low to High", "price-high": "Price: High to Low" };
const CHIPS = ["cap", "beanie", "wizard", "crown", "headphones", "hoodie", "stripes", "jeans", "wings", "cape", "curls", "shades"];
const select = "bg-transparent font-medium text-gray-300 border border-gray-600 rounded-lg px-3 py-2";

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
  const pick = (key, options, label) => (
    <select aria-label={label} value={get(key)} onChange={(e) => go({ [key]: e.target.value })} className={select}>
      {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
  const types = { "": "All", ...Object.fromEntries(Object.entries(ITEM_TYPES).map(([key, t]) => [key, t.label])) };

  return (
    <div className={pending ? "opacity-70" : ""}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-black text-3xl mr-4">Marketplace</h1>
        <form role="search" className="flex-1 min-w-[220px]" onSubmit={(e) => { e.preventDefault(); go({ keyword: e.currentTarget.keyword.value.trim() }); }}>
          <input key={get("keyword")} name="keyword" defaultValue={get("keyword")} maxLength={60} placeholder="Search" aria-label="Search Marketplace" className={`${input} rounded-lg border border-gray-700`} />
        </form>
        {pick("type", types, "Category")}
        <Link href="/upgrades/robux" className={`${button.primary} hover:no-underline`}>Buy Rox</Link>
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <form onSubmit={(e) => { e.preventDefault(); go({ creator: creator.trim() }); }}>
          <input value={creator} onChange={(e) => setCreator(e.target.value)} maxLength={40} placeholder="All Creators" aria-label="Creator name" className={`${select} w-40 placeholder:text-gray-300`} />
        </form>
        {pick("price", PRICES, "Price")}
        {pick("sort", SORTS, "Sort")}
        {pick("offsale", { "": "Hide Unavailable Items", 1: "Show Unavailable Items" }, "Unavailable items")}
        {[...params.keys()].length > 0 && <Link href={path} onClick={() => setCreator("")} className="text-sm text-gray-300">Clear all</Link>}
      </div>
      {recent.length > 0 && (
        <div className="flex items-center flex-wrap gap-2 mt-4 text-sm">
          <span className="text-gray-400 font-medium">Recent searches</span>
          {recent.map((word) => <button key={word} type="button" className={button.chip} onClick={() => go({ keyword: word })}>{word}</button>)}
          <button type="button" className="text-gray-400 hover:underline" onClick={() => start(async () => { await clearSearches(); })}>Clear</button>
        </div>
      )}
      <div className="flex gap-2 mt-4 overflow-x-auto pb-1">
        {CHIPS.map((word) => (
          <button key={word} type="button" onClick={() => go({ keyword: get("keyword") === word ? "" : word })}
            className={get("keyword") === word ? button.chipOn : button.chip}>{word}</button>
        ))}
      </div>
    </div>
  );
}
