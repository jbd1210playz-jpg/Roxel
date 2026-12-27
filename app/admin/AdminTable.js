"use client";

import Link from "next/link";
import Price from "../_roxel/Rox";
import { experienceHref, itemHref } from "../_roxel/cards";
import { button, input, useAction } from "../_roxel/ui";
import { commas, shortDate } from "../lib/catalog";
import { adminAdjustRox, adminSetFlag, adminSetListing } from "../lib/roxel-actions";

const cell = "p-3 align-middle";

function Toggle({ on, label, disabled, onClick }) {
  return <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`${on ? button.chipOn : button.chip} disabled:opacity-50`}>{label}</button>;
}

function UserRow({ user, myId }) {
  const { run, pending, error } = useAction();
  return (
    <tr className="border-t border-gray-600">
      <td className={cell}>{user.id}</td>
      <td className={cell}><Link href={`/users/${user.id}/profile`} className="font-bold">{user.display_name}</Link><div className="text-sm text-gray-400">@{user.username}</div></td>
      <td className={cell}>{shortDate(user.created_at)}</td>
      <td className={cell}>{commas(user.robux)}</td>
      <td className={cell}>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; run(() => adminAdjustRox({ userId: user.id, amount: form.amount.value }), () => form.reset()); }}>
          <input name="amount" type="number" placeholder="+ / −" aria-label={`Change Rox for ${user.username}`} className={`${input} w-24`} />
          <button disabled={pending} className={button.outline}>Apply</button>
        </form>
        {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
      </td>
      <td className={cell}>
        <div className="flex gap-2">
          <Toggle on={user.is_verified} label="Verified" disabled={pending} onClick={() => run(() => adminSetFlag({ userId: user.id, field: "verified", on: !user.is_verified }))} />
          <Toggle on={user.is_admin} label="Admin" disabled={pending || user.id === myId} onClick={() => run(() => adminSetFlag({ userId: user.id, field: "admin", on: !user.is_admin }))} />
        </div>
      </td>
    </tr>
  );
}

function ListingRow({ row, kind }) {
  const { run, pending, error } = useAction();
  const on = kind === "item" ? row.on_sale : row.is_public;
  return (
    <tr className="border-t border-gray-600">
      <td className={cell}>{row.id}</td>
      <td className={cell}><Link href={kind === "item" ? itemHref(row) : experienceHref(row)} className="font-bold">{row.name}</Link></td>
      <td className={cell}><Link href={`/users/${row.creator_id}/profile`}>{row.creator_name}</Link></td>
      <td className={cell}>{kind === "item" ? <Price price={row.price} /> : row.genre}</td>
      <td className={cell}>{commas(kind === "item" ? row.sales : row.visits)}</td>
      <td className={cell}>
        <Toggle on={on} label={kind === "item" ? "On Sale" : "Public"} disabled={pending} onClick={() => run(() => adminSetListing({ kind, id: row.id, on: !on }))} />
        {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
      </td>
    </tr>
  );
}

export default function AdminTable({ tab, rows, myId }) {
  const heads = { users: ["ID", "User", "Joined", "Rox", "Change Rox", "Status"], items: ["ID", "Item", "Creator", "Price", "Sales", "Status"], experiences: ["ID", "Experience", "Creator", "Genre", "Visits", "Status"] }[tab];
  if (!rows.length) return <div className="section rounded-lg p-8 text-center text-gray-300">No results.</div>;
  return (
    <div className="section rounded-lg overflow-x-auto">
      <table className="w-full text-left">
        <thead><tr>{heads.map((h) => <th key={h} className="p-3 text-sm text-gray-400">{h}</th>)}</tr></thead>
        <tbody>{rows.map((row) => (tab === "users" ? <UserRow key={row.id} user={row} myId={myId} /> : <ListingRow key={row.id} row={row} kind={tab === "items" ? "item" : "experience"} />))}</tbody>
      </table>
    </div>
  );
}
