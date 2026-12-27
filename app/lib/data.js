import "server-only";
import { cache } from "react";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { cleanPlace } from "../_roxel/studio/tree";
import { DEFAULT_BANNER, PLUS } from "./catalog";

export const db = () => neon(process.env.DATABASE_URL);

const PAGE = 40;
const like = (text) => (text ? `%${text.replace(/[\\%_]/g, "\\$&")}%` : null);
// Route params arrive as text; anything that isn't a sane id is "not found".
export const toId = (value) => (/^[1-9]\d{0,8}$/.test(String(value)) ? Number(value) : null);

const USER_FIELDS = `u.id, u.username, u.display_name, u.is_verified, u.is_admin, COALESCE(u.can_chat, true) AS can_chat, u.bio, u.skin_color, u.theme, COALESCE(u.plus_until > now(), false) AS plus,
  u.inventory_privacy, u.friend_privacy, u.created_at,
  COALESCE((SELECT json_agg(json_build_object('id', i.id, 'name', i.name, 'type', i.type, 'style', i.style,
    'color', i.color, 'color2', i.color2, 'mesh_id', i.mesh_id, 'texture_id', i.texture_id, 'icon_id', i.icon_id, 'adjust', v.adjust,
    'price', i.price, 'on_sale', i.on_sale, 'limited', i.limited) ORDER BY i.type)
    FROM equipped q JOIN items i ON i.id = q.item_id AND NOT i.removed JOIN inventory v ON v.user_id = q.user_id AND v.item_id = q.item_id WHERE q.user_id = u.id), '[]'::json) AS worn`;
const ITEM_FIELDS = `i.*, c.display_name AS creator_name, c.username AS creator_username, c.is_verified AS creator_verified`;
const EXPERIENCE_FIELDS = `e.*, c.display_name AS creator_name, c.is_verified AS creator_verified,
  (SELECT count(*)::int FROM presence p WHERE p.experience_id = e.id AND p.seen > now() - interval '25 seconds') AS active,
  (SELECT count(*)::int FROM experience_favorites f WHERE f.experience_id = e.id) AS favorites,
  EXISTS (SELECT 1 FROM places p WHERE p.experience_id = e.id) AS built`;

export async function payPlus(id) {
  const rows = await db()`WITH due AS (
      SELECT id, floor(extract(epoch FROM LEAST(now(), plus_until) - plus_next) / 604800)::int + 1 AS weeks
      FROM users WHERE id = ${id} AND plus_next <= LEAST(now(), plus_until) FOR UPDATE
    ), paid AS (
      UPDATE users u SET robux = u.robux + ${PLUS.weekly}::int * due.weeks, plus_next = u.plus_next + due.weeks * interval '7 days' FROM due WHERE u.id = due.id
    ) INSERT INTO transactions (user_id, kind, amount, note) SELECT id, 'reward', ${PLUS.weekly}::int * weeks, 'Roxel Plus weekly Rox' FROM due RETURNING id`;
  return rows.length > 0;
}

// The signed-in user, read fresh from the database on each request.
export const getMe = cache(async () => {
  const session = await auth();
  const id = session?.userData?.id;
  if (!id) return null;
  const load = () => db()(`SELECT ${USER_FIELDS}, u.robux, u.email, u.plus_until, u.plus_next,
      COALESCE(u.plus_next <= LEAST(now(), u.plus_until), false) AS plus_due,
      (u.is_owner OR (u.is_admin AND NOT EXISTS (SELECT 1 FROM users WHERE is_owner) AND u.id = (SELECT min(id) FROM users WHERE is_admin))) AS is_owner,
      (u.last_seen IS NULL OR u.last_seen < now() - interval '3 minutes') AS stale, COALESCE(u.banned_until > now(), false) AS banned FROM users u WHERE u.id = $1`, [id]);
  let [me] = await load();
  if (me?.banned) return null; // suspended accounts count as signed out everywhere
  // Weekly Plus Rox is paid the next time its owner is around.
  if (me?.plus_due && await payPlus(id).catch(() => false)) [me] = await load();
  if (me?.stale) await db()`UPDATE users SET last_seen = now() WHERE id = ${me.id}`.catch(() => {});
  return me ?? null;
});

