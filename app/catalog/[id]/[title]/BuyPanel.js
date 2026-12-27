"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar3D from "@/app/_roxel/Avatar3D";
import { ItemArt } from "@/app/_roxel/Avatar";
import Price from "@/app/_roxel/Rox";
import { buyItem, setEquipped } from "@/app/lib/roxel-actions";
import { ErrorText, Modal, button, useAction } from "@/app/_roxel/ui";

export function ItemPreview({ item, skin, worn }) {
  const [trying, setTrying] = useState(false);
  return (
    <div className="section rounded-lg aspect-square p-6 relative">
      {trying
        ? <Avatar3D skin={skin} items={[...worn.filter((w) => w.type !== item.type), item]} className="w-full h-full" label={`Avatar wearing ${item.name}`} />
        : <ItemArt item={item} className="w-full h-full" />}
      <button type="button" className={`${trying ? button.chipOn : button.chip} absolute bottom-4 right-4`} aria-pressed={trying} onClick={() => setTrying(!trying)}>
        {trying ? "Take Off" : "Try On"}
      </button>
    </div>
  );
}

export default function BuyPanel({ item, owned, equipped, balance }) {
  const [open, setOpen] = useState(false);
  const [bought, setBought] = useState(false);
  const soldOut = item.limited && item.minted >= item.limited;
  const { run, pending, error, setError } = useAction();
  const close = () => { setOpen(false); setBought(false); setError(null); };
  const wear = (on) => run(() => setEquipped({ itemId: item.id, on }), close);

  if (balance === null) return <Link href="/login" className={`${button.primary} inline-block hover:no-underline`}>Log in to get this item</Link>;
  return (
    <div>
      {owned ? (
        <div className="flex items-center gap-3">
          <button type="button" disabled={pending} className={button.primary} onClick={() => wear(!equipped)}>{equipped ? "Take Off" : "Wear"}</button>
          <span className="text-gray-300">You own this item.</span>
        </div>
      ) : (
        <button type="button" disabled={!item.on_sale || soldOut} className={`${button.primary} w-full !min-h-[50px] !text-xl`} onClick={() => setOpen(true)}>
          {soldOut ? "Sold Out" : item.on_sale ? (item.price ? "Buy" : "Get") : "Off Sale"}
        </button>
      )}
      {!open && <ErrorText>{error}</ErrorText>}
      {open && (
        <Modal title={bought ? "Purchase Complete" : "Buy Item"} onClose={close}>
          <div className="flex items-center gap-4">
            <ItemArt item={item} className="w-24 h-24 bg-neutral-800 rounded-lg p-2 shrink-0" />
            {bought
              ? <div><b>{item.name}</b> is in your inventory.</div>
              : <div>Get <b>{item.name}</b> from {item.creator_name} for <Price price={item.price} className="font-bold" />?</div>}
          </div>
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-3 mt-5">
            {bought ? (
              <>
                <button type="button" disabled={pending} className={button.primary} onClick={() => wear(true)}>Wear Now</button>
                <button type="button" className={button.outline} onClick={close}>Not Now</button>
              </>
            ) : (
              <>
                <button type="button" disabled={pending || balance < item.price} className={button.primary}
                  onClick={() => run(() => buyItem({ itemId: item.id, price: item.price }), () => setBought(true))}>
                  {pending ? "Buying…" : item.price ? "Buy Now" : "Get Now"}
                </button>
                <button type="button" className={button.outline} onClick={close}>Cancel</button>
              </>
            )}
          </div>
          {!bought && (
            <div className="text-sm text-gray-400 mt-4">
              {balance < item.price
                ? <>You need <Price price={item.price - balance} /> more.</>
                : <>Your balance after this will be <Price price={balance - item.price} className="align-middle" />{balance === item.price && " (0 Rox)"}.</>}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
