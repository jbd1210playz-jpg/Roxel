import Link from "next/link";
import { redirect } from "next/navigation";
import TradeCard from "./TradeCard";
import { Empty } from "@/app/_roxel/cards";
import { button, input } from "@/app/_roxel/styles";
import { getMe, getPeople, getTrades } from "@/app/lib/data";

export const metadata = { title: "Trades" };

const BOXES = { inbound: "Inbound", outbound: "Outbound", completed: "Completed", inactive: "Inactive" };
const NONE = { inbound: "No one has sent you a trade yet.", outbound: "You have no open offers.", completed: "No completed trades yet.", inactive: "No declined or cancelled trades." };

export default async function TradesPage({ searchParams }) {
  const me = await getMe();
  if (!me) redirect("/login");
  const { box: raw } = await searchParams;
  const box = Object.hasOwn(BOXES, raw ?? "") ? raw : "inbound";
  const [trades, friends] = await Promise.all([getTrades(me.id, box), getPeople(me.id, "friends", 12)]);
  return (
    <div className="max-w-5xl mx-auto px-4 pt-5">
      <h1 className="font-black text-3xl">Trades</h1>
      <div className="flex flex-wrap gap-x-6 gap-y-3 items-end mt-4 mb-5 border-b border-[#33363b]">
        {Object.entries(BOXES).map(([key, name]) => <Link key={key} href={`/trades?box=${key}`} aria-current={box === key ? "page" : undefined} className={`pb-3 text-sm font-bold border-b-2 -mb-px hover:no-underline ${box === key ? "border-white" : "border-transparent text-gray-400"}`}>{name}</Link>)}
      </div>
      <div className="flex flex-col gap-4">
        {trades.length === 0 && <Empty>{NONE[box]}</Empty>}
        {trades.map((t) => <TradeCard key={t.id} trade={t} meId={me.id} />)}
      </div>
      <h2 className="font-bold text-xl mt-10 mb-3">Start a trade</h2>
      <form action="/search/users" className="flex gap-2 max-w-md mb-4"><input name="keyword" required placeholder="Find someone by username" aria-label="Find someone by username" className={input} /><button className={button.outline}>Search</button></form>
      <div className="flex flex-wrap gap-2">{friends.map((f) => <Link key={f.id} href={`/users/${f.id}/trade`} className={`${button.chip} hover:no-underline`}>Trade with {f.display_name}</Link>)}</div>
      <p className="text-gray-400 text-sm mt-3">You can also open anyone&apos;s profile, press ••• and pick Trade Items.</p>
    </div>
  );
}
