// The Create page sends models here: Roblox .rbxm files, or .obj and .glb files with a texture.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, getMe } from "@/app/lib/data";
import { BadFile, MAX, prepare } from "@/app/lib/uploads";
import { RbxError } from "@/app/lib/rbx/rbxm";

export const maxDuration = 60;
const DAILY = 20, WAITING = 10;

const Form = z.object({
  name: z.string().trim().min(3, "Name needs at least 3 characters.").max(50, "Name can be up to 50 characters."),
  description: z.string().trim().max(1000, "Description can be up to 1,000 characters."),
  price: z.coerce.number().int("Price must be a whole number.").min(0, "Price can't be negative.").max(1000000, "Price can be up to 1,000,000."),
  type: z.enum(["hat", "hair", "face", "glasses", "back"], { message: "Pick where it goes." }),
  onSale: z.string().nullish(),
  mine: z.literal("on", { message: "Confirm that you made this item." }),
});
const reply = (status, body) => Response.json(body, { status });

export async function POST(request) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) return reply(403, { error: "Open the Create page and try again." });
  const me = await getMe();
  if (!me) return reply(401, { error: "Log in to do that." });
  const form = await request.formData().catch(() => null);
  if (!form) return reply(400, { error: "The upload didn't come through. Try again." });
  const parsed = Form.safeParse({ ...Object.fromEntries(["name", "description", "price", "type", "onSale", "mine"].map((k) => [k, form.get(k)])), description: form.get("description") ?? "" });
  if (!parsed.success) return reply(400, { error: parsed.error.issues[0].message });
  const item = parsed.data;
  try {
    const sql = db(), read = async (kind) => {
      const f = form.get(kind);
      if (!f || typeof f === "string" || !f.size) return null;
      if (f.size > MAX[kind]) throw new BadFile(`The ${kind} is too big. The limit is ${MAX[kind] / 1024 / 1024} MB.`);
      return Buffer.from(await f.arrayBuffer());
    };
    const [{ today, waiting }] = await sql`SELECT count(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS today, count(*) FILTER (WHERE review = 'pending')::int AS waiting FROM items WHERE creator_id = ${me.id} AND mesh_id IS NOT NULL`;
    if (!me.is_admin && today >= DAILY) throw new BadFile(`You can upload ${DAILY} items a day. Try again tomorrow.`);
    if (!me.is_admin && waiting >= WAITING) throw new BadFile(`You have ${WAITING} items waiting for review. Wait for those first.`);
    const mesh = await read("mesh"), texture = await read("texture");
    if (!mesh) throw new BadFile("Choose a model file.");
    const [{ roblox_id: account }] = await sql`SELECT roblox_id FROM users WHERE id = ${me.id}`;
    const model = await prepare("mesh", mesh, account ? [account] : []);
    if (!model.roblox && !texture) throw new BadFile("Add a texture. Only Roblox files bring their own.");
    const files = [model, ...(texture && !model.roblox ? [await prepare("texture", texture)] : [])], ids = [];
    for (const f of files) ids.push((await sql`INSERT INTO assets (mime, data) VALUES (${f.mime}, ${f.data}) RETURNING id`)[0].id);
    const live = Boolean(me.is_admin), wanted = item.onSale === "on", type = model.fixed ? model.type : item.type;
    await sql`WITH made AS (
        INSERT INTO items (name, description, type, style, color, color2, price, creator_id, mesh_id, texture_id, on_sale, removed, review, review_sale)
        VALUES (${item.name}, ${item.description}, ${type}, 'custom', '#b8bdc6', '#b8bdc6', ${item.price}, ${me.id}, ${ids[0]}::uuid, ${ids[1] ?? null}::uuid, ${live && wanted}, ${!live}, ${live ? null : "pending"}, ${wanted})
        RETURNING id, creator_id, removed
      ) INSERT INTO inventory (user_id, item_id) SELECT creator_id, id FROM made WHERE NOT removed`;
    revalidatePath("/", "layout");
    return reply(201, { ok: true, live, type });
  } catch (error) {
    if (error instanceof BadFile || error instanceof RbxError) return reply(400, { error: error.message });
    console.error("Upload failed:", error.message);
    return reply(500, { error: "Roxel couldn't save the item. Try again." });
  }
}
