import Link from "next/link";
import SideList from "@/app/_communities/SideList";
import { Empty, GroupCard } from "@/app/_roxel/cards";
import { input } from "@/app/_roxel/styles";
import { getGroups, getMe } from "@/app/lib/data";

export const metadata = { title: "Communities" };

export default async function GroupsPage() {
  const me = await getMe();
  const [mine, popular] = await Promise.all([me ? getGroups({ userId: me.id }) : [], getGroups({})]);
  return (
    <>
      {me && <SideList groups={mine} />}
      <div className="px-6 pt-7 max-w-[1020px] mx-auto">
        <h1 className="font-extrabold text-3xl mb-4">Communities</h1>
        <form action="/search/groups" className="mb-6"><input name="keyword" placeholder="Search all communities" aria-label="Search all communities" className={input} /></form>
        {!me && <p className="mb-6"><Link href="/login" className="underline">Log in</Link> to join or create a community.</p>}
        <h2 className="font-bold text-xl mb-3">Popular</h2>
        {popular.length === 0 && <Empty>No communities yet. Make the first one!</Empty>}
        <div className="flex flex-wrap gap-x-3 gap-y-6">{popular.map((g) => <GroupCard key={g.id} group={g} />)}</div>
      </div>
    </>
  );
}
