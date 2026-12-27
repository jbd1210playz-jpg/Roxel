"use client";

import { useEffect, useState } from "react";
import { AccentPicker, BackgroundPicker } from "@/app/_roxel/BackgroundPicker";
import { accentStyle, backgroundStyle, profilePalette } from "@/app/lib/themes";
import { ErrorText, Label, button, input, useAction } from "@/app/_roxel/ui";
import { shortDate } from "@/app/lib/catalog";
import { saveAppearance, changePassword, savePrivacy, saveProfile } from "@/app/lib/roxel-actions";

const TABS = { info: "Account Info", security: "Security", privacy: "Privacy", appearance: "Appearance" };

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

function Appearance({ me }) {
  const { run, pending, error } = useAction();
  const [look, setLook] = useState({ site: "", banner: "", stage: "", accent: "", profile: "", ...me.theme });
  const [saved, setSaved] = useState(false);
  const tint = profilePalette(me.plus ? look.profile : "");
  const set = (key) => (value) => { setSaved(false); setLook({ ...look, [key]: value }); };
  return (
    <div>
      <div className="rounded-lg overflow-hidden border border-gray-600 mb-5 bg-[#232527] p-3" style={{ ...backgroundStyle(look.site, { dim: true }), ...accentStyle(look.accent) }} data-accent={look.accent ? "" : undefined}>
        <div className="text-xs text-gray-300 mb-2">Preview</div>
        <div className="rounded-md p-3 flex items-center gap-3 border" style={{ ...tint.vars, background: "var(--pf-hero)", borderColor: "var(--pf-line)", ...backgroundStyle(look.banner || look.stage) }}>
          <span className="w-14 h-14 rounded-full" style={{ backgroundColor: "var(--pf-face)" }} />
          <span className="font-bold flex-1">{me.display_name}</span>
          <span className="bg-emerald-600 rounded-lg px-3 py-1 text-sm font-medium">Button</span>
        </div>
      </div>
      {me.plus
        ? <AccentPicker label="Your color (your profile, and Roxel when you're signed in)" start="#7a1f1f" value={look.profile} onChange={set("profile")} />
        : <p className="text-sm text-gray-300 mb-5"><a href="/upgrades/robux#plus" className="underline">Get Roxel Plus</a> to pick a color for your profile and the app.</p>}
      <BackgroundPicker label="Site background (only you see this)" value={look.site} onChange={set("site")} />
      <BackgroundPicker label="Profile banner (everyone sees this)" value={look.banner} onChange={set("banner")} />
      <BackgroundPicker label="Behind your avatar in the editor" value={look.stage} onChange={set("stage")} />
      <AccentPicker value={look.accent} onChange={set("accent")} />
      <ErrorText>{error}</ErrorText>
      <button type="button" disabled={pending} className={button.primary} onClick={() => run(() => saveAppearance(look), () => setSaved(true))}>{pending ? "Saving…" : "Save"}</button>
      <span role="status" className="text-emerald-400 text-sm ml-3">{saved && "Saved"}</span>
    </div>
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
          {tab === "appearance" && <Appearance me={me} />}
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
