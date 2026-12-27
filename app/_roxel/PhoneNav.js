"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBagShopping, faChartSimple, faEllipsis, faHouse, faUser } from "@fortawesome/free-solid-svg-icons";

const MAIN = [["/home", "Home", faHouse], ["/charts", "Charts", faChartSimple], ["/catalog", "Shop", faBagShopping], ["/my/avatar", "Avatar", faUser]];
const MORE = [["/search/experiences", "Search"], ["/my/messages", "Messages"], ["/users/friends", "Friends"], ["/my/groups", "Communities"], ["/trades", "Trade"], ["/drops", "Item Drop"], ["/upgrades/robux", "Rox"], ["/create", "Create"], ["/transactions", "Transactions"], ["/redeem", "Redeem Codes"], ["/my/account", "Settings"], ["/info/help", "Help"]];

// Phones get a bottom bar in place of the sidebar.
export default function PhoneNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const tab = (on) => `flex-1 flex flex-col items-center gap-1 py-2 text-[11px] font-medium hover:no-underline ${on ? "text-white" : "text-gray-400"}`;
  return (
    <div className="md:hidden">
      {open && (
        <div className="fixed inset-0 z-40 bg-black bg-opacity-50" onClick={() => setOpen(false)}>
          <div className="absolute bottom-0 inset-x-0 bg-[#191a1f] border-t border-[#363a46] rounded-t-2xl p-4 pb-24 grid grid-cols-3 gap-2">
            {MORE.map(([href, name]) => <Link key={href} href={href} className="section rounded-lg py-4 text-center text-sm font-medium hover:no-underline">{name}</Link>)}
          </div>
        </div>
      )}
      <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-40 bg-[#191a1f] border-t border-[#2a2c35] flex pb-[env(safe-area-inset-bottom)]">
        {MAIN.map(([href, name, icon]) => <Link key={href} href={href} onClick={() => setOpen(false)} className={tab(path.startsWith(href))}><FontAwesomeIcon icon={icon} className="text-lg" />{name}</Link>)}
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={tab(open)}><FontAwesomeIcon icon={faEllipsis} className="text-lg" />More</button>
      </nav>
    </div>
  );
}
