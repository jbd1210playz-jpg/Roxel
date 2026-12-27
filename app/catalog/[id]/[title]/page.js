import Link from "next/link";
import { notFound } from "next/navigation";
import BuyPanel, { ItemPreview } from "./BuyPanel";
import FavoriteButton from "@/app/_roxel/FavoriteButton";
import { ItemCard } from "@/app/_roxel/cards";
import Price from "@/app/_roxel/Rox";
import { ITEM_TYPES, commas, shortDate, typeName } from "@/app/lib/catalog";
import { getItem, getMe, getOwnedIds, searchItems, toId } from "@/app/lib/data";

export async function generateMetadata({ params }) {
  const id = toId((await params).id);
  return { title: (id && (await getItem(id))?.name) || "Item" };
}

export default async function ItemPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  const item = id && await getItem(id, me?.id);
  if (!item) notFound();
  const [{ items }, owned] = await Promise.all([searchItems({ type: ITEM_TYPES[item.type] ? item.type : null }), getOwnedIds(me?.id)]);
  const worn = me?.worn ?? [];

  return (
    <div className="max-w-[970px] mx-auto px-4 pt-6">
      <div className="text-sm text-gray-400 mb-3">
        <Link href="/catalog">Marketplace</Link> › {ITEM_TYPES[item.type] ? <Link href={`/catalog?type=${item.type}`}>{ITEM_TYPES[item.type].label}</Link> : typeName(item.type)}
      </div>
      <div className="grid md:grid-cols-[minmax(260px,420px)_minmax(0,1fr)] gap-6">
        <ItemPreview item={item} skin={me?.skin_color} worn={worn} />
        <div>
          <h1 className="!text-[32px] !leading-[1.3] !font-extrabold break-words">{item.name}</h1>
          <div className="text-gray-400 mt-1">
            By <Link href={`/users/${item.creator_id}/profile`} className="text-white">{item.creator_name}</Link>
            {item.creator_verified && <span className="icon-verified-small ml-1" title="Verified" />}
          </div>
          <div className="border-t border-gray-600 mt-4 pt-4 text-2xl font-bold"><Price price={item.price} onSale={item.on_sale} /></div>
          <div className="mt-4">
            <BuyPanel item={item} owned={item.owned} equipped={worn.some((w) => w.id === item.id)} balance={me ? me.robux : null} />
          </div>
          <dl className="grid grid-cols-[110px_1fr] lg:grid-cols-[150px_1fr] gap-y-3 mt-6 text-gray-200">
            <dt className="text-gray-400 font-medium">Type</dt><dd>{typeName(item.type)}</dd>
            {item.limited && <><dt className="text-gray-400 font-medium">Limited</dt><dd>{commas(item.limited - item.minted)} of {commas(item.limited)} copies left. People can trade it.</dd></>}
            <dt className="text-gray-400 font-medium">Sales</dt><dd>{commas(item.sales)}</dd>
            <dt className="text-gray-400 font-medium">Created</dt><dd>{shortDate(item.created_at)}</dd>
            <dt className="text-gray-400 font-medium">Description</dt><dd className="whitespace-pre-wrap break-words min-w-0">{item.description || "No description."}</dd>
          </dl>
          <div className="mt-6"><FavoriteButton key={String(item.favorited)} kind="item" id={item.id} favorited={item.favorited} count={item.favorites} /></div>
        </div>
      </div>
      <div className="font-bold text-xl mt-10 mb-3">Recommended</div>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
        {items.filter((i) => i.id !== item.id).slice(0, 6).map((i) => <ItemCard key={i.id} item={i} owned={owned.has(i.id)} />)}
      </div>
    </div>
  );
}
