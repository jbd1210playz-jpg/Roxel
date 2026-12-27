"use client";

import Link from "next/link";
import { useState } from "react";
import { ItemArt } from "../_roxel/Avatar";
import ExperienceArt from "../_roxel/ExperienceArt";
import Price from "../_roxel/Rox";
import { experienceHref, itemHref } from "../_roxel/cards";
import { ErrorText, Label, Modal, button, input, useAction } from "../_roxel/ui";
import { DEVICES, GENRES, ITEM_TYPES, MADE_HERE, compact, commas, shortDate } from "../lib/catalog";
import UploadModel from "./UploadModel";
import { saveExperience, saveItem } from "../lib/roxel-actions";

const title = (s) => s[0].toUpperCase() + s.slice(1);

function ExperienceForm({ experience, communities, onClose }) {
  const { run, pending, error } = useAction();
  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(() => saveExperience({
      id: experience?.id, groupId: form.get("groupId") || null, name: form.get("name"), description: form.get("description"), genre: form.get("genre"),
      maxPlayers: form.get("maxPlayers"), isPublic: form.get("isPublic") === "on", devices: form.getAll("devices"),
    }), onClose);
  };
  return (
    <Modal title={experience ? "Edit Experience" : "Create Experience"} onClose={onClose}>
      <form onSubmit={submit}>
        <Label text="Name"><input name="name" className={input} defaultValue={experience?.name} maxLength={50} /></Label>
        <Label text="Description"><textarea name="description" rows={4} className={input} defaultValue={experience?.description} maxLength={1000} /></Label>
        <div className="grid grid-cols-2 gap-3">
          <Label text="Genre"><select name="genre" className={input} defaultValue={experience?.genre}>{GENRES.map((g) => <option key={g}>{g}</option>)}</select></Label>
          <Label text="Server Size"><input name="maxPlayers" type="number" min={1} max={100} className={input} defaultValue={experience?.max_players ?? 10} /></Label>
        </div>
        {communities.length > 0 && <Label text="Community"><select name="groupId" className={input} defaultValue={experience?.group_id ?? ""}><option value="">None, just me</option>{communities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Label>}
        <fieldset className="mb-3">
          <legend className="text-sm font-bold text-neutral-400 mb-1">Devices</legend>
          {Object.entries(DEVICES).map(([key, name]) => (
            <label key={key} className="mr-4"><input type="checkbox" name="devices" value={key} defaultChecked={!experience || experience.devices.includes(key)} className="mr-1" />{name}</label>
          ))}
        </fieldset>
        <label className="block"><input type="checkbox" name="isPublic" defaultChecked={experience?.is_public} className="mr-2" />Public: anyone can find it</label>
        <ErrorText>{error}</ErrorText>
        <button disabled={pending} className={`${button.primary} mt-4`}>{experience ? "Save" : "Create"}</button>
      </form>
    </Modal>
  );
}

function ItemForm({ item, onClose }) {
  const { run, pending, error } = useAction();
  const [art, setArt] = useState(item ?? { type: "shirt", style: "tee", color: "#2f6fde", color2: "#1d4693" });
  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(() => saveItem({
      id: item?.id, name: form.get("name"), description: form.get("description"), price: form.get("price") || 0,
      onSale: form.get("onSale") === "on", type: art.type, style: art.style, color: art.color, color2: art.color2,
    }), onClose);
  };
  return (
    <Modal title={item ? "Edit Item" : "Create Avatar Item"} onClose={onClose}>
      <form onSubmit={submit}>
        <ItemArt item={{ name: "Preview", ...art }} className="w-40 h-40 mx-auto bg-neutral-800 rounded-lg p-3 mb-4" />
        {!item && (
          <div className="grid grid-cols-2 gap-x-3">
            <Label text="Type"><select className={input} value={art.type} onChange={(e) => setArt({ ...art, type: e.target.value, style: ITEM_TYPES[e.target.value].styles[0] })}>{MADE_HERE.map((k) => <option key={k} value={k}>{ITEM_TYPES[k].one}</option>)}</select></Label>
            <Label text="Style"><select className={input} value={art.style} onChange={(e) => setArt({ ...art, style: e.target.value })}>{ITEM_TYPES[art.type].styles.map((s) => <option key={s} value={s}>{title(s)}</option>)}</select></Label>
            <Label text="Main Color"><input type="color" className="w-full h-10 bg-transparent" value={art.color} onChange={(e) => setArt({ ...art, color: e.target.value })} /></Label>
            <Label text="Second Color"><input type="color" className="w-full h-10 bg-transparent" value={art.color2} onChange={(e) => setArt({ ...art, color2: e.target.value })} /></Label>
          </div>
        )}
        <Label text="Name"><input name="name" className={input} defaultValue={item?.name} maxLength={50} /></Label>
        <Label text="Description"><textarea name="description" rows={3} className={input} defaultValue={item?.description} maxLength={1000} /></Label>
        <Label text="Price in Rox (0 is free)"><input name="price" type="number" min={0} max={1000000} className={input} defaultValue={item?.price ?? 0} /></Label>
        <label className="block"><input type="checkbox" name="onSale" defaultChecked={(item?.review ? item.review_sale : item?.on_sale) ?? true} className="mr-2" />On sale in the Marketplace</label>
        <ErrorText>{error}</ErrorText>
        <button disabled={pending} className={`${button.primary} mt-4`}>{item ? "Save" : "Create"}</button>
      </form>
    </Modal>
  );
}

