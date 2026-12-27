import { neon } from "@neondatabase/serverless";
import { hash } from "bcryptjs";
import { z } from "zod";

const Signup = z.object({
    username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Usernames are 3 to 20 letters, numbers or underscores."),
    birthday: z.string().date("Pick your birthday."),
    look: z.enum(["", "a", "b"]).default(""),
    password: z.string().min(15, "Password needs at least 15 characters.").max(72, "Password can be up to 72 characters."),
});

export async function POST(request) {
    try {
        const sql = neon(process.env.DATABASE_URL);
        const parsed = Signup.safeParse(await request.json());
        if (!parsed.success) {
            return new Response(JSON.stringify({ error: parsed.error.issues[0].message }), { status: 400 });
        }
        const { username, password, birthday, look } = parsed.data;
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

        const genEmail = `${username}@users.roxel.local`;
        const resp = await sql`INSERT INTO users (username, password, email, display_name, friend_privacy, inventory_privacy) VALUES (${username}, ${hashedPassword}, ${genEmail}, ${username}, ${who}, ${who}) RETURNING id, username`;

        // Free starter clothes. The gender choice only picks between two looks and isn't stored.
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