"use client";

import Link from "next/link";
import { useState } from "react";
import { shortDate } from "@/app/lib/catalog";
import { markRead, sendMessage } from "@/app/lib/roxel-actions";
import { ErrorText, Label, Modal, button, input, useAction } from "@/app/_roxel/ui";

export default function Messages({ box, messages, friends, to }) {
  const [writing, setWriting] = useState(friends.some((f) => f.id === to) ? to : null);
  const [openId, setOpenId] = useState(null);
  const { run, pending, error, setError } = useAction();
  const reader = useAction();
  const open = (m) => {
    setOpenId(openId === m.id ? null : m.id);
    if (box === "inbox" && !m.is_read) reader.run(() => markRead(m.id));
  };
  const close = () => { setWriting(null); setError(null); };

  return (
    <>
      <button type="button" className={`${button.primary} mb-4`} disabled={!friends.length} onClick={() => setWriting(friends[0].id)}>New Message</button>
      {!friends.length && <p className="text-gray-400 mb-4">You can message people once you&apos;re friends with them.</p>}
      {messages.length === 0 && <div className="section rounded-lg p-8 text-center text-gray-300">No messages.</div>}
      <div className="rounded-lg overflow-hidden border border-[#2a2c35] divide-y divide-[#2a2c35] bg-[#191a1f] empty:hidden">
        {messages.map((m) => {
          const unread = box === "inbox" && !m.is_read;
          return (
            <div key={m.id} className="p-4 hover:bg-[#202227]">
              <button type="button" aria-expanded={openId === m.id} className="grid w-full text-left grid-cols-[1fr_auto] gap-x-3 gap-y-1" onClick={() => open(m)}>
                <span className={`truncate ${unread ? "font-bold" : "font-semibold"}`}>{unread && <span className="inline-block w-2 h-2 rounded-full bg-emerald-600 mr-2" title="Unread" />}{m.display_name}</span>
                <span className="text-xs font-semibold text-gray-400">{shortDate(m.created_at)}</span>
                <span className="col-span-2 truncate text-gray-400">{m.body}</span>
              </button>
              {openId === m.id && (
                <div className="mt-3">
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <div className="flex gap-4 mt-3 text-sm font-medium">
                    {friends.some((f) => f.id === m.person_id) && <button type="button" className="underline" onClick={() => setWriting(m.person_id)}>{box === "sent" ? "Write again" : "Reply"}</button>}
                    <Link href={`/users/${m.person_id}/profile`}>View profile</Link>
                    {box === "inbox" && <Link href={`/report-abuse?userId=${m.person_id}`} className="text-red-400">Report</Link>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {writing && (
        <Modal title="New Message" onClose={close}>
          <form onSubmit={(e) => { e.preventDefault(); const body = e.currentTarget.body.value; run(() => sendMessage({ userId: writing, body }), close); }}>
            <Label text="To"><select className={input} value={writing} onChange={(e) => setWriting(Number(e.target.value))}>{friends.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Label>
            <Label text="Message"><textarea name="body" rows={5} maxLength={1000} className={input} /></Label>
            <ErrorText>{error}</ErrorText>
            <button disabled={pending} className={`${button.primary} mt-2`}>Send</button>
          </form>
        </Modal>
      )}
    </>
  );
}
