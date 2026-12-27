"use client";

import { useState } from "react";
import Avatar from "@/app/_roxel/Avatar";
import Avatar3D from "@/app/_roxel/Avatar3D";

export default function ProfileHero({ skin, items, name, style }) {
  const [live, setLive] = useState(false);
  return (
    <div className="relative h-[220px] md:h-[300px] rounded-lg border overflow-hidden flex justify-center" style={{ borderColor: "var(--pf-line)", background: "var(--pf-hero)", ...style }}>
      {live ? <Avatar3D skin={skin} items={items} className="w-full h-full" label={name} /> : <Avatar skin={skin} items={items} className="h-full py-6" label={name} />}
      <button type="button" aria-label={live ? "Show the still picture" : "Show in 3D"} onClick={() => setLive(!live)} className="absolute top-3 right-3 w-12 h-12 rounded-lg font-bold hover:brightness-125" style={{ backgroundColor: "var(--pf-panel)" }}>{live ? "2D" : "3D"}</button>
    </div>
  );
}
