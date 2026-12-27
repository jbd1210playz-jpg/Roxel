"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar, { ItemArt } from "@/app/_roxel/Avatar";
import { experienceHref, itemHref } from "@/app/_roxel/cards";
import { ErrorText, button, input as plainInput, useAction } from "@/app/_roxel/ui";
import { commas, shortDate } from "@/app/lib/catalog";
import { adminAccountItem, adminAdjustRox, adminEditAccount, adminGivePlus, adminSetFlag, adminSetPassword, adminSuspend } from "@/app/lib/roxel-actions";

// The admin panel keeps its own dark look, whatever color the site is set to.
const input = `${plainInput} !bg-[#0a0b0e] !border-[#3a3d46]`;
const box = "bg-[#15161a] border border-[#26282e] rounded-2xl p-5";
const small = "!py-1.5 whitespace-nowrap disabled:opacity-50";
const time = (d) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" });
const Card = ({ title, children, className = "" }) => <section className={`${box} ${className}`}><h2 className="font-bold text-lg mb-3">{title}</h2>{children}</section>;
const Field = ({ name, children }) => <label className="block text-sm font-bold text-gray-300">{name}{children}</label>;
const None = ({ children }) => <p className="text-gray-400 text-sm">{children}</p>;

// A form with its own busy state and error, so one card never blocks another.
function Tool({ send, children, className = "flex gap-2 flex-wrap items-end", keep = false }) {
  const { run, pending, error } = useAction(), [done, setDone] = useState(false);
  return (
    <form className="mb-1" onChange={() => setDone(false)} onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget, by = e.nativeEvent.submitter?.value; setDone(false); run(() => send(Object.fromEntries(new FormData(form)), by), () => { setDone(true); if (!keep) form.reset(); }); }}>
      <fieldset disabled={pending} className={className}>{children}</fieldset>
      <ErrorText>{error}</ErrorText>{done && <div role="status" className="text-emerald-400 text-sm mt-2">Done.</div>}
    </form>
  );
}