export const getProfile = cache(async (id) => {
  const [user] = await db()(`SELECT ${USER_FIELDS},
      (SELECT count(*)::int FROM friendships WHERE accepted AND u.id IN (requester_id, addressee_id)) AS friends,
      (SELECT count(*)::int FROM follows WHERE followed_id = u.id) AS followers,
      (SELECT count(*)::int FROM follows WHERE follower_id = u.id) AS following,
      u.is_owner, COALESCE(u.last_seen > now() - interval '5 minutes', false) AS online,
      (SELECT COALESCE(sum(i.price), 0)::int FROM inventory v JOIN items i ON i.id = v.item_id WHERE v.user_id = u.id AND i.limited IS NOT NULL AND NOT i.removed) AS rap,
      (SELECT COALESCE(sum(visits), 0)::int FROM experiences WHERE creator_id = u.id AND is_public) AS place_visits
    FROM users u WHERE u.id = $1`, [id]);
  return user ?? null;
});

// How the viewer relates to a profile: none | sent | received | friends, plus follows.
export async function getRelation(viewerId, userId) {
  const [row] = await db()`
    SELECT
      (SELECT CASE WHEN accepted THEN 'friends' WHEN requester_id = ${viewerId} THEN 'sent' ELSE 'received' END
        FROM friendships
        WHERE LEAST(requester_id, addressee_id) = LEAST(${viewerId}::int, ${userId}::int)
          AND GREATEST(requester_id, addressee_id) = GREATEST(${viewerId}::int, ${userId}::int)) AS friendship,
      EXISTS (SELECT 1 FROM follows WHERE follower_id = ${viewerId} AND followed_id = ${userId}) AS follows`;
  return { friendship: row.friendship ?? "none", follows: row.follows };
}

export async function getPeople(userId, kind, limit = 60) {
  const match = {
    friends: `(u.id IN (SELECT CASE WHEN requester_id = $1 THEN addressee_id ELSE requester_id END
      FROM friendships WHERE accepted AND $1 IN (requester_id, addressee_id)))`,
    followers: `u.id IN (SELECT follower_id FROM follows WHERE followed_id = $1)`,
    following: `u.id IN (SELECT followed_id FROM follows WHERE follower_id = $1)`,
    requests: `u.id IN (SELECT requester_id FROM friendships WHERE NOT accepted AND addressee_id = $1)`,
  }[kind];
  return db()(`SELECT ${USER_FIELDS} FROM users u WHERE ${match} ORDER BY lower(u.display_name) LIMIT $2`, [userId, limit]);
}

export async function searchUsers(keyword) {
  if (!keyword) return [];
  return db()(`SELECT ${USER_FIELDS} FROM users u
    WHERE u.username ILIKE $1 OR u.display_name ILIKE $1
    ORDER BY lower(u.username) = lower($2) DESC, u.id LIMIT 60`, [like(keyword), keyword]);
}

const ITEM_SORTS = {
  relevance: "i.sales DESC, i.id", newest: "i.created_at DESC, i.id DESC", favorites: "favorites DESC, i.sales DESC, i.id",
  "price-low": "i.price, i.id", "price-high": "i.price DESC, i.id",
};

export async function searchItems({ keyword, type, creator, min, max, sort, offSale, style, limited, page = 1 }) {
  const rows = await db()(`SELECT ${ITEM_FIELDS}, count(*) OVER ()::int AS total,
      (SELECT count(*)::int FROM item_favorites f WHERE f.item_id = i.id) AS favorites
    FROM items i JOIN users c ON c.id = i.creator_id
    WHERE ($1::text IS NULL OR i.name ILIKE $1 OR i.style ILIKE $1 OR i.type ILIKE $1)
      AND ($2::text IS NULL OR i.type = $2)
      AND ($3::text IS NULL OR c.username ILIKE $3 OR c.display_name ILIKE $3)
      AND ($4::int IS NULL OR i.price >= $4)
      AND ($5::int IS NULL OR i.price <= $5)
      AND ($6::boolean OR i.on_sale)
      AND ($8::text IS NULL OR i.style = $8)
      AND (NOT $9::boolean OR i.limited IS NOT NULL) AND i.avatar_key IS NULL AND NOT i.removed
    ORDER BY ${ITEM_SORTS[sort] ?? ITEM_SORTS.relevance}
    LIMIT ${PAGE} OFFSET $7`,
  [like(keyword), type || null, like(creator), min ?? null, max ?? null, Boolean(offSale), (page - 1) * PAGE, style || null, Boolean(limited)]);
  return { items: rows, total: rows[0]?.total ?? 0, pages: Math.ceil((rows[0]?.total ?? 0) / PAGE) };
}

