// Lets the Discord bot put an item on sale. Needs ROXEL_API_KEY, the same value on both sides.
import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, toId } from "@/app/lib/data";
import { itemHref } from "@/app/_roxel/cards";

export const maxDuration = 30;

const MAX = { mesh: 3 * 1024 * 1024, texture: 3 * 1024 * 1024, icon: 2 * 1024 * 1024 };
const HOSTS = ["cdn.discordapp.com", "media.discordapp.net"]; // only fetch Discord uploads
const file = z.string().url().refine((u) => { const { protocol, hostname } = new URL(u); return protocol === "https:" && HOSTS.includes(hostname); }, "Files must be Discord attachments.");
const Item = z.object({
  name: z.string().trim().min(3, "Name needs at least 3 characters.").max(50, "Name can be up to 50 characters."),
  description: z.string().trim().max(1000).default(""),
  price: z.number().int().min(0, "Price can't be negative.").max(1000000, "Price can be up to 1,000,000."),
  type: z.enum(["hat", "hair", "face", "glasses", "back"]),
  mesh: file, texture: file, icon: file.nullish(),
  quantity: z.number().int().min(1, "The quantity has to be at least 1.").max(1000000, "The quantity can be up to 1,000,000.").nullish(), // copies, for a limited
});

const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const reply = (status, body) => Response.json(body, { status });
class BadFile extends Error {}

function sniff(kind, bytes) {
  const head = bytes.subarray(0, 12).toString("latin1");
  if (kind === "mesh") {
    if (head.startsWith("glTF")) return "model/gltf-binary";
    const text = bytes.toString("utf8");
    if (/^v\s+-?[\d.]/m.test(text) && /^f\s+\d/m.test(text)) return "text/plain";
    throw new BadFile("The mesh must be a .obj or .glb file.");
  }
  if (head.startsWith("\x89PNG")) return "image/png";
  if (head.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (head.startsWith("RIFF") && head.slice(8) === "WEBP") return "image/webp";
  throw new BadFile(`The ${kind} must be a PNG, JPG or WebP image.`);
}

async function download(kind, url) {
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(12000) }).catch(() => null);
  if (!res?.ok) throw new BadFile(`Couldn't download the ${kind} from Discord. Try again.`);
  const tooBig = new BadFile(`The ${kind} is too big. The limit is ${MAX[kind] / 1024 / 1024} MB.`);
  if (Number(res.headers.get("content-length")) > MAX[kind]) throw tooBig;
  const chunks = []; let size = 0;
  for await (const chunk of res.body) { size += chunk.length; if (size > MAX[kind]) throw tooBig; chunks.push(chunk); }
  const bytes = Buffer.concat(chunks);
  return { mime: sniff(kind, bytes), data: bytes.toString("base64") };
}

export async function POST(request) {
  const key = process.env.ROXEL_API_KEY;
  if (!key || key.length < 20) return reply(503, { error: "Set ROXEL_API_KEY (20 or more characters) on the website first." });
  if (!same(request.headers.get("authorization") ?? "", `Bearer ${key}`)) return reply(401, { error: "The bot's ROXEL_API_KEY doesn't match the website's." });
  const parsed = Item.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400, { error: parsed.error.issues[0].message });
  const item = parsed.data;
  try {
    const files = await Promise.all(["mesh", "texture", ...(item.icon ? ["icon"] : [])].map((kind) => download(kind, item[kind])));
    const sql = db();
    const ids = [];
    for (const f of files) ids.push((await sql`INSERT INTO assets (mime, data) VALUES (${f.mime}, ${f.data}) RETURNING id`)[0].id);
    const [made] = await sql`
      WITH made AS (
        INSERT INTO items (name, description, type, style, color, color2, price, creator_id, mesh_id, texture_id, icon_id, limited)
        SELECT ${item.name}, ${item.description}, ${item.type}, 'custom', '#b8bdc6', '#b8bdc6', ${item.price}::int, u.id, ${ids[0]}::uuid, ${ids[1]}::uuid, ${ids[2] ?? null}::uuid, ${item.quantity ?? null}::int
        FROM users u WHERE u.username = 'roxel' RETURNING id, name, creator_id, limited
      ), kept AS (INSERT INTO inventory (user_id, item_id) SELECT creator_id, id FROM made WHERE limited IS NULL)
      SELECT id, name FROM made`;
    if (!made) return reply(500, { error: "The official roxel account is missing. Run npm run db:setup." });
    revalidatePath("/catalog"); revalidatePath("/drops");
    return reply(201, { id: made.id, name: made.name, url: new URL(itemHref(made), request.url).href, icon: ids[2] ? new URL(`/api/assets/${ids[2]}`, request.url).href : null, creator: "Roxel", quantity: item.quantity ?? null });
  } catch (error) {
    if (error instanceof BadFile) return reply(400, { error: error.message });
    console.error("Item upload failed:", error.message);
    return reply(500, { error: "The website couldn't save the item. Try again." });
  }
}

// Anyone can ask how many copies of a limited are left: /api/items?id=12
export async function GET(request) {
  const id = toId(new URL(request.url).searchParams.get("id"));
  const [item] = id ? await db()`SELECT id, name, price, on_sale, limited, minted FROM items WHERE id = ${id} AND NOT removed` : [];
  if (!item) return reply(404, { error: "That item doesn't exist." });
  return reply(200, { id: item.id, name: item.name, price: item.price, onSale: item.on_sale && (!item.limited || item.minted < item.limited), quantity: item.limited, left: item.limited ? item.limited - item.minted : null });
}
