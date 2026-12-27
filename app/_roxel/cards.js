import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faThumbsUp, faUser } from "@fortawesome/free-solid-svg-icons";
import Names from "./Names";
import Avatar, { ItemArt } from "./Avatar";
import Emblem from "./Emblem";
import ExperienceArt from "./ExperienceArt";
import Price from "./Rox";
import { compact, slugify } from "../lib/catalog";

export const itemHref = (item) => `/catalog/${item.id}/${slugify(item.name)}`;
export const experienceHref = (e) => `/games/${e.id}/${slugify(e.name)}`;

export const Spark = () => <svg viewBox="0 0 12 12" className="w-3 h-3" aria-hidden="true"><path d="M6 0Q6.6 5.4 12 6 6.6 6.6 6 12 5.4 6.6 0 6 5.4 5.4 6 0Z" fill="currentColor" /></svg>;

export function ItemCard({ item, owned = false }) {
  return (
    <div className="min-w-0">
      <Link href={itemHref(item)} className="hover:no-underline block">
        <div className="section rounded-lg aspect-square p-3 relative transition hover:brightness-110">
          <ItemArt item={item} className="w-full h-full" />
          {item.limited && <span className="absolute bottom-0 left-0 rounded-bl-lg bg-[#0fa958] text-white font-black text-sm tracking-wide leading-none py-1 pl-1.5 pr-4 [clip-path:polygon(0_0,calc(100%-11px)_0,100%_100%,0_100%)]">LIMITED{item.mesh_id && <span className="text-[#ffe14d]"> U</span>}</span>}
          {owned && <span className="absolute top-2 left-2 bg-emerald-600 rounded px-2 text-xs font-medium">Owned</span>}
        </div>
        <div className="font-bold mt-2 text-sm leading-tight line-clamp-2">{item.name}</div>
      </Link>
      <div className="text-xs text-gray-400 truncate">
        By <Link href={`/users/${item.creator_id}/profile`} className="text-gray-100">@{item.creator_username}</Link>{item.creator_verified && <span className="icon-verified-small ml-0.5" title="Verified" />}
      </div>
      <div className="text-sm font-semibold text-gray-300 mt-1"><Price price={item.price} onSale={item.on_sale} /></div>
    </div>
  );
}

export function ExperienceCard({ experience }) {
  return (
    <div className="w-[150px] shrink-0">
      <Link href={experienceHref(experience)} className="hover:no-underline">
        <ExperienceArt experience={experience} className="w-[150px] h-[150px] rounded-lg" />
        <div className="font-semibold text-[15px] leading-5 mt-2 mb-1 line-clamp-2">{experience.name}</div>
        <div className="text-xs text-gray-400 font-semibold flex">
          <span className="icon-spritesheet-2 icon-thumbs-up mr-1" />
          {experience.rating ? `${experience.rating}%` : "--"}
          <span className="icon-spritesheet-2 icon-user-play ml-3 mr-1" />
          {compact(experience.playing)}
        </div>
      </Link>
    </div>
  );
}

export function UserCard({ user, children }) {
  return (
    <div className="flex flex-col text-center w-[90px]">
      <Link href={`/users/${user.id}/profile`}>
        <div className="w-[90px] h-[90px] rounded-full overflow-hidden " style={{ backgroundColor: "var(--pf-panel)" }}>
          <Avatar view="head" skin={user.skin_color} items={user.worn || []} className="w-full h-full" label={user.display_name} />
        </div>
        <Names user={user} plus={false} className="font-bold text-xs mt-1 justify-center" />
      </Link>
      {children}
    </div>
  );
}

// A wide card with a picture beside the names, for lists of people.
export function PersonCard({ user, children }) {
  return (
    <div className="section p-3.5 flex flex-col gap-3">
      <Link href={`/users/${user.id}/profile`} className="flex items-center gap-3.5 min-w-0 hover:no-underline">
        <span className="w-24 h-24 rounded-full overflow-hidden shrink-0" style={{ backgroundColor: "var(--pf-strong)" }}><Avatar view="head" skin={user.skin_color} items={user.worn || []} className="w-full h-full" label={user.display_name} /></span>
        <span className="min-w-0"><Names user={user} plus={false} className="font-semibold text-[15px]" />{user.username && <span className="block text-sm text-gray-400 truncate">@{user.username}</span>}</span>
      </Link>
      {children}
    </div>
  );
}

export function WideCard({ experience: e }) {
  return (
    <Link href={experienceHref(e)} className="min-w-0 hover:no-underline">
      <ExperienceArt experience={e} wide className="w-full aspect-video rounded-lg" />
      <div className="font-bold mt-2 truncate">{e.name}</div>
      <div className="text-xs font-bold text-gray-300 flex items-center gap-3 mt-1"><span><FontAwesomeIcon icon={faThumbsUp} className="mr-1.5" />{e.rating ? `${e.rating}%` : "Not rated"}</span><span><FontAwesomeIcon icon={faUser} className="mr-1.5" />{compact(e.active)} Active</span></div>
    </Link>
  );
}

export function GroupIcon({ group, className = "" }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (group.icon_id) return <img src={`/api/assets/${group.icon_id}`} alt={`${group.name} emblem`} className={`object-cover rounded-lg ${className}`} />;
  return <Emblem name={group.name} look={group.look} className={className} />;
}

// role: what the person whose profile this is on is in the community
export function GroupCard({ group, role }) {
  return (
    <Link href={`/groups/${group.id}`} className="w-[151px] hover:no-underline">
      <GroupIcon group={group} className="w-[151px] h-[151px]" />
      <div className="font-bold text-sm mt-2 truncate">{group.name}{group.is_verified && <span className="icon-verified-small ml-1" title="Verified" />}</div>
      <div className="text-sm text-gray-300 mt-1">{group.members.toLocaleString("en-US")} {group.members === 1 ? "Member" : "Members"}</div>
      {role && <div className="text-sm text-gray-300">{role}</div>}
    </Link>
  );
}

export const roleIn = (g, officer = g.officer, userId = g.for_id) => { const names = { owner: "Owner", officer: "Officer", member: "Member", ...g.ranks }; return names[g.owner_id === userId ? "owner" : officer ? "officer" : "member"]; };

export function Empty({ children }) {
  return <div className="section rounded-lg p-8 text-center text-gray-300">{children}</div>;
}