export async function getItem(id, viewerId = null) {
  const [item] = await db()(`SELECT ${ITEM_FIELDS},
      (SELECT count(*)::int FROM item_favorites f WHERE f.item_id = i.id) AS favorites,
      EXISTS (SELECT 1 FROM item_favorites f WHERE f.item_id = i.id AND f.user_id = $2) AS favorited,
      EXISTS (SELECT 1 FROM inventory v WHERE v.item_id = i.id AND v.user_id = $2) AS owned
    FROM items i JOIN users c ON c.id = i.creator_id WHERE i.id = $1 AND NOT i.removed`, [id, viewerId]);
  return item ?? null;
}

export async function getInventory(userId) {
  return db()(`SELECT ${ITEM_FIELDS}, v.acquired_at FROM inventory v
    JOIN items i ON i.id = v.item_id JOIN users c ON c.id = i.creator_id
    WHERE v.user_id = $1 AND NOT i.removed ORDER BY v.acquired_at DESC, i.id DESC`, [userId]);
}

// Limited items someone owns, for the trade page.
export const getTradable = (userId) => db()`
  SELECT i.id, i.name, i.type, i.style, i.color, i.color2, i.mesh_id, i.texture_id, i.icon_id, i.price, i.limited, v.serial
  FROM inventory v JOIN items i ON i.id = v.item_id
  WHERE v.user_id = ${userId} AND i.limited IS NOT NULL AND NOT i.removed AND v.serial IS NOT NULL ORDER BY i.price DESC, i.id LIMIT 500`;

const TRADE_BOXES = {
  inbound: "t.recipient_id = $1 AND t.status = 'pending'", outbound: "t.sender_id = $1 AND t.status = 'pending'",
  completed: "$1 IN (t.sender_id, t.recipient_id) AND t.status = 'accepted'",
  inactive: "$1 IN (t.sender_id, t.recipient_id) AND t.status IN ('declined', 'cancelled')",
};
export const getTrades = (userId, box) => db()(`SELECT t.*, p.id AS person_id, p.username, p.display_name, p.skin_color, p.is_verified,
    COALESCE((SELECT json_agg(json_build_object('id', i.id, 'name', i.name, 'type', i.type, 'style', i.style, 'color', i.color, 'color2', i.color2,
      'mesh_id', i.mesh_id, 'texture_id', i.texture_id, 'icon_id', i.icon_id, 'price', i.price, 'serial', x.serial, 'mine', x.owner_id = $1) ORDER BY i.price DESC, i.id)
      FROM trade_items x JOIN items i ON i.id = x.item_id WHERE x.trade_id = t.id), '[]'::json) AS items
  FROM trades t JOIN users p ON p.id = CASE WHEN t.sender_id = $1 THEN t.recipient_id ELSE t.sender_id END
  WHERE ${TRADE_BOXES[box]} ORDER BY t.updated_at DESC, t.id DESC LIMIT 50`, [userId]);

export async function getOwnedIds(userId) {
  if (!userId) return new Set();
  const rows = await db()`SELECT item_id FROM inventory WHERE user_id = ${userId}`;
  return new Set(rows.map((r) => r.item_id));
}

export const canSeeInventory = async (viewer, user) => {
  if (user.inventory_privacy === "everyone" || viewer?.id === user.id) return true;
  if (user.inventory_privacy === "friends" && viewer) return (await getRelation(viewer.id, user.id)).friendship === "friends";
  return false;
};

export const getOutfits = (userId) => db()`
  SELECT o.id, o.name, o.skin_color, COALESCE((
    SELECT json_agg(json_build_object('id', i.id, 'type', i.type, 'style', i.style, 'color', i.color, 'color2', i.color2,
      'mesh_id', i.mesh_id, 'texture_id', i.texture_id, 'icon_id', i.icon_id, 'adjust', v.adjust))
    FROM items i JOIN inventory v ON v.item_id = i.id AND v.user_id = o.user_id WHERE i.id = ANY(o.item_ids) AND NOT i.removed), '[]'::json) AS items
  FROM outfits o WHERE o.user_id = ${userId} ORDER BY o.id DESC`;

