"use client";

import { useRef } from "react";

export default function Carousel({ children }) {
  const row = useRef(null);
  const scroll = (way) => row.current.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow = "absolute top-[55px] z-10 w-10 h-10 rounded-full bg-[#202227] border border-[#363a46] shadow-lg text-2xl leading-none pb-1 opacity-90 hover:opacity-100 hidden md:block";
  return (
    <div className="relative">
      <button type="button" aria-label="Scroll left" className={`${arrow} -left-5`} onClick={() => scroll(-1)}>‹</button>
      <div ref={row} className="flex gap-4 overflow-x-auto min-w-0" style={{ scrollbarWidth: "none" }}>{children}</div>
      <button type="button" aria-label="Scroll right" className={`${arrow} -right-5`} onClick={() => scroll(1)}>›</button>
    </div>
  );
}
