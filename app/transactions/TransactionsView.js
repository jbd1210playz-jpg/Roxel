"use client";

import Link from "next/link";
import { useState } from "react";
import { commas, shortDate } from "../lib/catalog";

const DAYS = { "Past Day": 1, "Past 7 Days": 7, "Past 30 Days": 30, "Past Year": 365 };
const KINDS = { Purchases: "purchase", "Sales of Goods": "sale", "Roxel Adjustments": "adjustment" };
const NAMES = { purchase: "Purchase", sale: "Sale", adjustment: "Adjustment" };

export default function TransactionsView({ username, balance, transactions, now }) {
  const [type, setType] = useState("Summary");
  const [range, setRange] = useState("Past 30 Days");
  const rows = transactions.filter((t) => now - new Date(t.created_at) < DAYS[range] * 86400000 && (type === "Summary" || t.kind === KINDS[type]));
  const total = (kind) => rows.filter((t) => t.kind === kind).reduce((sum, t) => sum + t.amount, 0);
  return (
    <div className="mt-4 max-w-7xl mx-auto">
      <div className="flex items-center">
        <div>
          <span className="text-2xl font-bold">My Transactions</span>
          <br />
          <span className="text-xl font-bold">{username}</span>
          <br />
          <span className="font-medium">
            My Balance:
            {' '}
            <span className="icon-spritesheet-5 icon-robux-small mr-1" />
            {commas(balance)}
          </span>
          { /* select options arent stylable. replace with tippy tooltips. revisit... */ }
          <div className="w-full mt-5 flex gap-3 text-neutral-400">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-neutral-400">Type of Transaction</span>
              <select className="bg-transparent font-medium border-[1px] border-neutral-400 rounded-lg p-2 mt-1" aria-label="Type of Transaction" value={type} onChange={(e) => setType(e.target.value)}>
                <option>Summary</option>
                <option>Currency Purchases</option>
                <option>Premium Payouts</option>
                <option>Group Payouts</option>
                <option>Premium Stipends</option>
                <option>Purchases</option>
                <option>Sales of Goods</option>
                <option>Earning from Trades</option>
                <option>Roxel Adjustments</option>
              </select>
            </div>

            <div className="flex flex-col">
              <span className="text-xs font-medium">Date Range</span>
              <select className="bg-transparent font-medium border-[1px] border-neutral-400 rounded-lg p-2 mt-1 pr-12" aria-label="Date Range" value={range} onChange={(e) => setRange(e.target.value)}>
                <option>Past Day</option>
                <option>Past 7 Days</option>
                <option>Past 30 Days</option>
                <option>Past Year</option>
              </select>
            </div>
          </div>
        </div>
        <Link
          href="/upgrades/robux"
          className="ml-auto bg-emerald-500 p-2 rounded-lg font-medium hover:no-underline"
        >
          Buy Rox
        </Link>
      </div>
      {type === "Summary" && (
        <div className="section rounded-lg grid grid-cols-3 text-center mt-6 p-4">
          {Object.keys(NAMES).map((kind) => (
            <div key={kind}><div className="text-sm text-gray-400 font-medium">{NAMES[kind]}s</div><div className="text-xl font-bold">{commas(total(kind))}</div></div>
          ))}
        </div>
      )}
      {rows.length === 0 && <div className="section rounded-lg p-8 text-center text-gray-300 mt-6">No transactions in this period.</div>}
      {rows.length > 0 && (
        <table className="section rounded-lg w-full text-left mt-6">
          <thead><tr>{["Date", "Type", "Details", "Amount"].map((h) => <th key={h} className="p-3 text-sm text-gray-400">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-gray-600">
                <td className="p-3">{shortDate(t.created_at)}</td>
                <td className="p-3">{NAMES[t.kind]}</td>
                <td className="p-3">{t.item_id ? <Link href={`/catalog/${t.item_id}`}>{t.item_name}</Link> : t.note}</td>
                <td className={`p-3 font-bold ${t.amount > 0 ? "text-emerald-400" : ""}`}>{t.amount > 0 && "+"}{commas(t.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}