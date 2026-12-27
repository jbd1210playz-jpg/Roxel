"use client";

import { ACCENTS, BACKGROUNDS, backgroundStyle } from "../lib/themes";

const ring = (on) => `rounded-lg border-2 ${on ? "border-white" : "border-transparent hover:border-gray-500"}`;

export function BackgroundPicker({ label, value, onChange }) {
  const custom = value.startsWith("custom:") ? value.split(":").slice(1) : ["#3b2f63", "#1b4d6b"];
  const set = (i, color) => onChange(`custom:${i ? custom[0] : color}:${i ? color : custom[1]}`);
  return (
    <fieldset className="mb-5">
      <legend className="text-sm font-bold text-neutral-400 mb-2">{label}</legend>
      <div className="grid grid-cols-4 md:grid-cols-7 gap-2">
        {Object.entries({ "": { name: "Default" }, ...BACKGROUNDS }).map(([key, bg]) => (
          <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={ring(value === key)}>
            <span className="block h-12 rounded-md bg-[#121215]" style={backgroundStyle(key)} />
            <span className="block text-xs py-1">{bg.name}</span>
          </button>
        ))}
        <button type="button" aria-pressed={value.startsWith("custom:")} onClick={() => onChange(`custom:${custom[0]}:${custom[1]}`)} className={ring(value.startsWith("custom:"))}>
          <span className="block h-12 rounded-md" style={backgroundStyle(`custom:${custom[0]}:${custom[1]}`)} />
          <span className="block text-xs py-1">Your own</span>
        </button>
      </div>
      {value.startsWith("custom:") && (
        <div className="flex gap-4 mt-2 text-sm">
          {["Top color", "Bottom color"].map((name, i) => <label key={name} className="flex items-center gap-2">{name}<input type="color" value={custom[i]} onChange={(e) => set(i, e.target.value)} className="w-12 h-8 bg-transparent" /></label>)}
        </div>
      )}
    </fieldset>
  );
}

export function AccentPicker({ label = "Button color", start = "#059669", value, onChange }) {
  return (
    <fieldset className="mb-5">
      <legend className="text-sm font-bold text-neutral-400 mb-2">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={!value} onClick={() => onChange("")} className={`${ring(!value)} px-3 py-1 text-sm`}>Default</button>
        {Object.entries(ACCENTS).map(([key, color]) => (
          <button key={key} type="button" aria-label={key} aria-pressed={value === key} onClick={() => onChange(key)} className={`w-9 h-9 rounded-full border-2 ${value === key ? "border-white" : "border-transparent"}`} style={{ backgroundColor: color }} />
        ))}
        <label className="flex items-center gap-2 text-sm ml-2">Your own<input type="color" value={value.startsWith("#") ? value : start} onChange={(e) => onChange(e.target.value)} className="w-12 h-8 bg-transparent" /></label>
      </div>
    </fieldset>
  );
}
