import Link from "next/link";
import { Suspense } from "react";
import Filters from "./Filters";
import RecordSearch from "../_roxel/RecordSearch";
import { Empty, ItemCard } from "../_roxel/cards";
import { commas, ITEM_TYPES } from "../lib/catalog";
import { getMe, getOwnedIds, getRecentSearches, searchItems } from "../lib/data";

export const metadata = { title: "Marketplace" };

const PRICE_RANGES = { free: [0, 0], "1-50": [1, 50], "51-150": [51, 150], "151-": [151, null] };
const text = (value) => (typeof value === "string" ? value.trim().slice(0, 60) : "");

export default async function CatalogPage({ searchParams }) {
  const params = await searchParams;
  const keyword = text(params.keyword);
  const page = Math.min(Math.max(parseInt(text(params.page), 10) || 1, 1), 1000);
  const [min, max] = PRICE_RANGES[text(params.price)] ?? [];
  const me = await getMe();
  const [{ items, total, pages }, owned, recent] = await Promise.all([
    searchItems({
      keyword, min, max, page, sort: text(params.sort), creator: text(params.creator),
      type: Object.hasOwn(ITEM_TYPES, text(params.type)) ? params.type : null, offSale: params.offsale === "1" || params.limited === "1", limited: params.limited === "1", style: text(params.style),
    }),
    getOwnedIds(me?.id),
    me ? getRecentSearches(me.id) : [],
  ]);
  const pageLink = (n) => `/catalog?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => typeof v === "string")), page: n })}`;

  return (
    <div className="px-4 md:px-6 pt-5 max-w-[1680px] mx-auto">
      {keyword && <RecordSearch keyword={keyword} />}
      <Suspense><Filters recent={recent.map((r) => r.keyword)} /></Suspense>
      <div className="text-sm text-gray-400 my-4" aria-live="polite">
        {commas(total)} {total === 1 ? "item" : "items"}{keyword && <> for “{keyword}”</>}
      </div>
      {items.length === 0 && <Empty>No items match. Try a different search or clear the filters.</Empty>}
      <div className="grid grid-cols-2 md:grid-cols-[repeat(auto-fill,minmax(146px,1fr))] gap-x-3 gap-y-6">
        {items.map((item) => <ItemCard key={item.id} item={item} owned={owned.has(item.id)} />)}
      </div>
      {pages > 1 && (
        <div className="flex justify-center items-center gap-4 mt-8 font-medium">
          {page > 1 && <Link href={pageLink(page - 1)}>‹ Previous</Link>}
          <span className="text-gray-400">Page {page} of {pages}</span>
          {page < pages && <Link href={pageLink(page + 1)}>Next ›</Link>}
        </div>
      )}
    </div>
  );
}
