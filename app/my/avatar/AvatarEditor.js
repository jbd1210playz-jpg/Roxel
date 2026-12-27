"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faChevronRight, faCircleCheck } from "@fortawesome/free-solid-svg-icons";
import Avatar3D from "@/app/_roxel/Avatar3D";
import { backgroundStyle } from "@/app/lib/themes";
import Avatar, { ItemArt } from "@/app/_roxel/Avatar";
import { itemHref } from "@/app/_roxel/cards";
import Price from "@/app/_roxel/Rox";
import { ErrorText, Modal, button, input, useAction } from "@/app/_roxel/ui";
import { BODY_PARTS, ITEM_TYPES, SKIN_COLORS, adjustable, bodyColors } from "@/app/lib/catalog";
import { deleteOutfit, saveOutfit, setEquipped, setSkinColor, wearAvatar, wearOutfit } from "@/app/lib/roxel-actions";

// Tab -> the sub-tabs shown under it. "skin" and "outfits" aren't item types.
const TABS = {
  Recent: ["all"], Characters: ["ready", "outfits"], Clothing: ["shirt", "pants"],
  Accessories: ["hat", "glasses", "back"], "Head & Body": ["hair", "face", "skin", "parts"],
};
const SUB = { ...Object.fromEntries(Object.entries(ITEM_TYPES).map(([k, t]) => [k, t.label])), all: "Recently Added", skin: "Body Colors", parts: "Body Parts", ready: "All Avatars", outfits: "My Outfits" };

