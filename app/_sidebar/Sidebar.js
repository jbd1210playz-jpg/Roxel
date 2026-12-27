import Link from "next/link";
import SidebarItem, { AccountMenu } from "./SidebarItem";
import Avatar from "../_roxel/Avatar";
import Names from "../_roxel/Names";
import { PlusIcon } from "../_roxel/Rox";
import { getMe } from "../lib/data";
import { PLUS } from "../lib/catalog";

export default async function Sidebar() {
  const me = await getMe().catch(() => null);
  const mine = (page) => (me ? `/users/${me.id}/${page}` : "/login");
  const items = [
    ["/home", "Home", "home"], [mine("profile"), "Profile", "profile"], ["/upgrades/robux#plus", "Roxel Plus", "plus"], ["/my/messages", "Messages", "messages"],
    ["/users/friends", "Friends", "friends"], ["/my/avatar", "Avatar", "avatar"], [mine("inventory"), "Inventory", "inventory"], ["/trades", "Trade", "trade"], ["/drops", "Item Drop", "drops"],
    ...(new Date().getUTCMonth() === 11 ? [["/calendar", "Christmas Calendar", "calendar"]] : []), ["/my/groups", "Communities", "communities"], ["/support", "Donate & Support", "support"],
  ];
  return (
    <nav aria-label="Site" className="hidden md:block w-[230px] lg:w-[289px] shrink-0 h-[calc(100dvh-40px)] overflow-y-auto p-4" style={{ backgroundColor: "var(--app-page)", scrollbarWidth: "thin" }}>
      {me ? (
        <div className="flex items-center gap-3 mb-4">
          <Link href={mine("profile")} className="w-[60px] h-[60px] rounded-full overflow-hidden shrink-0" style={{ backgroundColor: "var(--pf-panel)" }}><Avatar view="head" skin={me.skin_color} items={me.worn} className="w-full h-full" label={me.display_name} /></Link>
          <div className="min-w-0 flex-1 leading-tight"><Names user={me} className="font-bold" /><div className="text-sm truncate">@{me.username}</div></div>
          <AccountMenu links={[[mine("profile"), "Profile"], ["/my/account", "Settings"], ["/transactions", "Transactions"], ["/logout", "Log Out"]]} />
        </div>
      ) : <Link href="/login" className="block rounded-lg text-center font-bold py-2 mb-4 hover:no-underline" style={{ backgroundColor: "var(--pf-strong)" }}>Log In</Link>}
      {!me?.plus && (
        <Link href="/upgrades/robux#plus" className="flex items-center gap-3 rounded-lg border px-3 py-2.5 mb-3 text-[13px] leading-tight font-bold hover:no-underline hover:brightness-110" style={{ backgroundColor: "var(--pf-panel)", borderColor: "var(--pf-line)" }}>
          <PlusIcon /><span className="flex-1">Join Plus to get {PLUS.weekly} Rox a week</span><span className="rounded-full bg-black bg-opacity-40 px-2 py-1 text-[11px]">New</span>
        </Link>
      )}
      <ul>{items.map(([href, name, icon]) => <SidebarItem key={name} href={href} icon={icon}>{name}</SidebarItem>)}</ul>
      {!me?.plus && (
        <div className="rounded-lg border p-3 mt-4 text-sm" style={{ backgroundColor: "var(--pf-panel)", borderColor: "var(--pf-line)" }}>
          <PlusIcon /><p className="my-2 font-medium">Trade, pick your color and get weekly Rox. Subscribe to Roxel Plus.</p><Link href="/upgrades/robux#plus" className="underline">Subscribe</Link>
        </div>
      )}
    </nav>
  );
}
