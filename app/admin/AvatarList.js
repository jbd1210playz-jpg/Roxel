"use client";

import Avatar from "../_roxel/Avatar";
import Price from "../_roxel/Rox";
import { commas } from "../lib/catalog";

export default function AvatarList({ avatars, state }) {
  return (
    <div className="max-w-5xl">
      <p className="text-gray-300 mb-5">Avatars come from <b>avatars/avatars.json</b> in the GitHub project. Add yours there, with its 3D files in <b>avatars/files</b>. The guide is in avatars/README.md.</p>
      {state?.problems?.length > 0 && (
        <div role="alert" className="bg-[#2a1618] border border-red-900 rounded-2xl p-5 mb-6">
          <div className="font-bold mb-2">These need fixing in the file</div>
          <ul className="space-y-2">{state.problems.map((p) => <li key={p.avatar + p.problem} className="break-words"><b>{p.avatar}</b>: {p.problem}</li>)}</ul>
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-4">
        {avatars.map((a) => (
          <div key={a.id} className={`bg-[#15161a] border border-[#26282e] rounded-2xl p-3 ${a.active ? "" : "opacity-50"}`}>
            <Avatar skin={a.skin_color} items={a.items} className="w-full aspect-square" label={a.name} />
            <div className="font-bold mt-2 truncate">{a.name}</div>
            <div className="text-sm text-gray-400 truncate">{a.id}</div>
            <div className="text-sm mt-1 flex justify-between gap-2"><Price price={a.price} /><span className="text-gray-400">{a.active ? `${commas(a.owners)} owned` : "Removed"}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
