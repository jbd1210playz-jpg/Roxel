// The other people in this game. Their spots arrive about once a second, so they glide between them.
import * as THREE from "three";
import { buildFigure, pose } from "../three/figure";
import { loadModels } from "../three/models";

function label(text, { bubble = false } = {}) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), font = `${bubble ? 600 : 800} 34px "Builder Sans", sans-serif`;
  g.font = font;
  const lines = [""];
  if (bubble) for (const word of text.split(" ")) { const next = `${lines.at(-1)} ${word}`.trim(); if (g.measureText(next).width > 440 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next; } else lines[0] = text;
  lines.length = Math.min(lines.length, 4);
  c.width = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 40; c.height = lines.length * 42 + 24;
  g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
  if (bubble) { g.fillStyle = "#ffffffee"; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 20); g.fill(); }
  lines.forEach((l, i) => { const y = 33 + i * 42; if (!bubble) { g.lineWidth = 7; g.lineJoin = "round"; g.strokeStyle = "#000b"; g.strokeText(l, c.width / 2, y); } g.fillStyle = bubble ? "#1d2024" : "#fff"; g.fillText(l, c.width / 2, y); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  s.scale.set(c.width * 0.0062, c.height * 0.0062, 1); s.center.set(0.5, 0);
  return s;
}
const drop = (s) => { s.removeFromParent(); s.material.map.dispose(); s.material.dispose(); };

export function makeCrowd(game, { sit }) {
  const people = new Map();
  let mine = null;
  const talk = (holder, group, text) => { if (holder.bubble) drop(holder.bubble); holder.bubble = label(text, { bubble: true }); holder.bubble.position.y = 2.15; holder.until = performance.now() + 6000; group.add(holder.bubble); };
  const quiet = (holder) => { if (holder?.bubble && performance.now() > holder.until) { drop(holder.bubble); holder.bubble = null; } };
  return {
    // list: [{ id, spot, name?, skin?, items? }]. Returns the ids that still need their looks.
    sync(list) {
      const here = new Set(list.map((p) => p.id));
      for (const [id, p] of people) if (!here.has(id)) { game.scene.remove(p.group); if (p.bubble) drop(p.bubble); drop(p.tag); people.delete(id); }
      for (const { id, spot, name, skin, items } of list) {
        let p = people.get(id);
        if (!p) {
          if (!name) continue;
          p = { group: new THREE.Group(), tag: label(name), at: new THREE.Vector3(spot.x, spot.y, spot.z), clock: 0, speed: 0 };
          p.tag.position.y = 1.86; p.group.add(p.tag); p.group.position.copy(p.at); game.scene.add(p.group); people.set(id, p);
          loadModels(items).then(() => { if (people.get(id) !== p) return; p.figure = buildFigure({ skin, items }); p.group.add(p.figure.group); }).catch(() => {});
        }
        p.from = p.group.position.clone(); p.at.set(spot.x, spot.y, spot.z); p.turn = spot.r; p.air = spot.a; p.pace = spot.s; p.t = 0;
        if (p.from.distanceTo(p.at) > 25) p.from.copy(p.at);
      }
    },
    known: () => [...people.keys()],
    say(id, text) { const p = people.get(id); if (p) talk(p, p.group, text); },
    sayMine(text) { mine ??= {}; talk(mine, game.player.figure.group, text); },
    update(dt, t) {
      quiet(mine);
      for (const p of people.values()) {
        quiet(p);
        p.t = Math.min(1, p.t + dt / 1.15);
        const before = p.group.position.clone();
        p.group.position.lerpVectors(p.from, p.at, p.t);
        if (!p.figure) continue;
        const moved = dt > 0 ? Math.hypot(p.group.position.x - before.x, p.group.position.z - before.z) / dt / game.WALK : 0;
        p.speed += (Math.min(1, moved) - p.speed) * Math.min(1, 8 * dt); p.clock += dt * (0.55 + p.speed * 0.55);
        const g = p.figure.group; g.rotation.y += Math.atan2(Math.sin(p.turn - g.rotation.y), Math.cos(p.turn - g.rotation.y)) * Math.min(1, 8 * dt);
        pose(p.figure, { t: p.clock, speed: p.speed, air: p.air && p.t < 1, sit });
      }
    },
  };
}
