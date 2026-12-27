"use client";

import { useRef } from "react";

export default function Carousel({ children }) {
  const row = useRef(null);
  const scroll = (way) => row.current.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow = "w-8 shrink-0 bg-white bg-opacity-5 hover:bg-opacity-10 text-xl rounded";
  return (
    <div className="flex gap-2">
      <button type="button" aria-label="Scroll left" className={arrow} onClick={() => scroll(-1)}>‹</button>
      <div ref={row} className="flex gap-4 overflow-x-auto flex-1 min-w-0" style={{ scrollbarWidth: "none" }}>{children}</div>
      <button type="button" aria-label="Scroll right" className={arrow} onClick={() => scroll(1)}>›</button>
    </div>
  );
}
