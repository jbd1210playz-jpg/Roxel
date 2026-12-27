import Link from 'next/link';
import React from 'react';
import ProfileGroupCarousel from './ProfileGroupCarousel';
import RobloxBadge from './RobloxBadge';
import Container from '@/app/Container';
import AvatarPreviewer from './AvatarPreviewer';
import ProfilePreviousUsernames from './PreviousUsernames';
import { notFound } from 'next/navigation';
import Avatar from '@/app/_roxel/Avatar';
import FriendButtons from '@/app/_roxel/FriendButtons';
import { ExperienceCard, ItemCard, UserCard } from '@/app/_roxel/cards';
import { backgroundStyle } from '@/app/lib/themes';
import { commas, compact } from '@/app/lib/catalog';
import {
  getCreations, getFavoriteExperiences, getGroups, getMe, getPeople, getProfile, getRelation, toId,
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
  const [relation, friends, favorites, creations, groups] = await Promise.all([
    me && !isMe ? getRelation(me.id, id) : { friendship: 'none', follows: false },
    getPeople(id, 'friends', 9),
    getFavoriteExperiences(id, 6),
    showCreations ? getCreations(id) : null,
    getGroups({ userId: id }),
  ]);

  const isPremium = true;
  const isVerified = profileUser.is_verified;

  return (
    <div className="max-w-5xl mx-auto mt-4 px-3 md:px-0">
      <div className="section p-4" style={backgroundStyle(profileUser.theme.banner, { dim: true })}>
        <div className="flex flex-wrap gap-y-3">
          <div
            className="w-32 h-32 rounded-full overflow-hidden bg-[#656668]"
          >
            <Avatar view="head" skin={profileUser.skin_color} items={profileUser.worn} className="w-full h-full" label={profileUser.display_name} />
          </div>
          <div className="flex flex-col leading-tight ml-3">
            <div className="flex flex-grow-0 gap-2">
              <span className="text-[32px] font-extrabold">{profileUser.display_name}</span>
              {(isVerified && <span className="icon-verified-large mt-1" title="Verified Badge Icon" />)
              || (isPremium && <span className="icon-premium-profile mt-1" title="Premium Badge Icon" />)}
            </div>
            <span className="text-gray-400 text-sm">
              @{profileUser.username}
            </span>

            <div className="mt-auto font-medium flex flex-row">
              <Link href={`/users/${id}/friends`}>
                {compact(profileUser.friends)}
              </Link>
              {' '}
              <span className="text-sm font-normal text-gray-400 mr-3 ml-1">Friends</span>
              <Link href={`/users/${id}/friends/followers`}>
                {compact(profileUser.followers)}
              </Link>
              {' '}
              <span className="text-sm font-normal text-gray-400 mr-3 ml-1">Followers</span>
              <Link href={`/users/${id}/friends/following`}>
                {compact(profileUser.following)}
              </Link>
              {' '}
              <span className="text-sm font-normal text-gray-400 ml-1">Following</span>
            </div>
          </div>
          <div className="ml-auto self-end">
            {isMe
              ? <Link href="/my/account" className="border border-gray-400 rounded-lg px-4 py-2 font-medium hover:no-underline">Edit Profile</Link>
              : <FriendButtons userId={id} {...relation} canMessage={relation.friendship === 'friends'} />}
          </div>
        </div>
      </div>

      <div className="section mt-4 grid grid-cols-2 text-center font-medium">
        <Link href={`/users/${id}/profile`} className={`p-2 hover:no-underline ${showCreations ? 'hover-about-boxshadow' : 'about-boxshadow'}`}>
          About
        </Link>
        <Link href={`/users/${id}/profile?tab=creations`} className={`p-2 hover:no-underline ${showCreations ? 'about-boxshadow' : 'hover-about-boxshadow'}`}>
          Creations
        </Link>
      </div>
      {showCreations && (
        <div className="mt-4">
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
      <div className="mt-2">
        <span className="text-xl font-bold">About</span>
        <div className="text-gray-300 pb-5 border-b border-neutral-500 whitespace-pre-wrap break-words">
          {profileUser.bio || 'This user has not written anything yet.'}
        </div>
        <div className="flex text-sm pt-2">
          <ProfilePreviousUsernames usernames={[]} />
          <Link href={`/report-abuse/?userId=${id}`} className="ml-auto text-red-500 font-medium">
            Report Abuse
          </Link>
        </div>
      </div>

      <div className="mt-4">
        <AvatarPreviewer stage={profileUser.theme.stage} skin={profileUser.skin_color} items={profileUser.worn} />
      </div>

      <div className="mt-4">
        <Container title={`Friends (${profileUser.friends})`} href={`/users/${id}/friends`}>
          <div className="flex shrink-0 overflow-auto">
            {friends.length === 0 && <div className="text-gray-400">No friends yet.</div>}
            {friends.map((friend) => <div key={friend.id} className="mr-5 shrink-0"><UserCard user={friend} /></div>)}
          </div>
        </Container>
      </div>

      <div className="mt-2">
        <Container title="Groups" noSeeAll>
          { /* ^^ code custom right content (to replace see all). refer to roblox to understand */}
          {groups.length > 0 ? <ProfileGroupCarousel groups={groups} ownerId={id} /> : <div className="text-gray-400">Not in any groups yet.</div>}
        </Container>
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