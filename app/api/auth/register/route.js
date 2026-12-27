import { neon } from "@neondatabase/serverless";
import { hash } from "bcryptjs";
import { z } from "zod";
import { INVITE } from "@/app/lib/catalog";

const Signup = z.object({
    username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Usernames are 3 to 20 letters, numbers or underscores."),
    birthday: z.string().date("Pick your birthday."),
    look: z.enum(["", "a", "b"]).default(""),
    invite: z.string().max(20).nullish(),
    password: z.string().min(15, "Password needs at least 15 characters.").max(72, "Password can be up to 72 characters."),
});

export async function POST(request) {
    try {
        const sql = neon(process.env.DATABASE_URL);
        const parsed = Signup.safeParse(await request.json());
        if (!parsed.success) {
            return new Response(JSON.stringify({ error: parsed.error.issues[0].message }), { status: 400 });
        }
        const { username, password, birthday, look, invite } = parsed.data;
        // The birthday itself is never stored. Under-13s start with friend requests and their inventory closed.
        const age = (Date.now() - new Date(birthday)) / 31557600000;
        if (age < 0 || age > 120) {
            return new Response(JSON.stringify({ error: 'Pick your real birthday.' }), { status: 400 });
        }
        const who = age < 13 ? 'nobody' : 'everyone';

        const user = await sql`SELECT * FROM users WHERE lower(username) = lower(${username})`;
        if (user.length > 0) {
            return new Response(JSON.stringify({ error: 'Username already exists' }), { status: 400 });
        }

        const hashedPassword = await hash(password, 10);

        const genEmail = `${username}.${crypto.randomUUID()}@users.roxel.local`; // unique for good, even if this username is changed and someone else takes it
        const resp = await sql`INSERT INTO users (username, password, email, display_name, friend_privacy, inventory_privacy, can_chat) VALUES (${username}, ${hashedPassword}, ${genEmail}, ${username}, ${who}, ${who}, ${age >= 13}) RETURNING id, username`;

        // Invite links pay both people. One person can earn from up to 50 invites.
        if (invite) {
            await sql`WITH host AS (
                SELECT id, (SELECT count(*) FROM users f WHERE f.invited_by = h.id) < ${INVITE.max}::int AS pays FROM users h WHERE lower(username) = lower(${invite}) AND password <> '!'
              ), friend AS (UPDATE users u SET invited_by = host.id, robux = u.robux + ${INVITE.friend}::int FROM host WHERE u.id = ${resp[0].id}
              ), reward AS (UPDATE users u SET robux = u.robux + ${INVITE.you}::int FROM host WHERE u.id = host.id AND host.pays)
              INSERT INTO transactions (user_id, kind, amount, note)
              SELECT ${resp[0].id}::int, 'reward', ${INVITE.friend}::int, 'Joined with an invite' FROM host
              UNION ALL SELECT id, 'reward', ${INVITE.you}::int, 'Invited a friend' FROM host WHERE pays`
              .catch((error) => console.error("Invite reward failed:", error.message));
        }

        // The look new players start with comes from avatars/default.json.
        const start = await sql`SELECT id, skin_color, item_ids FROM avatars WHERE id = ANY(${[look === 'b' ? 'default-2' : 'default', 'default']}) AND active ORDER BY id = ${look === 'b' ? 'default-2' : 'default'} DESC LIMIT 1`.catch(() => []);
        if (start.length) {
            await sql.transaction([
                sql`UPDATE users SET skin_color = ${start[0].skin_color} WHERE id = ${resp[0].id}`,
                sql`INSERT INTO avatar_owners (user_id, avatar_id) VALUES (${resp[0].id}, ${start[0].id})`,
                sql`INSERT INTO inventory (user_id, item_id) SELECT ${resp[0].id}::int, id FROM items WHERE id = ANY(${start[0].item_ids})`,
                sql`INSERT INTO equipped (user_id, slot, item_id) SELECT ${resp[0].id}::int, type, id FROM items WHERE id = ANY(${start[0].item_ids}) ON CONFLICT DO NOTHING`,
            ]).catch((error) => console.error("Default avatar failed:", error.message));
            return new Response(JSON.stringify(resp), { status: 200 });
        }

        // Without that file: free starter clothes. The gender choice only picks between two looks and isn't stored.
        const starter = ['Plain Tee', 'Blue Jeans', 'Friendly Smile', look === 'b' ? 'Everyday Cap' : 'Neat Bob'];
        await sql`WITH free AS (
            SELECT DISTINCT ON (name) id, type FROM items WHERE price = 0 AND name = ANY(${starter}) ORDER BY name, id
          ), owned AS (INSERT INTO inventory (user_id, item_id) SELECT ${resp[0].id}::int, id FROM free RETURNING item_id)
          SELECT count(*) FROM owned`.then(() => sql`INSERT INTO equipped (user_id, slot, item_id)
            SELECT v.user_id, i.type, i.id FROM inventory v JOIN items i ON i.id = v.item_id WHERE v.user_id = ${resp[0].id} ON CONFLICT DO NOTHING`)
          .catch((error) => console.error("Starter items failed:", error.message));

        return new Response(JSON.stringify(resp), { status: 200 });
    } catch (error) {
        if (error.code === "23505") {
            return new Response(JSON.stringify({ error: 'Username already exists' }), { status: 400 });
        }
        console.error(error);
        return new Response(JSON.stringify({ error: 'An error occurred' }), { status: 500 });
    }
}