export const getAvatars = (userId = 0) => db()`
  SELECT a.id, a.name, a.description, a.price, a.skin_color, a.active, a.item_ids, o.user_id IS NOT NULL AS owned,
    (SELECT count(*)::int FROM avatar_owners n WHERE n.avatar_id = a.id) AS owners,
    COALESCE((SELECT json_agg(json_build_object('id', i.id, 'type', i.type, 'style', i.style, 'color', i.color, 'color2', i.color2,
      'mesh_id', i.mesh_id, 'texture_id', i.texture_id, 'icon_id', i.icon_id)) FROM items i WHERE i.id = ANY(a.item_ids) AND NOT i.removed), '[]'::json) AS items
  FROM avatars a LEFT JOIN avatar_owners o ON o.avatar_id = a.id AND o.user_id = ${userId}
  WHERE a.active OR o.user_id IS NOT NULL OR ${userId} = 0 ORDER BY a.active DESC, a.place, a.id`;
// What people wear before they pick anything (avatars/default.json).
export const getDefaultLook = async () => { const a = (await getAvatars(-1).catch(() => [])).find((x) => x.id === "default"); return { skin: a?.skin_color ?? "#e8b48c", items: a?.items ?? [] }; };
export const getAvatarProblems = async () => (await db()`SELECT value FROM settings WHERE key = 'avatars'`)[0]?.value ?? null;

export const getRobloxName = async (userId) => (await db()`SELECT roblox_name FROM users WHERE id = ${userId}`)[0]?.roblox_name ?? null;

export const getFavoriteItems = (userId) => db()(`SELECT ${ITEM_FIELDS} FROM item_favorites f
  JOIN items i ON i.id = f.item_id JOIN users c ON c.id = i.creator_id
  WHERE f.user_id = $1 AND NOT i.removed ORDER BY f.created_at DESC LIMIT 100`, [userId]);

export const getFavoriteExperiences = (userId, limit = 100) => db()(`SELECT ${EXPERIENCE_FIELDS} FROM experience_favorites v
  JOIN experiences e ON e.id = v.experience_id JOIN users c ON c.id = e.creator_id
  WHERE v.user_id = $1 AND e.is_public ORDER BY v.created_at DESC LIMIT $2`, [userId, limit]);

const CHART_SORTS = {
  "top-trending": "e.playing DESC, e.id",
  "up-and-coming": "(e.created_at > now() - interval '90 days') DESC, e.rating DESC, e.playing DESC, e.id",
  "top-rated": "e.rating DESC, e.playing DESC, e.id",
  "most-visited": "e.visits DESC, e.id",
  "most-favorited": "favorites DESC, e.playing DESC, e.id",
};

export const getChart = (section, { device, genre, limit = 12 } = {}) => db()(`SELECT ${EXPERIENCE_FIELDS}
  FROM experiences e JOIN users c ON c.id = e.creator_id
  WHERE e.is_public AND ($1::text IS NULL OR $1 = ANY(e.devices)) AND ($2::text IS NULL OR e.genre = $2)
  ORDER BY ${CHART_SORTS[section]} LIMIT $3`, [device || null, genre || null, limit]);

export const searchExperiences = (keyword) => db()(`SELECT ${EXPERIENCE_FIELDS}
  FROM experiences e JOIN users c ON c.id = e.creator_id
  WHERE e.is_public AND (e.name ILIKE $1 OR e.genre ILIKE $1) ORDER BY e.playing DESC, e.id LIMIT 60`, [like(keyword)]);

// Private experiences are only visible to their creator.
export async function getExperience(id, viewerId = null) {
  const [row] = await db()(`SELECT ${EXPERIENCE_FIELDS},
      EXISTS (SELECT 1 FROM experience_favorites f WHERE f.experience_id = e.id AND f.user_id = $2) AS favorited
    FROM experiences e JOIN users c ON c.id = e.creator_id
    WHERE e.id = $1 AND (e.is_public OR e.creator_id = $2)`, [id, viewerId]);
  return row ?? null;
}

