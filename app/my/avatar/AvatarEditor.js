"use client";

import Link from "next/link";
import { useRef, useState } from "react";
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
const SUB = { ...Object.fromEntries(Object.entries(ITEM_TYPES).map(([k, t]) => [k, t.label])), skin: "Body Colors", parts: "Body Parts", ready: "All Avatars", outfits: "My Outfits" };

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
  const open = (name) => { setTab(name); setSub(TABS[name][0]); };

  return (
    <div className="px-6 pt-5 max-w-6xl mx-auto">
      <div className="flex items-center mb-4">
        <h1 className="font-black text-3xl flex-1">Avatar Editor</h1>
        <Link href="/catalog" className={`${button.primary} hover:no-underline`}>Get More</Link>
      </div>
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-[340px] shrink-0">
          <div className="section rounded-lg overflow-hidden" style={backgroundStyle(stage)}>
            <Avatar3D skin={skin} items={worn} className="w-full h-[430px]" label="Your avatar" />
          </div>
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
          <div className="section grid grid-cols-5 font-medium text-center text-sm" role="tablist">
            {Object.keys(TABS).map((name) => (
              <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => open(name)}
                className={`p-3 ${tab === name ? "about-boxshadow" : "hover-about-boxshadow"}`}>{name}</button>
            ))}
          </div>
          {TABS[tab].length > 1 && (
            <div className="flex gap-2 mt-4">
              {TABS[tab].map((key) => <button key={key} type="button" className={sub === key ? button.chipOn : button.chip} onClick={() => setSub(key)}>{SUB[key]}</button>)}
            </div>
          )}
          <ErrorText>{!naming && !buying && error}</ErrorText>

          <div className="mt-4">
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {avatars.length === 0 && <div className="text-gray-400 col-span-full">No avatars yet.</div>}
                {avatars.map((a) => (
                  <div key={a.id}>
                    <button type="button" disabled={pending} title={a.description} aria-pressed={wearing(a)} aria-label={`${a.owned || !a.price ? "Wear" : "Get"} ${a.name}`} onClick={() => (a.owned || !a.price ? wear(a) : setBuying(a))}
                      className={`section rounded-lg w-full aspect-square p-3 relative border-2 hover:brightness-125 ${wearing(a) ? "border-emerald-500" : "border-transparent"}`}>
                      <Avatar skin={a.skin_color} items={a.items} className="w-full h-full" label={a.name} />
                      {wearing(a) && <span className="absolute top-1 right-1 bg-emerald-600 rounded-full w-5 h-5 text-xs leading-5">✓</span>}
                    </button>
                    <div className="text-sm font-bold truncate mt-1">{a.name}</div>
                    <div className="text-sm text-gray-300">{a.owned ? "Owned" : <Price price={a.price} />}</div>
                  </div>
                ))}
              </div>
            )}

            {sub === "outfits" && (
              <>
                <button type="button" className={`${button.outline} mb-4`} onClick={() => setNaming(true)}>Save Current Look</button>
                {outfits.length === 0 && <div className="text-gray-400">No saved characters yet.</div>}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {outfits.map((outfit) => (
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
                {shown.length === 0 && (
                  <div className="section rounded-lg p-8 text-center text-gray-300">
                    You don&apos;t own any {sub === "all" ? "items" : SUB[sub].toLowerCase()} yet.{" "}
                    <Link href={ITEM_TYPES[sub] ? `/catalog?type=${sub}` : "/catalog"} className={`text-white font-medium underline ${sub === "parts" ? "hidden" : ""}`}>Shop now</Link>{sub === "parts" && "Get an avatar that has them under Characters."}
                  </div>
                )}
                <div className="grid grid-cols-3 md:grid-cols-5 gap-4">
                  {shown.map((item) => {
                    const on = wornIds.has(item.id);
                    return (
                      <div key={item.id} className="min-w-0">
                        <button type="button" disabled={pending} aria-pressed={on} aria-label={`${on ? "Take off" : "Wear"} ${item.name}`}
                          className={`section rounded-lg w-full aspect-square p-3 relative border-2 hover:brightness-125 ${on ? "border-emerald-500" : "border-transparent"}`}
                          onClick={() => run(() => setEquipped({ itemId: item.id, on: !on }))}>
                          <ItemArt item={item} className="w-full h-full" />
                          {on && <span className="absolute top-1 right-1 bg-emerald-600 rounded-full w-5 h-5 text-xs leading-5">✓</span>}
                        </button>
                        <Link href={itemHref(item)} className="text-sm font-medium block truncate mt-1">{item.name}</Link>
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
