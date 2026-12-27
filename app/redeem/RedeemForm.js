"use client";

import { useState } from "react";
import { commas } from "../lib/catalog";
import { redeemCode } from "../lib/roxel-actions";
import { ErrorText, Label, button, input, useAction } from "../_roxel/ui";

export default function RedeemForm() {
  const { run, pending, error } = useAction();
  const [got, setGot] = useState(null);
  return (
    <div className="px-6 pt-5 max-w-xl mx-auto">
      <h1 className="font-black text-3xl mb-4">Redeem Roxel Codes</h1>
      <form className="section rounded-lg p-5" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; setGot(null); run(() => redeemCode(form.code.value), (r) => { setGot(r.amount); form.reset(); }); }}>
        <Label text="Code"><input name="code" autoComplete="off" maxLength={30} className={input} /></Label>
        <ErrorText>{error}</ErrorText>
        <div role="status" className="text-emerald-400">{got && `You got ${commas(got)} Rox!`}</div>
        <button disabled={pending} className={`${button.primary} mt-3`}>Redeem</button>
      </form>
    </div>
  );
}
