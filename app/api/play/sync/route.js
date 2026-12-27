// Players in a game call this every second or so: it saves where they are and returns who else is there and new chat.
import { z } from "zod";
import { drawable } from "@/app/lib/catalog";
import { db, getChat, getHere, getMe } from "@/app/lib/data";

const n = z.number().finite().min(-100000).max(100000);
const Sync = z.object({ experienceId: z.number().int().positive(), after: z.number().int().min(0), known: z.array(z.number().int()).max(60), leave: z.boolean().optional(),
  spot: z.object({ x: n, y: n, z: n, r: n, s: z.number().min(0).max(2), a: z.boolean() }) });

export async function POST(request) {
  const parsed = Sync.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const me = await getMe();
  if (!me) return Response.json({ error: "Log in first" }, { status: 401 });
  const { experienceId, spot, after, known, leave } = parsed.data, sql = db();
  if (leave) { await sql`DELETE FROM presence WHERE user_id = ${me.id} AND experience_id = ${experienceId}`; return Response.json({ ok: true }); }
  const rows = await sql`INSERT INTO presence (user_id, experience_id, spot, seen)
    SELECT ${me.id}::int, id, ${JSON.stringify(spot)}::jsonb, now() FROM experiences WHERE id = ${experienceId} AND (is_public OR creator_id = ${me.id})
    ON CONFLICT (user_id) DO UPDATE SET experience_id = EXCLUDED.experience_id, spot = EXCLUDED.spot, seen = now() RETURNING user_id`;
  if (!rows.length) return Response.json({ error: "Not found" }, { status: 404 });
  const [here, chat] = await Promise.all([getHere(experienceId, me.id), me.can_chat ? getChat(experienceId, me.id, after) : []]);
  return Response.json({
    people: here.map((p) => ({ id: p.id, spot: p.spot, ...(!known.includes(p.id) && { name: p.display_name, username: p.username, friend: p.friend, skin: p.skin_color, items: p.worn.map(drawable) }) })),
    chat: chat.map((m) => ({ id: m.id, channel: m.channel, body: m.body, user: m.user_id, name: m.display_name })),
  });
}
