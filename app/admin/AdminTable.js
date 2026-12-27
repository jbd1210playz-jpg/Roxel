"use client";

import Link from "next/link";
import Price from "../_roxel/Rox";
import { experienceHref, itemHref } from "../_roxel/cards";
import { button, input, useAction } from "../_roxel/ui";
import { commas, shortDate } from "../lib/catalog";
import Avatar, { ItemArt } from "../_roxel/Avatar";
import { GroupIcon } from "../_roxel/cards";
import { adminGroupTool, adminMakeLimited, adminSetBanner, adminVerifyGroup, adminCreateCode, adminResolveReport, adminAdjustRox, adminSetFlag, adminSetListing, adminReviewItem } from "../lib/roxel-actions";

const cell = "p-3 align-middle";

function Toggle({ on, label, disabled, onClick }) {
  return <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`${on ? button.chipOn : button.chip} disabled:opacity-50`}>{label}</button>;
}

const Person = ({ user }) => (
  <div className="flex items-center gap-3">
    <span className="relative w-10 h-10 shrink-0"><span className="block w-10 h-10 rounded-full overflow-hidden bg-[#33363d]"><Avatar view="head" skin={user.skin_color} className="w-full h-full" label="" /></span>{user.online && <span title="Online now" className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#191a1f]" />}</span>
    <div className="min-w-0"><Link href={`/users/${user.id}/profile`} className="font-bold">{user.display_name}</Link>{user.is_verified && <span className="icon-verified-small ml-1" title="Verified" />}<div className="text-sm text-gray-400">@{user.username}{user.banned && <span className="text-red-400 font-bold ml-2">Suspended</span>}</div></div>
  </div>
);

function UserRow({ user }) {
  const { run, pending, error } = useAction();
  return (
    <tr className="border-t border-[#2a2c35]">
      <td className={cell}><Person user={user} /></td>
      <td className={cell}>{shortDate(user.created_at)}</td>
      <td className={`${cell} font-bold`}>{commas(user.robux)}</td>
      <td className={cell}>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget, take = e.nativeEvent.submitter?.value === "take"; run(() => adminAdjustRox({ userId: user.id, amount: Math.abs(Number(form.amount.value)) * (take ? -1 : 1) }), () => form.reset()); }}>
          <input name="amount" type="number" min={1} placeholder="Amount" aria-label={`Rox for ${user.username}`} className={`${input} !w-28`} />
          <button disabled={pending} value="give" className={`${button.primary} !py-1`}>Give</button>
          <button disabled={pending} value="take" className={`${button.outline} !py-1`}>Take</button>
        </form>
        {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
      </td>
      <td className={cell}><Toggle on={user.is_verified} label={user.is_verified ? "Verified" : "Verify"} disabled={pending} onClick={() => run(() => adminSetFlag({ userId: user.id, field: "verified", on: !user.is_verified }))} /></td>
      <td className={cell}><Link href={`/admin/accounts/${user.id}`} className={`${button.outline} !py-1 hover:no-underline whitespace-nowrap`}>Open Account</Link></td>
    </tr>
  );
}

