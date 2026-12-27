"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { deleteAnnouncement, manageMember, postAnnouncement, setGroupMembership, setShout } from "@/app/lib/roxel-actions";
import { ErrorText, Modal, button, input, useAction } from "@/app/_roxel/ui";

const flat = "rounded-lg bg-white bg-opacity-10 hover:bg-opacity-20 font-bold text-sm disabled:opacity-50";

export function CommunityMenu({ groupId, ownerId, mine, isOpen, isOwner, signedIn }) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false), box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [open]);
  const line = "block w-full text-left px-4 py-2 text-sm font-medium hover:no-underline hover:bg-white hover:bg-opacity-10";
  const change = () => { setOpen(false); run(() => setGroupMembership({ groupId, on: !mine })); };
  return (
    <div>
      <div className="flex gap-2">
        {!mine && <button type="button" disabled={pending} onClick={change} className="rounded-lg bg-[#335fff] h-10 px-4 font-bold text-sm">{isOpen ? "Join Community" : "Ask to Join"}</button>}
        {mine === "pending" && <button type="button" disabled={pending} onClick={change} className={`${flat} h-10 px-4`}>Cancel Request</button>}
        {signedIn && (
          <div ref={box} className="relative">
            <button type="button" aria-label="Community options" aria-expanded={open} onClick={() => setOpen(!open)} className={`${flat} w-10 h-10`}>•••</button>
            {open && (
              <div className="absolute right-0 top-12 z-20 w-52 rounded-lg border py-1 shadow-xl" style={{ backgroundColor: "var(--pf-panel)", borderColor: "var(--pf-line)" }}>
                {isOwner && <Link href={`/groups/${groupId}/configure`} className={line}>Configure Community</Link>}
                {!isOwner && mine && mine !== "pending" && <button type="button" className={line} onClick={change}>Leave Community</button>}
                {!isOwner && <Link href={`/report-abuse/?userId=${ownerId}`} className={line}>Report Abuse</Link>}
              </div>
            )}
          </div>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function NewAnnouncement({ groupId }) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${flat} h-[30px] px-3.5`} onClick={() => setOpen(true)}>Create</button>
      {open && (
        <Modal title="New Announcement" onClose={() => setOpen(false)}>
          <form onSubmit={(e) => { e.preventDefault(); const body = e.currentTarget.body.value; run(() => postAnnouncement({ groupId, body }), () => setOpen(false)); }}>
            <textarea name="body" rows={6} maxLength={1000} aria-label="Announcement" className={input} /><ErrorText>{error}</ErrorText>
            <button disabled={pending} className={`${button.primary} mt-3`}>Post</button>
          </form>
        </Modal>
      )}
    </>
  );
}

export function DeletePost({ groupId, postId }) {
  const { run, pending } = useAction();
  return <button type="button" aria-label="Delete announcement" disabled={pending} onClick={() => run(() => deleteAnnouncement({ groupId, postId }))} className="w-8 h-8 text-gray-300"><FontAwesomeIcon icon={faXmark} /></button>;
}

export function ShoutBox({ groupId, text }) {
  const { run, pending, error } = useAction();
  return (
    <form onSubmit={(e) => { e.preventDefault(); const value = e.currentTarget.text.value; run(() => setShout({ groupId, text: value })); }}>
      <label className="block text-sm font-bold mb-2" htmlFor="shout">Shout</label>
      <textarea key={text} id="shout" name="text" rows={3} maxLength={200} defaultValue={text} className="w-full rounded-lg border bg-transparent p-2" style={{ borderColor: "var(--pf-line)" }} />
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className="mt-3 rounded-lg bg-[#335fff] h-[30px] px-3.5 font-bold text-sm disabled:opacity-50">Post</button>
    </form>
  );
}

export function MemberTools({ groupId, userId, actions }) {
  const { run, pending, error } = useAction();
  const names = { accept: "Accept", remove: "Remove", promote: "Promote", demote: "Demote" };
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((what) => <button key={what} type="button" disabled={pending} className={`${flat} px-3 h-8`} onClick={() => run(() => manageMember({ groupId, userId, what }))}>{names[what]}</button>)}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
