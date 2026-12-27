"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createGroup } from "@/app/lib/roxel-actions";
import { ErrorText, Label, Modal, button, input, useAction } from "@/app/_roxel/ui";

export default function GroupForm({ signedIn }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { run, pending, error } = useAction();
  if (!signedIn) return <Link href="/login" className={`${button.primary} hover:no-underline`}>Log in to create a group</Link>;
  return (
    <>
      <button type="button" className={button.primary} onClick={() => setOpen(true)}>Create Group</button>
      {open && (
        <Modal title="Create Group" onClose={() => setOpen(false)}>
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
