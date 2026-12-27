"use client";

// Still pictures of the 3D figure and its items, drawn in the visitor's browser.
import { drawable } from "../lib/catalog";
import { useEffect, useRef, useState } from "react";

const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function Picture({ spec, label, className }) {
  const ref = useRef(null);
  const [src, setSrc] = useState(null);
  const key = JSON.stringify(spec);
  useEffect(() => {
    let cancel = () => {}, gone = false;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      import("./three/stage").then(({ picture }) => { if (!gone) cancel = picture(JSON.parse(key), (url) => { if (!gone) setSrc(url); }); });
    }, { rootMargin: "300px" });
    seen.observe(ref.current);
    return () => { gone = true; seen.disconnect(); cancel(); };
  }, [key]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src ?? BLANK} alt={label} draggable={false} className={`object-contain transition-opacity duration-300 ${src ? "opacity-100" : "opacity-0"} ${className}`} />;
}


export default function Avatar({ skin = "#e8b48c", items = [], view = "full", className = "", label = "Avatar" }) {
  return <Picture spec={{ skin, items: items.map(drawable), view }} label={label} className={className} />;
}

export function ItemArt({ item, className = "" }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (item.icon_id) return <img src={`/api/assets/${item.icon_id}`} alt={item.name} loading="lazy" className={`object-contain ${className}`} />;
  return <Picture spec={{ item: drawable(item) }} label={item.name} className={className} />;
}
