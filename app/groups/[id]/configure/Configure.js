"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faChevronRight, faPenToSquare } from "@fortawesome/free-solid-svg-icons";
import { MemberTools } from "../Tools";
import { BackgroundPicker } from "@/app/_roxel/BackgroundPicker";
import Emblem from "@/app/_roxel/Emblem";
import { RoxIcon } from "@/app/_roxel/Rox";
import { GroupIcon, UserCard, roleIn } from "@/app/_roxel/cards";
import { ErrorText, Label, Modal, button, input, useAction } from "@/app/_roxel/ui";
import { commas, shortDate } from "@/app/lib/catalog";
import { EMBLEM_SHAPES, EMBLEM_SYMBOLS, GROUP_LOOK } from "@/app/lib/themes";
import { moveGroupFunds, saveGroup, setGroupPicture, transferGroup } from "@/app/lib/roxel-actions";

const TABS = { information: "Information", tier: "Community Tier", settings: "Settings", links: "Social Links", revenue: "Revenue", members: "Members", roles: "Roles", moderation: "Content Moderation", affiliates: "Affiliates", log: "Audit Log", forums: "Forums", analytics: "Analytics" };
const save = "rounded-lg h-10 px-3 font-bold text-sm bg-white bg-opacity-10 hover:bg-opacity-20 disabled:text-gray-500 disabled:hover:bg-opacity-10";
const Heading = ({ children }) => <h2 className="text-lg font-bold mb-2">{children}</h2>;
const line = { borderColor: "var(--pf-line)" };

