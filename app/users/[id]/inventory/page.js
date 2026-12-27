import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, ItemCard } from "@/app/_roxel/cards";
import { ITEM_TYPES } from "@/app/lib/catalog";
import { canSeeInventory, getInventory, getMe, getProfile, toId } from "@/app/lib/data";

export const metadata = { title: "Inventory" };

export default async function InventoryPage({ params, searchParams }) {
  const id = toId((await params).id);
  const [me, user] = await Promise.all([getMe(), id && getProfile(id)]);
  if (!user) notFound();
  const { type } = await searchParams;
  const visible = await canSeeInventory(me, user);
  const items = visible ? (await getInventory(user.id)).filter((i) => !type || i.type === type) : [];
  const tab = (key, name) => (
    <Link key={key} href={`/users/${user.id}/inventory${key && `?type=${key}`}`} className={`block px-4 py-2 font-medium hover:no-underline ${(type ?? "") === key ? "bg-white bg-opacity-10" : "hover:bg-white hover:bg-opacity-5"}`}>{name}</Link>
  );
  return (
    <div className="px-6 pt-5 max-w-6xl mx-auto">
      <h1 className="font-black text-3xl mb-4">{me?.id === user.id ? "My Inventory" : <><Link href={`/users/${user.id}/profile`}>{user.display_name}</Link>&apos;s Inventory</>}</h1>
      {!visible ? <Empty>This inventory is private.</Empty> : (
        <div className="flex flex-col md:flex-row gap-6">
          <div className="section md:w-48 h-fit shrink-0">{tab("", "All")}{Object.entries(ITEM_TYPES).map(([key, t]) => tab(key, t.label))}</div>
          <div className="flex-1 min-w-0">
            {items.length === 0 && <Empty>Nothing here yet.</Empty>}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">{items.map((item) => <ItemCard key={item.id} item={item} />)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
