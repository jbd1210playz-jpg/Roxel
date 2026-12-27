import Link from "next/link";
import { notFound } from "next/navigation";
import { CommunityMenu, DeletePost, NewAnnouncement, ShoutBox } from "./Tools";
import SideList from "@/app/_communities/SideList";
import { ExperienceCard, GroupIcon, UserCard, roleIn } from "@/app/_roxel/cards";
import { shortDate } from "@/app/lib/catalog";
import { getGroup, getGroupExperiences, getGroupPosts, getGroups, getMe, toId } from "@/app/lib/data";
import { backgroundStyle } from "@/app/lib/themes";

export async function generateMetadata({ params }) {
  const id = toId((await params).id);
  return { title: (id && (await getGroup(id))?.name) || "Community" };
}

const SITES = { discord: "Discord", youtube: "YouTube", x: "X", tiktok: "TikTok", twitch: "Twitch" };

export default async function GroupPage({ params, searchParams }) {
  const id = toId((await params).id);
  const me = await getMe();
  const group = id && await getGroup(id, me?.id);
  if (!group) notFound();
  const page = Math.min(Math.max(parseInt((await searchParams).page, 10) || 1, 1), 1000);
  const [posts, found, mine] = await Promise.all([getGroupPosts(id), getGroupExperiences(id, page), me ? getGroups({ userId: me.id }) : []]);
  const games = found.slice(0, 6), staff = group.mine === "staff", owner = group.owner_id === me?.id;
  const me2 = group.people.find((p) => p.id === me?.id), links = Object.entries(group.links).filter(([, v]) => v);
  const chip = "rounded-full h-7 px-3 inline-flex items-center text-xs font-bold", title = "text-lg font-bold";

  return (
    <>
      {me && <SideList groups={mine} current={id} />}
      <div className="px-4 pt-7 max-w-[1002px] mx-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {group.cover_id ? <img src={`/api/assets/${group.cover_id}`} alt="" className="w-full aspect-[720/228] object-cover rounded-lg mb-5" /> : group.look.banner && <div className="h-32 rounded-lg mb-5" style={backgroundStyle(group.look.banner)} />}
        <div className="flex flex-wrap items-center gap-4">
          <GroupIcon group={group} className="w-32 h-32 shrink-0" />
          <div className="flex-1 min-w-[160px]">
            <h1 className="font-bold text-[27px] leading-tight break-words">{group.name}{group.is_verified && <span className="icon-verified-large inline-block ml-2" title="Verified" />}</h1>
            <div className="font-medium mt-1">By <Link href={`/users/${group.owner_id}/profile`}>{group.owner_name}</Link></div>
          </div>
          <CommunityMenu groupId={id} ownerId={group.owner_id} mine={group.mine} isOpen={group.is_open} isOwner={owner} signedIn={Boolean(me)} />
        </div>
        <div className="flex gap-2 mt-4">
          <span className={chip} style={{ backgroundColor: "var(--pf-strong)" }}>{group.members.toLocaleString("en-US")} {group.members === 1 ? "Member" : "Members"}</span>
          {me2 && <span className={chip} style={{ backgroundColor: "var(--pf-strong)" }}>{roleIn(group, me2.is_officer, me2.id)} Rank</span>}
        </div>
        <div className="mt-6 text-center font-bold text-sm pb-3 border-b-2 border-white">Home</div>

        <div className="flex items-center mt-5"><h2 className={`${title} flex-1`}>Announcements</h2>{staff && <NewAnnouncement groupId={id} />}</div>
        {posts.length === 0 && <p className="text-center text-gray-300 text-sm font-medium py-10">No announcements yet...</p>}
        {posts.map((p) => (
          <article key={p.id} className="rounded-lg p-4 mt-3" style={{ backgroundColor: "var(--pf-panel)" }}>
            <div className="flex items-center text-sm"><span className="flex-1"><Link href={`/users/${p.user_id}/profile`} className="font-bold">{p.display_name}</Link> <span className="text-gray-300">{shortDate(p.created_at)}</span></span>{staff && <DeletePost groupId={id} postId={p.id} />}</div>
            <p className="whitespace-pre-wrap break-words mt-1">{p.body}</p>
          </article>
        ))}

        <div className="flex items-center mt-8 mb-3"><h2 className={`${title} flex-1`}>Experiences</h2><span className="text-xs text-gray-300">{page > 1 ? <Link href={`?page=${page - 1}`} aria-label="Previous page">‹</Link> : "‹"} Page {page} {found.length > 6 ? <Link href={`?page=${page + 1}`} aria-label="Next page">›</Link> : "›"}</span></div>
        {games.length === 0 && <p className="text-gray-300 text-sm">No experiences yet.</p>}
        <div className="flex flex-wrap gap-4">{games.map((e) => <ExperienceCard key={e.id} experience={e} />)}</div>

        {(group.shout || staff) && <h2 className={`${title} mt-8 mb-3`}>Shout</h2>}
        {staff ? <ShoutBox groupId={id} text={group.shout} /> : group.shout && <p className="rounded-lg p-4 whitespace-pre-wrap break-words" style={{ backgroundColor: "var(--pf-panel)" }}>{group.shout}</p>}

        {group.description && <><h2 className={`${title} mt-8 mb-2`}>Description</h2><p className="text-gray-200 whitespace-pre-wrap break-words">{group.description}</p></>}
        {links.length > 0 && <div className="flex flex-wrap gap-2 mt-4">{links.map(([key, url]) => <a key={key} href={url} target="_blank" rel="noopener noreferrer nofollow" className={chip} style={{ backgroundColor: "var(--pf-panel)" }}>{SITES[key]}</a>)}</div>}

        <h2 className={`${title} mt-8 mb-3`}>Members</h2>
        <div className="flex flex-wrap gap-5">{group.people.map((u) => <UserCard key={u.id} user={u}><span className="text-xs text-gray-300 truncate">{roleIn(group, u.is_officer, u.id)}</span></UserCard>)}</div>
      </div>
    </>
  );
}
