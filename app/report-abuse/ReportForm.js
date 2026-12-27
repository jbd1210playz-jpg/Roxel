"use client";

import Link from "next/link";
import { useState } from "react";
import { REPORT_SUBJECTS } from "../lib/catalog";
import { sendReport } from "../lib/roxel-actions";
import { ErrorText, useAction } from "../_roxel/ui";

export default function ReportForm({ userId, signedIn }) {
  const { run, pending, error } = useAction();
  const [sent, setSent] = useState(false);
  if (!signedIn) return <div className="mt-3"><Link href="/login" className="font-medium underline">Log in</Link> to send a report.</div>;
  if (sent) return <div role="status" className="mt-3 text-emerald-400 font-medium">Thanks. Your report was sent to the Roxel admins.</div>;
  return (
    <form className="flex flex-col" onSubmit={(e) => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      run(() => sendReport({ userId, subject: form.get("subject"), comment: form.get("comment") }), () => setSent(true));
    }}>
      <label htmlFor="subject" className="text-sm font-bold mt-3 text-neutral-400">Subject:</label>
      <select id="subject" name="subject" className="bg-transparent border-[1px] border-neutral-500 rounded-sm mt-1 py-2 px-1 text-neutral-400">
        <option value="">Please select a category</option>
        {REPORT_SUBJECTS.map((s) => <option key={s}>{s}</option>)}
      </select>
      <label htmlFor="comment" className="text-sm font-bold mt-3 text-neutral-400">Comment:</label>
      <textarea id="comment" name="comment" maxLength={1000} className="bg-neutral-900 mt-1 py-2 px-1 text-neutral-400 rounded-lg" rows={5} />
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className="bg-transparent border-[1px] border-neutral-500 text-neutral-400 font-medium rounded-md mt-3 py-1 px-2 ml-auto hover:brightness-150">Report Abuse</button>
    </form>
  );
}
