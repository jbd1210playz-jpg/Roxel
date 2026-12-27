// Reads avatars/default.json and avatars/avatars.json, checks them, and copies it into the database.
//   node scripts/avatars.mjs   only checks the file (npm run avatars:check)
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isRbx } from "../app/lib/rbx/rbxm.js";
import { plan } from "../app/lib/rbx/model.js";
import { convertRbx } from "../app/lib/rbx/roblox.js";
import { BODY_PARTS, ITEM_TYPES } from "../app/lib/catalog.js";

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "avatars"), FILES = path.join(HERE, "files");
const PARTS = { head: "head", torso: "torso", leftArm: "armL", rightArm: "armR", leftLeg: "legL", rightLeg: "legR" }; // name in the file -> name on the figure
const MESHED = ["hat", "hair", "face", "glasses", "back"], MAX = 3 * 1024 * 1024, COLOR = /^#[0-9a-f]{6}$/i;
class Problem extends Error {}
let accounts = null; // the admins' Roblox accounts. Not known when only checking the file.
const need = (ok, message) => { if (!ok) throw new Problem(message); };
const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

async function open(name, kind) {
  need(typeof name === "string" && name, `The ${kind} has to be a file name.`);
  const full = path.resolve(FILES, name);
  need(full.startsWith(FILES + path.sep), `"${name}" has to be inside avatars/files.`);
  const real = await realpath(full).catch(() => null);
  need(real, `There is no file called "${name}" in avatars/files. Check the spelling and capital letters.`);
  need(real.startsWith(await realpath(FILES) + path.sep), `"${name}" has to be inside avatars/files.`);
  const data = await readFile(real).catch(() => null);
  need(data, `"${name}" can't be read. It has to be a file, not a folder.`);
  need(data.length <= MAX, `"${name}" is over 3 MB.`);
  const head = data.subarray(0, 12).toString("latin1");
  let mime = null;
  if (kind === "mesh") {
    if (isRbx(data)) { // turned into a .glb. Renamed .rbxm files are fine too.
      try {
        if (!accounts) { plan(data, { body: true }); return { mime: "model/gltf-binary", data: "", hash: "" }; }
        const { glb } = await convertRbx(data, { accounts, body: true });
        return { mime: "model/gltf-binary", data: glb.toString("base64"), hash: createHash("sha256").update("rbx1").update(data).digest("hex") };
      } catch (error) { throw new Problem(`"${name}": ${error.message}`); }
    }
    if (head.startsWith("glTF")) {
      let info = {};
      try { info = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString("utf8")); } catch { throw new Problem(`"${name}" is damaged. Export it again.`); }
      need(!(info.extensionsRequired ?? []).some((x) => /draco|meshopt|basisu/i.test(x)), `"${name}" is compressed. Export it again with compression turned off.`);
      need(info.meshes?.length, `"${name}" has no mesh in it.`);
      mime = "model/gltf-binary";
    } else {
      const text = data.toString("utf8");
      need(/^v\s+-?[\d.]/m.test(text) && /^f\s+\d/m.test(text), `"${name}" isn't a .glb or .obj file.`);
      mime = "text/plain";
    }
  } else {
    mime = head.startsWith("\x89PNG") ? "image/png" : head.startsWith("\xff\xd8\xff") ? "image/jpeg" : head.startsWith("RIFF") && head.slice(8) === "WEBP" ? "image/webp" : null;
    need(mime, `"${name}" has to be a PNG, JPG or WebP picture.`);
  }
  return { mime, data: data.toString("base64"), hash: createHash("sha256").update(data).digest("hex") };
}

