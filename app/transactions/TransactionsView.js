"use client";

import Link from "next/link";
import { useState } from "react";
import Dropdown from "../_roxel/Dropdown";
import { RoxIcon } from "../_roxel/Rox";
import { commas, shortDate } from "../lib/catalog";

const RANGES = { 1: "Past Day", 7: "Past 7 Days", 30: "Past 30 Days", 365: "Past Year" };
// Each row collects some kinds of transaction. Rows without kinds are for things Roxel doesn't have yet, so they stay at 0.
const IN = {
  currency: ["Currency Purchases"], sales: ["Sales of Goods", "sale"], creator: ["Creator Rewards"], community: ["Community Payouts", "payout"],
  commissions: ["Commissions"], rewards: ["Daily Rox & Rewards", "reward"], received: ["Rox Transfers Received", "transfer", "adjustment"],
};
const OUT = { purchases: ["Purchases", "purchase"], devex: ["Developer Exchange"], sent: ["Rox Transfers Sent", "transfer", "adjustment"] };
const TYPES = { summary: "Summary", ...Object.fromEntries(["currency", "purchases", "sales", "commissions", "community", "creator", "rewards", "received", "sent", "devex"].map((k) => [k, (IN[k] ?? OUT[k])[0]])) };
const EMPTY = "No transactions in this period.";

const Amount = ({ value, out }) => <span className="inline-flex items-center gap-1">{out && "-"}<RoxIcon className="w-[18px] h-[18px]" />{commas(Math.abs(value))}</span>;

function Table({ title, rows, out, sum, onView, children }) {
  const total = Object.keys(rows).reduce((all, key) => all + sum(key), 0);
  const cell = "py-2 px-2";
  return (
    <table className="w-full text-left mb-6">
      <thead><tr className="border-b" style={{ borderColor: "var(--pf-line)" }}><th className={cell}>{title}</th><th className={`${cell} w-[130px] md:w-[213px]`}>Amount</th></tr></thead>
      <tbody className="font-medium">
        {Object.entries(rows).map(([key, [name, ...kinds]]) => (
          <tr key={key}><td className={cell}>{name}{kinds.length > 0 && sum(key) !== 0 && <button type="button" aria-label={`View all ${name}`} onClick={() => onView(key)} className="ml-2 text-[11px] font-bold text-[#6d8dff]">View all</button>}</td><td className={cell}><Amount value={sum(key)} out={out} /></td></tr>
        ))}
        <tr className="font-bold"><td className={cell}>Total</td><td className={cell}><Amount value={total} out={out} /></td></tr>
        {children}
      </tbody>
    </table>
  );
}

export default function TransactionsView({ username, balance, transactions, totals, now }) {
  const [type, setType] = useState("summary");
  const [range, setRange] = useState("30");
  const match = (key, kind, incoming) => (key in IN ? incoming && IN[key].includes(kind, 1) : !incoming && OUT[key].includes(kind, 1));
  const sum = (key) => totals.filter((t) => match(key, t.kind, t.incoming)).reduce((all, t) => all + t[range], 0);
  const rows = type === "summary" ? [] : transactions.filter((t) => now - new Date(t.created_at) < range * 86400000 && t.amount !== 0 && match(type, t.kind, t.amount > 0));
  return (
    <div className="mt-6 max-w-[970px] mx-auto px-4 lg:px-0">
      <h1 className="text-[28px] font-extrabold leading-tight">My Transactions</h1>
      <div className="font-bold text-lg mt-1">{username}</div>
      <div className="flex items-center mt-1">
        <div className="font-bold text-lg flex items-center gap-1 flex-1">My Balance: <RoxIcon className="w-[18px] h-[18px]" />{commas(balance)}</div>
        <Link href="/upgrades/robux" className="bg-[#335fff] rounded-lg px-3 h-9 inline-flex items-center font-bold text-sm hover:no-underline hover:brightness-110">Buy Rox</Link>
      </div>
      <div className="flex flex-wrap gap-3 mt-3">
        <Dropdown showLabel label="Type of Transaction" value={type} options={TYPES} onChange={setType} />
        <Dropdown showLabel label="Date Range" value={range} options={RANGES} onChange={setRange} width="w-[200px]" />
      </div>
      <h2 className="font-bold text-lg mt-3 mb-2 px-1">{TYPES[type]}</h2>
      {type === "summary" ? (
        <>
          <Table title="Incoming Rox" rows={IN} sum={sum} onView={setType}><tr className="text-gray-500"><td className="py-2 px-2">Pending Rox</td><td className="py-2 px-2"><Amount value={0} /></td></tr></Table>
          <Table title="Outgoing Rox" rows={OUT} sum={sum} onView={setType} out />
        </>
      ) : rows.length === 0 ? <div className="py-8 text-center text-gray-300">{EMPTY}</div> : (
        <table className="w-full text-left">
          <thead><tr className="border-b" style={{ borderColor: "var(--pf-line)" }}>{["Date", "Details", "Amount"].map((h) => <th key={h} className="py-2 px-2">{h}</th>)}</tr></thead>
          <tbody className="font-medium">
            {rows.map((t) => <tr key={t.id}><td className="py-2 px-2 whitespace-nowrap">{shortDate(t.created_at)}</td><td className="py-2 px-2">{t.item_id ? <Link href={`/catalog/${t.item_id}`}>{t.item_name}</Link> : t.note}</td><td className="py-2 px-2"><Amount value={t.amount} out={t.amount < 0} /></td></tr>)}
          </tbody>
        </table>
      )}
    </div>
  );
}