export async function getCreations(userId, { includePrivate = false } = {}) {
  const [experiences, items] = await Promise.all([
    db()(`SELECT ${EXPERIENCE_FIELDS} FROM experiences e JOIN users c ON c.id = e.creator_id
      WHERE e.creator_id = $1 AND (e.is_public OR $2::boolean) ORDER BY e.updated_at DESC, e.id DESC`, [userId, includePrivate]),
    db()(`SELECT ${ITEM_FIELDS} FROM items i JOIN users c ON c.id = i.creator_id
      WHERE i.creator_id = $1 AND (i.on_sale OR $2::boolean) ORDER BY i.created_at DESC, i.id DESC`, [userId, includePrivate]),
  ]);
  return { experiences, items };
}

export const getRecentSearches = (userId) => db()`
  SELECT keyword FROM search_history WHERE user_id = ${userId} ORDER BY searched_at DESC LIMIT 10`;

export const getTransactions = (userId) => db()`
  SELECT t.id, t.kind, t.amount, t.note, t.created_at, t.item_id, i.name AS item_name
  FROM transactions t LEFT JOIN items i ON i.id = t.item_id
  WHERE t.user_id = ${userId} AND t.created_at > now() - interval '1 year'
  ORDER BY t.id DESC LIMIT 500`;

// Money in and out by kind for each date range, so totals stay right however long the history is.
export const getTransactionTotals = (userId) => db()`
  SELECT kind, amount > 0 AS incoming, sum(amount)::bigint::float8 AS "365",
    COALESCE(sum(amount) FILTER (WHERE created_at > now() - interval '30 days'), 0)::float8 AS "30",
    COALESCE(sum(amount) FILTER (WHERE created_at > now() - interval '7 days'), 0)::float8 AS "7",
    COALESCE(sum(amount) FILTER (WHERE created_at > now() - interval '1 day'), 0)::float8 AS "1"
  FROM transactions WHERE user_id = ${userId} AND amount <> 0 AND created_at > now() - interval '1 year' GROUP BY kind, amount > 0`;

// day is the one to claim today, or the one just claimed. Days are UTC.
export async function getRoxPage(userId) {
  const [row] = await db()`SELECT today = daily_on AS claimed,
      CASE WHEN daily_on = today THEN daily_day WHEN daily_on = today - 1 AND daily_day < 7 THEN daily_day + 1 ELSE 1 END AS day,
      (SELECT count(*)::int FROM users f WHERE f.invited_by = u.id) AS invited,
      (SELECT COALESCE(sum(amount), 0)::int FROM transactions WHERE user_id = u.id AND note = 'Invited a friend') AS earned
    FROM users u, (SELECT (now() AT TIME ZONE 'utc')::date AS today) d WHERE u.id = ${userId}`;
  return { ...row, claimed: Boolean(row.claimed) };
}

export const getMessages = (userId, box) => db()(`SELECT m.*, u.display_name, u.username, u.id AS person_id
  FROM messages m JOIN users u ON u.id = ${box === "sent" ? "m.recipient_id" : "m.sender_id"}
  WHERE ${box === "sent" ? "m.sender_id" : "m.recipient_id"} = $1 ORDER BY m.id DESC LIMIT 100`, [userId]);

const GROUP_FIELDS = `g.*, o.display_name AS owner_name,
  (SELECT count(*)::int FROM group_members m WHERE m.group_id = g.id AND NOT m.pending) AS members`;

export const getGroups = ({ userId = null, keyword = "" }) => db()(`SELECT ${GROUP_FIELDS}, $1::int AS for_id,
    COALESCE((SELECT x.is_officer FROM group_members x WHERE x.group_id = g.id AND x.user_id = $1), false) AS officer
  FROM groups g JOIN users o ON o.id = g.owner_id
  WHERE g.active AND ($1::int IS NULL OR g.id IN (SELECT group_id FROM group_members WHERE user_id = $1 AND NOT pending))
    AND ($2::text IS NULL OR g.name ILIKE $2)
  ORDER BY members DESC, g.id LIMIT 60`, [userId, like(keyword)]);

