"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sendChat } from "@/app/lib/roxel-actions";

// Keeps this player in touch with everyone else in the game: who is here, where they are, and chat.
export default function useRoom({ experienceId, on, meId, run }) {
  const [people, setPeople] = useState([]), [chat, setChat] = useState([]), [muted, setMuted] = useState(() => new Set()), [ping, setPing] = useState(null), [offline, setOffline] = useState(false);
  const state = useRef({ after: 0, looks: new Map(), first: true, muted: new Set(), poke: () => {} });
  useEffect(() => { state.current.muted = muted; }, [muted]);

  useEffect(() => {
    if (!on) return undefined;
    const s = state.current;
    let gone = false, timer = 0, busy = false;
    const turn = async () => {
      clearTimeout(timer);
      if (gone || busy) return;
      const game = run.current;
      let wait = 3500;
      if (game && !document.hidden) {
        busy = true;
        const began = performance.now();
        try {
          const res = await fetch("/api/play/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ experienceId, after: s.after, known: [...s.looks.keys()].filter((k) => game.crowd.known().includes(k)), spot: game.spot() }) });
          if (!res.ok) throw new Error(String(res.status));
          const data = await res.json();
          if (gone) return;
          setPing(Math.round(performance.now() - began)); setOffline(false);
          for (const p of data.people) if (p.name) s.looks.set(p.id, p);
          game.crowd.sync(data.people);
          setPeople(data.people.map((p) => s.looks.get(p.id)).filter(Boolean));
          if (data.chat.length) {
            s.after = data.chat.at(-1).id;
            setChat((old) => [...old, ...data.chat].slice(-120));
            if (!s.first) for (const m of data.chat) if (m.channel === "here" && !s.muted.has(m.user)) { if (m.user === meId) game.crowd.sayMine(m.body); else { game.crowd.say(m.user, m.body); game.sounds.play("chat"); } }
          }
          s.first = false;
          if (data.people.length) wait = 1000;
        } catch { if (!gone) { setOffline(true); wait = 5000; } } finally { busy = false; }
      }
      if (!gone) timer = setTimeout(turn, wait);
    };
    s.poke = turn; timer = setTimeout(turn, 600);
    const leave = () => navigator.sendBeacon("/api/play/sync", new Blob([JSON.stringify({ experienceId, after: 0, known: [], leave: true, spot: { x: 0, y: 0, z: 0, r: 0, s: 0, a: false } })], { type: "application/json" }));
    window.addEventListener("pagehide", leave);
    return () => { gone = true; clearTimeout(timer); window.removeEventListener("pagehide", leave); leave(); };
  }, [on, experienceId, meId, run]);

  const say = useCallback(async (channel, body) => {
    const result = await sendChat({ experienceId, channel, body }).catch(() => ({ error: "Couldn't send that." }));
    if (!result?.error) state.current.poke();
    return result;
  }, [experienceId]);
  const mute = useCallback((ids, quiet) => setMuted((old) => { const next = new Set(old); for (const id of ids) if (quiet) next.add(id); else next.delete(id); return next; }), []);
  return { people, chat, muted, mute, say, ping, offline };
}
