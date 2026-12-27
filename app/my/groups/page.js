import GroupForm from "./GroupForm";
import { Empty, GroupCard } from "@/app/_roxel/cards";
import { getGroups, getMe } from "@/app/lib/data";

export const metadata = { title: "Groups" };

export default async function GroupsPage() {
  const me = await getMe();
  const [mine, popular] = await Promise.all([me ? getGroups({ userId: me.id }) : [], getGroups({})]);
  return (
    <div className="px-6 pt-5 max-w-5xl mx-auto">
      <div className="flex items-center mb-4">
        <h1 className="font-black text-3xl flex-1">Groups</h1>
        <GroupForm signedIn={Boolean(me)} />
      </div>
      <h2 className="font-bold text-xl mb-3">My Groups</h2>
      {mine.length === 0 && <Empty>You&apos;re not in any groups yet.</Empty>}
      <div className="flex flex-wrap gap-5">{mine.map((g) => <GroupCard key={g.id} group={g} />)}</div>
      <h2 className="font-bold text-xl mt-8 mb-3">Popular Groups</h2>
      {popular.length === 0 && <Empty>No groups yet. Make the first one!</Empty>}
      <div className="flex flex-wrap gap-5">{popular.map((g) => <GroupCard key={g.id} group={g} />)}</div>
    </div>
  );
}