export async function getGroup(id, viewerId = null) {
  const [group] = await db()(`SELECT ${GROUP_FIELDS},
      (SELECT CASE WHEN m.pending THEN 'pending' WHEN m.is_officer OR g.owner_id = m.user_id THEN 'staff' ELSE 'member' END
        FROM group_members m WHERE m.group_id = g.id AND m.user_id = $2) AS mine
    FROM groups g JOIN users o ON o.id = g.owner_id WHERE g.id = $1 AND g.active`, [id, viewerId]);
  if (!group) return null;
  const people = await db()(`SELECT ${USER_FIELDS}, m.is_officer, m.pending FROM group_members m JOIN users u ON u.id = m.user_id
    WHERE m.group_id = $1 ORDER BY u.id = $2 DESC, m.is_officer DESC, m.joined_at LIMIT 100`, [id, group.owner_id]);
  group.people = people.filter((p) => !p.pending);
  group.requests = group.mine === "staff" ? people.filter((p) => p.pending) : [];
  return group;
}

export const getGroupPosts = (groupId) => db()`SELECT p.id, p.body, p.created_at, p.user_id, u.display_name FROM group_posts p JOIN users u ON u.id = p.user_id
  WHERE p.group_id = ${groupId} ORDER BY p.id DESC LIMIT 20`;
export const getGroupExperiences = (groupId, page = 1) => db()(`SELECT ${EXPERIENCE_FIELDS} FROM experiences e JOIN users c ON c.id = e.creator_id
  WHERE e.group_id = $1 AND e.is_public ORDER BY e.updated_at DESC, e.id DESC LIMIT 7 OFFSET $2`, [groupId, (page - 1) * 6]);
export const getGroupLog = (groupId) => db()`SELECT l.id, l.what, l.created_at, l.user_id, u.display_name FROM group_log l JOIN users u ON u.id = l.user_id
  WHERE l.group_id = ${groupId} ORDER BY l.id DESC LIMIT 100`;
// New members for each of the last 8 weeks, oldest first.
export const getGroupGrowth = (groupId) => db()`SELECT w AS week, (SELECT count(*)::int FROM group_members m WHERE m.group_id = ${groupId} AND NOT m.pending
    AND m.joined_at > now() - (w + 1) * interval '7 days' AND m.joined_at <= now() - w * interval '7 days') AS joined
  FROM generate_series(7, 0, -1) w`;

// ---- inside a game ----
export const getHere = (experienceId, viewerId) => db()(`SELECT ${USER_FIELDS}, p.spot,
    EXISTS (SELECT 1 FROM friendships f WHERE f.accepted AND LEAST(f.requester_id, f.addressee_id) = LEAST(u.id, $2::int) AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(u.id, $2::int)) AS friend
  FROM presence p JOIN users u ON u.id = p.user_id
  WHERE p.experience_id = $1 AND p.user_id <> $2 AND p.seen > now() - interval '12 seconds' ORDER BY p.user_id LIMIT 40`, [experienceId, viewerId]);
export const getChat = (experienceId, viewerId, after) => db()`SELECT * FROM (
    SELECT m.id, m.channel, m.body, m.user_id, u.display_name FROM chat_messages m JOIN users u ON u.id = m.user_id
    WHERE m.id > ${after} AND m.created_at > now() - interval '1 hour' AND (m.channel = 'global' OR (m.channel = 'here' AND m.experience_id = ${experienceId})
      OR (m.channel = 'friends' AND (m.user_id = ${viewerId} OR EXISTS (SELECT 1 FROM friendships f WHERE f.accepted
        AND LEAST(f.requester_id, f.addressee_id) = LEAST(m.user_id, ${viewerId}::int) AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(m.user_id, ${viewerId}::int)))))
    ORDER BY m.id DESC LIMIT 60) latest ORDER BY id`;
export const getFriendsForInvite = (userId) => db()`SELECT u.id, u.display_name, u.skin_color, COALESCE(u.last_seen > now() - interval '5 minutes', false) AS online,
    (SELECT e.name FROM presence p JOIN experiences e ON e.id = p.experience_id WHERE p.user_id = u.id AND p.seen > now() - interval '25 seconds' AND e.is_public) AS playing
  FROM users u WHERE u.id IN (SELECT CASE WHEN requester_id = ${userId} THEN addressee_id ELSE requester_id END FROM friendships WHERE accepted AND ${userId} IN (requester_id, addressee_id))
  ORDER BY u.last_seen DESC NULLS LAST LIMIT 50`;