async function readOne(a) {
  need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.id ?? "") && a.id.length <= 40, '"id" has to be small letters, numbers and dashes, like "my-knight".');
  need(typeof a.name === "string" && a.name.trim().length >= 1 && a.name.length <= 50, '"name" has to be 1 to 50 characters.');
  need(a.description === undefined || (typeof a.description === "string" && a.description.length <= 1000), '"description" can be up to 1,000 characters.');
  need(a.price === undefined || (Number.isInteger(a.price) && a.price >= 0 && a.price <= 1000000), '"price" has to be a whole number from 0 to 1,000,000.');
  const colors = a.colors ?? "#e8b48c";
  let skin;
  if (isObject(colors)) {
    for (const k of Object.keys(colors)) need(PARTS[k], `"${k}" isn't a body part. Use ${Object.keys(PARTS).join(", ")}.`);
    skin = Object.keys(BODY_PARTS).map((key) => colors[Object.keys(PARTS).find((k) => PARTS[k] === key)] ?? "#e8b48c");
  } else skin = [colors];
  for (const c of skin) need(COLOR.test(c), `"${c}" isn't a color. Write it like "#e8b48c".`);
  need(a.body === undefined || isObject(a.body), '"body" has to be in { }.');
  need(a.wear === undefined || Array.isArray(a.wear), '"wear" has to be a list in [ ].');

  const items = [], look = async (type, x, name) => {
    need(isObject(x), `${name} has to be in { }.`);
    const mesh = x.mesh === undefined ? null : await open(x.mesh, "mesh"), texture = x.texture === undefined ? null : await open(x.texture, "texture");
    need(!texture || mesh, `${name} has a texture but no mesh.`);
    for (const k of ["color", "color2"]) need(x[k] === undefined || COLOR.test(x[k]), `"${x[k]}" isn't a color. Write it like "#e8b48c".`);
    need(!items.some((i) => i.type === type), `There are two of "${type}". It can only wear one.`);
    items.push({ type, name, style: mesh ? "custom" : x.style, color: x.color ?? "#b8bdc6", color2: x.color2 ?? x.color ?? "#b8bdc6", mesh, texture });
  };
  for (const [k, x] of Object.entries(a.body ?? {})) {
    need(PARTS[k], `"${k}" isn't a body part. Use ${Object.keys(PARTS).join(", ")}.`);
    need(isObject(x) && x.mesh, `${k} needs a "mesh".`);
    await look(PARTS[k], x, `${a.name} ${BODY_PARTS[PARTS[k]]}`);
  }
  for (const x of a.wear ?? []) {
    need(isObject(x) && Object.hasOwn(ITEM_TYPES, x.type ?? ""), `"${x?.type}" isn't a type. Use ${Object.keys(ITEM_TYPES).join(", ")}.`);
    if (x.mesh === undefined) need(ITEM_TYPES[x.type].styles.includes(x.style), `"${x.style}" isn't a ${x.type} style. Use ${ITEM_TYPES[x.type].styles.join(", ")}.`);
    else need(MESHED.includes(x.type), `A ${x.type} can't use a mesh. Use a "style".`);
    need(x.name === undefined || (typeof x.name === "string" && x.name.trim() && x.name.length <= 50), 'An item "name" has to be 1 to 50 characters.');
    await look(x.type, x, x.name ?? `${a.name} ${ITEM_TYPES[x.type].one}`);
  }
  return { id: a.id, name: a.name.trim(), description: a.description ?? "", price: a.price ?? 0, skin: skin.join(",").toLowerCase(), items };
}

