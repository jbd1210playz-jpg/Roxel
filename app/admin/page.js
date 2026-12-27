import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AdminTable from "./AdminTable";
import { commas } from "../lib/catalog";
import { getAdminData, getMe } from "../lib/data";
import { button, input } from "../_roxel/styles";

export const metadata = { title: "Admin" };

const TABS = { users: "Users", items: "Avatar Items", experiences: "Experiences", reports: "Reports", codes: "Codes" };

export default async function AdminPage({ searchParams }) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!me.is_admin) notFound();
  const params = await searchParams;
  const tab = Object.hasOwn(TABS, params.tab ?? "") ? params.tab : "users";
  const keyword = typeof params.keyword === "string" ? params.keyword.trim().slice(0, 60) : "";
  const page = Math.min(Math.max(parseInt(params.page, 10) || 1, 1), 10000);
  const { stats, rows, hasMore } = await getAdminData({ tab, keyword, page });
  const link = (n) => `/admin?${new URLSearchParams({ tab, keyword, page: n })}`;

  return (
    <div className="px-6 pt-5 max-w-6xl mx-auto">
      <h1 className="font-black text-3xl mb-4">Admin</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {Object.entries({ Users: stats.users, "Avatar Items": stats.items, Experiences: stats.experiences, Purchases: stats.purchases }).map(([name, value]) => (
          <div key={name} className="section rounded-lg p-4"><div className="text-gray-400 text-sm font-medium">{name}</div><div className="text-2xl font-bold">{commas(value)}</div></div>
        ))}
      </div>
      <div className="section grid grid-cols-5 font-medium text-center">
        {Object.entries(TABS).map(([key, name]) => (
          <Link key={key} href={`/admin?tab=${key}`} className={`p-2 hover:no-underline ${tab === key ? "about-boxshadow" : "hover-about-boxshadow"}`}>{name}</Link>
        ))}
      </div>
      <form className="flex gap-2 my-4" action="/admin">
        <input type="hidden" name="tab" value={tab} />
        <input key={`${tab}${keyword}`} name="keyword" defaultValue={keyword} placeholder={`Search ${TABS[tab].toLowerCase()}`} aria-label="Search" className={input} />
        <button className={button.outline}>Search</button>
      </form>
      <AdminTable tab={tab} rows={rows} myId={me.id} />
      <div className="flex justify-center gap-6 mt-5 font-medium">
        {page > 1 && <Link href={link(page - 1)}>‹ Previous</Link>}
        {hasMore && <Link href={link(page + 1)}>Next ›</Link>}
      </div>
    </div>
  );
}