export default function CreatorDashboard({ roblox, isAdmin, experiences, items, communities }) {
  const [tab, setTab] = useState("experiences");
  const [editing, setEditing] = useState(null); // null, or { kind, value? }
  const [show, setShow] = useState("all");
  const isLive = (row) => (tab === "experiences" ? row.is_public : row.on_sale);
  const rows = (tab === "experiences" ? experiences : items).filter((row) => show === "all" || isLive(row) === (show === "live"));
  const names = tab === "experiences" ? { live: "Public", off: "Private" } : { live: "On Sale", off: "Off Sale" };

  return (
    <div className="px-6 pt-5 max-w-6xl mx-auto">
      <div className="flex items-center mb-4">
        <h1 className="font-black text-3xl flex-1">Creations</h1>
        {tab === "items" && <button type="button" className={`${button.outline} mr-2`} onClick={() => setEditing({ kind: "model" })}>Upload Model</button>}
        <button type="button" className={button.primary} onClick={() => setEditing({ kind: tab })}>
          {tab === "experiences" ? "Create Experience" : "Create Avatar Item"}
        </button>
      </div>
      <div className="section grid grid-cols-2 font-medium text-center max-w-md" role="tablist">
        {[["experiences", "Experiences"], ["items", "Avatar Items"]].map(([key, name]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={`p-2 ${tab === key ? "about-boxshadow" : "hover-about-boxshadow"}`} onClick={() => { setTab(key); setShow("all"); }}>{name}</button>
        ))}
      </div>
      <div className="flex gap-2 my-4">
        {[["all", "All"], ["live", names.live], ["off", names.off]].map(([key, name]) => (
          <button key={key} type="button" className={show === key ? button.chipOn : button.chip} onClick={() => setShow(key)}>{name}</button>
        ))}
      </div>
      {rows.length === 0 && <div className="section rounded-lg p-8 text-center text-gray-300">Nothing here yet. Use the button above to make something.</div>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {rows.map((row) => (
          <div key={row.id} className="section rounded-lg overflow-hidden min-w-0">
            {tab === "experiences"
              ? <ExperienceArt experience={row} wide className="w-full aspect-video" />
              : <ItemArt item={row} className="w-full aspect-video p-2 bg-neutral-800" />}
            <div className="p-3">
              {row.removed ? <b className="block truncate">{row.name}</b> : <Link href={tab === "experiences" ? experienceHref(row) : itemHref(row)} className="font-bold block truncate">{row.name}</Link>}
              <div className="text-sm text-gray-400">
                <span className={isLive(row) ? "text-emerald-400" : ""}>{row.review ? { pending: "Waiting for review", rejected: "Not approved" }[row.review] : row.removed ? "Removed" : isLive(row) ? names.live : names.off}</span>
                {" · "}{shortDate(row.updated_at ?? row.created_at)}
              </div>
              <div className="text-sm text-gray-300 mt-1">
                {tab === "experiences"
                  ? <>{compact(row.visits)} visits · {commas(row.favorites)} favorites</>
                  : <><Price price={row.price} /> · {commas(row.sales)} sold</>}
              </div>
              <div className="flex gap-4 mt-2 text-sm font-medium"><button type="button" className="underline" onClick={() => setEditing({ kind: tab, value: row })}>Edit</button>{tab === "experiences" && <Link href={`/studio/${row.id}`} className="underline">Open in Studio</Link>}</div>
            </div>
          </div>
        ))}
      </div>
      {editing?.kind === "experiences" && <ExperienceForm communities={communities} experience={editing.value} onClose={() => setEditing(null)} />}
      {editing?.kind === "model" && <UploadModel roblox={roblox} isAdmin={isAdmin} onClose={() => setEditing(null)} />}
      {editing?.kind === "items" && <ItemForm item={editing.value} onClose={() => setEditing(null)} />}
    </div>
  );
}
