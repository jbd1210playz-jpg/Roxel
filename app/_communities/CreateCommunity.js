"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createGroup } from "@/app/lib/roxel-actions";
import { ErrorText, Label, Modal, button, input, useAction } from "@/app/_roxel/ui";

export default function CreateCommunity() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { run, pending, error } = useAction();
  return (
    <>
      <button type="button" className="w-full h-9 rounded-lg bg-white bg-opacity-10 hover:bg-opacity-20 font-bold text-sm" onClick={() => setOpen(true)}>Create Community</button>
      {open && (
        <Modal title="Create Community" onClose={() => setOpen(false)}>
          <form onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); run(() => createGroup(f), (r) => router.push(`/groups/${r.id}`)); }}>
            <Label text="Name"><input name="name" maxLength={50} className={input} /></Label>
            <Label text="Description"><textarea name="description" rows={4} maxLength={1000} className={input} /></Label>
            <ErrorText>{error}</ErrorText>
            <button disabled={pending} className={`${button.primary} mt-2`}>Create</button>
          </form>
        </Modal>
      )}
    </>
  );
}
