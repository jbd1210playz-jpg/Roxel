import Link from "next/link";
import { notFound } from "next/navigation";
import FriendButtons from "@/app/_roxel/FriendButtons";
import { Empty, PersonCard } from "@/app/_roxel/cards";
import { getMe, getPeople, getProfile, toId } from "@/app/lib/data";

export const metadata = { title: "Friends" };

const TABS = { friends: "Friends", following: "Following", followers: "Followers", requests: "Requests" };

export default async function FriendsPage({ params }) {
  const { id: rawId, kind: path = [] } = await params;
  const kind = path[0] ?? "friends";
  const id = toId(rawId);
  const [me, user] = await Promise.all([getMe(), id && getProfile(id)]);
  const mine = Boolean(me && user && me.id === user.id);
  if (!user || path.length > 1 || !Object.hasOwn(TABS, kind) || (kind === "requests" && !mine)) notFound();
  const people = await getPeople(user.id, kind);

  return (
    <div className="px-4 pt-6 max-w-[970px] mx-auto">
      <h1 className="font-black text-3xl mb-4">{mine ? "My Friends" : <><Link href={`/users/${user.id}/profile`}>{user.display_name}</Link>&apos;s Friends</>}</h1>
      <div className="section flex font-medium text-center mb-5">
        {Object.entries(TABS).filter(([key]) => key !== "requests" || mine).map(([key, name]) => (
          <Link key={key} href={`/users/${user.id}/friends${key === "friends" ? "" : `/${key}`}`} className={`p-2 flex-1 hover:no-underline ${kind === key ? "about-boxshadow" : "hover-about-boxshadow"}`}>{name}</Link>
        ))}
      </div>
      {people.length === 0 && <Empty>{kind === "requests" ? "No friend requests right now." : "Nobody here yet."}</Empty>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {people.map((person) => (
          <PersonCard key={person.id} user={person}>
            {mine && kind === "requests" && <FriendButtons compact userId={person.id} friendship="received" />}
          </PersonCard>
        ))}
      </div>
    </div>
  );
}
