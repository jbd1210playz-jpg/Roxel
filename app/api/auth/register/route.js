import { neon } from "@neondatabase/serverless";
import { hash } from "bcryptjs";
import { z } from "zod";

const Signup = z.object({
    username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Usernames are 3 to 20 letters, numbers or underscores."),
    password: z.string().min(6, "Password needs at least 6 characters.").max(72, "Password can be up to 72 characters."),
});

export async function POST(request) {
    try {
        const sql = neon(process.env.DATABASE_URL);
        const parsed = Signup.safeParse(await request.json());
        if (!parsed.success) {
            return new Response(JSON.stringify({ error: parsed.error.issues[0].message }), { status: 400 });
        }
        const { username, password } = parsed.data;

        const user = await sql`SELECT * FROM users WHERE lower(username) = lower(${username})`;
        if (user.length > 0) {
            return new Response(JSON.stringify({ error: 'Username already exists' }), { status: 400 });
        }

        const hashedPassword = await hash(password, 10);

        const genEmail = `${username}@users.roxel.local`;
        const resp = await sql`INSERT INTO users (username, password, email, display_name) VALUES (${username}, ${hashedPassword}, ${genEmail}, ${username}) RETURNING id, username`;

        return new Response(JSON.stringify(resp), { status: 200 });
    } catch (error) {
        if (error.code === "23505") {
            return new Response(JSON.stringify({ error: 'Username already exists' }), { status: 400 });
        }
        console.error(error);
        return new Response(JSON.stringify({ error: 'An error occurred' }), { status: 500 });
    }
}