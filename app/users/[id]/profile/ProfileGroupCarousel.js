"use client";

import Link from "next/link";
import { useState } from "react";
import { GroupIcon } from "@/app/_roxel/cards";

export default function ProfileGroupCarousel({ groups, ownerId }) {
  const [index, setIndex] = useState(0);
  const group = groups[index];
  const move = (step) => setIndex((index + step + groups.length) % groups.length);
  return (
    <div className="flex relative group">
      <div className={`absolute h-[300px] max-w-5xl mx-auto w-full pointer-events-none ${groups.length > 1 ? "hidden group-hover:block group-focus-within:block" : "hidden"}`}>
        <div className="flex items-center justify-between h-full">
          <button
            type="button"
            aria-label="Previous group"
            onClick={() => move(-1)}
            className="
              w-12 h-12 bg-black bg-opacity-75 border-[1px] border-black inline-block rounded-full ml-4
              pointer-events-auto cursor-pointer
            "
          >‹</button>
          <button
            type="button"
            aria-label="Next group"
            onClick={() => move(1)}
            className="
              w-12 h-12 bg-black bg-opacity-75 border-[1px] border-black inline-block rounded-full mr-4
              pointer-events-auto cursor-pointer
            "
          >›</button>
        </div>
      </div>
      <div className=" px-32 flex items-center justify-center bg-neutral-900 h-[300px]">
        <GroupIcon group={group} className="w-[225px] h-[225px] rounded-lg" />
      </div>
      <div className="flex-grow flex flex-col bg-neutral-700 h-[300px] py-5 px-9">
        <div className="w-full font-bold text-white text-2xl pb-2 border-b-[1px] border-neutral-400"><Link href={`/groups/${group.id}`}>{group.name}</Link></div>
        <div className="w-full text-neutral-400 pt-2 line-clamp-4">{group.description || "No description."}</div>
        <div className="mt-auto flex">
          <div className="flex-grow w-1/2">
            <span className="text-neutral-400 font-medium">Members</span>
            <br />
            <span className="text-white">{group.members}</span>
          </div>
          <div className="flex-grow w-1/2">
            <span className="text-neutral-400 font-medium">Rank</span>
            <br />
            <span className="text-white">{group.owner_id === ownerId ? "Owner" : "Member"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}