// The figure's animations. Each one writes joint angles for a moment in its cycle; the animator blends between them.
// To add one: add it to ANIMATIONS, then return its name from choose() or play it with { emote: "name" }.
// Angles are radians. arm/leg: [x, y, z] for the left side, the right side is mirrored where it says so.
export const HIP_HEIGHT = 0.785;
const rest = () => ({ hipY: 0, hips: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], armL: [0, 0, 0.045], armR: [0, 0, -0.045], legL: [0, 0, 0], legR: [0, 0, 0] });

// A stride: arms and legs swing against each other.
const stride = (rate, leg, arm, bounce, lean, twist) => (t) => {
  const p = rest(), s = Math.sin(t * rate), up = Math.abs(Math.cos(t * rate));
  p.hipY = up * bounce - bounce * 0.6; p.hips = [lean, twist * s, 0]; p.chest = [lean * 0.4, -twist * 1.7 * s, 0]; p.head = [-lean * 1.1, twist * 0.7 * s, 0.02 * s];
  p.legL = [-s * leg, 0, 0]; p.legR = [s * leg, 0, 0]; p.armL = [s * arm, 0, 0.06]; p.armR = [-s * arm, 0, -0.06];
  return p;
};

export const ANIMATIONS = {
  idle: (t) => { const p = rest(), b = Math.sin(t * 1.7); p.hipY = b * 0.002; p.chest = [b * 0.006, Math.sin(t * 0.5) * 0.02, 0]; p.head = [Math.sin(t * 0.43) * 0.03, Math.sin(t * 0.6) * 0.1, 0]; p.armL = [b * 0.02, 0, 0.05 + b * 0.012]; p.armR = [-b * 0.02, 0, -0.05 - b * 0.012]; return p; },
  walk: stride(7.6, 0.55, 0.5, 0.022, 0.03, 0.05),
  run: stride(10.8, 0.98, 1.15, 0.05, 0.13, 0.09),
  jump: () => { const p = rest(); p.hips = [-0.06, 0, 0]; p.chest = [-0.05, 0, 0]; p.head = [-0.12, 0, 0]; p.armL = [-2.75, 0, 0.2]; p.armR = [-2.75, 0, -0.2]; p.legL = [-0.5, 0, 0]; p.legR = [0.25, 0, 0]; return p; },
  fall: (t) => { const p = rest(), f = Math.sin(t * 13) * 0.12; p.hips = [0.08, 0, 0]; p.head = [0.18, 0, 0]; p.armL = [-0.35 + f, 0, 1.75 + f]; p.armR = [-0.35 - f, 0, -1.75 - f]; p.legL = [0.3 + f, 0, 0.06]; p.legR = [-0.3 - f, 0, -0.06]; return p; },
  land: () => { const p = rest(); p.hipY = -0.07; p.hips = [0.2, 0, 0]; p.chest = [0.12, 0, 0]; p.head = [-0.15, 0, 0]; p.legL = [-0.42, 0, 0.05]; p.legR = [0.12, 0, -0.05]; p.armL = [0.45, 0, 0.35]; p.armR = [0.45, 0, -0.35]; return p; },
  sit: (t) => { const p = ANIMATIONS.idle(t); p.legL = [-1.5, 0, 0]; p.legR = [-1.5, 0, 0]; p.armL = [-1.15, 0, 0.045]; p.armR = [-1.15, 0, -0.045]; return p; },
  wave: (t) => { const p = ANIMATIONS.idle(t); p.armR = [-0.15, 0, -2.5 - 0.3 * Math.sin(t * 9)]; return p; },
  push: () => { const p = rest(); p.hips = [0.15, 0, 0]; p.armL = [-1.55, 0, 0]; p.armR = [-1.55, 0, 0]; p.legL = [-0.35, 0, 0]; p.legR = [0.3, 0, 0]; return p; },
};

// Which animations a moving body needs, as weights that add up to 1. speed 1 = normal running pace.
export function choose({ speed = 0, air = false, rising = false, landed = 0, sit = false, emote = null } = {}) {
  if (emote && ANIMATIONS[emote]) return { [emote]: 1 };
  if (sit) return { sit: 1 };
  if (air) return rising ? { jump: 1 } : { fall: 1 };
  const go = Math.min(1, speed), ground = go < 0.04 ? { idle: 1 } : go < 0.5 ? { idle: 1 - go * 2, walk: go * 2 } : { walk: 2 - go * 2, run: go * 2 - 1 };
  if (landed <= 0) return ground;
  const out = { land: landed }; for (const k in ground) out[k] = ground[k] * (1 - landed);
  return out;
}

const PARTS = ["hips", "chest", "head", "armL", "armR", "legL", "legR"];
export function apply(joints, weights, t) {
  let hipY = 0; const sum = Object.fromEntries(PARTS.map((p) => [p, [0, 0, 0]]));
  for (const [name, w] of Object.entries(weights)) {
    if (w < 0.004) continue;
    const p = ANIMATIONS[name](t); hipY += p.hipY * w;
    for (const k of PARTS) for (let i = 0; i < 3; i++) sum[k][i] += p[k][i] * w;
  }
  joints.hips.position.y = HIP_HEIGHT + hipY;
  for (const k of PARTS) joints[k].rotation.set(...sum[k]);
}

// Remembers what a figure was doing, so changes ease in instead of snapping.
export class Animator {
  constructor(joints) { Object.assign(this, { joints, t: Math.random() * 9, now: { idle: 1 }, airborne: false, landed: 0 }); }
  update(dt, state) {
    this.t += dt * (state.speed > 1 && !state.air ? Math.min(1.5, state.speed) : 1);
    if (this.airborne && !state.air) this.landed = state.hard ? 1 : 0.55;
    this.airborne = Boolean(state.air); this.landed = Math.max(0, this.landed - dt * 5);
    const want = choose({ ...state, landed: this.landed }), quick = 1 - Math.exp(-(state.air ? 20 : 13) * dt);
    let total = 0;
    for (const k of new Set([...Object.keys(this.now), ...Object.keys(want)])) { const v = (this.now[k] ?? 0) + ((want[k] ?? 0) - (this.now[k] ?? 0)) * quick; if (v < 0.004) delete this.now[k]; else { this.now[k] = v; total += v; } }
    if (total) for (const k in this.now) this.now[k] /= total;
    apply(this.joints, this.now, this.t);
  }
  get doing() { return Object.entries(this.now).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "idle"; }
}
