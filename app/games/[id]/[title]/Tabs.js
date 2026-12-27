"use client";

import { useState } from "react";
import { commas, compact, shortDate } from "@/app/lib/catalog";

export default function GameTabs({ experience }) {
  const [activeTab, setActiveTab] = useState('about');

  return (
    <div className="mt-5">
      <div className="section grid grid-cols-3 font-medium text-center">
        <div
          className={"p-2 " + (activeTab === 'about' ? 'about-boxshadow' : 'hover-about-boxshadow')}
          onClick={() => setActiveTab('about')}
        >
          About
        </div>
        <div
          className={"p-2 " + (activeTab === 'store' ? 'about-boxshadow' : 'hover-about-boxshadow')}
          onClick={() => setActiveTab('store')}  
        >
          Store
        </div>
        <div
          className={"p-2 " + (activeTab === 'servers' ? 'about-boxshadow' : 'hover-about-boxshadow')}
          onClick={() => setActiveTab('servers')}
        >
          Servers
        </div>
      </div>
      { activeTab === 'about' && (
      <div>
        <div className="font-bold text-xl mt-6 mb-1">Description</div>
        <p className="text-gray-300 whitespace-pre-wrap break-words">
          {experience.description || "No description."}
        </p>
        <div className="section rounded-[10px] w-fit py-2 px-3.5 text-[13px] font-semibold mt-3">
          Content Maturity <span className="ml-3 text-gray-300 font-medium">N/A</span>
        </div>

        <div className="mt-5 border-y border-gray-500 py-3 flex gap-x-4 overflow-x-auto">
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Active</span>
            <span className="text-white text-base">{commas(experience.playing)}</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Favorites</span>
            <span className="text-white text-base">{commas(experience.favorites)}</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Visits</span>
            <span className="text-white text-base">{compact(experience.visits)}</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Voice Chat</span>
            <span className="text-white text-base">Not Supported</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Camera</span>
            <span className="text-white text-base">Not Supported</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Created</span>
            <span className="text-white text-base">{shortDate(experience.created_at)}</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Updated</span>
            <span className="text-white text-base">{shortDate(experience.updated_at)}</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Server Size</span>
            <span className="text-white text-base">{experience.max_players}</span>
          </div>
          <div className="flex flex-col text-center flex-grow">
            <span className="text-sm font-semibold text-gray-400">Genre</span>
            <span className="text-white text-base">{experience.genre}</span>
          </div>
        </div>
      </div>
      )}
      {activeTab === 'store' && <p className="text-gray-400 mt-4">This experience has nothing for sale.</p>}
      {activeTab === 'servers' && <p className="text-gray-400 mt-4">No servers are running.</p>}
    </div>
  )
}