export default function Account({ user, founder, self, locked }) {
  const { run, pending, error } = useAction(), [tab, setTab] = useState("Items");
  const id = user.id, forever = user.banned && new Date(user.banned_until).getUTCFullYear() >= 2100;
  const lists = {
    Items: user.inventory.length ? (
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-3">
        {user.inventory.map((i) => (
          <div key={i.id} className="min-w-0">
            <Link href={itemHref(i)}><ItemArt item={i} className="w-full aspect-square bg-[#1f2127] rounded-lg p-2" /><span className="text-xs font-medium block truncate mt-1">{i.name}</span></Link>
            {i.serial ? <span className="text-xs text-gray-400">#{commas(i.serial)} of {commas(i.limited)}</span> : !locked && <button type="button" disabled={pending} className="text-xs text-red-400 hover:underline" aria-label={`Remove ${i.name}`} onClick={() => run(() => adminAccountItem({ userId: id, item: String(i.id), give: false }))}>Remove</button>}
          </div>
        ))}
      </div>
    ) : <None>No items.</None>,
    Transactions: user.transactions.length ? <Rows rows={user.transactions.map((t) => [t.id, time(t.created_at), t.item_name ?? (t.note || t.kind), <b key="a" className={t.amount < 0 ? "text-red-400" : "text-emerald-400"}>{t.amount > 0 ? "+" : ""}{commas(t.amount)}</b>])} /> : <None>No transactions.</None>,
    Communities: user.groups.length ? <Rows rows={user.groups.map((g) => [g.id, <Link key="l" href={`/groups/${g.id}`}>{g.name}</Link>, g.owner ? "Owner" : "Member"])} /> : <None>Not in any communities.</None>,
    Experiences: user.experiences.length ? <Rows rows={user.experiences.map((e) => [e.id, <Link key="l" href={experienceHref(e)}>{e.name}</Link>, e.is_public ? "Public" : "Private", `${commas(e.visits)} visits`])} /> : <None>No experiences.</None>,
    Reports: user.reports.length ? <Rows rows={user.reports.map((r) => [r.id, time(r.created_at), r.subject, <span key="c" className="whitespace-pre-wrap break-words">{r.comment}</span>, `@${r.by}`, r.resolved ? "Resolved" : "Open"])} /> : <None>Nobody has reported this account.</None>,
    "Admin History": user.log.length ? <Rows rows={user.log.map((l) => [l.id, time(l.created_at), l.what, `@${l.by}`])} /> : <None>No admin has changed this account.</None>,
  };
  return (
    <>
      <div className={`${box} mt-4 flex flex-col sm:flex-row gap-5 sm:items-center`}>
        <Avatar skin={user.skin_color} items={user.worn} view="full" className="w-36 h-36 shrink-0 bg-[#1f2127] rounded-xl" label={`${user.username}'s avatar`} />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-black break-words">{user.display_name}{user.is_verified && <span className="icon-verified-small ml-2" title="Verified" />}</h1>
          <div className="text-gray-400">@{user.username} · ID {id} · {user.is_owner ? "Founder" : user.is_admin ? "Admin" : "Member"}</div>
          <div className="text-sm text-gray-300 mt-2">Joined {shortDate(user.created_at)} · {user.online ? "Online now" : user.last_seen ? `Last online ${time(user.last_seen)} UTC` : "Never online"} · {commas(user.friends)} friends</div>
          {user.email && !user.email.endsWith(".local") && <div className="text-sm text-gray-300 break-all">{user.email}</div>}
          {user.banned && <div className="text-red-400 font-bold mt-2">Suspended {forever ? "for good" : `until ${time(user.banned_until)} UTC`}{user.ban_reason && `: ${user.ban_reason}`}</div>}
        </div>
        <div className="sm:text-right"><div className="text-sm text-gray-400">Rox</div><div className="text-3xl font-black">{commas(user.robux)}</div><Link href={`/users/${id}/profile`} className="text-sm underline">View profile</Link></div>
      </div>
      {locked && <p className={`${box} mt-4 text-gray-300`}>This is a staff account, so only the founder can change it.</p>}

      {!locked && (
        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <Card title="Details" className="lg:row-span-3">
            <Tool keep className="flex flex-col gap-3" key={`${user.username}${user.display_name}${user.can_chat}`} send={(f) => adminEditAccount({ userId: id, displayName: f.displayName, username: f.username, bio: f.bio, chat: f.chat === "on" })}>
              <Field name="Display name"><input name="displayName" defaultValue={user.display_name} maxLength={20} className={`${input} mt-1 font-normal`} /></Field>
              <Field name="Username"><input name="username" defaultValue={user.username} maxLength={20} className={`${input} mt-1 font-normal`} /></Field>
              <Field name="Bio"><textarea name="bio" defaultValue={user.bio} maxLength={1000} rows={4} className={`${input} mt-1 font-normal`} /></Field>
              <label className="flex items-center gap-2"><input type="checkbox" name="chat" defaultChecked={user.can_chat} />Can use chat in games <span className="text-sm text-gray-400">(off by default for under-13s)</span></label>
              <button className={`${button.primary} w-fit`}>Save Details</button>
            </Tool>
            <div className="border-t border-[#26282e] mt-4 pt-4 flex flex-wrap gap-2">
              <button type="button" disabled={pending} aria-pressed={user.is_verified} className={user.is_verified ? button.chipOn : button.chip} onClick={() => run(() => adminSetFlag({ userId: id, field: "verified", on: !user.is_verified }))}>{user.is_verified ? "Verified" : "Verify"}</button>
              {founder && !self && !user.is_owner && <button type="button" disabled={pending} aria-pressed={user.is_admin} className={user.is_admin ? button.chipOn : button.chip} onClick={() => run(() => adminSetFlag({ userId: id, field: "admin", on: !user.is_admin }))}>{user.is_admin ? "Admin" : "Make Admin"}</button>}
            </div>
            <ErrorText>{error}</ErrorText>
          </Card>
          <Card title="Rox and Plus">
            <Tool send={(f, by) => adminAdjustRox({ userId: id, amount: Math.abs(Number(f.amount)) * (by === "take" ? -1 : 1) })}>
              <input name="amount" type="number" min={1} required placeholder="Rox" aria-label="Rox amount" className={`${input} !w-32`} /><button value="give" className={`${button.primary} ${small}`}>Give</button><button value="take" className={`${button.outline} ${small}`}>Take</button>
            </Tool>
            <p className="text-sm text-gray-400 mt-4 mb-2">{user.plus ? `Roxel Plus until ${shortDate(user.plus_until)}` : "No Roxel Plus"}</p>
            <Tool send={(f) => adminGivePlus({ userId: id, days: f.days })}><input name="days" type="number" min={1} max={3650} required placeholder="Days" aria-label="Days of Plus" className={`${input} !w-32`} /><button className={`${button.outline} ${small}`}>Give Plus</button></Tool>
          </Card>
          <Card title="Give an Item"><Tool send={(f) => adminAccountItem({ userId: id, item: f.item, give: true })}><input name="item" required placeholder="Item ID or full name" aria-label="Item to give" className={`${input} flex-1 min-w-[160px]`} /><button className={`${button.primary} ${small}`}>Give Item</button></Tool></Card>
          {!self && !user.is_owner && (
            <Card title="Suspend">
              {user.banned ? <Tool key="lift" send={() => adminSuspend({ userId: id, days: 0 })}><button className={`${button.outline} ${small}`}>Lift Suspension</button></Tool> : (
                <Tool key="suspend" send={(f) => adminSuspend({ userId: id, days: f.days, reason: f.reason })}>
                  <select name="days" aria-label="How long" className={`${input} !w-32`}>{[[1, "1 day"], [3, "3 days"], [7, "7 days"], [30, "30 days"], [36500, "For good"]].map(([d, n]) => <option key={d} value={d}>{n}</option>)}</select>
                  <input name="reason" maxLength={200} placeholder="Reason (they see this)" aria-label="Reason" className={`${input} flex-1 min-w-[160px]`} /><button className={`${button.outline} ${small} !text-red-400`}>Suspend</button>
                </Tool>
              )}
            </Card>
          )}
          {founder && !self && (
            <Card title="Set a New Password" className="lg:col-span-2">
              <p className="text-sm text-gray-400 mb-3">For someone who&apos;s locked out. Their old password can&apos;t be shown. They get a message saying it was changed.</p>
              <Tool send={(f) => adminSetPassword({ userId: id, password: f.password })}><input name="password" type="password" autoComplete="new-password" minLength={15} maxLength={72} required placeholder="At least 15 characters" aria-label="New password" className={`${input} !w-64`} /><button className={`${button.outline} ${small}`}>Set Password</button></Tool>
            </Card>
          )}
        </div>
      )}

      <div className={`${box} mt-4`}>
        <div role="tablist" className="flex gap-2 flex-wrap mb-4">{Object.keys(lists).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? button.chipOn : button.chip} onClick={() => setTab(t)}>{t}</button>)}</div>
        {lists[tab]}
      </div>
    </>
  );
}

const Rows = ({ rows }) => <div className="overflow-x-auto"><table className="w-full text-left text-sm"><tbody>{rows.map(([key, ...cells]) => <tr key={key} className="border-t border-[#26282e] first:border-0">{cells.map((c, i) => <td key={i} className="py-2 pr-4 align-top">{c}</td>)}</tr>)}</tbody></table></div>;