// sizes: allowed pictures, exact. Without it any picture works and is cropped to a square.
function Picture({ groupId, kind, current, sizes }) {
  const { run, pending, error, setError } = useAction();
  const [picked, setPicked] = useState(null), [over, setOver] = useState(false), file = useRef(null);
  const read = async (f) => {
    setError(null);
    if (!f) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) { setError("Use a PNG, JPG or WebP image."); return; }
    const image = await createImageBitmap(f).catch(() => null);
    if (!image) { setError("That picture couldn't be read."); return; }
    if (sizes && !sizes.some(([w, h]) => w === image.width && h === image.height)) { setError(`That picture is ${image.width}x${image.height}.`); return; }
    const c = document.createElement("canvas"), side = Math.min(image.width, image.height);
    [c.width, c.height] = sizes ? [image.width, image.height] : [420, 420];
    if (sizes) c.getContext("2d").drawImage(image, 0, 0); else c.getContext("2d").drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 420, 420);
    setPicked(c.toDataURL("image/webp", 0.9));
  };
  const send = (data) => run(() => setGroupPicture({ groupId, kind, data }), () => { setPicked(null); if (file.current) file.current.value = ""; });
  return (
    <>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}
        className={`rounded-md border-2 border-dashed min-h-[266px] flex flex-wrap items-center justify-around gap-6 p-6 ${over ? "border-white" : "border-gray-600"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {picked ? <img src={picked} alt="New picture" className={kind === "icon" ? "w-32 h-32 object-cover" : "w-full max-w-[420px]"} /> : current}
        <div className="text-center font-medium text-gray-200"><div>Drag a file here.</div><div>- Or -</div>
          <button type="button" onClick={() => file.current.click()} className="rounded-lg bg-white bg-opacity-10 hover:bg-opacity-20 h-8 px-2 text-xs font-bold text-white">Select an image from your computer</button>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" aria-label={kind === "icon" ? "Emblem picture" : "Cover picture"} className="hidden" onChange={(e) => read(e.target.files[0])} />
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-2 mt-3.5 mb-14">
        <button type="button" disabled={!picked || pending} className={save} onClick={() => send(picked.split(",")[1])}>Save</button>
        {(kind === "cover" || current?.props?.group?.icon_id) && <button type="button" disabled={pending || (!picked && !current)} className={save} onClick={() => (picked ? setPicked(null) : send(null))}>Delete</button>}
      </div>
    </>
  );
}

function Information({ g }) {
  const { run, pending, error, setError } = useAction();
  const router = useRouter();
  const [text, setText] = useState(g.description), [open, setOpen] = useState(null);
  const show = (what) => { setError(null); setOpen(what); };
  return (
    <>
      <Heading>Emblem</Heading><Picture groupId={g.id} kind="icon" current={<GroupIcon group={g} className="w-32 h-32" />} />
      <h2 className="text-lg font-bold">Cover Photo</h2><p className="font-medium mb-1">Cover photo must be one of the available dimensions: 720x228, 1440x456</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <Picture groupId={g.id} kind="cover" sizes={[[720, 228], [1440, 456]]} current={g.cover_id ? <img src={`/api/assets/${g.cover_id}`} alt="Cover" className="w-full max-w-[420px]" /> : null} />
      <Heading>Description</Heading>
      <textarea aria-label="Description" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} className="w-full h-[218px] rounded-lg border bg-transparent p-3" style={line} />
      <div className="text-right text-xs font-bold mt-1">{text.length} / 1000</div>
      <div className="flex justify-end mt-1.5"><button type="button" disabled={pending || text === g.description} className={save} onClick={() => run(() => saveGroup({ groupId: g.id, description: text }))}>Save</button></div>
      {!open && <ErrorText>{error}</ErrorText>}
      <Heading>Information</Heading>
      <div className="flex items-center border-b border-gray-300 pb-2 mt-4 font-medium"><span className="flex-1">Owner</span><button type="button" onClick={() => show("transfer")} className="px-3">Transfer Community <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="ml-1 text-sm" /></button><button type="button" onClick={() => show("deactivate")} className="text-red-400 bg-white bg-opacity-10 px-3 py-2">Deactivate Community <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="ml-1 text-sm" /></button></div>
      <p className="py-3 font-medium">{g.owner_name}</p>
      <div className="flex items-center border-b border-gray-300 pb-2 mt-6 font-medium"><span className="flex-1">Name</span><button type="button" aria-label="Change name" onClick={() => show("name")} className="w-[30px] h-[30px] rounded-md bg-white bg-opacity-10"><FontAwesomeIcon icon={faPenToSquare} /></button></div>
      <p className="py-3 font-medium break-words">{g.name}</p>
      {open && (
        <Modal title={{ transfer: "Transfer Community", deactivate: "Deactivate Community", name: "Change Name" }[open]} onClose={() => setOpen(null)}>
          <form onSubmit={(e) => {
            e.preventDefault(); const value = e.currentTarget.value?.value;
            if (open === "name") run(() => saveGroup({ groupId: g.id, name: value }), () => setOpen(null));
            else if (open === "transfer") run(() => transferGroup({ groupId: g.id, username: value }), () => router.push(`/groups/${g.id}`));
            else if (value.trim() !== g.name) setError("Type the name exactly as it's shown."); else run(() => saveGroup({ groupId: g.id, active: false }), () => router.push("/my/groups"));
          }}>
            {open === "transfer" && <p className="mb-3">The new owner has to be a member. You&apos;ll stay as a member, and only they can give it back.</p>}
            {open === "deactivate" && <p className="mb-3">This hides {g.name} from everyone, including you. Only a Roxel admin can bring it back. Type the community&apos;s name to go ahead.</p>}
            <input name="value" aria-label={open === "transfer" ? "New owner's username" : "Community name"} placeholder={open === "transfer" ? "Username" : ""} defaultValue={open === "name" ? g.name : ""} maxLength={50} className={input} /><ErrorText>{error}</ErrorText>
            <button disabled={pending} className={`${button.primary} mt-4 ${open === "deactivate" ? "!bg-red-600" : ""}`}>{{ transfer: "Transfer", deactivate: "Deactivate", name: "Save" }[open]}</button>
          </form>
        </Modal>
      )}
    </>
  );
}

function SettingsTab({ g }) {
  const { run, pending, error } = useAction();
  const [look, setLook] = useState({ ...GROUP_LOOK, ...g.look }), [isOpen, setOpen] = useState(g.is_open);
  const pick = (key, value) => setLook({ ...look, [key]: value });
  const choice = (on) => `rounded-lg p-1 border-2 ${on ? "border-white" : "border-transparent hover:border-gray-500"}`;
  return (
    <>
      <Heading>Settings</Heading>
      <label className="block mb-6 font-medium"><input type="checkbox" className="mr-2" checked={isOpen} onChange={(e) => setOpen(e.target.checked)} />Anyone can join without asking</label>
      <p className="font-bold">Emblem maker</p><p className="text-sm text-gray-300 mb-3">Used when you haven&apos;t uploaded a picture.</p>
      <Emblem name={g.name} look={look} className="w-24 h-24 mb-3" />
      <div className="flex flex-wrap gap-2 mb-3">{EMBLEM_SHAPES.map((s) => <button key={s} type="button" aria-label={s} aria-pressed={look.shape === s} className={choice(look.shape === s)} onClick={() => pick("shape", s)}><Emblem name={g.name} look={{ ...look, shape: s }} className="w-12 h-12" /></button>)}</div>
      <div className="flex flex-wrap gap-2 mb-3">{EMBLEM_SYMBOLS.map((s) => <button key={s} type="button" aria-label={s} aria-pressed={look.symbol === s} className={choice(look.symbol === s)} onClick={() => pick("symbol", s)}><Emblem name={g.name} look={{ ...look, symbol: s }} className="w-10 h-10" /></button>)}</div>
      <div className="flex gap-6 mb-5">{[["color", "Emblem color"], ["color2", "Symbol color"]].map(([key, text]) => <label key={key} className="flex items-center gap-2 text-sm">{text}<input type="color" className="w-12 h-8 bg-transparent" value={look[key]} onChange={(e) => pick(key, e.target.value)} /></label>)}</div>
      <BackgroundPicker label="Banner, when there's no cover photo" value={look.banner} onChange={(v) => pick("banner", v)} />
      <ErrorText>{error}</ErrorText><button type="button" disabled={pending} className={save} onClick={() => run(() => saveGroup({ groupId: g.id, is_open: isOpen, look }))}>Save</button>
    </>
  );
}

function Fields({ title, note, fields, values, onSave }) {
  const { run, pending, error } = useAction();
  const [done, setDone] = useState(false);
  return (
    <form onChange={() => setDone(false)} onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); run(() => onSave(f), () => setDone(true)); }}>
      <Heading>{title}</Heading>{note && <p className="text-sm text-gray-300 mb-4">{note}</p>}
      {fields.map(([key, text, placeholder]) => <Label key={key} text={text}><input name={key} defaultValue={values[key] ?? ""} placeholder={placeholder} className={input} /></Label>)}
      <ErrorText>{error}</ErrorText><button disabled={pending} className={save}>Save</button><span role="status" className="ml-3 text-sm text-emerald-400">{done && "Saved"}</span>
    </form>
  );
}

function Revenue({ g, balance }) {
  const { run, pending, error } = useAction();
  const box = "rounded-lg p-4 mb-4", money = (e, withName) => { e.preventDefault(); const form = e.currentTarget; run(() => moveGroupFunds({ groupId: g.id, amount: form.amount.value, ...(withName && { username: form.username.value }) }), () => form.reset()); };
  return (
    <>
      <Heading>Revenue</Heading><p className="mb-4 flex items-center gap-1">Community funds: <RoxIcon /> <b>{commas(g.funds)}</b></p>
      <form className={box} style={{ backgroundColor: "var(--pf-panel)" }} onSubmit={(e) => money(e, true)}><p className="font-bold mb-2">Pay a member</p><div className="flex flex-wrap gap-2"><input name="username" required placeholder="Username" aria-label="Member to pay" className={`${input} !w-44`} /><input name="amount" type="number" min={1} required placeholder="Rox" aria-label="Rox to pay" className={`${input} !w-28`} /><button disabled={pending} className={save}>Pay</button></div></form>
      <form className={box} style={{ backgroundColor: "var(--pf-panel)" }} onSubmit={(e) => money(e, false)}><p className="font-bold mb-2">Add from your balance</p><div className="flex flex-wrap gap-2 items-center"><input name="amount" type="number" min={1} max={balance} required placeholder="Rox" aria-label="Rox to add" className={`${input} !w-28`} /><button disabled={pending} className={save}>Add</button><span className="text-sm text-gray-300">You have {commas(balance)} Rox.</span></div></form>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

function Members({ g }) {
  const row = (u, actions) => <div key={u.id} className="flex items-center gap-4 py-3 border-b" style={line}><UserCard user={u} /><span className="flex-1 text-sm">@{u.username}<br /><span className="text-gray-300">{roleIn(g, u.is_officer, u.id)}</span></span><MemberTools groupId={g.id} userId={u.id} actions={actions} /></div>;
  return (
    <>
      {g.requests.length > 0 && <><Heading>Requests to join</Heading>{g.requests.map((u) => row(u, ["accept", "remove"]))}<div className="h-8" /></>}
      <Heading>Members</Heading>{g.people.map((u) => row(u, u.id === g.owner_id ? [] : [u.is_officer ? "demote" : "promote", "remove"]))}
    </>
  );
}

function Analytics({ g, growth }) {
  const top = Math.max(1, ...growth.map((w) => w.joined));
  return (
    <>
      <Heading>Analytics</Heading><p className="mb-6">{commas(g.members)} {g.members === 1 ? "member" : "members"} now</p>
      <p className="font-bold mb-3">New members each week</p>
      <div className="flex items-end gap-2 h-44">{growth.map((w) => <div key={w.week} className="flex-1 text-center text-xs"><div className="mb-1">{w.joined}</div><div className="rounded-t" style={{ height: `${Math.max(2, (w.joined / top) * 120)}px`, backgroundColor: "#6d8dff" }} /><div className="mt-1 text-gray-300">{w.week === 0 ? "This week" : `${w.week}w ago`}</div></div>)}</div>
    </>
  );
}

const SOON = { tier: "Community tiers aren't on Roxel yet.", moderation: "There's nothing to moderate yet. You can delete announcements on the community's page.", affiliates: "Allies and rivals aren't on Roxel yet.", forums: "Forums aren't on Roxel yet." };

export default function Configure({ group: g, log, growth, balance }) {
  const [tab, setTab] = useState("information");
  useEffect(() => { const read = () => { const key = window.location.hash.slice(2); if (Object.hasOwn(TABS, key)) setTab(key); }; read(); window.addEventListener("hashchange", read); return () => window.removeEventListener("hashchange", read); }, []);
  return (
    <div className="max-w-[1140px] mx-auto px-4 pt-5">
      <h1 className="text-[27px] font-bold break-words">Configure {g.name}</h1>
      <div className="flex items-end font-medium mt-2 mb-2"><div className="flex-1">By {g.owner_name}<br /><span className="inline-flex items-center gap-1">Community Funds: <RoxIcon /> {commas(g.funds)}</span></div><Link href={`/groups/${g.id}`}>Back to Community <FontAwesomeIcon icon={faChevronRight} className="ml-1 text-xs" /></Link></div>
      <div className="flex flex-col md:flex-row gap-[30px]">
        <nav aria-label="Configure" className="md:w-40 shrink-0 h-fit" style={{ backgroundColor: "var(--pf-panel)" }}>
          {Object.entries(TABS).map(([key, name]) => <a key={key} href={`#/${key}`} aria-current={tab === key ? "page" : undefined} className={`flex items-center h-[33px] pl-3 pr-5 border-l-4 text-xs font-bold hover:no-underline hover:bg-white hover:bg-opacity-5 ${tab === key ? "border-[#6d8dff]" : "border-transparent"}`}><span className="flex-1">{name}</span>{["revenue", "affiliates"].includes(key) && <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />}{key === "roles" && <span className="text-[10px]">New</span>}</a>)}
        </nav>
        <div className="flex-1 min-w-0 md:pt-8">
          {tab === "information" && <Information g={g} />}
          {tab === "settings" && <SettingsTab g={g} />}
          {tab === "links" && <Fields title="Social Links" note="These show on your community's page." values={g.links} onSave={(links) => saveGroup({ groupId: g.id, links })} fields={[["discord", "Discord", "https://discord.gg/"], ["youtube", "YouTube", "https://youtube.com/@"], ["x", "X", "https://x.com/"], ["tiktok", "TikTok", "https://tiktok.com/@"], ["twitch", "Twitch", "https://twitch.tv/"]]} />}
          {tab === "revenue" && <Revenue g={g} balance={balance} />}
          {tab === "members" && <Members g={g} />}
          {tab === "roles" && <Fields title="Roles" note="Officers can post announcements and shouts, accept requests and remove members." values={{ owner: "Owner", officer: "Officer", member: "Member", ...g.ranks }} onSave={(ranks) => saveGroup({ groupId: g.id, ranks })} fields={[["owner", "Name for the owner"], ["officer", "Name for officers"], ["member", "Name for members"]]} />}
          {tab === "log" && <><Heading>Audit Log</Heading>{log.length === 0 && <p className="text-gray-300">Nothing has changed yet.</p>}{log.map((l) => <div key={l.id} className="flex gap-4 py-3 border-b text-sm" style={line}><span className="w-28 shrink-0 text-gray-300">{shortDate(l.created_at)}</span><span><Link href={`/users/${l.user_id}/profile`} className="font-bold">{l.display_name}</Link> {l.what[0].toLowerCase() + l.what.slice(1)}</span></div>)}</>}
          {tab === "analytics" && <Analytics g={g} growth={growth} />}
          {SOON[tab] && <><Heading>{TABS[tab]}</Heading><p className="text-gray-300">{SOON[tab]}</p></>}
        </div>
      </div>
    </div>
  );
}
