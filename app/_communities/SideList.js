"use client";

import Link from "next/link";
import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import CreateCommunity from "./CreateCommunity";
import { GroupIcon } from "../_roxel/cards";

// The list of my communities, to the right of the sidebar on wide screens and above the page on small ones.
export default function SideList({ groups, current = null }) {
  const [text, setText] = useState("");
  const shown = groups.filter((g) => g.name.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <aside data-side aria-label="My communities" className={`p-5 border-r ${current ? "hidden lg:block" : ""}`} style={{ backgroundColor: "var(--pf-panel)", borderColor: "var(--pf-line)" }}>
      <div className="flex items-center mb-3"><h2 className="font-bold text-xl flex-1">Communities</h2><Link href="/my/groups" className="font-bold text-sm">See All</Link></div>
      <label className="flex items-center gap-3 rounded-full bg-white bg-opacity-10 h-9 px-4 mb-2.5"><FontAwesomeIcon icon={faMagnifyingGlass} className="text-sm text-gray-300" /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search My Communities" aria-label="Search my communities" className="bg-transparent outline-none text-sm flex-1 min-w-0 placeholder:text-gray-300" /></label>
      {shown.map((g) => (
        <Link key={g.id} href={`/groups/${g.id}`} aria-current={g.id === current ? "page" : undefined} className={`flex items-center gap-3 p-2 mb-1.5 rounded-lg hover:no-underline hover:bg-white hover:bg-opacity-5 ${g.id === current ? "bg-white bg-opacity-10" : ""}`}>
          <GroupIcon group={g} className="w-10 h-10 shrink-0" />
          <span className="min-w-0 text-sm leading-tight"><b className="flex items-center gap-1"><span className="truncate">{g.name}</span>{g.is_verified && <span className="icon-verified-small shrink-0" title="Verified" />}</b><span className="text-gray-300">{g.members} {g.members === 1 ? "member" : "members"}{g.owner_id === g.for_id && " · Owned"}</span></span>
        </Link>
      ))}
      {shown.length === 0 && <p className="text-sm text-gray-300 p-2">{groups.length ? "No matches." : "You're not in any communities yet."}</p>}
      <div className="border-t mt-3 pt-4" style={{ borderColor: "var(--pf-line)" }}><CreateCommunity /></div>
    </aside>
  );
}