// Returns { avatars, problems }. One bad avatar doesn't stop the others.
export async function readAvatars() {
  const problems = [], avatars = [];
  let whole = true;
  const list = [];
  for (const file of ["default.json", "avatars.json"]) {
    const wrong = (problem) => { whole = false; problems.push({ avatar: file, id: null, problem }); };
    try {
      const found = JSON.parse(await readFile(path.join(HERE, file), "utf8")).avatars;
      if (Array.isArray(found)) list.push(...found.map((a) => [a, file])); else wrong('The file has to start with { "avatars": [');
    } catch (error) { wrong(error instanceof SyntaxError ? `The file has a typing mistake, often a missing or extra comma or quote. ${error.message}` : "The file is missing."); }
  }
  for (const [n, [a, file]] of list.entries()) {
    try {
      need(isObject(a), "Each avatar has to be in { }.");
      const starts = ["default", "default-2"].includes(a.id);
      need(starts === (file === "default.json"), file === "default.json" ? 'Only "default" and "default-2" go in this file. Put others in avatars.json.' : `"${a.id}" belongs in default.json.`);
      need(!starts || !a.price, "The default avatar has to be free.");
      const one = await readOne(a);
      need(!avatars.some((x) => x.id === one.id), "Another avatar already uses this id.");
      avatars.push(one);
    } catch (error) {
      if (!(error instanceof Problem)) throw error;
      problems.push({ avatar: String(a?.name ?? a?.id ?? `Number ${n + 1}`).slice(0, 60), id: typeof a?.id === "string" ? a.id : null, problem: error.message });
    }
  }
  return { avatars, problems, whole };
}

export async function syncAvatars(sql, creator, { retire = true } = {}) {
  accounts = (await sql`SELECT roblox_id FROM users WHERE is_admin AND roblox_id IS NOT NULL`).map((u) => u.roblox_id);
  const { avatars, problems, whole } = await readAvatars();
  const files = new Map();
  const keep = async (f) => {
    if (!f) return null;
    if (!files.has(f.hash)) {
      const [had] = await sql`SELECT id FROM assets WHERE hash = ${f.hash}`;
      files.set(f.hash, had?.id ?? (await sql`INSERT INTO assets (mime, data, hash) VALUES (${f.mime}, ${f.data}, ${f.hash}) ON CONFLICT (hash) DO UPDATE SET mime = assets.mime RETURNING id`)[0].id);
    }
    return files.get(f.hash);
  };
  for (const [place, a] of avatars.entries()) {
    const ids = [];
    for (const i of a.items) {
      const mesh = await keep(i.mesh), texture = await keep(i.texture);
      const [row] = await sql`INSERT INTO items (name, description, type, style, color, color2, price, on_sale, creator_id, mesh_id, texture_id, avatar_key)
        VALUES (${i.name}, ${`Part of the ${a.name} avatar.`}, ${i.type}, ${i.style}, ${i.color}, ${i.color2}, 0, false, ${creator}, ${mesh}, ${texture}, ${`${a.id}/${i.type}`})
        ON CONFLICT (avatar_key) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, style = EXCLUDED.style, color = EXCLUDED.color, color2 = EXCLUDED.color2, mesh_id = EXCLUDED.mesh_id, texture_id = EXCLUDED.texture_id
        RETURNING id`;
      ids.push(row.id);
    }
    await sql`INSERT INTO avatars (id, name, description, price, skin_color, item_ids, place) VALUES (${a.id}, ${a.name}, ${a.description}, ${a.price}, ${a.skin}, ${ids}, ${place})
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, price = EXCLUDED.price, skin_color = EXCLUDED.skin_color, item_ids = EXCLUDED.item_ids, place = EXCLUDED.place, active = true`;
  }
  // Only when the whole list could be read, so a typing mistake never takes avatars away. One with a mistake keeps its last good version.
  if (retire && whole) await sql`UPDATE avatars SET active = false WHERE NOT (id = ANY(${[...avatars, ...problems].map((a) => a.id).filter(Boolean)}))`;
  await sql`INSERT INTO settings (key, value) VALUES ('avatars', ${JSON.stringify({ at: new Date().toISOString(), problems })}::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  return { count: avatars.length, problems };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { avatars, problems } = await readAvatars();
  for (const p of problems) console.error(`✗ ${p.avatar}: ${p.problem}`);
  console.log(`${avatars.length} avatars are ready${problems.length ? `, ${problems.length} need fixing` : ""}.`);
  process.exit(problems.length ? 1 : 0);
}
