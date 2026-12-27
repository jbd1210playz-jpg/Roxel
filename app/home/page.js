import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { UserCard, WideCard } from "../_roxel/cards";
import { getMe, getPeople, getProfile, getRecommended } from "../lib/data";

export const metadata = {
  title: "Home",
}

const more = "font-bold hover:no-underline";

export default async function Home() {
  const me = await getMe();
  const [games, friends, profile] = await Promise.all([getRecommended(), me ? getPeople(me.id, "friends", 12) : [], me && getProfile(me.id)]);
  return (
    <div className="px-4 md:px-8 pt-7 pb-6">
      <h1 className="font-extrabold mb-5">Home</h1>
      {me && (
        <>
          <div className="flex items-center mb-3"><h2 className="font-bold text-xl flex-1">Friends ({profile.friends})</h2><Link href={`/users/${me.id}/friends`} className={more}>See All →</Link></div>
          <div className="flex gap-3 overflow-x-auto mb-9 pb-1" style={{ scrollbarWidth: "none" }}>
            <Link href="/search/users" className="flex flex-col items-center w-[90px] shrink-0 hover:no-underline"><span className="w-[90px] h-[90px] rounded-full flex items-center justify-center text-4xl" style={{ backgroundColor: "var(--pf-panel)" }}><FontAwesomeIcon icon={faPlus} /></span><span className="font-bold text-xs mt-1">Add Friends</span></Link>
            {friends.map((f) => <div key={f.id} className="shrink-0"><UserCard user={f} /></div>)}
          </div>
        </>
      )}
      <div className="flex items-center mb-3"><h2 className="font-bold text-xl flex-1">Recommended For You</h2><Link href="/charts" className={more}>Browse Charts →</Link></div>
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1850px]:grid-cols-5 gap-x-4 gap-y-7">{games.map((e) => <WideCard key={e.id} experience={e} />)}</div>
    </div>
  );
}
