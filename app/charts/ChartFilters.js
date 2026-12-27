"use client";

import { usePathname, useRouter } from "next/navigation";
import { DEVICES, GENRES } from "../lib/catalog";

export default function ChartFilters({ device, genre }) {
  const router = useRouter();
  const path = usePathname();
  const go = (next) => router.push(`${path}?${new URLSearchParams(Object.entries({ device, genre, ...next }).filter(([, v]) => v))}`);
  const pill = "bg-[#f7f7f8] text-[#191a1f] rounded-full font-semibold text-sm px-4 h-9 [&>option]:bg-white [&>option]:text-[#191a1f]";
  return (
    <div className="flex gap-2 mt-2 mb-6">
      <select aria-label="Device" className={pill} value={device} onChange={(e) => go({ device: e.target.value })}>
        <option value="">All Devices</option>
        {Object.entries(DEVICES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
      <select aria-label="Genre" className={pill} value={genre} onChange={(e) => go({ genre: e.target.value })}>
        <option value="">All Genres</option>
        {GENRES.map((name) => <option key={name}>{name}</option>)}
      </select>
    </div>
  );
}
