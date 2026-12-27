import { Empty, ItemCard } from "../_roxel/cards";
import { commas } from "../lib/catalog";
import { getDrops, getMe, getOwnedIds } from "../lib/data";

export const metadata = { title: "Item Drop" };

export default async function DropsPage() {
  const me = await getMe();
  const [items, owned] = await Promise.all([getDrops(), getOwnedIds(me?.id)]);
  const open = items.filter((i) => i.on_sale && i.minted < i.limited), gone = items.filter((i) => !open.includes(i));
  const list = (rows) => <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-x-3 gap-y-6">{rows.map((i) => <div key={i.id}><ItemCard item={i} owned={owned.has(i.id)} /><div className="text-xs text-gray-300 mt-1">{commas(i.limited - i.minted)} of {commas(i.limited)} left</div></div>)}</div>;
  return (
    <div className="px-4 md:px-8 pt-8 max-w-[1400px]">
      <h1 className="font-extrabold text-[34px] mb-1">Item Drop</h1><p className="text-gray-300 mb-6">Limited items with numbered copies. When they&apos;re gone, you can only trade for them.</p>
      {open.length ? list(open) : <Empty>Nothing is dropping right now.</Empty>}
      {gone.length > 0 && <><h2 className="font-bold text-xl mt-10 mb-3">Past drops</h2>{list(gone)}</>}
    </div>
  );
}
