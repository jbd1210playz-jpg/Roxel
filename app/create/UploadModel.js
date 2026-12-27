"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorText, Label, Modal, button, input, useAction } from "../_roxel/ui";
import { ITEM_TYPES } from "../lib/catalog";
import { disconnectRoblox, finishRoblox, startRoblox } from "../lib/roxel-actions";

const SLOTS = ["hat", "hair", "glasses", "face", "back"];
const picker = "block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#32353f] file:text-white file:px-3 file:py-2 file:font-bold";

// Proves which Roblox account is theirs with a code in its About. No password involved.
function RobloxAccount({ name }) {
  const { run, pending, error } = useAction();
  const [username, setUsername] = useState(""), [step, setStep] = useState(null);
  if (name) return <div className="flex items-center text-sm bg-[#1b1c21] rounded-lg px-3 py-2 mb-3"><span className="flex-1">Roblox account: <b>{name}</b></span><button type="button" disabled={pending} className="underline" onClick={() => run(() => disconnectRoblox(), () => setStep(null))}>Disconnect</button></div>;
  return (
    <div className="bg-[#1b1c21] rounded-lg p-3 mb-3 text-sm">
      <b>Connect your Roblox account</b>
      {!step ? (
        <>
          <p className="text-gray-300 my-1">Needed for Roblox files with a mesh, so nobody can upload items you made. Roxel never asks for your Roblox password.</p>
          <div className="flex gap-2 mt-2"><input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Roblox username" aria-label="Roblox username" className={input} /><button type="button" disabled={pending || !username.trim()} className={button.outline} onClick={() => run(() => startRoblox({ username }), setStep)}>Connect</button></div>
        </>
      ) : (
        <>
          <p className="text-gray-300 my-1">Add this to the About on {step.name}&apos;s Roblox profile and save it. You can remove it afterwards.</p>
          <code className="block bg-black/40 rounded px-3 py-2 my-2 select-all">{step.code}</code>
          <div className="flex gap-2"><button type="button" disabled={pending} className={button.primary} onClick={() => run(() => finishRoblox())}>{pending ? "Checking..." : "Check"}</button><button type="button" disabled={pending} className={button.outline} onClick={() => setStep(null)}>Back</button></div>
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export default function UploadModel({ roblox, isAdmin, onClose }) {
  const { run, pending, error } = useAction(), router = useRouter();
  const [file, setFile] = useState(null);
  const fromRoblox = /\.rbxmx?$/i.test(file?.name ?? "");
  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(async () => {
      if ((form.get("mesh")?.size ?? 0) + (form.get("texture")?.size ?? 0) > 4 * 1024 * 1024) return { error: "The files are over 4 MB together. Use a smaller texture." };
      const res = await fetch("/api/ugc", { method: "POST", body: form });
      return res.status === 413 ? { error: "The files are too big." } : res.json();
    }, () => { router.refresh(); onClose(); });
  };
  return (
    <Modal title="Upload Model" onClose={onClose}>
      <RobloxAccount name={roblox} />
      <form onSubmit={submit}>
        <Label text="Model (.rbxm, .rbxmx, .obj or .glb)"><input name="mesh" type="file" required accept=".rbxm,.rbxmx,.obj,.glb" className={picker} onChange={(e) => setFile(e.target.files[0] ?? null)} /></Label>
        {file && !fromRoblox && <Label text="Texture (PNG, JPG or WebP)"><input name="texture" type="file" required accept="image/png,image/jpeg,image/webp" className={picker} /></Label>}
        <p className="text-sm text-gray-400 mb-3">In Roblox Studio, right-click your accessory and choose Save to File. Its size, place and textures come with it.</p>
        <Label text={fromRoblox ? "Goes on (used if the file doesn't say)" : "Goes on"}><select name="type" className={input}>{SLOTS.map((k) => <option key={k} value={k}>{ITEM_TYPES[k].one}</option>)}</select></Label>
        <Label text="Name"><input name="name" required className={input} maxLength={50} /></Label>
        <Label text="Description"><textarea name="description" rows={2} className={input} maxLength={1000} /></Label>
        <Label text="Price in Rox (0 is free)"><input name="price" type="number" min={0} max={1000000} className={input} defaultValue={0} /></Label>
        <label className="block"><input type="checkbox" name="onSale" defaultChecked className="mr-2" />{isAdmin ? "On sale in the Marketplace" : "Put it on sale once it's approved"}</label>
        <label className="block mt-2"><input type="checkbox" name="mine" required className="mr-2" />I made this item, or have permission from who did</label>
        <ErrorText>{error}</ErrorText>
        <button disabled={pending} className={`${button.primary} mt-4`}>{pending ? "Uploading..." : isAdmin ? "Upload" : "Send for Review"}</button>
      </form>
    </Modal>
  );
}
