// Gives an account access to /admin:   npm run db:admin -- <username>
import nextEnv from "@next/env";
import { neon } from "@neondatabase/serverless";

nextEnv.loadEnvConfig(process.cwd());
const username = process.argv[2];
if (!process.env.DATABASE_URL || !username) {
  console.error("Usage: npm run db:admin -- <username>   (DATABASE_URL must be set)");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const rows = await sql`UPDATE users SET is_admin = true, is_owner = is_owner OR NOT EXISTS (SELECT 1 FROM users WHERE is_owner) WHERE lower(username) = lower(${username}) RETURNING username, is_owner`;
if (!rows.length) {
  console.error(`No account called "${username}". Sign up on the site first.`);
  process.exit(1);
}
console.log(`${rows[0].username} is now ${rows[0].is_owner ? "the owner" : "an admin"}.`);