export default function AvatarEditor({ skin, worn, inventory, outfits, avatars, rox, stage }) {
  const [tab, setTab] = useState("Recent");
  const [sub, setSub] = useState("all");
  const [naming, setNaming] = useState(false);
  const { run, pending, error, setError } = useAction();
  const [part, setPart] = useState("all"), colors = bodyColors(skin), painted = part === "all" ? (colors.each ? null : colors.head) : colors[part];
  const wait = useRef(0);
  const wornIds = new Set(worn.map((w) => w.id));
  const paint = (color) => run(() => setSkinColor(part === "all" ? color : Object.keys(BODY_PARTS).map((k) => (k === part ? color : colors[k])).join(",")));
  const shown = sub === "all" ? inventory.slice(0, 24) : inventory.filter((i) => (sub === "parts" ? BODY_PARTS[i.type] : i.type === sub));
  const [buying, setBuying] = useState(null), wear = (a) => run(() => wearAvatar({ avatarId: a.id, price: a.price }), () => setBuying(null));
  const wearing = (a) => a.items.length === worn.length && a.skin_color === skin && a.items.every((i) => wornIds.has(i.id));
  const [menu, setMenu] = useState(null), [find, setFind] = useState(""), [drawn, setDrawn] = useState(0), tabs = useRef(null);
  const hit = (name) => name.toLowerCase().includes(find.trim().toLowerCase());
  const open = (name) => { if (tab !== name) { setTab(name); setSub(TABS[name][0]); setFind(""); } setMenu(menu === name || TABS[name].length < 2 ? null : name); };
  useEffect(() => {
    if (!menu) return undefined;
    const away = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !tabs.current?.contains(e.target)) setMenu(null); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [menu]);

  return (
    <div className="px-4 md:px-6 pt-6 max-w-[1238px] mx-auto">
      <div className="flex items-center gap-3 mb-3">
        <h1 className="flex-1">Avatar Editor</h1><span className="hidden md:block text-sm text-gray-300">Explore the marketplace to find more clothes!</span>
        <Link href="/catalog" className={`${button.primary} hover:no-underline`}>Get More</Link>
      </div>
      <div className="flex flex-col lg:flex-row gap-[15px]">
        <div className="w-full max-w-[277px] mx-auto lg:mx-0 shrink-0">
          <div className="rounded-lg overflow-hidden relative" style={{ background: "radial-gradient(90% 60% at 50% 30%,#4b4f5c,#272930)", ...backgroundStyle(stage) }}>
            <Avatar3D key={drawn} skin={skin} items={worn} className="w-full aspect-[277/352]" label="Your avatar" />
          </div>
          <div className="flex justify-between text-sm text-gray-300 mt-3"><span>Avatar isn&apos;t loading correctly?</span><button type="button" className="underline text-white" onClick={() => setDrawn(drawn + 1)}>Redraw</button></div>
          <div className="font-bold mt-4 mb-2">Currently Wearing</div>
          {worn.length === 0 && <div className="text-sm text-gray-400">Nothing yet. Pick something you own to put it on.</div>}
          <div className="flex flex-wrap gap-2">
            {worn.map((item) => (
              <div key={item.id} className="w-16">
                <button type="button" disabled={pending} title={`Take off ${item.name}`} aria-label={`Take off ${item.name}`} className="section rounded-lg w-16 h-16 p-1 hover:brightness-125"
                  onClick={() => run(() => setEquipped({ itemId: item.id, on: false }))}>
                  <ItemArt item={item} className="w-full h-full" />
                </button>
                {adjustable(item) && <Link href={`/my/avatar/adjust/${item.id}`} className="block text-xs text-center text-gray-300 underline">Adjust</Link>}
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div ref={tabs} className="relative">
            <div className="section flex flex-wrap min-h-[40px]" role="tablist">
              {Object.keys(TABS).map((name) => (
                <button key={name} type="button" role="tab" aria-label={name} aria-selected={tab === name} aria-expanded={TABS[name].length > 1 ? menu === name : undefined} onClick={() => open(name)}
                  className="flex-1 basis-1/3 md:basis-0 px-2 py-2.5 text-[13px] md:text-base leading-5 font-medium whitespace-nowrap first:rounded-l-lg last:rounded-r-lg hover:bg-white hover:bg-opacity-5" style={tab === name ? { boxShadow: "inset 0 -4px 0 0 #bcbec8" } : undefined}>
                  {name}{TABS[name].length > 1 && <FontAwesomeIcon icon={faChevronDown} className={`ml-2 text-[10px] transition-transform ${menu === name ? "rotate-180" : ""}`} />}</button>
              ))}
            </div>
            {menu && (
              <div className="absolute inset-x-0 top-full mt-1 z-20 flex flex-wrap gap-1.5 p-3 rounded-lg border border-[#363a46] bg-[#202227] shadow-xl">
                {TABS[menu].map((key) => <button key={key} type="button" aria-current={sub === key ? "page" : undefined} className={`rounded px-3 py-1.5 text-sm hover:bg-white hover:bg-opacity-10 ${sub === key ? "bg-white bg-opacity-10 font-semibold" : ""}`} onClick={() => { setSub(key); setMenu(null); }}>{SUB[key]}</button>)}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-sm text-gray-300 mt-3 mb-2.5"><span>{tab}</span><FontAwesomeIcon icon={faChevronRight} className="text-[9px]" /><span>{SUB[sub]}</span></div>
          {sub !== "skin" && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search" aria-label="Search your items" className={`${input} !min-h-[38px] !py-1 text-sm mb-3`} />}
          <ErrorText>{!naming && !buying && error}</ErrorText>

          <div>
            {sub === "skin" && (
              <>
                <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Body part">
                  {Object.entries({ all: "Whole Body", ...BODY_PARTS }).map(([key, name]) => <button key={key} type="button" aria-pressed={part === key} className={part === key ? button.chipOn : button.chip} onClick={() => setPart(key)}>{key !== "all" && <span className="inline-block w-3 h-3 rounded-full mr-1.5 align-middle border border-black border-opacity-30" style={{ backgroundColor: colors[key] }} />}{name}</button>)}
                </div>
                <div className="flex flex-wrap gap-3">
                  {SKIN_COLORS.map((color) => (
                    <button key={color} type="button" disabled={pending} aria-label={`Color ${color}`} aria-pressed={painted === color}
                      className={`w-14 h-14 rounded-full border-4 ${painted === color ? "border-white" : "border-transparent"}`} style={{ backgroundColor: color }} onClick={() => paint(color)} />
                  ))}
                  <label className="w-14 h-14 rounded-full border-4 border-dashed border-gray-500 flex items-center justify-center text-xl cursor-pointer" title="Any color">+<input type="color" aria-label="Any color" className="sr-only" key={`${part}${painted}`} defaultValue={painted ?? "#e8b48c"} onChange={(e) => { const color = e.target.value; clearTimeout(wait.current); wait.current = setTimeout(() => paint(color), 500); }} /></label>
                </div>
              </>
            )}

            {sub === "ready" && (
              <div className="grid grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-x-2.5 gap-y-3">
                {avatars.length === 0 && <div className="text-gray-400 col-span-full">No avatars yet.</div>}
                {avatars.filter((a) => hit(a.name)).map((a) => (
                  <div key={a.id}>
                    <button type="button" disabled={pending} title={a.description} aria-pressed={wearing(a)} aria-label={`${a.owned || !a.price ? "Wear" : "Get"} ${a.name}`} onClick={() => (a.owned || !a.price ? wear(a) : setBuying(a))}
                      className={`section rounded-lg w-full aspect-square p-3 relative overflow-hidden hover:brightness-110`}>
                      <Avatar skin={a.skin_color} items={a.items} className="w-full h-full" label={a.name} />
                      {wearing(a) && <span className="absolute inset-0 bg-[#0a0a0e8c]"><FontAwesomeIcon icon={faCircleCheck} className="absolute top-2 right-2 text-xl text-white" /></span>}
                    </button>
                    <div className="text-sm font-medium leading-[18px] line-clamp-2 mt-1.5">{a.name}</div>
                    <div className="text-sm text-gray-300">{a.owned ? "Owned" : <Price price={a.price} />}</div>
                  </div>
                ))}
              </div>
            )}

            {sub === "outfits" && (
              <>
                <button type="button" className={`${button.outline} mb-4`} onClick={() => setNaming(true)}>Save Current Look</button>
                {outfits.length === 0 && <div className="text-gray-400">No saved characters yet.</div>}
                <div className="grid grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-x-2.5 gap-y-3">
                  {outfits.filter((o) => hit(o.name)).map((outfit) => (
                    <div key={outfit.id}>
                      <button type="button" disabled={pending} className="section rounded-lg w-full aspect-square p-3 hover:brightness-125" aria-label={`Wear ${outfit.name}`} onClick={() => run(() => wearOutfit(outfit.id))}>
                        <Avatar skin={outfit.skin_color} items={outfit.items} className="w-full h-full" label={outfit.name} />
                      </button>
                      <div className="flex text-sm mt-1">
                        <span className="font-bold flex-1 truncate">{outfit.name}</span>
                        <button type="button" disabled={pending} className="text-gray-400 hover:underline" onClick={() => run(() => deleteOutfit(outfit.id))}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {!["skin", "outfits", "ready"].includes(sub) && (
              <>
                {shown.length > 0 && !shown.some((i) => hit(i.name)) && <div className="p-7 text-center text-sm text-gray-400">Nothing matches that search.</div>}
                {shown.length === 0 && (
                  <div className="section rounded-lg p-8 text-center text-gray-300">
                    You don&apos;t own any {sub === "all" ? "items" : SUB[sub].toLowerCase()} yet.{" "}
                    <Link href={ITEM_TYPES[sub] ? `/catalog?type=${sub}` : "/catalog"} className={`underline font-medium ${sub === "parts" ? "hidden" : ""}`}>Shop now</Link>{sub === "parts" && "Get an avatar that has them under Characters."}
                  </div>
                )}
                <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-x-2.5 gap-y-3">
                  {shown.filter((i) => hit(i.name)).map((item) => {
                    const on = wornIds.has(item.id);
                    return (
                      <div key={item.id} className="min-w-0">
                        <button type="button" disabled={pending} aria-pressed={on} aria-label={`${on ? "Take off" : "Wear"} ${item.name}`}
                          className={`section rounded-lg w-full aspect-square p-2 relative overflow-hidden hover:brightness-110`}
                          onClick={() => run(() => setEquipped({ itemId: item.id, on: !on }))}>
                          <ItemArt item={item} className="w-full h-full" />
                          {on && <span className="absolute inset-0 bg-[#0a0a0e8c]"><FontAwesomeIcon icon={faCircleCheck} className="absolute top-2 right-2 text-xl text-white" /></span>}
                        </button>
                        <Link href={itemHref(item)} className="text-sm font-medium leading-[18px] line-clamp-2 mt-1.5">{item.name}</Link>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {buying && (
        <Modal title={`Get ${buying.name}`} onClose={() => { setBuying(null); setError(null); }}>
          <div className="flex gap-4 items-center"><Avatar skin={buying.skin_color} items={buying.items} className="w-28 h-28 shrink-0" label={buying.name} /><div><p>Get the {buying.name} avatar for <Price price={buying.price} />?</p>{buying.description && <p className="text-sm text-gray-400 mt-1">{buying.description}</p>}</div></div>
          <ErrorText>{error ?? (rox < buying.price ? "You don't have enough Rox." : null)}</ErrorText>
          <button type="button" disabled={pending || rox < buying.price} className={`${button.primary} mt-4 w-full disabled:opacity-50`} onClick={() => wear(buying)}>Buy and Wear</button>
        </Modal>
      )}
      {naming && (
        <Modal title="Save Character" onClose={() => { setNaming(false); setError(null); }}>
          <form onSubmit={(e) => { e.preventDefault(); const name = e.currentTarget.outfit.value; run(() => saveOutfit(name), () => setNaming(false)); }}>
            <input name="outfit" className={input} maxLength={30} placeholder="Name this look" aria-label="Character name" />
            <ErrorText>{error}</ErrorText>
            <button disabled={pending} className={`${button.primary} mt-4`}>Save</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
