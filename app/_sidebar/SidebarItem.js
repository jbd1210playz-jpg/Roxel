"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRightArrowLeft, faCalendarDay, faChevronDown, faChildReaching, faCommentDots, faGift, faHandHoldingHeart, faHouse, faSuitcase, faUser, faUserGroup, faUsers } from "@fortawesome/free-solid-svg-icons";
import { PlusIcon } from "../_roxel/Rox";

const ICONS = { home: faHouse, profile: faUser, messages: faCommentDots, friends: faUserGroup, avatar: faChildReaching, inventory: faSuitcase, trade: faArrowRightArrowLeft, drops: faGift, calendar: faCalendarDay, communities: faUsers, support: faHandHoldingHeart };

export default function SidebarItem({ children, href, icon }) {
  const path = usePathname();
  const on = icon === "communities" ? path === href || path.startsWith("/groups/") : path === href.split("#")[0];
  return (
    <li>
      <Link href={href} aria-current={on ? "page" : undefined} className={`flex items-center gap-4 h-10 px-3 mb-2 rounded-lg font-bold hover:no-underline hover:bg-white hover:bg-opacity-5 ${on ? "bg-white bg-opacity-10" : ""}`}>
        <span className="w-6 flex justify-center text-lg">{icon === "plus" ? <PlusIcon className="w-[22px] h-[22px]" /> : <FontAwesomeIcon icon={ICONS[icon]} />}</span>{children}
      </Link>
    </li>
  );
}

export function AccountMenu({ links }) {
  const [open, setOpen] = useState(false), box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)} className="w-8 h-8"><FontAwesomeIcon icon={faChevronDown} className="text-sm" /></button>
      {open && <div className="absolute right-0 top-9 z-30 w-44 rounded-lg border py-1 shadow-xl" style={{ backgroundColor: "var(--pf-panel)", borderColor: "var(--pf-line)" }}>{links.map(([href, name]) => <a key={href} href={href} className="block px-4 py-2 font-medium hover:no-underline hover:bg-white hover:bg-opacity-10">{name}</a>)}</div>}
    </div>
  );
}
