// Talks to Roblox: whose account is this, who made an asset, and downloading assets. Server only.
// Downloads need ROBLOX_API_KEY, a Roblox Open Cloud key with the "legacy-asset:manage" permission.
import { gunzipSync } from "node:zlib";
import { RbxError, isRbx, readRbx } from "./rbxm.js";
import { build, plan } from "./model.js";

const MAX_FILE = 8 * 1024 * 1024;
const API = process.env.ROXEL_ROBLOX_MOCK; // tests only: a stand-in for Roblox
const at = (url) => (API ? `${API}/${url.slice(8)}` : url);
const bad = (message) => { throw new RbxError(message); };
const busy = () => bad("Roblox isn't answering right now. Try again in a minute.");

async function ask(url, options = {}) {
  const res = await fetch(at(url), { ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!res || res.status === 429 || res.status >= 500) busy();
  return { status: res.status, body: await res.json().catch(() => null) };
}

export async function findRobloxUser(username) {
  const { body } = await ask("https://users.roblox.com/v1/usernames/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }) });
  const user = body?.data?.[0];
  return user ? { id: user.id, name: user.name } : bad("There's no Roblox account with that username.");
}
export async function getRobloxAbout(id) {
  const { status, body } = await ask(`https://users.roblox.com/v1/users/${id}`);
  return status === 200 ? String(body?.description ?? "") : busy();
}

// Is this asset by one of these Roblox accounts, or by a group one of them owns?
async function checkMaker(id, accounts, groups) {
  const { status, body } = await ask(`https://economy.roblox.com/v2/assets/${id}/details`), maker = body?.Creator;
  if (status !== 200 || !maker) bad(`Roblox wouldn't say who made asset ${id}. It may be deleted or moderated.`);
  const who = String(maker.CreatorTargetId ?? maker.Id);
  if (maker.CreatorType === "Group") {
    if (!groups.has(who)) groups.set(who, ask(`https://groups.roblox.com/v1/groups/${who}`).then((r) => String(r.body?.owner?.userId ?? "")));
    if (accounts.includes(await groups.get(who))) return;
  } else if (accounts.includes(who)) return;
  bad(`Asset ${id} was made by "${String(maker.Name ?? "someone else").slice(0, 40)}" on Roblox, not you. You can only add items you made.`);
}

async function download(id, wantsPicture = false, inner = false) {
  const { status, body } = await ask(`https://apis.roblox.com/asset-delivery-api/v1/assetId/${id}`, { headers: { "x-api-key": process.env.ROBLOX_API_KEY } });
  if (status === 401) bad("Roblox refused Roxel's key. The site owner needs to check ROBLOX_API_KEY.");
  let url = null;
  try { url = new URL(body?.location); } catch {}
  if (!url) bad(`Roblox won't share asset ${id} with Roxel. If it's restricted, open it in the Creator Dashboard and change its access, or export it and upload the .obj or .glb instead.`);
  if (url.protocol !== "https:" || !/\.(rbxcdn|roblox)\.com$/.test(url.hostname)) busy();
  const res = await fetch(at(url.href), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!res?.ok) busy();
  const parts = []; let size = 0;
  for await (const part of res.body) { size += part.length; if (size > MAX_FILE) bad(`Asset ${id} is over 8 MB.`); parts.push(part); }
  let data = Buffer.concat(parts);
  if (data[0] === 0x1f && data[1] === 0x8b) { try { data = gunzipSync(data, { maxOutputLength: MAX_FILE }); } catch { bad(`Asset ${id} is damaged or over 8 MB.`); } }
  // A decal is a small Roblox file that points at the real picture.
  if (wantsPicture && !inner && isRbx(data)) {
    const decal = readRbx(data).find((o) => ["Decal", "Texture"].includes(o.class)), real = /(\d{1,18})\s*$/.exec(decal?.props.TextureContent || decal?.props.Texture || decal?.props.ColorMapContent || "")?.[1];
    return real ? download(real, true, true) : bad(`Asset ${id} isn't a picture.`);
  }
  return data;
}

// The whole job: a .rbxm in, a .glb out. accounts: the Roblox ids whose items are allowed.
export async function convertRbx(data, { accounts = [], body = false } = {}) {
  const planned = plan(data, { body }), ids = [...planned.meshes, ...planned.textures], files = new Map();
  if (ids.length) {
    if (ids.length > 12) bad("An item can use up to 12 meshes and textures.");
    if (!process.env.ROBLOX_API_KEY) bad("This file only holds links to a mesh on Roblox, and Roxel can't open those until the site owner adds ROBLOX_API_KEY. You can export the mesh and upload the .obj or .glb instead.");
    if (!accounts.length) bad("Connect the Roblox account that made this item first.");
    const groups = new Map();
    await Promise.all(ids.map((id) => checkMaker(id, accounts.map(String), groups)));
    await Promise.all(ids.map(async (id) => files.set(id, await download(id, planned.textures.includes(id)))));
  }
  return { ...planned, glb: await build(planned, files) };
}
