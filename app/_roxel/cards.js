import Link from "next/link";
import Avatar, { ItemArt } from "./Avatar";
import ExperienceArt from "./ExperienceArt";
import Price from "./Rox";
import { compact, slugify } from "../lib/catalog";

export const itemHref = (item) => `/catalog/${item.id}/${slugify(item.name)}`;
export const experienceHref = (e) => `/games/${e.id}/${slugify(e.name)}`;

export function ItemCard({ item, owned = false }) {
  return (
    <div className="min-w-0">
      <Link href={itemHref(item)} className="hover:no-underline block">
        <div className="section rounded-lg aspect-square p-3 relative">
          <ItemArt item={item} className="w-full h-full" />
          {owned && <span className="absolute bottom-2 left-2 bg-emerald-600 rounded px-2 text-xs font-medium">Owned</span>}
        </div>
        <div className="font-bold mt-1 truncate">{item.name}</div>
      </Link>
      <div className="text-xs text-gray-400 truncate">
        By <Link href={`/users/${item.creator_id}/profile`} className="text-gray-100">{item.creator_name}</Link>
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
        <div className="font-bold mt-1 line-clamp-2">{experience.name}</div>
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
        <div className="w-[90px] h-[90px] rounded-full overflow-hidden bg-[#656668]">
          <Avatar view="head" skin={user.skin_color} items={user.worn || []} className="w-full h-full" label={user.display_name} />
        </div>
        <div className="font-medium text-xs mt-1 truncate">{user.display_name}</div>
      </Link>
      {children}
    </div>
  );
}

export function GroupIcon({ group, className = "" }) {
  const hue = (group.id * 67) % 360;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={group.name}>
      <rect width="100" height="100" fill={`hsl(${hue} 45% 32%)`} />
      <circle cx="50" cy="50" r="34" fill={`hsl(${(hue + 40) % 360} 60% 60%)`} />
      <text x="50" y="64" textAnchor="middle" fontSize="40" fontWeight="800" fill="#fff">{[...group.name][0].toUpperCase()}</text>
    </svg>
  );
}

export function GroupCard({ group }) {
  return (
    <Link href={`/groups/${group.id}`} className="w-[150px] hover:no-underline">
      <GroupIcon group={group} className="w-[150px] h-[150px] rounded-lg" />
      <div className="font-bold mt-1 truncate">{group.name}</div>
      <div className="text-xs text-gray-400">{group.members} {group.members === 1 ? "member" : "members"}</div>
    </Link>
  );
}

export function Empty({ children }) {
  return <div className="section rounded-lg p-8 text-center text-gray-300">{children}</div>;
}
