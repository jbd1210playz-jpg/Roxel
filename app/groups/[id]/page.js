import Link from "next/link";
import { notFound } from "next/navigation";
import JoinButton, { MemberTools, Shout } from "./JoinButton";
import { GroupIcon, UserCard } from "@/app/_roxel/cards";
import { button } from "@/app/_roxel/styles";
import { getGroup, getMe, toId } from "@/app/lib/data";
import { GROUP_LOOK, backgroundStyle } from "@/app/lib/themes";

export const metadata = { title: "Group" };

export default async function GroupPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  const group = id && await getGroup(id, me?.id);
  if (!group) notFound();
  const owner = group.owner_id === me?.id, staff = group.mine === "staff";
  const ranks = { owner: "Owner", officer: "Officer", member: "Member", ...group.ranks };
  const rankOf = (u) => (u.id === group.owner_id ? "owner" : u.is_officer ? "officer" : "member");
  const tools = (u) => {
    if (u.id === group.owner_id || !staff || u.id === me.id) return [];
    return owner ? [u.is_officer ? "demote" : "promote", "remove"] : u.is_officer ? [] : ["remove"];
  };

  return (
    <div className="px-6 pt-5 max-w-5xl mx-auto">
      <div className="section rounded-lg overflow-hidden">
        <div className="h-36" style={backgroundStyle(group.look.banner ?? GROUP_LOOK.banner)} />
        <div className="p-5 flex flex-wrap gap-5">
          <GroupIcon group={group} className="w-32 h-32 shrink-0 -mt-20" />
          <div className="flex-1 min-w-[200px]">
            <h1 className="font-black text-3xl break-words">{group.name}{group.is_verified && <span className="icon-verified-large inline-block ml-2" title="Verified" />}</h1>
            <div className="text-gray-300">By <Link href={`/users/${group.owner_id}/profile`} className="text-white">{group.owner_name}</Link></div>
            <div className="mt-2 font-medium">{group.members} <span className="text-gray-300 font-normal">{group.members === 1 ? "Member" : "Members"} · {group.is_open ? "Anyone can join" : "Ask to join"}</span></div>
          </div>
          {owner ? <Link href={`/groups/${id}/configure`} className={`${button.outline} h-fit hover:no-underline`}>Customize</Link> : <JoinButton groupId={group.id} mine={group.mine} isOpen={group.is_open} />}
        </div>
      </div>
      {(group.shout || staff) && (
        <div className="section rounded-lg p-4 mt-4">
          <div className="text-sm font-bold text-gray-300">Announcement</div>
          <p className="whitespace-pre-wrap break-words mt-1">{group.shout || "Nothing posted yet."}</p>
          {staff && <Shout groupId={group.id} text={group.shout} />}
        </div>
      )}
      <h2 className="font-bold text-xl mt-6 mb-2">About</h2>
      <p className="text-gray-300 whitespace-pre-wrap break-words">{group.description || "No description."}</p>
      {group.requests.length > 0 && (
        <>
          <h2 className="font-bold text-xl mt-6 mb-3">Requests to join</h2>
          <div className="flex flex-wrap gap-6">{group.requests.map((u) => <UserCard key={u.id} user={u}><MemberTools groupId={group.id} userId={u.id} actions={["accept", "remove"]} /></UserCard>)}</div>
        </>
      )}
      <h2 className="font-bold text-xl mt-6 mb-3">Members</h2>
      <div className="flex flex-wrap gap-6">
        {group.people.map((u) => <UserCard key={u.id} user={u}><span className="text-xs text-gray-400 truncate">{ranks[rankOf(u)]}</span><MemberTools groupId={group.id} userId={u.id} actions={tools(u)} /></UserCard>)}
      </div>
    </div>
  );
}
