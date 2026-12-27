"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ItemArt } from "@/app/_roxel/Avatar";
import Price from "@/app/_roxel/Rox";
import { itemHref } from "@/app/_roxel/cards";

export default function WornRow({ items }) {
  const row = useRef(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  useEffect(() => {
    const el = row.current;
    const read = () => setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    read();
    el.addEventListener("scroll", read, { passive: true });
    const watch = new ResizeObserver(read); watch.observe(el);
    return () => { el.removeEventListener("scroll", read); watch.disconnect(); };
  }, [items.length]);
  const arrow = (way) => edge[way < 0 ? "left" : "right"] && (
    <button type="button" aria-label={way < 0 ? "Scroll left" : "Scroll right"} onClick={() => row.current.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: "smooth" })}
      className={`absolute top-[56px] ${way < 0 ? "-left-3" : "-right-3 md:-right-5"} w-10 h-10 rounded-full border text-2xl leading-none pb-1 z-10`} style={{ backgroundColor: "var(--pf-panel)", borderColor: "var(--pf-line)" }}>{way < 0 ? "‹" : "›"}</button>
  );
  if (!items.length) return <div className="text-gray-300">Not wearing any items.</div>;
  return (
    <div className="relative">
      {arrow(-1)}
      <div ref={row} className="flex gap-3 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        {items.map((item) => (
          <Link key={item.id} href={itemHref(item)} className="w-[151px] shrink-0 hover:no-underline">
            <div className="w-[151px] h-[151px] rounded-lg p-3" style={{ backgroundColor: "var(--pf-panel)" }}><ItemArt item={item} className="w-full h-full" /></div>
            <div className="font-bold text-sm mt-3 line-clamp-2">{item.name}</div>
            {item.on_sale && item.price > 0 && <div className="text-sm text-gray-300 mt-1"><Price price={item.price} /></div>}
          </Link>
        ))}
      </div>
      {arrow(1)}
    </div>
  );
}
