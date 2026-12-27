import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import TradeMaker from "./TradeMaker";
import { Empty } from "@/app/_roxel/cards";
import { canSeeInventory, getMe, getProfile, getTradable, toId } from "@/app/lib/data";

export const metadata = { title: "Trade" };

export default async function TradePage({ params }) {
  const id = toId((await params).id);
  const [me, them] = await Promise.all([getMe(), id && getProfile(id)]);
  if (!them) notFound();
  if (!me) redirect("/login");
  if (me.id === them.id) redirect("/trades");
  const allowed = me.plus && them.plus && await canSeeInventory(me, them);
  const why = !me.plus ? <>Trading needs Roxel Plus. <Link href="/upgrades/robux#plus" className="underline">Get Plus</Link></>
    : !them.plus ? <>{them.display_name} needs Roxel Plus before you can trade.</> : <>This user&apos;s inventory is private, so you can&apos;t trade with them.</>;
  const [mine, theirs] = allowed ? await Promise.all([getTradable(me.id), getTradable(them.id)]) : [[], []];
  return (
    <div className="max-w-[1046px] mx-auto px-4 xl:px-0 pt-5">
      <Link href="/trades" className="text-sm font-medium inline-flex items-center gap-2"><span aria-hidden="true">←</span>Back to Trades List</Link>
      {allowed
        ? <TradeMaker them={{ id: them.id, name: them.display_name, username: them.username }} mine={mine} theirs={theirs} balance={me.robux} />
        : <><h1 className="text-[26px] font-extrabold mt-1 mb-4">Trade with {them.display_name} <span className="text-gray-400">@{them.username}</span></h1><Empty>{why}</Empty></>}
    </div>
  );
}
