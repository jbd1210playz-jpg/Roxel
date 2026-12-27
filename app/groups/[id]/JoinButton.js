"use client";

import { useState } from "react";
import { manageMember, setGroupMembership, setShout } from "@/app/lib/roxel-actions";
import { ErrorText, button, input, useAction } from "@/app/_roxel/ui";

export default function JoinButton({ groupId, mine, isOpen }) {
  const { run, pending, error } = useAction();
  const label = mine === "pending" ? "Cancel Request" : mine ? "Leave Group" : isOpen ? "Join Group" : "Ask to Join";
  return (
    <div>
      <button type="button" disabled={pending} className={mine ? button.outline : button.primary} onClick={() => run(() => setGroupMembership({ groupId, on: !mine }))}>{label}</button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function Shout({ groupId, text }) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="text-sm underline mt-2" onClick={() => setOpen(true)}>{text ? "Change announcement" : "Post an announcement"}</button>;
  return (
    <form className="mt-2" onSubmit={(e) => { e.preventDefault(); const value = e.currentTarget.text.value; run(() => setShout({ groupId, text: value }), () => setOpen(false)); }}>
      <textarea name="text" rows={2} maxLength={200} defaultValue={text} aria-label="Announcement" className={input} />
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className={`${button.primary} mt-2`}>Post</button>
    </form>
  );
}

export function MemberTools({ groupId, userId, actions }) {
  const { run, pending, error } = useAction();
  const names = { accept: "Accept", remove: "Remove", promote: "Promote", demote: "Demote" };
  return (
    <div className="flex flex-col gap-1 mt-1">
      {actions.map((what) => <button key={what} type="button" disabled={pending} className="text-xs underline text-gray-300" onClick={() => run(() => manageMember({ groupId, userId, what }))}>{names[what]}</button>)}
      {error && <span role="alert" className="text-red-400 text-xs">{error}</span>}
    </div>
  );
}
