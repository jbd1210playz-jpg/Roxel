"use client";

import { RoxIcon } from "../_roxel/Rox";
import { ErrorText, useAction } from "../_roxel/ui";
import { calendarRox } from "../lib/catalog";
import { openDoor } from "../lib/roxel-actions";

export default function Doors({ today, claimed }) {
  const { run, pending, error } = useAction();
  return (
    <>
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-3">
        {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
          const got = claimed.includes(day), now = day === today && !got;
          return (
            <button key={day} type="button" disabled={!now || pending} onClick={() => run(openDoor)} className={`aspect-square rounded-xl p-2 flex flex-col items-center justify-center ${now ? "bg-[#335fff] hover:brightness-110" : day < today && !got ? "opacity-40" : ""}`} style={now ? undefined : { backgroundColor: got ? "var(--pf-strong)" : "var(--pf-panel)" }}>
              <span className="text-2xl font-extrabold">{day}</span>
              <span className="text-xs font-bold flex items-center gap-1 mt-1">{got || now ? <><RoxIcon className="w-3.5 h-3.5" />{calendarRox(day)}</> : day < today ? "Missed" : "Closed"}</span>
              <span className="text-xs h-4">{got ? "Opened" : now ? (pending ? "Opening…" : "Open") : ""}</span>
            </button>
          );
        })}
      </div>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
