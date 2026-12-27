"use client";

import Link from "next/link";
import Avatar3D from "@/app/_roxel/Avatar3D";
import { backgroundStyle } from "@/app/lib/themes";
import Avatar, { ItemArt } from "@/app/_roxel/Avatar";
import { itemHref } from "@/app/_roxel/cards";
import { useState } from "react";

export default function AvatarPreviewer({ skin, items, stage }) {
    const [avatarPreviewMode, setAvatarPreviewMode] = useState('3D');

    return (
        <>
        <span className="text-xl font-bold">Currently Wearing</span>
        <div className="grid md:grid-cols-2 mt-2">
          <div className="bg-neutral-900 h-[300px] flex flex-col relative" style={backgroundStyle(stage)}>
            <div className="max-w-lg w-full flex absolute z-10 right-0">
              <button
                type="button"
                className="w-12 ml-auto mr-3 mt-3 p-2 bg-white rounded-md text-black font-medium"
                onClick={() => setAvatarPreviewMode((avatarPreviewMode === '3D') ? '2D' : '3D')}
              >
                {(avatarPreviewMode === '3D') ? '2D' : '3D'}
              </button>
            </div>
            <div className="3d-container h-full w-full min-h-0 flex justify-center">
              {avatarPreviewMode === '3D' ? <Avatar3D skin={skin} items={items} className="w-full h-full" /> : <Avatar skin={skin} items={items} className="h-full py-2" />}
            </div>
          </div>
          <div className="bg-neutral-700 py-7">
            <div className="grid grid-cols-4 gap-4 px-5">
              {items.map((item) => (
                <Link key={item.id} href={itemHref(item)} title={item.name} className="w-[100px] h-[100px] rounded-lg bg-neutral-800 p-2">
                  <ItemArt item={item} className="w-full h-full" />
                </Link>
              ))}
              {items.length === 0 && <div className="col-span-4 text-gray-300">Not wearing any items.</div>}
            </div>
            <div className="pt-2 flex items-center justify-center">
              <span className="w-5 h-5 bg-gray-100 inline-block rounded-full" />
            </div>
          </div>
        </div>
        </>
    );
}