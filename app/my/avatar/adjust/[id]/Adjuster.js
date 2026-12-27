"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowsRotate, faArrowsUpDownLeftRight, faUpRightAndDownLeftFromCenter } from "@fortawesome/free-solid-svg-icons";
import Avatar3D from "@/app/_roxel/Avatar3D";
import { ErrorText, useAction } from "@/app/_roxel/ui";
import { saveAdjust } from "@/app/lib/roxel-actions";
import { backgroundStyle } from "@/app/lib/themes";

const START = { p: [0, 0, 0], r: [0, 0, 0], s: [0, 0, 0] };
const TOOLS = [["p", "Move", faArrowsUpDownLeftRight], ["r", "Rotate", faArrowsRotate], ["s", "Size", faUpRightAndDownLeftFromCenter]];
const AXES = [["X", "#ef4444"], ["Y", "#16a34a"], ["Z", "#4f7bff"]];

export default function Adjuster({ item, worn, skin, stage }) {
  const router = useRouter();
  const [tool, setTool] = useState("p");
  const [adjust, setAdjust] = useState(item.adjust ?? START);
  const { run, pending, error } = useAction();
  const slide = (axis, value) => setAdjust({ ...adjust, [tool]: adjust[tool].map((v, i) => (i === axis ? value : v)) });
  const plain = JSON.stringify(adjust) === JSON.stringify(START);
  const name = TOOLS.find(([key]) => key === tool)[1];

  return (
    <div className="fixed inset-0 top-[42px] md:left-[175px] z-40 overflow-hidden" style={backgroundStyle(stage || "studio")}>
      <Avatar3D skin={skin} items={worn.map((w) => (w.id === item.id ? { ...w, adjust } : w))} aside wave={false} className="!absolute inset-0" label="Your avatar" />
      <div className="absolute top-0 inset-x-0 flex items-center p-4 pointer-events-none">
        <Link href="/my/avatar" aria-label="Back" className="pointer-events-auto text-xl px-3"><FontAwesomeIcon icon={faArrowLeft} /></Link>
        <h1 className="absolute inset-x-0 text-center font-bold text-lg">Avatar</h1>
      </div>
      <div className="absolute left-4 right-4 md:right-auto bottom-4 md:bottom-auto md:top-[41%] md:w-[min(620px,48%)] bg-[#101113] rounded-xl p-3">
        <div className="grid grid-cols-3 bg-[#1f2126] rounded-lg p-1" role="tablist">
          {TOOLS.map(([key, label, icon]) => (
            <button key={key} type="button" role="tab" aria-selected={tool === key} aria-label={label} title={label} onClick={() => setTool(key)} className={`rounded-md py-1.5 ${tool === key ? "bg-[#33363d]" : "hover:bg-[#2a2d33]"}`}><FontAwesomeIcon icon={icon} /></button>
          ))}
        </div>
        {AXES.map(([axis, color], i) => (
          <label key={axis} className="flex items-center gap-3 my-4">
            <span className="w-5 h-5 rounded-full text-xs font-bold grid place-items-center text-white" style={{ backgroundColor: color }}>{axis}</span>
            <input type="range" min={-1} max={1} step={0.01} value={adjust[tool][i]} aria-label={`${name} ${axis}`} onChange={(e) => slide(i, Number(e.target.value))} onDoubleClick={() => slide(i, 0)}
              className="roxel-slider flex-1" style={{ "--fill": `${(adjust[tool][i] + 1) * 50}%` }} />
          </label>
        ))}
        <ErrorText>{error}</ErrorText>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={pending} className="bg-emerald-600 rounded-lg py-2 font-medium text-sm disabled:opacity-50" onClick={() => run(() => saveAdjust({ itemId: item.id, adjust: plain ? null : adjust }), () => router.push("/my/avatar"))}>{pending ? "Saving…" : "Apply"}</button>
          <button type="button" className="bg-[#26282d] hover:bg-[#33363d] rounded-lg py-2 font-medium text-sm" onClick={() => setAdjust(START)}>Reset</button>
        </div>
      </div>
    </div>
  );
}
