import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faBullhorn, faChild, faFlag, faGamepad, faGear, faHouse, faMagnifyingGlass, faTicket, faUser, faUserShield, faUsers } from "@fortawesome/free-solid-svg-icons";
import AdminTable, { BannerForm } from "./AdminTable";
import { commas } from "../lib/catalog";
import AvatarList from "./AvatarList";
import { getAdminData, getAvatarProblems, getAvatars, getBanner, getMe } from "../lib/data";
import { backgroundStyle } from "../lib/themes";

export const metadata = { title: "Admin" };

// tab: [name, icon, big number, two small numbers]
const TABS = {
  users: ["Users", faUser, "users", [["online", "Online now"], ["verified", "Verified"]]],
  staff: ["Staff & Roles", faUserShield, "staff", [["users", "Users"]]],
  items: ["Asset Moderation", faBars, "items", [["on_sale", "On sale"], ["purchases", "Purchases"], ["waiting", "To review"]]],
  experiences: ["Experiences", faGamepad, "experiences", [["public", "Public"]]],
  groups: ["Communities", faUsers, "groups", [["verified_groups", "Verified"]]],
  reports: ["Reports", faFlag, "reports", [["all_reports", "All time"]]],
  avatars: ["Avatars", faChild, "avatars", [["avatar_owners", "Owned by players"]]],
  codes: ["Codes", faTicket, "codes", [["redeemed", "Redeemed"]]],
  banner: ["Site Banner", faBullhorn, "users", [["online", "Online now"]]],
};

export default async function AdminPage({ searchParams }) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!me.is_admin && !me.is_owner) notFound();
  const params = await searchParams;
  const tab = Object.hasOwn(TABS, params.tab ?? "") ? params.tab : "users";
  const keyword = typeof params.keyword === "string" ? params.keyword.trim().slice(0, 60) : "";
  const page = Math.min(Math.max(parseInt(params.page, 10) || 1, 1), 10000);
  const { stats, rows, hasMore } = await getAdminData({ tab, keyword, page });
  const link = (n) => `/admin?${new URLSearchParams({ tab, keyword, page: n })}`;
  const [name, icon, big, small] = TABS[tab];
  const nav = "flex items-center gap-3 px-4 py-3 rounded-xl font-medium hover:no-underline whitespace-nowrap";

  return (
    <div className="fixed inset-0 z-50 bg-[#121215] flex flex-col">
      <header className="h-[62px] shrink-0 border-b border-[#2a2c35] flex items-center gap-4 px-4 md:px-6">
        <Link href="/home" className="shrink-0 md:w-[210px]"><Image src="/roxel-logo-dark.svg" width={118} height={30} alt="Roxel" /></Link>
        <form action="/admin" role="search" className="flex-1 max-w-xl relative">
          <input type="hidden" name="tab" value={tab === "staff" ? "staff" : "users"} />
          <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute left-4 top-3 text-gray-400" />
          <input key={keyword} name="keyword" defaultValue={["users", "staff"].includes(tab) ? keyword : ""} placeholder="Search for a user" aria-label="Search for a user" className="w-full bg-[#121215] border border-[#363a46] rounded-xl py-2 pl-11 pr-3 placeholder:text-gray-500" />
        </form>
        <Link href="/my/account" className="ml-auto text-gray-300 hidden sm:block"><FontAwesomeIcon icon={faGear} className="mr-2" />Account settings</Link>
      </header>
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        <nav aria-label="Admin" className="md:w-[234px] shrink-0 border-b md:border-b-0 md:border-r border-[#2a2c35] p-3 flex md:flex-col gap-1 overflow-x-auto">
          <Link href="/home" className={`${nav} text-gray-300`}><FontAwesomeIcon icon={faHouse} className="w-5" />Back to website</Link>
          <div className="hidden md:block border-t border-[#2a2c35] my-2" />
          {Object.entries(TABS).map(([key, [label, glyph]]) => (
            <Link key={key} href={`/admin?tab=${key}`} aria-current={tab === key ? "page" : undefined} className={`${nav} ${tab === key ? "bg-[#2a2d38] text-white" : "text-gray-300 hover:bg-[#202227]"}`}><FontAwesomeIcon icon={glyph} className="w-5" />{label}{key === "reports" && stats.reports > 0 && <span className="ml-auto bg-red-500 rounded-full px-2 text-xs font-bold text-white">{stats.reports}</span>}{key === "items" && stats.waiting > 0 && <span className="ml-auto bg-red-500 rounded-full px-2 text-xs font-bold text-white">{stats.waiting}</span>}</Link>
          ))}
        </nav>
        <main className="flex-1 min-w-0 overflow-y-auto p-5 md:p-10" style={{ ...backgroundStyle("grid"), backgroundColor: "#121215" }}>
          <h1 className="text-3xl font-black flex items-center gap-3">{name}<span className="bg-red-500 rounded-full px-3 py-1 text-sm font-bold">{me.is_owner ? "Founder" : "Admin"}</span></h1>
          <div className="bg-[#191a1f] border border-[#2a2c35] rounded-2xl mt-6 max-w-xl overflow-hidden">
            <div className="p-7">
              <div className="text-sm font-bold tracking-widest text-gray-400 uppercase"><FontAwesomeIcon icon={icon} className="mr-3" />{tab === "reports" ? "Open reports" : name}</div>
              <div className="text-5xl font-black tracking-wider mt-3">{commas(stats[big])}</div>
            </div>
            <div className="bg-[#202227] px-7 py-3 flex gap-8 text-sm">{small.map(([key, label]) => <span key={key}><b className="tracking-wider">{commas(stats[key])}</b> <span className="text-gray-400 uppercase tracking-wider ml-1">{label}</span></span>)}</div>
          </div>
          {!["users", "staff", "banner", "avatars"].includes(tab) && (
            <form action="/admin" className="mt-6 max-w-xl"><input type="hidden" name="tab" value={tab} /><input key={keyword} name="keyword" defaultValue={keyword} placeholder={`Search ${name.toLowerCase()}`} aria-label={`Search ${name}`} className="w-full bg-[#121215] border border-[#363a46] rounded-xl py-2 px-4 placeholder:text-gray-500" /></form>
          )}
          {tab === "staff" && <p className="text-gray-400 mt-6">{me.is_owner ? "Search for someone above to make them an admin." : "Only the founder can change staff."}</p>}
          <div className="mt-6">{tab === "avatars" ? <AvatarList avatars={await getAvatars()} state={await getAvatarProblems()} /> : tab === "banner" ? <BannerForm banner={await getBanner()} /> : <AdminTable tab={tab} rows={rows} isOwner={me.is_owner} />}</div>
          <div className="flex justify-center gap-6 mt-5 font-medium">
            {page > 1 && <Link href={link(page - 1)}>‹ Previous</Link>}
            {hasMore && <Link href={link(page + 1)}>Next ›</Link>}
          </div>
        </main>
      </div>
    </div>
  );
}
