import Link from "next/link";
import GameTabs from "./Tabs";
import React from "react";
import { notFound } from "next/navigation";
import ExperienceArt from "@/app/_roxel/ExperienceArt";
import FavoriteButton from "@/app/_roxel/FavoriteButton";
import { getExperience, getLeaderboard, getMe, toId } from "@/app/lib/data";


export async function generateMetadata({ params }) {
  const id = toId((await params).id);
  return { title: (id && (await getExperience(id, (await getMe())?.id))?.name) || "Experience" };
}

export default async function GamePage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  const experience = id && await getExperience(id, me?.id);
  if (!experience) notFound();
  const scores = await getLeaderboard(id);
  return (
    <div className="max-w-5xl px-4 md:px-0 md:ml-56 mt-5">
      <div className="flex flex-col lg:flex-row">
        <ExperienceArt experience={experience} wide className="w-full max-w-[640px] aspect-video shrink-0 bg-neutral-600" />
        <div className="mt-3 lg:mt-0 lg:ml-5 flex flex-col flex-grow min-w-0">
          <span className="text-3xl font-black break-words">{experience.name}</span>
          <span className=" text-gray-400 font-semibold">
            By
            <Link href={`/users/${experience.creator_id}/profile`} className="text-white ml-1">
              {experience.creator_name}
              {experience.creator_verified && <span className="icon-verified-small ml-1" title="Premium Badge Icon" />}
            </Link>
          </span>
          <span className="text-gray-400">
            All Ages
          </span>

          <div className="flex flex-col mt-auto">
            <Link
              href={`/play/${id}`}
              prefetch={false}
              aria-label={`Play ${experience.name}`}
              className="bg-emerald-500 w-full rounded-xl p-3 text-4xl text-center hover:no-underline hover:brightness-110"
            >
              ▶
            </Link>
            <div className="mt-3">
              <FavoriteButton key={String(experience.favorited)} kind="experience" id={experience.id} favorited={experience.favorited} count={experience.favorites} />
            </div>
          </div>
        </div>
      </div>

      <GameTabs experience={experience} />

      {scores.length > 0 && (
        <div className="mt-6">
          <div className="font-bold text-2xl mb-2">Top Scores</div>
          <ol className="section rounded-lg divide-y divide-gray-600">
            {scores.map((s, i) => <li key={s.id} className="flex p-3 gap-4"><span className="w-6 text-gray-400">{i + 1}</span><Link href={`/users/${s.id}/profile`} className="flex-1 font-medium truncate">{s.display_name}</Link><b>{s.best.toLocaleString("en-US")}</b></li>)}
          </ol>
        </div>
      )}

    </div>
  );
}