// ---- home, bell, drops ----
export const getRecommended = (limit = 20) => db()(`SELECT ${EXPERIENCE_FIELDS} FROM experiences e JOIN users c ON c.id = e.creator_id
  WHERE e.is_public ORDER BY active DESC, e.playing DESC, e.id LIMIT $1`, [limit]);
export async function getNews(userId) {
  const [row] = await db()`SELECT (SELECT count(*)::int FROM friendships WHERE NOT accepted AND addressee_id = ${userId}) AS friends,
    (SELECT count(*)::int FROM messages WHERE NOT is_read AND recipient_id = ${userId}) AS messages,
    (SELECT count(*)::int FROM trades WHERE status = 'pending' AND recipient_id = ${userId}) AS trades,
    (SELECT count(*)::int FROM group_members m JOIN groups g ON g.id = m.group_id WHERE m.pending AND g.active AND g.owner_id = ${userId}) AS joins`;
  return row;
}
export const getDrops = () => db()(`SELECT ${ITEM_FIELDS} FROM items i JOIN users c ON c.id = i.creator_id
  WHERE i.limited IS NOT NULL AND NOT i.removed ORDER BY (i.on_sale AND i.minted < i.limited) DESC, i.created_at DESC, i.id DESC LIMIT 60`);
export async function getCalendar(userId) {
  const [row] = await db()`SELECT to_char(today, 'YYYY-MM-DD') AS today, COALESCE((SELECT json_agg(extract(day FROM c.day)::int) FROM calendar_claims c
    WHERE c.user_id = ${userId} AND date_trunc('month', c.day) = date_trunc('month', today)), '[]'::json) AS claimed FROM (SELECT (now() AT TIME ZONE 'utc')::date AS today) d`;
  return row;
}
export const getBanner = cache(async () => (await db()`SELECT value FROM settings WHERE key = 'banner'`)[0]?.value ?? DEFAULT_BANNER);

// Places saved before a property existed get its default here.
export async function getPlace(experienceId) {
  const [row] = await db()`SELECT data FROM places WHERE experience_id = ${experienceId}`;
  return row ? cleanPlace(row.data) : null;
}

export const getLeaderboard = (experienceId) => db()`
  SELECT s.best, u.id, u.display_name FROM scores s JOIN users u ON u.id = s.user_id
  WHERE s.experience_id = ${experienceId} ORDER BY s.best DESC, s.updated_at LIMIT 10`;

