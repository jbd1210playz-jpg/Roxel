"use client";

import Link from "next/link";
import { ItemArt } from "@/app/_roxel/Avatar";
import Price from "@/app/_roxel/Rox";
import { Spark, itemHref } from "@/app/_roxel/cards";
import { ErrorText, button, useAction } from "@/app/_roxel/ui";
import { answerTrade } from "@/app/lib/roxel-actions";
import { shortDate } from "@/app/lib/catalog";

const STATUS = { accepted: "Completed", declined: "Declined", cancelled: "Cancelled" };

function Side({ title, items, rox }) {
  const total = items.reduce((sum, i) => sum + i.price, 0) + rox;
  return (
    <div className="flex-1 min-w-0">
      <div className="font-bold text-sm mb-2">{title}</div>
      <div className="flex flex-wrap gap-2">
        {items.map((i) => (
          <Link key={i.id} href={itemHref(i)} className="w-[104px] hover:no-underline">
            <div className="w-[104px] h-[104px] bg-[#393b3d] rounded-lg p-2 relative"><ItemArt item={i} className="w-full h-full" /><span className="absolute bottom-1 left-1 rounded-full bg-black bg-opacity-70 px-2 text-xs font-bold flex items-center gap-1"><Spark />#{i.serial}</span></div>
            <div className="text-xs font-bold mt-1 truncate">{i.name}</div>
          </Link>
        ))}
      </div>
      {rox > 0 && <div className="text-sm mt-2">Plus <Price price={rox} className="font-bold align-middle" /></div>}
      <div className="text-sm text-gray-400 mt-2">Total value: <Price price={total} className="text-white font-bold align-middle" /></div>
    </div>
  );
}

export default function TradeCard({ trade: t, meId }) {
  const { run, pending, error } = useAction();
  const sent = t.sender_id === meId;
  const act = (what) => run(() => answerTrade({ tradeId: t.id, what }));
  return (
    <article className="rounded-xl border border-[#33363b] bg-[#1f2123] p-4">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-gray-300">{sent ? "To" : "From"}</span>
        <Link href={`/users/${t.person_id}/profile`} className="font-bold">{t.display_name} <span className="text-gray-400 font-medium">@{t.username}</span></Link>
        {t.is_verified && <span className="icon-verified-small" title="Verified" />}
        <span className="ml-auto text-sm text-gray-400">{STATUS[t.status] ? `${STATUS[t.status]} ` : ""}{shortDate(t.updated_at)}</span>
      </div>
      <div className="flex flex-col sm:flex-row gap-6">
        <Side title={t.status === "accepted" ? "You gave" : "You give"} items={t.items.filter((i) => i.mine)} rox={sent ? t.sender_rox : t.recipient_rox} />
        <Side title={t.status === "accepted" ? "You got" : "You get"} items={t.items.filter((i) => !i.mine)} rox={sent ? t.recipient_rox : t.sender_rox} />
      </div>
      <ErrorText>{error}</ErrorText>
      {t.status === "pending" && (
        <div className="flex gap-2 mt-4">
          {sent ? <button type="button" disabled={pending} className={button.outline} onClick={() => act("cancel")}>Cancel Offer</button> : (
            <>
              <button type="button" disabled={pending} className={button.primary} onClick={() => act("accept")}>{pending ? "Working…" : "Accept"}</button>
              <button type="button" disabled={pending} className={button.outline} onClick={() => act("decline")}>Decline</button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
