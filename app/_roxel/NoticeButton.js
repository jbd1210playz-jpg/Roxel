"use client";

import { useState } from "react";
import { Modal } from "./ui";

// A button for something Roxel can't do yet: it says so instead of doing nothing.
export default function NoticeButton({ title, notice, children, ...props }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" {...props} onClick={() => setOpen(true)}>{children}</button>
      {open && <Modal title={title} onClose={() => setOpen(false)}><p className="text-left text-base font-normal">{notice}</p></Modal>}
    </>
  );
}
