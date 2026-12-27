"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { setFollow, setFriend } from "@/app/lib/roxel-actions";
import { ErrorText, Modal, useAction } from "@/app/_roxel/ui";
import { commas, shortDate } from "@/app/lib/catalog";

const LABELS = { none: "Add Friend", sent: "Cancel Request", received: "Accept Request", friends: "Unfriend" };
const look = "rounded-lg px-4 h-10 min-w-[120px] md:min-w-[137px] inline-flex items-center justify-center text-sm font-bold hover:no-underline hover:brightness-125 disabled:opacity-50";
const paint = { backgroundColor: "var(--pf-panel)" };

export default function ProfileActions({ userId, isMe, friendship, follows, canSee }) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !menu.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [open]);
  const line = "block w-full text-left px-4 py-2 text-sm font-medium hover:no-underline hover:bg-white hover:bg-opacity-10";
  const links = isMe
    ? [[`/users/${userId}/inventory`, "Inventory"], [`/users/${userId}/favourites`, "Favorites"], ["/trades", "Trades"], ["/my/account#/appearance", "Change colors"]]
    : [...(canSee ? [[`/users/${userId}/trade`, "Trade Items"], [`/users/${userId}/inventory`, "Inventory"]] : []), [`/users/${userId}/favourites`, "Favorites"], [`/report-abuse/?userId=${userId}`, "Report Abuse"]];
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {isMe ? (
          <>
            <Link href="/my/account" className={look} style={paint}>Edit profile</Link>
            <Link href="/my/avatar" className={look} style={paint}>Edit avatar</Link>
          </>
        ) : (
          <>
            <button type="button" disabled={pending} className={look} style={paint} onClick={() => run(() => setFriend({ userId, on: friendship === "none" || friendship === "received" }))}>{LABELS[friendship]}</button>
            {friendship === "received" && <button type="button" disabled={pending} className={look} style={paint} onClick={() => run(() => setFriend({ userId, on: false }))}>Decline</button>}
            {friendship === "friends" && <Link href={`/my/messages?to=${userId}`} className={look} style={paint}>Message</Link>}
            <button type="button" disabled={pending} className={look} style={paint} onClick={() => run(() => setFollow({ userId, on: !follows }))}>{follows ? "Unfollow" : "Follow"}</button>
          </>
        )}
        <div ref={menu} className="relative">
          <button type="button" aria-label="More options" aria-expanded={open} onClick={() => setOpen(!open)} className="w-10 h-10 rounded-lg font-black hover:brightness-125" style={paint}>•••</button>
          {open && <div className="absolute right-0 top-12 z-20 w-44 rounded-lg border py-1 shadow-xl" style={{ ...paint, borderColor: "var(--pf-line)" }}>{links.map(([href, name]) => <Link key={href} href={href} className={line}>{name}</Link>)}</div>}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function More({ bio, joined, visits, reportId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="underline text-sm mt-1" onClick={() => setOpen(true)}>more</button>
      {open && (
        <Modal title="About" onClose={() => setOpen(false)}>
          <div className="whitespace-pre-wrap break-words">{bio || "No bio yet"}</div>
          <dl className="grid grid-cols-[110px_1fr] gap-y-2 mt-5 text-sm"><dt className="text-gray-400">Joined</dt><dd>{shortDate(joined)}</dd><dt className="text-gray-400">Place visits</dt><dd>{commas(visits)}</dd></dl>
          {reportId && <Link href={`/report-abuse/?userId=${reportId}`} className="inline-block text-red-400 font-medium text-sm mt-5">Report Abuse</Link>}
        </Modal>
      )}
    </>
  );
}