function StaffRow({ user, isOwner }) {
  const { run, pending, error } = useAction();
  return (
    <tr className="border-t border-[#2a2c35]">
      <td className={cell}><Person user={user} /></td>
      <td className={cell}>{user.is_owner ? "Founder" : user.is_admin ? "Admin" : "Member"}</td>
      <td className={cell}>
        {!user.is_owner && isOwner && <button type="button" disabled={pending} className={`${user.is_admin ? button.outline : button.primary} !py-1`} onClick={() => run(() => adminSetFlag({ userId: user.id, field: "admin", on: !user.is_admin }))}>{user.is_admin ? "Remove Admin" : "Make Admin"}</button>}
        {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
      </td>
    </tr>
  );
}

function GroupRow({ group }) {
  const { run, pending, error } = useAction();
  return (
    <tr className="border-t border-[#2a2c35]">
      <td className={cell}><div className="flex items-center gap-3"><GroupIcon group={group} className="w-10 h-10" /><Link href={`/groups/${group.id}`} className="font-bold">{group.name}</Link></div></td>
      <td className={cell}><Link href={`/users/${group.owner_id}/profile`}>{group.owner_name}</Link></td>
      <td className={cell}>{commas(group.members)}</td>
      <td className={cell}><Toggle on={group.is_verified} label={group.is_verified ? "Verified" : "Verify"} disabled={pending} onClick={() => run(() => adminVerifyGroup({ groupId: group.id, on: !group.is_verified }))} />{error && <div role="alert" className="text-red-400 text-sm">{error}</div>}</td>
      <td className={cell}><div className="flex gap-2">{(group.icon_id || group.cover_id) && <button type="button" disabled={pending} className={`${button.outline} !py-1`} onClick={() => run(() => adminGroupTool({ groupId: group.id, what: "pictures" }))}>Remove pictures</button>}<button type="button" disabled={pending} className={`${button.outline} !py-1`} onClick={() => run(() => adminGroupTool({ groupId: group.id, what: "active" }))}>{group.active ? "Deactivate" : "Bring back"}</button></div></td>
    </tr>
  );
}

function ListingRow({ row, kind }) {
  const { run, pending, error } = useAction();
  const on = kind === "item" ? row.on_sale : row.is_public;
  return (
    <tr className="border-t border-[#2a2c35]">
      <td className={cell}>{row.id}</td>
      <td className={cell}>{row.review ? <div className="flex items-center gap-3"><ItemArt item={row} className="w-24 h-24 bg-[#272930] rounded-lg p-1 shrink-0" /><div><b>{row.name}</b>{row.description && <div className="text-sm text-gray-400 max-w-xs break-words">{row.description}</div>}</div></div> : <Link href={kind === "item" ? itemHref(row) : experienceHref(row)} className="font-bold">{row.name}</Link>}</td>
      <td className={cell}><Link href={`/users/${row.creator_id}/profile`}>{row.creator_name}</Link></td>
      <td className={cell}>{kind === "item" ? <Price price={row.price} /> : row.genre}</td>
      <td className={cell}>{commas(kind === "item" ? row.sales : row.visits)}</td>
      {kind === "item" && (
        <td className={cell}>
          {row.review ? "--" : row.limited ? `${commas(row.minted)} of ${commas(row.limited)}` : (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; run(() => adminMakeLimited({ itemId: row.id, copies: form.copies.value })); }}>
              <input name="copies" type="number" min={Math.max(1, row.owners)} required placeholder="Copies" aria-label={`Copies of ${row.name}`} className={`${input} !w-24`} />
              <button disabled={pending} className={`${button.outline} !py-1`}>Make limited</button>
            </form>
          )}
        </td>
      )}
      <td className={cell}>
        {row.review ? <div className="flex gap-2"><button type="button" disabled={pending} className={`${button.primary} !py-1`} onClick={() => run(() => adminReviewItem({ itemId: row.id, ok: true }))}>Approve</button>{row.review === "pending" ? <button type="button" disabled={pending} className={`${button.outline} !py-1`} onClick={() => run(() => adminReviewItem({ itemId: row.id, ok: false }))}>Reject</button> : <span className="text-gray-400 self-center">Rejected</span>}</div> : <Toggle on={on} label={kind === "item" ? (row.removed ? "Removed" : "On Sale") : "Public"} disabled={pending} onClick={() => run(() => adminSetListing({ kind, id: row.id, on: !on }))} />}
        {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
      </td>
    </tr>
  );
}

