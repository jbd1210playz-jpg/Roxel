import Link from "next/link";
import Avatar, { ItemArt } from "./Avatar";
import Emblem from "./Emblem";
import ExperienceArt from "./ExperienceArt";
import Price from "./Rox";
import { compact, slugify } from "../lib/catalog";

export const itemHref = (item) => `/catalog/${item.id}/${slugify(item.name)}`;
export const experienceHref = (e) => `/games/${e.id}/${slugify(e.name)}`;

export const LimitedTag = ({ children }) => (
  <span className="absolute top-2 left-2 rounded-full bg-black bg-opacity-70 px-2 py-0.5 text-xs font-bold flex items-center gap-1"><Spark />{children}</span>
);
export const Spark = () => <svg viewBox="0 0 12 12" className="w-3 h-3" aria-hidden="true"><path d="M6 0Q6.6 5.4 12 6 6.6 6.6 6 12 5.4 6.6 0 6 5.4 5.4 6 0Z" fill="currentColor" /></svg>;

export function ItemCard({ item, owned = false }) {
  return (
    <div className="min-w-0">
      <Link href={itemHref(item)} className="hover:no-underline block">
        <div className="section rounded-lg aspect-square p-3 relative">
          <ItemArt item={item} className="w-full h-full" />
          {item.limited && <LimitedTag>{item.minted >= item.limited ? "Sold out" : "Limited"}</LimitedTag>}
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

export const GroupIcon = ({ group, className }) => <Emblem name={group.name} look={group.look} className={className} />;

export function GroupCard({ group }) {
  return (
    <Link href={`/groups/${group.id}`} className="w-[150px] hover:no-underline">
      <GroupIcon group={group} className="w-[150px] h-[150px] rounded-lg" />
      <div className="font-bold mt-1 truncate">{group.name}{group.is_verified && <span className="icon-verified-small ml-1" title="Verified" />}</div>
      <div className="text-xs text-gray-400">{group.members} {group.members === 1 ? "member" : "members"}</div>
    </Link>
  );
}

export function Empty({ children }) {
  return <div className="section rounded-lg p-8 text-center text-gray-300">{children}</div>;
}
