import NoticeButton from "@/app/_roxel/NoticeButton";
import Link from "next/link";
import GameTabs from "./Tabs";
import React from "react";
import { notFound } from "next/navigation";
import ExperienceArt from "@/app/_roxel/ExperienceArt";
import FavoriteButton from "@/app/_roxel/FavoriteButton";
import { getExperience, getMe, toId } from "@/app/lib/data";


export async function generateMetadata({ params }) {
  const id = toId((await params).id);
  return { title: (id && (await getExperience(id, (await getMe())?.id))?.name) || "Experience" };
}

export default async function GamePage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  const experience = id && await getExperience(id, me?.id);
  if (!experience) notFound();
  return (
    <div className="max-w-5xl ml-56 mt-5">
      <div className="flex">
        <ExperienceArt experience={experience} wide className="w-[640px] h-[360px] shrink-0 bg-neutral-600" />
        <div className="ml-5 flex flex-col flex-grow min-w-0">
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
            <NoticeButton
              title="Play"
              notice="There is nothing to play here yet. Roxel experiences are listings only for now."
              className="bg-emerald-500 w-full rounded-xl p-3 text-4xl"
            >
              ▶
            </NoticeButton>
            <div className="mt-3">
              <FavoriteButton key={String(experience.favorited)} kind="experience" id={experience.id} favorited={experience.favorited} count={experience.favorites} />
            </div>
          </div>
        </div>
      </div>

      <GameTabs experience={experience} />

    </div>
  );
}