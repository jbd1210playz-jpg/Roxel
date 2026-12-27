import Link from 'next/link';
import React from 'react';
import RobloxBadge from './RobloxBadge';
import Container from '@/app/Container';
import ProfileHero from './ProfileHero';
import ProfileActions, { More } from './ProfileActions';
import WornRow from './WornRow';
import { PlusIcon } from '@/app/_roxel/Rox';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCrown, faShieldHalved, faUser } from '@fortawesome/free-solid-svg-icons';
import { notFound } from 'next/navigation';
import Avatar from '@/app/_roxel/Avatar';
import { ExperienceCard, GroupCard, ItemCard, UserCard, roleIn } from '@/app/_roxel/cards';
import { backgroundStyle, profilePalette } from '@/app/lib/themes';
import { commas, compact } from '@/app/lib/catalog';
import {
  canSeeInventory, getCreations, getFavoriteExperiences, getGroups, getMe, getPeople, getProfile, getRelation, toId,
} from '@/app/lib/data';

export async function generateMetadata({ params }) {
  const id = toId((await params).id);
  return { title: (id && (await getProfile(id))?.display_name) || 'Profile' };
}

export default async function UserProfile({ params, searchParams }) {
  const id = toId((await params).id);
  const profileUser = id && await getProfile(id);
  if (!profileUser) notFound();

  const showCreations = (await searchParams).tab === 'creations';
  const me = await getMe();
  const isMe = me?.id === id;
  const [relation, friends, favorites, creations, groups, canSee] = await Promise.all([
    me && !isMe ? getRelation(me.id, id) : { friendship: 'none', follows: false },
    getPeople(id, 'friends', 9),
    getFavoriteExperiences(id, 6),
    showCreations ? getCreations(id) : null,
    getGroups({ userId: id }),
    canSeeInventory(me, profileUser),
  ]);

  const { page, vars } = profilePalette(profileUser.plus ? profileUser.theme.profile : '');
  const banner = profileUser.theme.banner || profileUser.theme.stage;
  const chip = (href, text, strong) => (
    <Link href={href} className={`rounded-full px-3 h-8 inline-flex items-center text-sm font-bold hover:no-underline hover:brightness-125 ${strong ? '' : 'text-gray-300'}`} style={{ backgroundColor: strong ? 'var(--pf-strong)' : 'var(--pf-panel)' }}>{text}</Link>
  );
  const tab = (href, text, on) => (
    <Link href={href} aria-current={on ? 'page' : undefined} className={`py-3 text-sm text-center font-bold border-b-2 -mb-px hover:no-underline ${on ? 'border-white' : 'border-transparent text-gray-300'}`}>{text}</Link>
  );

  return (
    <div className="max-w-[970px] mx-auto pt-6 px-3 lg:px-0" style={vars} data-profile={page ? '' : undefined}>
      {(page || (me?.plus && me.theme.profile && !me.theme.site)) && <style>{`body[class] .roxel-scroller.roxel-scroller{background:${page || '#121215'}}`}</style>}
      <ProfileHero skin={profileUser.skin_color} items={profileUser.worn} name={profileUser.display_name} style={backgroundStyle(banner)} />
      <div className="flex flex-wrap gap-x-3 gap-y-3 -mt-[21px] relative">
        <div className="relative w-32 h-32 shrink-0">
          <div className="w-32 h-32 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--pf-face)' }}>
            <Avatar view="head" skin={profileUser.skin_color} items={profileUser.worn} className="w-full h-full" label={profileUser.display_name} />
          </div>
          {profileUser.online && <span title="Online" className="absolute bottom-1 right-1 w-[26px] h-[26px] rounded-full bg-sky-500 flex items-center justify-center"><FontAwesomeIcon icon={faUser} className="text-xs" /></span>}
        </div>
        <div className="min-w-0 pt-[38px] leading-tight">
          <h1 className="text-[26px] font-extrabold flex items-center gap-2">
            <span className="truncate">{profileUser.display_name}</span>
            {profileUser.is_verified && <span className="icon-verified-large shrink-0" title="Verified" />}
            {profileUser.plus && <span title="Roxel Plus" className="shrink-0"><PlusIcon className="w-6 h-6" /></span>}
            {profileUser.is_admin && <span title={profileUser.is_owner ? 'Founder' : 'Admin'} className="shrink-0"><FontAwesomeIcon icon={profileUser.is_owner ? faCrown : faShieldHalved} className="text-lg text-gray-200" /></span>}
          </h1>
          <div className="text-sm">@{profileUser.username}</div>
        </div>
        <div className="md:ml-auto md:pt-[44px]"><ProfileActions userId={id} isMe={isMe} {...relation} canSee={canSee} /></div>
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        {chip(`/users/${id}/friends`, `${compact(profileUser.friends)} ${profileUser.friends === 1 ? 'Friend' : 'Friends'}`, true)}
        {chip(`/users/${id}/friends/followers`, `${compact(profileUser.followers)} ${profileUser.followers === 1 ? 'Follower' : 'Followers'}`)}
        {chip(`/users/${id}/friends/following`, `${compact(profileUser.following)} Following`)}
        {canSee && chip(`/users/${id}/inventory`, `${compact(profileUser.rap)} RAP`)}
      </div>
      <div className="mt-4 text-sm">
        <div className="line-clamp-2 whitespace-pre-wrap break-words">{profileUser.bio || 'No bio yet'}</div>
        <More bio={profileUser.bio} joined={profileUser.created_at} visits={profileUser.place_visits} reportId={isMe ? null : id} />
      </div>

      <div className="grid grid-cols-2 mt-6 border-b" style={{ borderColor: 'var(--pf-line)' }}>
        {tab(`/users/${id}/profile`, 'About', !showCreations)}
        {tab(`/users/${id}/profile?tab=creations`, 'Creations', showCreations)}
      </div>
      {showCreations && (
        <div className="mt-6">
          <div className="text-xl font-bold mb-2">Experiences</div>
          {creations.experiences.length === 0 && <div className="text-gray-400">No public experiences yet.</div>}
          <div className="flex flex-wrap gap-5">{creations.experiences.map((e) => <ExperienceCard key={e.id} experience={e} />)}</div>
          <div className="text-xl font-bold mt-6 mb-2">Avatar Items</div>
          {creations.items.length === 0 && <div className="text-gray-400">No items on sale yet.</div>}
          <div className="grid grid-cols-6 gap-4">{creations.items.map((item) => <ItemCard key={item.id} item={item} />)}</div>
        </div>
      )}
      {!showCreations && (
      <>
      <div className="mt-6">
        <h2 className="text-xl font-bold mb-3">Currently Wearing</h2>
        <WornRow items={profileUser.worn} />
      </div>

      <h2 className="mt-14 mb-4 text-xl font-bold"><Link href={`/users/${id}/friends`} className="hover:no-underline">Friends ({profileUser.friends})<span aria-hidden="true" className="ml-3">›</span></Link></h2>
      <div className="flex overflow-x-auto gap-[18px] md:pl-[18px]" style={{ scrollbarWidth: 'none' }}>
        {friends.length === 0 && <div className="text-gray-300">No friends yet.</div>}
        {friends.map((friend) => <div key={friend.id} className="shrink-0"><UserCard user={friend} /></div>)}
      </div>

      <h2 className="mt-14 mb-4 text-xl font-bold"><Link href={isMe ? '/my/groups' : `/search/groups`} className="hover:no-underline">Communities ({groups.length})<span aria-hidden="true" className="ml-3">›</span></Link></h2>
      <div className="flex flex-wrap gap-3 mb-14">
        {groups.length === 0 && <div className="text-gray-300">Not in any communities yet.</div>}
        {groups.map((g) => <GroupCard key={g.id} group={g} role={roleIn(g)} />)}
      </div>

      <div className="mt-3">
        <Container title="Favourites" href={`/users/${id}/favourites`}>
          {favorites.length === 0 && <div className="text-gray-400">No favorite experiences yet.</div>}
          <div className="grid grid-cols-6 gap-3">
            {favorites.map((e) => <ExperienceCard key={e.id} experience={e} />)}
          </div>
        </Container>
      </div>

      <div className="mt-3">
        <Container title="Roxel Badges" noSeeAll>
          {profileUser.is_admin
            ? <div className="grid grid-cols-6 gap-3 w-full"><RobloxBadge /></div>
            : <div className="text-gray-400">No badges yet.</div>}
        </Container>
      </div>

      <div className="mt-3">
        <Container title="Badges" noSeeAll>
          <div className="text-gray-400">No badges yet.</div>
        </Container>
      </div>

      <div className="mt-4">
        <Container
          title="Statistics"
          noSeeAll
        >
          <div className="bg-neutral-700 w-full p-3 flex">
            <div className="flex flex-col flex-1 text-center">
              <span className="text-gray-400 font-medium">Join Date</span>
              <span className="text-white font-bold">{new Date(profileUser.created_at).toLocaleDateString('en-US', { timeZone: 'UTC' })}</span>
            </div>
            <div className="flex flex-col flex-1 text-center">
              <span className="text-gray-400 font-medium">Place Visits</span>
              <span className="text-white font-bold">{commas(profileUser.place_visits)}</span>
            </div>
          </div>
        </Container>
      </div>
      </>
      )}
    </div>
  );
}