export async function getAdminData({ tab, keyword, page }) {
  const [stats] = await db()`SELECT
    (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM users WHERE is_verified) AS verified,
    (SELECT count(*)::int FROM users WHERE last_seen > now() - interval '5 minutes') AS online,
    (SELECT count(*)::int FROM users WHERE is_admin) AS staff,
    (SELECT count(*)::int FROM items WHERE NOT removed) AS items, (SELECT count(*)::int FROM items WHERE review = 'pending') AS waiting, (SELECT count(*)::int FROM items WHERE on_sale) AS on_sale,
    (SELECT count(*)::int FROM transactions WHERE kind = 'purchase') AS purchases,
    (SELECT count(*)::int FROM experiences) AS experiences, (SELECT count(*)::int FROM experiences WHERE is_public) AS public,
    (SELECT count(*)::int FROM groups) AS groups, (SELECT count(*)::int FROM groups WHERE is_verified) AS verified_groups,
    (SELECT count(*)::int FROM reports WHERE NOT resolved) AS reports, (SELECT count(*)::int FROM reports) AS all_reports,
    (SELECT count(*)::int FROM avatars WHERE active) AS avatars, (SELECT count(*)::int FROM avatar_owners) AS avatar_owners,
    (SELECT count(*)::int FROM redeem_codes) AS codes, (SELECT count(*)::int FROM redemptions) AS redeemed`;
  const people = `SELECT id, username, display_name, skin_color, robux, is_verified, is_admin, is_owner, created_at, COALESCE(banned_until > now(), false) AS banned, last_seen > now() - interval '5 minutes' AS online FROM users`;
  const query = {
    users: `${people} WHERE $1::text IS NULL OR username ILIKE $1 OR display_name ILIKE $1 ORDER BY id`,
    staff: `${people} WHERE (is_admin AND $1::text IS NULL) OR username ILIKE $1 OR display_name ILIKE $1 ORDER BY is_owner DESC, is_admin DESC, id`,
    items: `SELECT ${ITEM_FIELDS}, (SELECT count(*)::int FROM inventory v WHERE v.item_id = i.id) AS owners FROM items i JOIN users c ON c.id = i.creator_id
      WHERE $1::text IS NULL OR i.name ILIKE $1 ORDER BY (i.review = 'pending') IS TRUE DESC, i.id DESC`,
    experiences: `SELECT ${EXPERIENCE_FIELDS} FROM experiences e JOIN users c ON c.id = e.creator_id
      WHERE $1::text IS NULL OR e.name ILIKE $1 ORDER BY e.id DESC`,
    groups: `SELECT ${GROUP_FIELDS} FROM groups g JOIN users o ON o.id = g.owner_id WHERE $1::text IS NULL OR g.name ILIKE $1 ORDER BY g.id DESC`,
    reports: `SELECT r.*, a.display_name AS reporter_name, b.display_name AS user_name
      FROM reports r JOIN users a ON a.id = r.reporter_id LEFT JOIN users b ON b.id = r.user_id
      WHERE $1::text IS NULL OR r.comment ILIKE $1 OR b.username ILIKE $1 ORDER BY r.resolved, r.id DESC`,
    banner: "SELECT 1 WHERE $1::text IS NULL AND false",
    avatars: "SELECT 1 WHERE $1::text IS NULL AND false",
    codes: `SELECT * FROM redeem_codes WHERE $1::text IS NULL OR code ILIKE $1 ORDER BY created_at DESC`,
  }[tab];
  const rows = await db()(`${query} LIMIT 26 OFFSET $2`, [like(keyword), (page - 1) * 25]);
  return { stats, rows: rows.slice(0, 25), hasMore: rows.length > 25 };
}

// Everything the admin panel shows about one account. Passwords are never read, and private messages aren't included.
export async function getAccount(id) {
  const sql = db();
  const [user] = await sql(`SELECT ${USER_FIELDS}, u.robux, u.email, u.is_owner, u.last_seen, u.plus_until, u.banned_until, u.ban_reason, u.can_chat AS chat_setting,
      COALESCE(u.banned_until > now(), false) AS banned, COALESCE(u.last_seen > now() - interval '5 minutes', false) AS online,
      (SELECT count(*)::int FROM friendships WHERE accepted AND u.id IN (requester_id, addressee_id)) AS friends FROM users u WHERE u.id = $1`, [id]);
  if (!user) return null;
  const [inventory, transactions, groups, experiences, reports, log] = await Promise.all([
    sql(`SELECT i.id, i.name, i.type, i.style, i.color, i.color2, i.mesh_id, i.texture_id, i.icon_id, i.limited, v.serial FROM inventory v JOIN items i ON i.id = v.item_id WHERE v.user_id = $1 AND NOT i.removed ORDER BY v.acquired_at DESC, i.id DESC LIMIT 200`, [id]),
    sql`SELECT t.id, t.kind, t.amount, t.note, t.created_at, i.name AS item_name FROM transactions t LEFT JOIN items i ON i.id = t.item_id WHERE t.user_id = ${id} ORDER BY t.id DESC LIMIT 25`,
    sql`SELECT g.id, g.name, g.owner_id = ${id} AS owner FROM group_members m JOIN groups g ON g.id = m.group_id WHERE m.user_id = ${id} AND NOT m.pending ORDER BY g.name LIMIT 100`,
    sql`SELECT id, name, is_public, visits FROM experiences WHERE creator_id = ${id} ORDER BY id DESC LIMIT 100`,
    sql`SELECT r.id, r.subject, r.comment, r.resolved, r.created_at, a.username AS by FROM reports r JOIN users a ON a.id = r.reporter_id WHERE r.user_id = ${id} ORDER BY r.id DESC LIMIT 25`,
    sql`SELECT l.id, l.what, l.created_at, a.username AS by FROM admin_log l JOIN users a ON a.id = l.admin_id WHERE l.user_id = ${id} ORDER BY l.id DESC LIMIT 50`,
  ]);
  return { ...user, inventory, transactions, groups, experiences, reports, log };
}
