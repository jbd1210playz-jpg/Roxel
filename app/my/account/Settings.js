"use client";

import { useEffect, useState } from "react";
import { ErrorText, Label, button, input, useAction } from "@/app/_roxel/ui";
import { shortDate } from "@/app/lib/catalog";
import { changePassword, savePrivacy, saveProfile } from "@/app/lib/roxel-actions";

const TABS = { info: "Account Info", security: "Security", privacy: "Privacy" };

function Form({ children, onSave, submit = "Save" }) {
  const { run, pending, error } = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <form onChange={() => setSaved(false)} onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      setSaved(false);
      run(() => onSave(Object.fromEntries(new FormData(form))), () => { setSaved(true); if (submit !== "Save") form.reset(); });
    }}>
      {children}
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3 mt-4">
        <button disabled={pending} className={button.primary}>{pending ? "Saving…" : submit}</button>
        <span role="status" className="text-emerald-400 text-sm">{saved && "Saved"}</span>
      </div>
    </form>
  );
}

export default function Settings({ me }) {
  const [tab, setTab] = useState("info");
  // Links such as /my/account#/security open that tab directly.
  useEffect(() => {
    const read = () => { const key = window.location.hash.replace(/^#\/?/, ""); if (key in TABS) setTab(key); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return (
    <div className="px-6 pt-5 max-w-5xl mx-auto">
      <h1 className="font-black text-3xl mb-4">My Settings</h1>
      <div className="flex flex-col md:flex-row gap-6">
        <div className="md:w-56 shrink-0 section h-fit" role="tablist">
          {Object.entries(TABS).map(([key, name]) => (
            <a key={key} href={`#/${key}`} role="tab" aria-selected={tab === key}
              className={`block px-4 py-3 font-medium hover:no-underline ${tab === key ? "bg-white bg-opacity-10 border-l-4 border-white" : "border-l-4 border-transparent hover:bg-white hover:bg-opacity-5"}`}>{name}</a>
          ))}
        </div>
        <div className="flex-1 section p-5">
          <h2 className="text-xl font-bold border-b border-gray-500 pb-3 mb-4">{TABS[tab]}</h2>
          {tab === "info" && (
            <>
              <dl className="grid grid-cols-[120px_1fr] gap-y-2 mb-5">
                <dt className="text-gray-400">Username</dt><dd>@{me.username}</dd>
                <dt className="text-gray-400">Joined</dt><dd>{shortDate(me.created_at)}</dd>
              </dl>
              <Form onSave={(f) => saveProfile(f)}>
                <Label text="Display Name"><input name="displayName" className={input} defaultValue={me.display_name} maxLength={20} /></Label>
                <Label text="About"><textarea name="bio" rows={5} className={input} defaultValue={me.bio} maxLength={500} placeholder="Tell people about yourself. Don't share personal information." /></Label>
              </Form>
            </>
          )}
          {tab === "security" && (
            <>
              <Form submit="Change Password" onSave={(f) => (f.next === f.again ? changePassword({ current: f.current, next: f.next }) : { error: "The new passwords don't match." })}>
                <Label text="Current Password"><input type="password" name="current" autoComplete="current-password" className={input} /></Label>
                <Label text="New Password"><input type="password" name="next" autoComplete="new-password" className={input} /></Label>
                <Label text="Confirm New Password"><input type="password" name="again" autoComplete="new-password" className={input} /></Label>
              </Form>
              <div className="border-t border-gray-500 mt-6 pt-4"><a href="/logout" className={`${button.outline} inline-block hover:no-underline`}>Log Out</a></div>
            </>
          )}
          {tab === "privacy" && (
            <Form onSave={(f) => savePrivacy(f)}>
              <Label text="Who can see my inventory?">
                <select name="inventory" className={input} defaultValue={me.inventory_privacy}><option value="everyone">Everyone</option><option value="friends">Friends</option><option value="nobody">No one</option></select>
              </Label>
              <Label text="Who can send me friend requests?">
                <select name="friends" className={input} defaultValue={me.friend_privacy}><option value="everyone">Everyone</option><option value="nobody">No one</option></select>
              </Label>
            </Form>
          )}
        </div>
      </div>
    </div>
  );
}
