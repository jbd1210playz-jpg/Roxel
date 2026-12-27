import Link from "next/link";
import { notFound } from "next/navigation";
import JoinButton from "./JoinButton";
import { GroupIcon, UserCard } from "@/app/_roxel/cards";
import { getGroup, getMe, toId } from "@/app/lib/data";

export const metadata = { title: "Group" };

export default async function GroupPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  const group = id && await getGroup(id, me?.id);
  if (!group) notFound();
  return (
    <div className="px-6 pt-5 max-w-5xl mx-auto">
      <div className="section p-5 flex gap-5">
        <GroupIcon group={group} className="w-32 h-32 rounded-lg shrink-0" />
        <div className="flex-1 min-w-0">
          <h1 className="font-black text-3xl break-words">{group.name}</h1>
          <div className="text-gray-400">By <Link href={`/users/${group.owner_id}/profile`} className="text-white">{group.owner_name}</Link></div>
          <div className="mt-3 font-medium">{group.members} <span className="text-gray-400 font-normal">{group.members === 1 ? "Member" : "Members"}</span></div>
        </div>
        {group.owner_id !== me?.id && <JoinButton groupId={group.id} joined={group.joined} />}
      </div>
      <h2 className="font-bold text-xl mt-6 mb-2">About</h2>
      <p className="text-gray-300 whitespace-pre-wrap break-words">{group.description || "No description."}</p>
      <h2 className="font-bold text-xl mt-6 mb-3">Members</h2>
      <div className="flex flex-wrap gap-6">{group.people.map((u) => <UserCard key={u.id} user={u} />)}</div>
    </div>
  );
}
