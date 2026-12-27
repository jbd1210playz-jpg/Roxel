// Creates the tables Roxel needs and fills them with demo data.
// Safe to run again: it only adds what is missing and never deletes anything.
//   npm run db:setup
import nextEnv from "@next/env";
import { neon } from "@neondatabase/serverless";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL && process.argv.includes("--optional")) {
  console.warn("DATABASE_URL is not set, so database setup was skipped. The site needs it to work.");
  process.exit(0);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Copy .example.env to .env.local and fill it in.");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);

const schema = [
  `CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY,
    username text NOT NULL,
    password text NOT NULL,
    email text NOT NULL,
    display_name text,
    is_verified boolean NOT NULL DEFAULT false,
    robux integer NOT NULL DEFAULT 1000
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified boolean DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS robux integer DEFAULT 0`,
  `ALTER TABLE users ALTER COLUMN robux SET DEFAULT 1000`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS skin_color text NOT NULL DEFAULT '#e8b48c'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS inventory_privacy text NOT NULL DEFAULT 'everyone'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS friend_privacy text NOT NULL DEFAULT 'everyone'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now()`,
  `UPDATE users SET robux = 0 WHERE robux IS NULL`,
  `UPDATE users SET display_name = username WHERE display_name IS NULL OR display_name = ''`,

  `CREATE TABLE IF NOT EXISTS items (
    id serial PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    type text NOT NULL CHECK (type IN ('hat','hair','face','shirt','pants','back')),
    style text NOT NULL,
    color text NOT NULL,
    color2 text NOT NULL,
    price integer NOT NULL DEFAULT 0 CHECK (price >= 0),
    on_sale boolean NOT NULL DEFAULT true,
    creator_id integer NOT NULL REFERENCES users(id),
    sales integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS inventory (
    user_id integer NOT NULL REFERENCES users(id),
    item_id integer NOT NULL REFERENCES items(id),
    acquired_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, item_id)
  )`,
  `CREATE TABLE IF NOT EXISTS equipped (
    user_id integer NOT NULL,
    slot text NOT NULL,
    item_id integer NOT NULL,
    PRIMARY KEY (user_id, slot),
    FOREIGN KEY (user_id, item_id) REFERENCES inventory(user_id, item_id)
  )`,
  `CREATE TABLE IF NOT EXISTS outfits (
    id serial PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users(id),
    name text NOT NULL,
    skin_color text NOT NULL,
    item_ids integer[] NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS experiences (
    id serial PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    genre text NOT NULL,
    creator_id integer NOT NULL REFERENCES users(id),
    is_public boolean NOT NULL DEFAULT false,
    playing integer NOT NULL DEFAULT 0,
    visits integer NOT NULL DEFAULT 0,
    rating integer NOT NULL DEFAULT 0,
    max_players integer NOT NULL DEFAULT 10,
    devices text[] NOT NULL DEFAULT '{computer,phone,tablet,console}',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS item_favorites (
    user_id integer NOT NULL REFERENCES users(id),
    item_id integer NOT NULL REFERENCES items(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, item_id)
  )`,
  `CREATE TABLE IF NOT EXISTS experience_favorites (
    user_id integer NOT NULL REFERENCES users(id),
    experience_id integer NOT NULL REFERENCES experiences(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, experience_id)
  )`,
  `CREATE TABLE IF NOT EXISTS search_history (
    user_id integer NOT NULL REFERENCES users(id),
    keyword text NOT NULL,
    searched_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, keyword)
  )`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id serial PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users(id),
    kind text NOT NULL CHECK (kind IN ('purchase','sale','adjustment')),
    amount integer NOT NULL,
    item_id integer REFERENCES items(id),
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS transactions_user_idx ON transactions (user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS friendships (
    requester_id integer NOT NULL REFERENCES users(id),
    addressee_id integer NOT NULL REFERENCES users(id),
    accepted boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (requester_id <> addressee_id)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS friendships_pair_idx
    ON friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id))`,
  `CREATE TABLE IF NOT EXISTS follows (
    follower_id integer NOT NULL REFERENCES users(id),
    followed_id integer NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (follower_id, followed_id),
    CHECK (follower_id <> followed_id)
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id serial PRIMARY KEY,
    sender_id integer NOT NULL REFERENCES users(id),
    recipient_id integer NOT NULL REFERENCES users(id),
    body text NOT NULL,
    is_read boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS messages_recipient_idx ON messages (recipient_id, id DESC)`,
  `CREATE INDEX IF NOT EXISTS messages_sender_idx ON messages (sender_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS groups (
    id serial PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    owner_id integer NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS groups_name_idx ON groups (lower(name))`,
  `CREATE TABLE IF NOT EXISTS group_members (
    group_id integer NOT NULL REFERENCES groups(id),
    user_id integer NOT NULL REFERENCES users(id),
    joined_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (group_id, user_id)
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS theme jsonb NOT NULL DEFAULT '{}'`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS look jsonb NOT NULL DEFAULT '{}'`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS ranks jsonb NOT NULL DEFAULT '{}'`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS shout text NOT NULL DEFAULT ''`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS is_open boolean NOT NULL DEFAULT true`,
  `ALTER TABLE group_members ADD COLUMN IF NOT EXISTS is_officer boolean NOT NULL DEFAULT false`,
  `ALTER TABLE group_members ADD COLUMN IF NOT EXISTS pending boolean NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_owner boolean NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen timestamptz`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false`,
  // The founder account. This only runs while the site has no owner, so it can't take over later.
  `UPDATE users SET is_owner = true, is_admin = true, is_verified = true, theme = theme || '{"profile":"red"}' WHERE username = 'pcall' AND NOT EXISTS (SELECT 1 FROM users WHERE is_owner)`,
  `UPDATE users SET is_owner = true WHERE NOT EXISTS (SELECT 1 FROM users WHERE is_owner) AND id = (SELECT min(id) FROM users WHERE is_admin)`,
  `CREATE TABLE IF NOT EXISTS assets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mime text NOT NULL,
    data text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS mesh_id uuid REFERENCES assets(id)`,
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS texture_id uuid REFERENCES assets(id)`,
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS icon_id uuid REFERENCES assets(id)`,
  `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS adjust jsonb`,
  // Glasses used to be a kind of face.
  `ALTER TABLE items DROP CONSTRAINT IF EXISTS items_type_check`,
  `ALTER TABLE items ADD CONSTRAINT items_type_check CHECK (type IN ('hat','hair','face','glasses','shirt','pants','back','head','torso','armL','armR','legL','legR'))`,
  `UPDATE items SET type = 'glasses' WHERE type = 'face' AND style = 'shades'`,
  `UPDATE equipped e SET slot = 'glasses' FROM items i WHERE i.id = e.item_id AND i.type = 'glasses' AND e.slot = 'face'`,

  // Daily Rox, Roxel Plus and invites.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_day integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_on date`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS plus_until timestamptz`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS plus_next timestamptz`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_by integer REFERENCES users(id)`,
  `CREATE INDEX IF NOT EXISTS users_invited_by_idx ON users (invited_by)`,
  `UPDATE users SET plus_until = '2100-01-01', plus_next = now() + interval '7 days' WHERE is_owner AND plus_until IS NULL`,
  `ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_kind_check`,
  `ALTER TABLE transactions ADD CONSTRAINT transactions_kind_check CHECK (kind IN ('purchase','sale','adjustment','reward','transfer','payout'))`,
  `UPDATE transactions SET kind = 'reward' WHERE kind = 'adjustment' AND note = 'Redeemed code'`,
  `UPDATE transactions SET kind = 'transfer' WHERE kind = 'adjustment' AND note LIKE 'Trade #%'`,
  // Communities: pictures, links, funds, announcements and a log of changes.
  `CREATE TABLE IF NOT EXISTS assets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mime text NOT NULL,
    data text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS icon_id uuid REFERENCES assets(id)`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS cover_id uuid REFERENCES assets(id)`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS links jsonb NOT NULL DEFAULT '{}'`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS funds integer NOT NULL DEFAULT 0 CHECK (funds >= 0)`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true`,
  `ALTER TABLE experiences ADD COLUMN IF NOT EXISTS group_id integer REFERENCES groups(id)`,
  `CREATE TABLE IF NOT EXISTS group_posts (
    id serial PRIMARY KEY,
    group_id integer NOT NULL REFERENCES groups(id),
    user_id integer NOT NULL REFERENCES users(id),
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS group_posts_idx ON group_posts (group_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS group_log (
    id serial PRIMARY KEY,
    group_id integer NOT NULL REFERENCES groups(id),
    user_id integer NOT NULL REFERENCES users(id),
    what text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS group_log_idx ON group_log (group_id, id DESC)`,
  // Playing together: who is in which game right now, and chat (kept for two days).
  `CREATE TABLE IF NOT EXISTS presence (
    user_id integer PRIMARY KEY REFERENCES users(id),
    experience_id integer NOT NULL REFERENCES experiences(id),
    spot jsonb NOT NULL DEFAULT '{}',
    seen timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS presence_experience_idx ON presence (experience_id, seen)`,
  `CREATE TABLE IF NOT EXISTS chat_messages (
    id serial PRIMARY KEY,
    channel text NOT NULL CHECK (channel IN ('here','global','friends')),
    experience_id integer NOT NULL REFERENCES experiences(id),
    user_id integer NOT NULL REFERENCES users(id),
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS chat_messages_idx ON chat_messages (channel, id DESC)`,
  // Chat stays off for accounts that signed up as under 13. Older accounts with both privacy settings closed count as one.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS can_chat boolean`,
  `UPDATE users SET can_chat = NOT (friend_privacy = 'nobody' AND inventory_privacy = 'nobody') WHERE can_chat IS NULL`,
  `ALTER TABLE users ALTER COLUMN can_chat SET DEFAULT true`,
  `CREATE TABLE IF NOT EXISTS calendar_claims (
    user_id integer NOT NULL REFERENCES users(id),
    day date NOT NULL,
    PRIMARY KEY (user_id, day)
  )`,
  `CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value jsonb NOT NULL)`,
  // Limited items: a fixed number of numbered copies, which people can trade.
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS limited integer CHECK (limited > 0)`,
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS minted integer NOT NULL DEFAULT 0`,
  `ALTER TABLE inventory ADD COLUMN IF NOT EXISTS serial integer`,
  `CREATE UNIQUE INDEX IF NOT EXISTS inventory_serial_idx ON inventory (item_id, serial)`,
  `CREATE TABLE IF NOT EXISTS trades (
    id serial PRIMARY KEY,
    sender_id integer NOT NULL REFERENCES users(id),
    recipient_id integer NOT NULL REFERENCES users(id),
    sender_rox integer NOT NULL DEFAULT 0 CHECK (sender_rox >= 0),
    recipient_rox integer NOT NULL DEFAULT 0 CHECK (recipient_rox >= 0),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (sender_id <> recipient_id)
  )`,
  `CREATE INDEX IF NOT EXISTS trades_sender_idx ON trades (sender_id, id DESC)`,
  `CREATE INDEX IF NOT EXISTS trades_recipient_idx ON trades (recipient_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS trade_items (
    trade_id integer NOT NULL REFERENCES trades(id),
    item_id integer NOT NULL REFERENCES items(id),
    owner_id integer NOT NULL REFERENCES users(id),
    serial integer NOT NULL,
    PRIMARY KEY (trade_id, item_id)
  )`,
  // Swaps everything in one go, or returns why it can't. Both people are locked first (lowest id first),
  // so two trades over the same item can't both go through.
  `CREATE OR REPLACE FUNCTION accept_trade(p_trade integer, p_user integer) RETURNS text LANGUAGE plpgsql AS $$
  DECLARE t trades; n integer;
  BEGIN
    SELECT * INTO t FROM trades WHERE id = p_trade AND recipient_id = p_user AND status = 'pending' FOR UPDATE;
    IF NOT FOUND THEN RETURN 'gone'; END IF;
    IF (SELECT count(*) FROM users WHERE id IN (t.sender_id, t.recipient_id) AND plus_until > now()) < 2 THEN RETURN 'plus'; END IF;
    PERFORM 1 FROM users WHERE id IN (t.sender_id, t.recipient_id) ORDER BY id FOR UPDATE;
    IF (SELECT robux FROM users WHERE id = t.sender_id) < t.sender_rox THEN RETURN 'sender_rox'; END IF;
    IF (SELECT robux FROM users WHERE id = t.recipient_id) < t.recipient_rox THEN RETURN 'recipient_rox'; END IF;
    SELECT count(*) INTO n FROM trade_items i WHERE i.trade_id = t.id AND NOT EXISTS (
      SELECT 1 FROM inventory v WHERE v.user_id = i.owner_id AND v.item_id = i.item_id AND v.serial = i.serial);
    IF n > 0 THEN RETURN 'missing'; END IF;
    SELECT count(*) INTO n FROM trade_items i JOIN inventory v ON v.item_id = i.item_id
      WHERE i.trade_id = t.id AND v.user_id = CASE WHEN i.owner_id = t.sender_id THEN t.recipient_id ELSE t.sender_id END;
    IF n > 0 THEN RETURN 'duplicate'; END IF;
    DELETE FROM equipped q USING trade_items i WHERE i.trade_id = t.id AND q.user_id = i.owner_id AND q.item_id = i.item_id;
    DELETE FROM inventory v USING trade_items i WHERE i.trade_id = t.id AND v.user_id = i.owner_id AND v.item_id = i.item_id;
    INSERT INTO inventory (user_id, item_id, serial)
      SELECT CASE WHEN owner_id = t.sender_id THEN t.recipient_id ELSE t.sender_id END, item_id, serial FROM trade_items WHERE trade_id = t.id;
    UPDATE users SET robux = robux - t.sender_rox + t.recipient_rox WHERE id = t.sender_id;
    UPDATE users SET robux = robux - t.recipient_rox + t.sender_rox WHERE id = t.recipient_id;
    IF t.sender_rox <> t.recipient_rox THEN
      INSERT INTO transactions (user_id, kind, amount, note) VALUES
        (t.sender_id, 'transfer', t.recipient_rox - t.sender_rox, 'Trade #' || t.id),
        (t.recipient_id, 'transfer', t.sender_rox - t.recipient_rox, 'Trade #' || t.id);
    END IF;
    UPDATE trades SET status = 'accepted', updated_at = now() WHERE id = t.id;
    RETURN 'ok';
  END $$`,
  // Turns an item into a limited. Everyone who already owns it gets a number, oldest owner first.
  `CREATE OR REPLACE FUNCTION make_limited(p_item integer, p_copies integer) RETURNS text LANGUAGE plpgsql AS $$
  DECLARE owners integer;
  BEGIN
    PERFORM 1 FROM items WHERE id = p_item AND limited IS NULL FOR UPDATE;
    IF NOT FOUND THEN RETURN 'already'; END IF;
    SELECT count(*) INTO owners FROM inventory WHERE item_id = p_item;
    IF p_copies < GREATEST(owners, 1) THEN RETURN 'few'; END IF;
    UPDATE inventory v SET serial = r.n FROM (
      SELECT user_id, row_number() OVER (ORDER BY acquired_at, user_id) AS n FROM inventory WHERE item_id = p_item
    ) r WHERE v.item_id = p_item AND v.user_id = r.user_id;
    UPDATE items SET limited = p_copies, minted = owners WHERE id = p_item;
    RETURN 'ok';
  END $$`,
  `CREATE TABLE IF NOT EXISTS places (
    experience_id integer PRIMARY KEY REFERENCES experiences(id),
    data jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS scores (
    user_id integer NOT NULL REFERENCES users(id),
    experience_id integer NOT NULL REFERENCES experiences(id),
    best integer NOT NULL,
    plays integer NOT NULL DEFAULT 1,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, experience_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reports (
    id serial PRIMARY KEY,
    reporter_id integer NOT NULL REFERENCES users(id),
    user_id integer REFERENCES users(id),
    subject text NOT NULL,
    comment text NOT NULL,
    resolved boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS redeem_codes (
    code text PRIMARY KEY,
    amount integer NOT NULL CHECK (amount > 0),
    uses_left integer NOT NULL CHECK (uses_left >= 0),
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS redemptions (
    code text NOT NULL REFERENCES redeem_codes(code),
    user_id integer NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (code, user_id)
  )`,


  // Ready-made avatars, copied in from avatars/avatars.json.
  `ALTER TABLE assets ADD COLUMN IF NOT EXISTS hash text`,
  `CREATE UNIQUE INDEX IF NOT EXISTS assets_hash_idx ON assets (hash)`,
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS avatar_key text`,
  `CREATE UNIQUE INDEX IF NOT EXISTS items_avatar_key_idx ON items (avatar_key)`,
  `CREATE TABLE IF NOT EXISTS avatars (
    id text PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    price integer NOT NULL DEFAULT 0 CHECK (price >= 0),
    skin_color text NOT NULL,
    item_ids integer[] NOT NULL DEFAULT '{}',
    place integer NOT NULL DEFAULT 0,
    active boolean NOT NULL DEFAULT true
  )`,
  `CREATE TABLE IF NOT EXISTS avatar_owners (
    user_id integer NOT NULL REFERENCES users(id),
    avatar_id text NOT NULL REFERENCES avatars(id),
    acquired_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, avatar_id)
  )`,

  // Items taken out of Roxel: hidden everywhere, but still in the database. Putting one back on sale in the admin panel brings it back.
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS removed boolean NOT NULL DEFAULT false`,

  // The Roblox account someone proved is theirs, and items waiting for an admin to look at them. Those stay removed until approved.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS roblox_id bigint UNIQUE`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS roblox_name text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS roblox_pending jsonb`,
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS review text CHECK (review IN ('pending','rejected'))`,
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS review_sale boolean NOT NULL DEFAULT false`,

  // Account tools for admins, and a record of who used them.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_until timestamptz`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_reason text NOT NULL DEFAULT ''`,
  `CREATE TABLE IF NOT EXISTS admin_log (
    id serial PRIMARY KEY,
    admin_id integer NOT NULL REFERENCES users(id),
    user_id integer NOT NULL REFERENCES users(id),
    what text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS admin_log_user_idx ON admin_log (user_id, id DESC)`,
];

for (const statement of schema) await sql(statement);

try {
  await sql(`CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users (lower(username))`);
} catch {
  console.warn("Warning: some usernames differ only by upper/lower case, so the unique-username index was skipped.");
}

// ---- demo data ----
// Demo accounts have no usable password, so nobody can sign in as them.
async function demoUser(username, displayName, bio, skin, verified = false) {
  const found = await sql`SELECT id FROM users WHERE lower(username) = lower(${username})`;
  if (found.length) return found[0].id;
  const [row] = await sql`
    INSERT INTO users (username, display_name, password, email, bio, skin_color, is_verified, robux)
    VALUES (${username}, ${displayName}, '!', ${`${username}@demo.roxel.local`}, ${bio}, ${skin}, ${verified}, 0)
    RETURNING id`;
  return row.id;
}

const roxel = await demoUser("roxel", "Roxel", "The official Roxel account.", "#9aa7b8", true);
const nova = await demoUser("nova_demo", "Nova", "Demo account. I make hats and noisy party games.", "#8d5a3b");
const kit = await demoUser("kit_demo", "Kit", "Demo account. Obby builder.", "#f0c9a4");
const juno = await demoUser("juno_demo", "Juno", "Demo account. Clothes, capes and cosy worlds.", "#c98a5e");

const [{ count: itemCount }] = await sql`SELECT count(*)::int AS count FROM items`;
if (itemCount === 0) {
  // name, type, style, color, color2, price, creator, sales, on sale
  const items = [
    ["Everyday Cap", "hat", "cap", "#2f6fde", "#1d4693", 0, roxel, 9120],
    ["Sunset Cap", "hat", "cap", "#f2793a", "#8c2f5b", 45, nova, 1240],
    ["Snowday Beanie", "hat", "beanie", "#d8434e", "#ffffff", 60, nova, 3310],
    ["Mint Beanie", "hat", "beanie", "#4cc3a5", "#e9fff8", 60, juno, 870],
    ["Paper Crown", "hat", "crown", "#f3c33c", "#e2574c", 150, roxel, 2205],
    ["Midnight Crown", "hat", "crown", "#3b3f63", "#7fd6ff", 900, nova, 96],
    ["Apprentice Wizard Hat", "hat", "wizard", "#5b3fa8", "#f7d774", 250, kit, 1480],
    ["Swamp Witch Hat", "hat", "wizard", "#3f5a34", "#c7e06b", 250, kit, 610],
    ["Studio Headphones", "hat", "headphones", "#2b2e34", "#ff5a7a", 120, roxel, 5400],
    ["Bubblegum Headphones", "hat", "headphones", "#f59ac0", "#7ce0e6", 120, juno, 1930],
    ["Signal Antenna", "hat", "antenna", "#8d99a8", "#4be08a", 35, kit, 720],
    ["Party Cone", "hat", "party", "#44b3f0", "#ffd84a", 25, nova, 2890],
    ["Spiky Shock", "hair", "spikes", "#e8c14c", "#b98d1f", 80, nova, 1650],
    ["Blue Voltage Spikes", "hair", "spikes", "#3d8bf2", "#1e4fa3", 95, nova, 1120],
    ["Neat Bob", "hair", "bob", "#5a3524", "#3b2015", 0, roxel, 7800],
    ["Copper Bob", "hair", "bob", "#c4622d", "#8c3e16", 70, juno, 940],
    ["Cloud Curls", "hair", "curls", "#2c2320", "#463833", 75, juno, 2470],
    ["Rose Curls", "hair", "curls", "#e58aa6", "#c05d7f", 90, juno, 1380],
    ["Top Bun", "hair", "bun", "#7a4a2b", "#50301b", 65, juno, 1015],
    ["Friendly Smile", "face", "smile", "#26282c", "#e2574c", 0, roxel, 12050],
    ["Big Grin", "face", "grin", "#26282c", "#ffffff", 30, roxel, 4110],
    ["Sly Wink", "face", "wink", "#26282c", "#e2574c", 40, kit, 1770],
    ["Cool Shades", "glasses", "shades", "#17181b", "#5ac8fa", 110, nova, 3640],
    ["Reading Rounds", "glasses", "round", "#8a5a2b", "#dfefff", 45, juno, 1290],
    ["Sharp Squares", "glasses", "square", "#1d2025", "#dfefff", 45, kit, 1010],
    ["Neon Visor", "glasses", "visor", "#ff4fa3", "#44e0ff", 160, nova, 740],
    ["Sleepy", "face", "sleepy", "#26282c", "#8fb7ff", 20, juno, 880],
    ["Whoa", "face", "surprised", "#26282c", "#b8404c", 20, kit, 530],
    ["Plain Tee", "shirt", "tee", "#f2f2f2", "#cfd3d8", 0, roxel, 10400],
    ["Lagoon Tee", "shirt", "tee", "#28a7a0", "#147a74", 15, juno, 660],
    ["Sailor Stripes", "shirt", "stripes", "#f5f5f5", "#2d4f8f", 40, juno, 1820],
    ["Hazard Stripes", "shirt", "stripes", "#f0b429", "#26282c", 40, kit, 990],
    ["Cosy Hoodie", "shirt", "hoodie", "#6c5ce7", "#4b3fb0", 85, juno, 4080],
    ["Ember Hoodie", "shirt", "hoodie", "#d9482b", "#9c2c15", 85, nova, 2120],
    ["Pilot Jacket", "shirt", "jacket", "#5b4632", "#d9c8a6", 180, kit, 760],
    ["Star Player Tee", "shirt", "star", "#2f3542", "#ffd84a", 50, nova, 1590],
    ["Blue Jeans", "pants", "jeans", "#3a5f95", "#28456f", 0, roxel, 9900],
    ["Black Jeans", "pants", "jeans", "#2d3036", "#17181b", 30, roxel, 3120],
    ["Beach Shorts", "pants", "shorts", "#ff8f5a", "#fff0d6", 25, nova, 1210],
    ["Track Joggers", "pants", "joggers", "#33383f", "#58d3a2", 55, kit, 1440],
    ["Checkered Pants", "pants", "checks", "#c94f5d", "#7a2833", 60, juno, 470],
    ["Paper Wings", "back", "wings", "#f4f6fa", "#c3cddd", 300, juno, 1330],
    ["Ember Wings", "back", "wings", "#ff7a45", "#b32d1b", 650, nova, 285],
    ["Hero Cape", "back", "cape", "#c8323f", "#8a1e29", 140, kit, 2030],
    ["Trail Backpack", "back", "backpack", "#4d8a57", "#e5c07b", 90, kit, 1160],
    ["Retired Founder Cape", "back", "cape", "#1f2433", "#f3c33c", 500, roxel, 48, false],
  ];
  for (const [name, type, style, color, color2, price, creator, sales, onSale = true] of items) {
    const [item] = await sql`
      INSERT INTO items (name, description, type, style, color, color2, price, creator_id, sales, on_sale, created_at)
      VALUES (${name}, ${`${name}, made for Roxel avatars. Demo item.`}, ${type}, ${style}, ${color}, ${color2},
              ${price}, ${creator}, ${sales}, ${onSale}, now() - random() * interval '200 days')
      RETURNING id`;
    await sql`INSERT INTO inventory (user_id, item_id) VALUES (${creator}, ${item.id})`;
  }
  const looks = {
    [roxel]: ["Everyday Cap", "Friendly Smile", "Plain Tee", "Blue Jeans"],
    [nova]: ["Blue Voltage Spikes", "Cool Shades", "Ember Hoodie", "Beach Shorts", "Ember Wings"],
    [kit]: ["Apprentice Wizard Hat", "Sly Wink", "Pilot Jacket", "Track Joggers", "Hero Cape"],
    [juno]: ["Rose Curls", "Sleepy", "Sailor Stripes", "Checkered Pants", "Paper Wings"],
  };
  for (const [userId, names] of Object.entries(looks)) {
    await sql`
      INSERT INTO equipped (user_id, slot, item_id)
      SELECT ${Number(userId)}, i.type, i.id FROM items i
      JOIN inventory v ON v.item_id = i.id AND v.user_id = ${Number(userId)}
      WHERE i.name = ANY(${names})
      ON CONFLICT DO NOTHING`;
  }
}

// Glasses that sites set up before the glasses slot don't have yet.
for (const [name, style, color, color2, price] of [["Reading Rounds", "round", "#8a5a2b", "#dfefff", 45], ["Sharp Squares", "square", "#1d2025", "#dfefff", 45], ["Neon Visor", "visor", "#ff4fa3", "#44e0ff", 160]]) {
  await sql`INSERT INTO items (name, description, type, style, color, color2, price, creator_id)
    SELECT ${name}, ${`${name}, made for Roxel avatars. Demo item.`}, 'glasses', ${style}, ${color}, ${color2}, ${price}, ${roxel}
    WHERE NOT EXISTS (SELECT 1 FROM items WHERE name = ${name} AND type = 'glasses')`;
}

const [{ count: limitedCount }] = await sql`SELECT count(*)::int AS count FROM items WHERE limited IS NOT NULL`;
if (limitedCount === 0) {
  for (const [name, copies] of [["Midnight Crown", 100], ["Ember Wings", 300], ["Retired Founder Cape", 50], ["Swamp Witch Hat", 500]]) {
    await sql`SELECT make_limited(id, ${copies}::int) FROM items WHERE name = ${name} AND creator_id = ANY(${[roxel, nova, kit]})`;
  }
}

const [{ count: experienceCount }] = await sql`SELECT count(*)::int AS count FROM experiences`;
if (experienceCount === 0) {
  const all = ["computer", "phone", "tablet", "console"];
  const noConsole = ["computer", "phone", "tablet"];
  // The first row becomes /games/1, which the home page already links to.
  const experiences = [
    ["MIC UP 🔊", "MIC UP is a game where you can talk to your friends and play games with them. You can also listen to music and play with the bots in the game. This game is a fun and interactive game where you can meet new people and make new friends.", "Social", roxel, 101000, 48200000, 95, all, 700],
    ["Skyline Scramble", "Leap across rooftops before the sun goes down.", "Obby", kit, 45600, 21400000, 93, all, 410],
    ["Lantern Camp", "Gather wood, keep the fire lit and make it to sunrise.", "Survival", juno, 38900, 16750000, 91, all, 300],
    ["Noodle Shop Tycoon", "Start with one stove. End with a noodle empire.", "Tycoon", nova, 30250, 19900000, 90, all, 520],
    ["Turbo Tangle", "Short tracks, tight corners, no brakes.", "Racing", kit, 27800, 9400000, 88, all, 210],
    ["Paper Knights", "Foldable armour and very sharp origami swords.", "Battle", nova, 24100, 13200000, 86, noConsole, 360],
    ["Tile Whisperer", "One hundred quiet rooms, each with one puzzle.", "Puzzle", juno, 11800, 3100000, 97, noConsole, 45],
    ["Beekeeper Simulator", "Raise bees, sell honey, unlock the moon hive.", "Simulator", nova, 52300, 33800000, 92, all, 600],
    ["Harbour Town", "Pick a job, buy a boat, meet the neighbours.", "Social", juno, 33400, 25100000, 89, all, 480],
    ["Lava Ladder", "It only goes up. So does the lava.", "Obby", kit, 19700, 5200000, 84, all, 30],
    ["Night Train", "Six carriages, one stowaway, no lights.", "Survival", nova, 21600, 4300000, 94, ["computer", "console"], 25],
    ["Rocket Depot Tycoon", "Build, launch, rebuild what is left.", "Tycoon", kit, 14200, 6900000, 87, all, 150],
    ["Drift Dunes", "Buggy racing on sand that never stays still.", "Racing", roxel, 9800, 2700000, 85, ["computer", "console"], 60],
    ["Bubble Brawl", "Knock everyone off the island with soap.", "Battle", roxel, 17500, 8800000, 90, all, 190],
    ["Cloud Garden", "Plant seeds that fall upward.", "Simulator", juno, 8600, 1200000, 96, noConsole, 14],
    ["Clockwork Maze", "The walls move every sixty seconds.", "Puzzle", kit, 6400, 980000, 91, all, 18],
  ];
  for (const [name, description, genre, creator, playing, visits, rating, devices, age] of experiences) {
    await sql`
      INSERT INTO experiences (name, description, genre, creator_id, is_public, playing, visits, rating, devices, created_at, updated_at)
      VALUES (${name}, ${description}, ${genre}, ${creator}, true, ${playing}, ${visits}, ${rating}, ${devices},
              now() - ${age}::int * interval '1 day', now() - (${age}::int / 10) * interval '1 day')`;
  }
}

await sql`
  INSERT INTO friendships (requester_id, addressee_id, accepted)
  VALUES (${nova}, ${roxel}, true), (${kit}, ${roxel}, true), (${juno}, ${roxel}, true), (${nova}, ${juno}, true)
  ON CONFLICT DO NOTHING`;
await sql`
  INSERT INTO follows (follower_id, followed_id)
  VALUES (${nova}, ${roxel}), (${kit}, ${roxel}), (${juno}, ${roxel}), (${kit}, ${nova})
  ON CONFLICT DO NOTHING`;

// Once: take the built-in hats, hair, glasses and back items out of Roxel. Uploaded ones (with their own mesh) aren't touched.
const [cleared] = await sql`INSERT INTO settings (key, value) VALUES ('accessories_removed', to_jsonb(now())) ON CONFLICT DO NOTHING RETURNING key`;
if (cleared) {
  const gone = await sql`UPDATE items SET removed = true, on_sale = false WHERE type IN ('hat','hair','glasses','back') AND mesh_id IS NULL AND NOT removed RETURNING id`;
  console.log(`${gone.length} built-in accessories removed.`);
}

// A problem here never stops the site from building. Admin > Avatars shows what went wrong.
try {
  const { syncAvatars } = await import("./avatars.mjs");
  const { count, problems } = await syncAvatars(sql, roxel, { retire: process.env.VERCEL_ENV !== "preview" });
  console.log(`${count} avatars loaded.`);
  for (const p of problems) console.warn(`Avatar skipped: ${p.avatar}: ${p.problem}`);
} catch (error) {
  console.warn("Warning: the avatars couldn't be loaded.", error.message);
}

console.log("Database ready.");