function ReportRow({ row }) {
  const { run, pending, error } = useAction();
  return (
    <tr className="border-t border-[#2a2c35]">
      <td className={cell}>{row.id}</td>
      <td className={cell}>{row.user_id ? <Link href={`/users/${row.user_id}/profile`} className="font-bold">{row.user_name}</Link> : "--"}</td>
      <td className={cell}><Link href={`/users/${row.reporter_id}/profile`}>{row.reporter_name}</Link></td>
      <td className={cell}>{row.subject}</td>
      <td className={`${cell} whitespace-pre-wrap break-words max-w-sm`}>{row.comment}</td>
      <td className={cell}>
        <Toggle on={row.resolved} label="Resolved" disabled={pending} onClick={() => run(() => adminResolveReport({ id: row.id, on: !row.resolved }))} />
        {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
      </td>
    </tr>
  );
}

function CodeForm() {
  const { run, pending, error } = useAction();
  return (
    <form className="mb-4" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; run(() => adminCreateCode(Object.fromEntries(new FormData(form))), () => form.reset()); }}>
      <div className="flex gap-2">
        <input name="code" placeholder="New code, e.g. WELCOME100" aria-label="New code" className={input} />
        <input name="amount" type="number" min={1} placeholder="Rox" aria-label="Rox amount" className={`${input} !w-32`} />
        <input name="uses" type="number" min={1} placeholder="Uses" aria-label="Number of uses" className={`${input} !w-32`} />
        <button disabled={pending} className={`${button.primary} whitespace-nowrap`}>Create Code</button>
      </div>
      {error && <div role="alert" className="text-red-400 text-sm mt-2">{error}</div>}
    </form>
  );
}

const CodeRow = ({ row }) => (
  <tr className="border-t border-[#2a2c35]">
    <td className={`${cell} font-bold`}>{row.code}</td><td className={cell}><Price price={row.amount} /></td>
    <td className={cell}>{commas(row.uses_left)}</td><td className={cell}>{shortDate(row.created_at)}</td>
  </tr>
);

export default function AdminTable({ tab, rows, isOwner }) {
  const heads = { users: ["User", "Joined", "Rox", "Give or take Rox", "Verified", ""], staff: ["User", "Role", ""], groups: ["Community", "Owner", "Members", "Verified", ""], items: ["ID", "Item", "Creator", "Price", "Sales", "Limited", "Status"], experiences: ["ID", "Experience", "Creator", "Genre", "Visits", "Status"], reports: ["ID", "Reported", "By", "Subject", "Comment", "Status"], codes: ["Code", "Gives", "Uses Left", "Created"] }[tab];
  const empty = !rows.length && <div className="bg-[#191a1f] border border-[#2a2c35] rounded-2xl p-8 text-center text-gray-300">No results.</div>;
  const show = (row) => {
    if (tab === "users") return <UserRow key={row.id} user={row} />;
    if (tab === "staff") return <StaffRow key={row.id} user={row} isOwner={isOwner} />;
    if (tab === "groups") return <GroupRow key={row.id} group={row} />;
    if (tab === "reports") return <ReportRow key={row.id} row={row} />;
    if (tab === "codes") return <CodeRow key={row.code} row={row} />;
    return <ListingRow key={row.id} row={row} kind={tab === "items" ? "item" : "experience"} />;
  };
  return (
    <>
    {tab === "codes" && <CodeForm />}
    {empty || (
    <div className="bg-[#191a1f] border border-[#2a2c35] rounded-2xl overflow-x-auto">
      <table className="w-full text-left">
        <thead><tr>{heads.map((h) => <th key={h} className="p-3 text-sm text-gray-400">{h}</th>)}</tr></thead>
        <tbody>{rows.map(show)}</tbody>
      </table>
    </div>
    )}
    </>
  );
}

export function BannerForm({ banner }) {
  const { run, pending, error } = useAction();
  return (
    <form className="max-w-xl flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); run(() => adminSetBanner(f)); }}>
      <label className="text-sm font-bold text-gray-300">Text<input name="text" maxLength={120} defaultValue={banner.text} className={`${input} mt-1 font-normal`} /></label>
      <label className="text-sm font-bold text-gray-300">Link<input name="link" maxLength={200} defaultValue={banner.link} placeholder="https://" className={`${input} mt-1 font-normal`} /></label>
      <p className="text-sm text-gray-400">Leave both empty to hide the banner.</p>
      {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
      <button disabled={pending} className={`${button.primary} w-fit`}>Save Banner</button>
    </form>
  );
}
