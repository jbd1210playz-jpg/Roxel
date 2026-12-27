"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackgroundPicker } from "@/app/_roxel/BackgroundPicker";
import Emblem from "@/app/_roxel/Emblem";
import { ErrorText, Label, button, input, useAction } from "@/app/_roxel/ui";
import { EMBLEM_SHAPES, EMBLEM_SYMBOLS, GROUP_LOOK, backgroundStyle } from "@/app/lib/themes";
import { saveGroup } from "@/app/lib/roxel-actions";

export default function GroupEditor({ id, group }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [look, setLook] = useState({ ...GROUP_LOOK, ...group.look });
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description);
  const [isOpen, setOpen] = useState(group.is_open);
  const [ranks, setRanks] = useState({ owner: "Owner", officer: "Officer", member: "Member", ...group.ranks });
  const pick = (key, value) => setLook({ ...look, [key]: value });
  const choice = (on) => `rounded-lg p-1 border-2 ${on ? "border-white" : "border-transparent hover:border-gray-500"}`;

  return (
    <div className="px-6 pt-5 max-w-4xl mx-auto">
      <Link href={`/groups/${id}`} className="text-gray-400 text-sm">‹ Back to group</Link>
      <h1 className="font-black text-3xl mb-4">Customize Group</h1>
      <div className="section rounded-lg overflow-hidden mb-6">
        <div className="h-32" style={backgroundStyle(look.banner)} />
        <div className="p-4 flex items-center gap-4"><Emblem name={name || "?"} look={look} className="w-24 h-24 -mt-14" /><span className="font-black text-2xl truncate">{name}</span></div>
      </div>
      <form className="section rounded-lg p-5" onSubmit={(e) => { e.preventDefault(); run(() => saveGroup({ groupId: id, name, description, isOpen, look, ranks }), () => router.push(`/groups/${id}`)); }}>
        <Label text="Name"><input className={input} value={name} maxLength={50} onChange={(e) => setName(e.target.value)} /></Label>
        <Label text="Description"><textarea className={input} rows={3} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} /></Label>
        <fieldset className="mb-5"><legend className="text-sm font-bold text-neutral-400 mb-2">Emblem shape</legend>
          <div className="flex flex-wrap gap-2">{EMBLEM_SHAPES.map((s) => <button key={s} type="button" aria-label={s} aria-pressed={look.shape === s} className={choice(look.shape === s)} onClick={() => pick("shape", s)}><Emblem name={name || "?"} look={{ ...look, shape: s }} className="w-14 h-14" /></button>)}</div>
        </fieldset>
        <fieldset className="mb-5"><legend className="text-sm font-bold text-neutral-400 mb-2">Symbol</legend>
          <div className="flex flex-wrap gap-2">{EMBLEM_SYMBOLS.map((s) => <button key={s} type="button" aria-label={s} aria-pressed={look.symbol === s} className={choice(look.symbol === s)} onClick={() => pick("symbol", s)}><Emblem name={name || "?"} look={{ ...look, symbol: s }} className="w-11 h-11" /></button>)}</div>
        </fieldset>
        <div className="flex gap-6 mb-5">
          {[["color", "Emblem color"], ["color2", "Symbol color"]].map(([key, text]) => <label key={key} className="flex items-center gap-2 text-sm">{text}<input type="color" className="w-12 h-8 bg-transparent" value={look[key]} onChange={(e) => pick(key, e.target.value)} /></label>)}
        </div>
        <BackgroundPicker label="Banner" value={look.banner} onChange={(v) => pick("banner", v)} />
        <div className="grid md:grid-cols-3 gap-3">
          {[["owner", "Name for the owner"], ["officer", "Name for officers"], ["member", "Name for members"]].map(([key, text]) => <Label key={key} text={text}><input className={input} maxLength={20} value={ranks[key]} onChange={(e) => setRanks({ ...ranks, [key]: e.target.value })} /></Label>)}
        </div>
        <label className="block"><input type="checkbox" className="mr-2" checked={isOpen} onChange={(e) => setOpen(e.target.checked)} />Anyone can join without asking</label>
        <ErrorText>{error}</ErrorText>
        <button disabled={pending} className={`${button.primary} mt-4`}>{pending ? "Saving…" : "Save"}</button>
      </form>
    </div>
  );
}
