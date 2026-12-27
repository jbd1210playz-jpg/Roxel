"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { canSeeInventory, db, getFriendsForInvite, getMe, getProfile } from "./data";
import { EMBLEM_SHAPES, EMBLEM_SYMBOLS, isAccent, isBackground } from "./themes";
import { cleanChat } from "./chat";
import { randomInt } from "node:crypto";
import { RbxError } from "./rbx/rbxm";
import { findRobloxUser, getRobloxAbout } from "./rbx/roblox";
import { cleanPlace } from "../_roxel/studio/tree";
import { MADE_HERE, DAILY, GAME_REPORTS, PLUS, calendarRox, DEVICES, GENRES, ITEM_TYPES, REPORT_SUBJECTS } from "./catalog";

const WORDS = "apple river stone cloud maple tiger piano lemon comet garden rocket silver ocean pepper violet anchor basket candle meadow pebble ribbon saddle turtle walnut".split(" "); // plain words, so Roblox's filter leaves them alone

// Every action returns { ok: true, ... } or { error: "message" }.
// The user always comes from the session, never from the form.
const id = z.coerce.number().int().positive().max(999999999);
const refresh = () => revalidatePath("/", "layout");

function action(schema, run, { admin = false, quiet = false } = {}) {
  return async (input) => {
    try {
      const me = await getMe();
      if (!me) return { error: "Log in to do that." };
      if (admin && !me.is_admin) return { error: "Admins only." };
      const parsed = schema.safeParse(input);
      if (!parsed.success) return { error: parsed.error.issues[0].message };
      const result = await run(me, parsed.data, db());
      if (!result?.error && !quiet) refresh();
      return result ?? { ok: true };
    } catch (error) {
      console.error("Action failed:", error.message);
      return { error: "Something went wrong. Please try again." };
    }
  };
}

// ---- marketplace ----
const buy = action(z.object({ itemId: id, price: z.number().int().min(0) }), async (me, { itemId, price }, sql) => {
  try {
    // One statement, so either all of it happens or none of it does. If the item is
    // already owned the inventory insert fails and the charge is rolled back.
    const rows = await sql`
      WITH item AS (
        SELECT id, name, price, creator_id, limited, minted FROM items
        WHERE id = ${itemId} AND on_sale AND price = ${price} AND (limited IS NULL OR minted < limited) FOR UPDATE
      ), debit AS (
        UPDATE users u SET robux = u.robux - item.price FROM item
        WHERE u.id = ${me.id} AND u.robux >= item.price RETURNING u.robux
      ), owned AS (
        INSERT INTO inventory (user_id, item_id, serial)
        SELECT ${me.id}::int, item.id, CASE WHEN item.limited IS NOT NULL THEN item.minted + 1 END FROM item, debit RETURNING item_id, serial
      ), credit AS (
        UPDATE users u SET robux = u.robux + item.price FROM item, owned WHERE u.id = item.creator_id AND item.price > 0
      ), sold AS (
        UPDATE items SET sales = items.sales + 1, minted = COALESCE(owned.serial, items.minted) FROM owned WHERE items.id = owned.item_id
      ), log AS (
        INSERT INTO transactions (user_id, kind, amount, item_id)
        SELECT ${me.id}::int, 'purchase', -item.price, item.id FROM item, owned
        UNION ALL
        SELECT item.creator_id, 'sale', item.price, item.id FROM item, owned WHERE item.price > 0
      )
      SELECT robux FROM debit`;
    if (rows.length) return { ok: true, balance: rows[0].robux };
  } catch (error) {
    if (error.code === "23505") return { error: "You already own this item." };
    throw error;
  }
  const [item] = await sql`SELECT price, on_sale, limited, minted FROM items WHERE id = ${itemId}`;
  if (!item) return { error: "This item no longer exists." };
  if (!item.on_sale) return { error: "This item is off sale." };
  if (item.limited && item.minted >= item.limited) return { error: "This limited is sold out. You can still trade for one." };
  if (item.price !== price) return { error: "The price changed. Refresh and try again." };
  return { error: "You don't have enough Rox." };
});
export async function buyItem(input) { return buy(input); }

const favItem = action(z.object({ id, on: z.boolean() }), async (me, { id: itemId, on }, sql) => {
  if (on) await sql`INSERT INTO item_favorites (user_id, item_id) VALUES (${me.id}, ${itemId}) ON CONFLICT DO NOTHING`;
  else await sql`DELETE FROM item_favorites WHERE user_id = ${me.id} AND item_id = ${itemId}`;
});
export async function setItemFavorite(input) { return favItem(input); }

const favExperience = action(z.object({ id, on: z.boolean() }), async (me, { id: experienceId, on }, sql) => {
  if (on) {
    await sql`INSERT INTO experience_favorites (user_id, experience_id)
      SELECT ${me.id}::int, id FROM experiences WHERE id = ${experienceId} AND (is_public OR creator_id = ${me.id})
      ON CONFLICT DO NOTHING`;
  } else await sql`DELETE FROM experience_favorites WHERE user_id = ${me.id} AND experience_id = ${experienceId}`;
});
export async function setExperienceFavorite(input) { return favExperience(input); }

// Saves a search for signed-in users. It runs on page load, so it doesn't refresh the page.
export async function recordSearch(keyword) {
  const text = z.string().trim().min(1).max(60).safeParse(keyword);
  if (!text.success) return;
  try {
    const me = await getMe();
    if (!me) return;
    await db()`INSERT INTO search_history (user_id, keyword) VALUES (${me.id}, ${text.data.toLowerCase()})
      ON CONFLICT (user_id, keyword) DO UPDATE SET searched_at = now()`;
  } catch (error) {
    console.error("Could not save search:", error.message);
  }
}

const clearHistory = action(z.undefined(), (me, _, sql) => sql`DELETE FROM search_history WHERE user_id = ${me.id}`.then(() => ({ ok: true })));
export async function clearSearches() { return clearHistory(undefined); }

// ---- avatar ----
const equip = action(z.object({ itemId: id, on: z.boolean() }), async (me, { itemId, on }, sql) => {
  if (!on) {
    await sql`DELETE FROM equipped WHERE user_id = ${me.id} AND item_id = ${itemId}`;
    return { ok: true };
  }
  const rows = await sql`
    INSERT INTO equipped (user_id, slot, item_id)
    SELECT v.user_id, i.type, i.id FROM inventory v JOIN items i ON i.id = v.item_id
    WHERE v.user_id = ${me.id} AND v.item_id = ${itemId}
    ON CONFLICT (user_id, slot) DO UPDATE SET item_id = EXCLUDED.item_id RETURNING item_id`;
  return rows.length ? { ok: true } : { error: "You don't own that item." };
});
export async function setEquipped(input) { return equip(input); }

const three = z.array(z.number().min(-1).max(1)).length(3);
const fit = action(z.object({ itemId: id, adjust: z.object({ p: three, r: three, s: three }).nullable() }), async (me, { itemId, adjust }, sql) => {
  const rows = await sql`UPDATE inventory SET adjust = ${adjust && JSON.stringify(adjust)}::jsonb WHERE user_id = ${me.id} AND item_id = ${itemId} RETURNING item_id`;
  return rows.length ? { ok: true } : { error: "You don't own that item." };
});
export async function saveAdjust(input) { return fit(input); }

const skin = action(z.string().regex(/^#[0-9a-f]{6}(,#[0-9a-f]{6}){5}$|^#[0-9a-f]{6}$/i, "Pick a color."), async (me, color, sql) => {
  await sql`UPDATE users SET skin_color = ${color} WHERE id = ${me.id}`;
});
export async function setSkinColor(color) { return skin(color); }

const outfitName = z.string().trim().min(1, "Give the outfit a name.").max(30, "Keep the name under 30 characters.");
const saveLook = action(outfitName, async (me, name, sql) => {
  const rows = await sql`
    INSERT INTO outfits (user_id, name, skin_color, item_ids)
    SELECT u.id, ${name}, u.skin_color, COALESCE((SELECT array_agg(item_id) FROM equipped WHERE user_id = u.id), '{}')
    FROM users u WHERE u.id = ${me.id} AND (SELECT count(*) FROM outfits WHERE user_id = ${me.id}) < 50
    RETURNING id`;
  return rows.length ? { ok: true } : { error: "You can save up to 50 outfits." };
});
export async function saveOutfit(name) { return saveLook(name); }

const wearLook = action(id, async (me, outfitId, sql) => {
  const [outfit] = await sql`SELECT skin_color, item_ids FROM outfits WHERE id = ${outfitId} AND user_id = ${me.id}`;
  if (!outfit) return { error: "That outfit no longer exists." };
  await sql.transaction([
    sql`UPDATE users SET skin_color = ${outfit.skin_color} WHERE id = ${me.id}`,
    sql`DELETE FROM equipped WHERE user_id = ${me.id}`,
    sql`INSERT INTO equipped (user_id, slot, item_id)
      SELECT v.user_id, i.type, i.id FROM inventory v JOIN items i ON i.id = v.item_id
      WHERE v.user_id = ${me.id} AND i.id = ANY(${outfit.item_ids}) ON CONFLICT DO NOTHING`,
  ]);
});
export async function wearOutfit(outfitId) { return wearLook(outfitId); }

const dropLook = action(id, (me, outfitId, sql) => sql`DELETE FROM outfits WHERE id = ${outfitId} AND user_id = ${me.id}`.then(() => ({ ok: true })));
export async function deleteOutfit(outfitId) { return dropLook(outfitId); }

// Gets a ready-made avatar (paying once) and puts it on. Everything it's made of goes into the inventory.
const getAvatar = action(z.object({ avatarId: z.string().max(40), price: z.number().int().min(0) }), async (me, { avatarId, price }, sql) => {
  const [had] = await sql`SELECT 1 FROM avatar_owners WHERE user_id = ${me.id} AND avatar_id = ${avatarId}`;
  if (!had) {
    const rows = await sql`WITH wanted AS (SELECT id, name, price FROM avatars WHERE id = ${avatarId} AND active AND price = ${price}
      ), paid AS (UPDATE users u SET robux = u.robux - wanted.price FROM wanted WHERE u.id = ${me.id} AND u.robux >= wanted.price RETURNING u.id
      ), owned AS (INSERT INTO avatar_owners (user_id, avatar_id) SELECT paid.id, wanted.id FROM paid, wanted RETURNING avatar_id
      ), log AS (INSERT INTO transactions (user_id, kind, amount, note) SELECT ${me.id}::int, 'purchase', -wanted.price, 'Avatar: ' || wanted.name FROM wanted, owned WHERE wanted.price > 0)
      SELECT avatar_id FROM owned`.catch((error) => { if (error.code === "23505") return [{}]; throw error; }); // got it in another tab a moment ago
    if (!rows.length) return { error: me.robux < price ? "You don't have enough Rox." : "This avatar changed. Refresh the page and try again." };
  }
  const [avatar] = await sql`SELECT skin_color, item_ids FROM avatars WHERE id = ${avatarId}`;
  await sql.transaction([
    sql`INSERT INTO inventory (user_id, item_id) SELECT ${me.id}::int, id FROM items WHERE id = ANY(${avatar.item_ids}) ON CONFLICT DO NOTHING`,
    sql`UPDATE users SET skin_color = ${avatar.skin_color} WHERE id = ${me.id}`,
    sql`DELETE FROM equipped WHERE user_id = ${me.id}`,
    sql`INSERT INTO equipped (user_id, slot, item_id) SELECT ${me.id}::int, type, id FROM items WHERE id = ANY(${avatar.item_ids}) ON CONFLICT DO NOTHING`,
  ]);
});
export async function wearAvatar(input) { return getAvatar(input); }

// ---- people ----
const friend = action(z.object({ userId: id, on: z.boolean() }), async (me, { userId, on }, sql) => {
  if (userId === me.id) return { error: "That's you!" };
  if (!on) {
    await sql`DELETE FROM friendships WHERE (requester_id = ${me.id} AND addressee_id = ${userId})
      OR (requester_id = ${userId} AND addressee_id = ${me.id})`;
    return { ok: true };
  }
  const accepted = await sql`UPDATE friendships SET accepted = true
    WHERE requester_id = ${userId} AND addressee_id = ${me.id} RETURNING 1`;
  if (accepted.length) return { ok: true };
  const [user] = await sql`SELECT friend_privacy FROM users WHERE id = ${userId}`;
  if (!user) return { error: "That user no longer exists." };
  if (user.friend_privacy !== "everyone") return { error: "This user isn't accepting friend requests." };
  await sql`INSERT INTO friendships (requester_id, addressee_id) VALUES (${me.id}, ${userId}) ON CONFLICT DO NOTHING`;
});
export async function setFriend(input) { return friend(input); }

const follow = action(z.object({ userId: id, on: z.boolean() }), async (me, { userId, on }, sql) => {
  if (userId === me.id) return { error: "That's you!" };
  if (on) await sql`INSERT INTO follows (follower_id, followed_id) VALUES (${me.id}, ${userId}) ON CONFLICT DO NOTHING`;
  else await sql`DELETE FROM follows WHERE follower_id = ${me.id} AND followed_id = ${userId}`;
});
export async function setFollow(input) { return follow(input); }

// ---- settings ----
const profile = action(z.object({
  displayName: z.string().trim().min(3, "Display name needs at least 3 characters.").max(20, "Display name can be up to 20 characters."),
  bio: z.string().trim().max(500, "About can be up to 500 characters."),
}), async (me, { displayName, bio }, sql) => {
  await sql`UPDATE users SET display_name = ${displayName}, bio = ${bio} WHERE id = ${me.id}`;
});
export async function saveProfile(input) { return profile(input); }

const privacy = action(z.object({
  inventory: z.enum(["everyone", "friends", "nobody"]), friends: z.enum(["everyone", "nobody"]),
}), async (me, { inventory, friends }, sql) => {
  await sql`UPDATE users SET inventory_privacy = ${inventory}, friend_privacy = ${friends} WHERE id = ${me.id}`;
});
export async function savePrivacy(input) { return privacy(input); }

const password = action(z.object({
  current: z.string().min(1, "Enter your current password."),
  next: z.string().min(15, "New password needs at least 15 characters.").max(72, "New password can be up to 72 characters."),
}), async (me, { current, next }, sql) => {
  const [row] = await sql`SELECT password FROM users WHERE id = ${me.id}`;
  if (!(await bcrypt.compare(current, row.password))) return { error: "Current password is wrong." };
  await sql`UPDATE users SET password = ${await bcrypt.hash(next, 10)} WHERE id = ${me.id}`;
});
export async function changePassword(input) { return password(input); }

const background = z.string().refine(isBackground, "Pick a background.");
const appearance = action(z.object({ site: background, banner: background, stage: background, accent: z.string().refine(isAccent, "Pick a color."), profile: z.string().refine(isAccent, "Pick a color.") }),
  async (me, theme, sql) => {
    if (theme.profile && !me.plus && theme.profile !== me.theme.profile) return { error: "Choosing your color needs Roxel Plus." };
    await sql`UPDATE users SET theme = ${JSON.stringify(theme)}::jsonb WHERE id = ${me.id}`;
  });
export async function saveAppearance(input) { return appearance(input); }

// ---- create ----
const name = z.string().trim().min(3, "Name needs at least 3 characters.").max(50, "Name can be up to 50 characters.");
const description = z.string().trim().max(1000, "Description can be up to 1,000 characters.");
const experienceSchema = z.object({
  id: id.optional(), groupId: id.nullable().default(null), name, description, genre: z.enum(GENRES), isPublic: z.boolean(),
  maxPlayers: z.coerce.number().int().min(1, "Server size must be 1 to 100.").max(100, "Server size must be 1 to 100."),
  devices: z.array(z.enum(Object.keys(DEVICES))).min(1, "Pick at least one device."),
});
const experience = action(experienceSchema, async (me, e, sql) => {
  if (e.groupId && !(await sql`SELECT 1 FROM groups WHERE id = ${e.groupId} AND owner_id = ${me.id} AND active`).length) return { error: "You can only publish for a community you own." };
  if (e.id) {
    const rows = await sql`UPDATE experiences SET name = ${e.name}, description = ${e.description}, genre = ${e.genre},
      is_public = ${e.isPublic}, max_players = ${e.maxPlayers}, devices = ${e.devices}, group_id = ${e.groupId}, updated_at = now()
      WHERE id = ${e.id} AND creator_id = ${me.id} RETURNING id`;
    return rows.length ? { ok: true } : { error: "You can only edit your own experiences." };
  }
  const [made] = await sql`INSERT INTO experiences (name, description, genre, creator_id, is_public, max_players, devices, group_id)
    VALUES (${e.name}, ${e.description}, ${e.genre}, ${me.id}, ${e.isPublic}, ${e.maxPlayers}, ${e.devices}, ${e.groupId}) RETURNING id`;
  return { ok: true, id: made.id };
});
export async function saveExperience(input) { return experience(input); }

const place = action(z.object({ id, place: z.string().max(3000000, "This place is too big to save."), publish: z.boolean().optional() }), async (me, { id: experienceId, place: text, publish }, sql) => {
  let clean;
  try { clean = JSON.stringify(cleanPlace(JSON.parse(text))); } catch (error) { return { error: error instanceof SyntaxError ? "This place couldn't be read." : error.message }; }
  const rows = await sql`INSERT INTO places (experience_id, data) SELECT id, ${clean}::jsonb FROM experiences WHERE id = ${experienceId} AND creator_id = ${me.id}
    ON CONFLICT (experience_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now() RETURNING experience_id`;
  if (!rows.length) return { error: "You can only edit your own experiences." };
  await sql`UPDATE experiences SET updated_at = now(), is_public = is_public OR ${Boolean(publish)} WHERE id = ${experienceId}`;
  return { ok: true };
}, { quiet: true });
export async function savePlace(input) { return place(input); }

const color = z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a color.");
const itemSchema = z.object({
  id: id.optional(), name, description, onSale: z.boolean(),
  type: z.string(), style: z.string(), color, color2: color,
  price: z.coerce.number().int("Price must be a whole number.").min(0, "Price can't be negative.").max(1000000, "Price can be up to 1,000,000."),
}).refine((i) => i.id || (MADE_HERE.includes(i.type) && ITEM_TYPES[i.type].styles.includes(i.style)), "Pick a style.");
const item = action(itemSchema, async (me, i, sql) => {
  if (i.id) {
    // Type and artwork stay fixed after publishing so buyers keep what they bought.
    const rows = await sql`UPDATE items SET name = ${i.name}, description = ${i.description}, price = ${i.price},
      on_sale = ${i.onSale}::boolean AND NOT removed, review_sale = ${i.onSale} WHERE id = ${i.id} AND creator_id = ${me.id} RETURNING id`;
    return rows.length ? { ok: true } : { error: "You can only edit your own items." };
  }
  await sql`WITH made AS (
      INSERT INTO items (name, description, type, style, color, color2, price, on_sale, creator_id)
      VALUES (${i.name}, ${i.description}, ${i.type}, ${i.style}, ${i.color}, ${i.color2}, ${i.price}, ${i.onSale}, ${me.id})
      RETURNING id, creator_id
    ) INSERT INTO inventory (user_id, item_id) SELECT creator_id, id FROM made`;
});
export async function saveItem(input) { return item(input); }

// ---- daily Rox and Plus ----
const daily = action(z.undefined(), async (me, _, sql) => {
  const rows = await sql`WITH d AS (SELECT (now() AT TIME ZONE 'utc')::date AS today), next AS (
      SELECT u.id, d.today, CASE WHEN u.daily_on = d.today - 1 AND u.daily_day < 7 THEN u.daily_day + 1 ELSE 1 END AS day
      FROM users u, d WHERE u.id = ${me.id} AND u.daily_on IS DISTINCT FROM d.today FOR UPDATE OF u
    ), paid AS (
      UPDATE users u SET daily_on = next.today, daily_day = next.day, robux = u.robux + (${DAILY}::int[])[next.day] FROM next WHERE u.id = next.id
    ) INSERT INTO transactions (user_id, kind, amount, note) SELECT id, 'reward', (${DAILY}::int[])[day], 'Daily Rox, day ' || day FROM next RETURNING amount`;
  return rows.length ? { ok: true, amount: rows[0].amount } : { error: "You already claimed today's Rox." };
});
export async function claimDaily() { return daily(undefined); }

const plus = action(z.undefined(), async (me, _, sql) => {
  // Buying more time adds to what is left. A lapsed Plus starts fresh, with the first weekly Rox a week from now.
  const rows = await sql`WITH paid AS (
      UPDATE users SET robux = robux - ${PLUS.price}::int,
        plus_next = CASE WHEN plus_until > now() THEN plus_next ELSE now() + interval '7 days' END,
        plus_until = GREATEST(plus_until, now()) + ${PLUS.days}::int * interval '1 day'
      WHERE id = ${me.id} AND robux >= ${PLUS.price}::int AND (plus_until IS NULL OR plus_until < now() + interval '1 year') RETURNING id
    ) INSERT INTO transactions (user_id, kind, amount, note) SELECT id, 'purchase', -${PLUS.price}::int, 'Roxel Plus, 2 weeks' FROM paid RETURNING id`;
  if (rows.length) return { ok: true };
  return { error: me.robux < PLUS.price ? "You don't have enough Rox." : "You already have more than a year of Plus." };
});
export async function buyPlus() { return plus(undefined); }

// ---- trades ----
const side = z.array(id).min(1, "Pick at least one item from each side.").max(4, "Up to 4 items on each side.").refine((a) => new Set(a).size === a.length, "Each item can only be added once.");
const rox = z.number().int("Rox must be a whole number.").min(0, "Rox can't be negative.").max(1000000, "Up to 1,000,000 Rox.");
const offer = action(z.object({ userId: id, give: side, want: side, giveRox: rox, wantRox: rox }), async (me, t, sql) => {
  if (t.userId === me.id) return { error: "You can't trade with yourself." };
  const them = await getProfile(t.userId);
  if (!them) return { error: "That user no longer exists." };
  if (!(await canSeeInventory(me, them))) return { error: "This user's inventory is private, so you can't trade with them." };
  if (!me.plus) return { error: "Trading needs Roxel Plus." };
  if (!them.plus) return { error: `${them.display_name} needs Roxel Plus before you can trade.` };
  if (me.robux < t.giveRox) return { error: "You don't have that much Rox." };
  if (t.give.some((i) => t.want.includes(i))) return { error: "You can't trade an item for the same item." };
  const rows = await sql`WITH wanted AS (
      SELECT v.item_id, v.user_id, v.serial FROM inventory v JOIN items i ON i.id = v.item_id AND i.limited IS NOT NULL AND v.serial IS NOT NULL
      WHERE (v.user_id = ${me.id} AND v.item_id = ANY(${t.give}::int[])) OR (v.user_id = ${t.userId} AND v.item_id = ANY(${t.want}::int[]))
    ), clash AS (
      SELECT 1 FROM inventory WHERE (user_id = ${t.userId} AND item_id = ANY(${t.give}::int[])) OR (user_id = ${me.id} AND item_id = ANY(${t.want}::int[]))
    ), made AS (
      INSERT INTO trades (sender_id, recipient_id, sender_rox, recipient_rox)
      SELECT ${me.id}::int, ${t.userId}::int, ${t.giveRox}::int, ${t.wantRox}::int
      WHERE (SELECT count(*) FROM wanted) = ${t.give.length + t.want.length}::int AND NOT EXISTS (SELECT 1 FROM clash)
        AND (SELECT count(*) FROM trades WHERE sender_id = ${me.id} AND status = 'pending') < 30
      RETURNING id
    ), kept AS (
      INSERT INTO trade_items (trade_id, item_id, owner_id, serial) SELECT made.id, w.item_id, w.user_id, w.serial FROM made, wanted w
    ) SELECT id FROM made`;
  if (rows.length) return { ok: true, id: rows[0].id };
  const [why] = await sql`SELECT (SELECT count(*)::int FROM trades WHERE sender_id = ${me.id} AND status = 'pending') AS open,
    EXISTS (SELECT 1 FROM inventory WHERE user_id = ${t.userId} AND item_id = ANY(${t.give}::int[])) AS they,
    EXISTS (SELECT 1 FROM inventory WHERE user_id = ${me.id} AND item_id = ANY(${t.want}::int[])) AS i`;
  if (why.they) return { error: `${them.display_name} already owns something you're offering.` };
  if (why.i) return { error: "You already own something you're asking for." };
  if (why.open >= 30) return { error: "You have 30 open offers. Cancel one first." };
  return { error: "One of these items has changed hands. Refresh and try again." };
});
export async function sendTrade(input) { return offer(input); }

const TRADE_ERRORS = {
  gone: "This trade is no longer open.", plus: "You both need Roxel Plus for this trade.", sender_rox: "They don't have enough Rox for this trade anymore.", recipient_rox: "You don't have enough Rox for this trade.",
  missing: "One of these items has changed hands, so this trade can't go through.", duplicate: "One of you already owns an item in this trade.",
};
const answer = action(z.object({ tradeId: id, what: z.enum(["accept", "decline", "cancel"]) }), async (me, { tradeId, what }, sql) => {
  if (what === "accept") {
    const [{ result }] = await sql`SELECT accept_trade(${tradeId}::int, ${me.id}::int) AS result`;
    return result === "ok" ? { ok: true } : { error: TRADE_ERRORS[result] };
  }
  const rows = what === "cancel"
    ? await sql`UPDATE trades SET status = 'cancelled', updated_at = now() WHERE id = ${tradeId} AND sender_id = ${me.id} AND status = 'pending' RETURNING id`
    : await sql`UPDATE trades SET status = 'declined', updated_at = now() WHERE id = ${tradeId} AND recipient_id = ${me.id} AND status = 'pending' RETURNING id`;
  return rows.length ? { ok: true } : { error: TRADE_ERRORS.gone };
});
export async function answerTrade(input) { return answer(input); }

// ---- messages, groups, reports, codes ----
const message = action(z.object({ userId: id, body: z.string().trim().min(1, "Write a message first.").max(1000, "Messages can be up to 1,000 characters.") }),
  async (me, { userId, body }, sql) => {
    // Friends only, at most 20 a minute.
    const rows = await sql`INSERT INTO messages (sender_id, recipient_id, body)
      SELECT ${me.id}::int, ${userId}::int, ${body}
      WHERE EXISTS (SELECT 1 FROM friendships WHERE accepted
          AND ((requester_id = ${me.id} AND addressee_id = ${userId}) OR (requester_id = ${userId} AND addressee_id = ${me.id})))
        AND (SELECT count(*) FROM messages WHERE sender_id = ${me.id} AND created_at > now() - interval '1 minute') < 20
      RETURNING id`;
    return rows.length ? { ok: true } : { error: "You can only message friends. If you are friends, wait a minute and try again." };
  });
export async function sendMessage(input) { return message(input); }

const read = action(id, (me, messageId, sql) => sql`UPDATE messages SET is_read = true WHERE id = ${messageId} AND recipient_id = ${me.id}`.then(() => ({ ok: true })));
export async function markRead(messageId) { return read(messageId); }

const group = action(z.object({ name, description }), async (me, g, sql) => {
  try {
    const rows = await sql`WITH made AS (
        INSERT INTO groups (name, description, owner_id) SELECT ${g.name}, ${g.description}, ${me.id}::int
        WHERE (SELECT count(*) FROM groups WHERE owner_id = ${me.id}) < 10 RETURNING id, owner_id
      ) INSERT INTO group_members (group_id, user_id) SELECT id, owner_id FROM made RETURNING group_id`;
    return rows.length ? { ok: true, id: rows[0].group_id } : { error: "You can own up to 10 communities." };
  } catch (error) {
    if (error.code === "23505") return { error: "That community name is taken." };
    throw error;
  }
});
export async function createGroup(input) { return group(input); }

const membership = action(z.object({ groupId: id, on: z.boolean() }), async (me, { groupId, on }, sql) => {
  if (on) {
    // Joining a closed group sends a request instead.
    await sql`INSERT INTO group_members (group_id, user_id, pending) SELECT id, ${me.id}::int, NOT is_open FROM groups WHERE id = ${groupId} AND active ON CONFLICT DO NOTHING`;
    return { ok: true };
  }
  const rows = await sql`DELETE FROM group_members m USING groups g WHERE g.id = m.group_id AND m.group_id = ${groupId}
    AND m.user_id = ${me.id} AND g.owner_id <> ${me.id} RETURNING 1`;
  return rows.length ? { ok: true } : { error: "The owner can't leave their own community." };
});
export async function setGroupMembership(input) { return membership(input); }

const color6 = z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a color.");
const rankName = z.string().trim().min(1, "Rank names can't be empty.").max(20, "Rank names can be up to 20 characters.");
const LINK_HOSTS = { discord: ["discord.gg", "discord.com"], youtube: ["youtube.com", "youtu.be"], x: ["x.com", "twitter.com"], tiktok: ["tiktok.com"], twitch: ["twitch.tv"] };
const link = (hosts) => z.string().trim().max(200).refine((v) => { if (!v) return true; try { const u = new URL(v); return u.protocol === "https:" && hosts.some((h) => u.hostname === h || u.hostname === `www.${h}`); } catch { return false; } }, `Use an https link to ${hosts[0]}.`);
// Only the fields that are sent change. Every change goes into the community's audit log.
const CHANGES = {
  name: ["Changed the name", name], description: ["Changed the description", description], is_open: ["Changed who can join", z.boolean()],
  look: ["Changed the emblem design or banner", z.object({ shape: z.enum(EMBLEM_SHAPES), symbol: z.enum(EMBLEM_SYMBOLS), color: color6, color2: color6, banner: background })],
  ranks: ["Renamed roles", z.object({ owner: rankName, officer: rankName, member: rankName })],
  links: ["Changed the social links", z.object(Object.fromEntries(Object.entries(LINK_HOSTS).map(([k, hosts]) => [k, link(hosts)])))],
  active: ["Deactivated the community", z.literal(false)],
};
const configure = action(z.object({ groupId: id, ...Object.fromEntries(Object.entries(CHANGES).map(([k, [, schema]]) => [k, schema.optional()])) }), async (me, { groupId, ...changes }, sql) => {
  const keys = Object.keys(changes).filter((k) => changes[k] !== undefined);
  if (!keys.length) return { error: "Nothing to save." };
  try {
    const set = keys.map((k, i) => `${k} = $${i + 3}${["look", "ranks", "links"].includes(k) ? "::jsonb" : ""}`).join(", ");
    const rows = await sql(`UPDATE groups SET ${set} WHERE id = $1 AND owner_id = $2 AND active RETURNING id`, [groupId, me.id, ...keys.map((k) => (typeof changes[k] === "object" ? JSON.stringify(changes[k]) : changes[k]))]);
    if (!rows.length) return { error: "Only the owner can change this community." };
  } catch (error) {
    if (error.code === "23505") return { error: "That community name is taken." };
    throw error;
  }
  for (const k of keys) await note(sql, groupId, me.id, CHANGES[k][0]);
  return { ok: true };
});
export async function saveGroup(input) { return configure(input); }
const note = (sql, groupId, userId, what) => sql`INSERT INTO group_log (group_id, user_id, what) VALUES (${groupId}, ${userId}, ${what})`;

const SIGNS = [["image/png", "\x89PNG"], ["image/jpeg", "\xff\xd8\xff"], ["image/webp", "RIFF"]];
const picture = action(z.object({ groupId: id, kind: z.enum(["icon", "cover"]), data: z.string().max(2800000, "Images can be up to 2 MB.").regex(/^[A-Za-z0-9+/]+=*$/, "That file couldn't be read.").nullable() }), async (me, { groupId, kind, data }, sql) => {
  if (!(await sql`SELECT 1 FROM groups WHERE id = ${groupId} AND owner_id = ${me.id} AND active`).length) return { error: "Only the owner can change this community." };
  let asset = null;
  if (data) {
    const head = Buffer.from(data.slice(0, 24), "base64").toString("latin1"), type = SIGNS.find(([mime, sign]) => head.startsWith(sign) && (mime !== "image/webp" || head.slice(8, 12) === "WEBP"))?.[0];
    if (!type) return { error: "Use a PNG, JPG or WebP image." };
    const recent = await sql`SELECT count(*)::int AS n FROM group_log WHERE user_id = ${me.id} AND what LIKE 'Uploaded%' AND created_at > now() - interval '1 day'`;
    if (recent[0].n >= 20) return { error: "You've uploaded a lot today. Try again tomorrow." };
    [asset] = await sql`INSERT INTO assets (mime, data) VALUES (${type}, ${data}) RETURNING id`;
  }
  if (kind === "icon") await sql`UPDATE groups SET icon_id = ${asset?.id ?? null} WHERE id = ${groupId}`;
  else await sql`UPDATE groups SET cover_id = ${asset?.id ?? null} WHERE id = ${groupId}`;
  await note(sql, groupId, me.id, `${asset ? "Uploaded" : "Removed"} the ${kind === "icon" ? "emblem" : "cover photo"}`);
  return { ok: true };
});
export async function setGroupPicture(input) { return picture(input); }

const transfer = action(z.object({ groupId: id, username: z.string().trim().min(1, "Enter a username.").max(20) }), async (me, { groupId, username }, sql) => {
  const rows = await sql`UPDATE groups g SET owner_id = u.id FROM users u JOIN group_members m ON m.user_id = u.id AND NOT m.pending
    WHERE g.id = ${groupId} AND m.group_id = g.id AND g.owner_id = ${me.id} AND g.active AND lower(u.username) = lower(${username}) AND u.id <> ${me.id} RETURNING u.username`;
  if (!rows.length) return { error: "They need to be a member of this community." };
  await note(sql, groupId, me.id, `Transferred the community to @${rows[0].username}`);
  return { ok: true };
});
export async function transferGroup(input) { return transfer(input); }

const fund = action(z.object({ groupId: id, amount: z.coerce.number().int("Enter a whole number.").min(1, "Enter an amount.").max(1000000), username: z.string().trim().max(20).optional() }), async (me, { groupId, amount, username }, sql) => {
  if (!username) { // from your own balance into the community
    const rows = await sql`WITH paid AS (UPDATE users SET robux = robux - ${amount}::int WHERE id = ${me.id} AND robux >= ${amount}::int
        AND EXISTS (SELECT 1 FROM group_members m JOIN groups g ON g.id = m.group_id WHERE g.id = ${groupId} AND g.active AND m.user_id = ${me.id} AND NOT m.pending) RETURNING id
      ), kept AS (UPDATE groups SET funds = funds + ${amount}::int FROM paid WHERE groups.id = ${groupId} RETURNING groups.name)
      INSERT INTO transactions (user_id, kind, amount, note) SELECT ${me.id}::int, 'transfer', -${amount}::int, 'Added to ' || name FROM kept RETURNING id`;
    if (!rows.length) return { error: "You don't have enough Rox." };
    await note(sql, groupId, me.id, `Added ${amount} Rox to the funds`);
    return { ok: true };
  }
  const rows = await sql`WITH who AS (SELECT u.id FROM users u JOIN group_members m ON m.user_id = u.id AND m.group_id = ${groupId} AND NOT m.pending WHERE lower(u.username) = lower(${username})
    ), spent AS (UPDATE groups SET funds = funds - ${amount}::int WHERE id = ${groupId} AND owner_id = ${me.id} AND active AND funds >= ${amount}::int AND EXISTS (SELECT 1 FROM who) RETURNING name
    ), paid AS (UPDATE users u SET robux = u.robux + ${amount}::int FROM who, spent WHERE u.id = who.id)
    INSERT INTO transactions (user_id, kind, amount, note) SELECT who.id, 'payout', ${amount}::int, 'Payout from ' || spent.name FROM who, spent RETURNING id`;
  if (!rows.length) return { error: "Check the username is a member and the community has enough Rox." };
  await note(sql, groupId, me.id, `Paid ${amount} Rox to @${username}`);
  return { ok: true };
});
export async function moveGroupFunds(input) { return fund(input); }

const staffOf = async (sql, groupId, userId) => (await sql`SELECT 1 FROM groups g WHERE g.id = ${groupId} AND g.active AND (g.owner_id = ${userId}
  OR EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ${userId} AND m.is_officer AND NOT m.pending))`).length > 0;
const announce = action(z.object({ groupId: id, body: z.string().trim().min(1, "Write something first.").max(1000, "Announcements can be up to 1,000 characters.") }), async (me, { groupId, body }, sql) => {
  if (!(await staffOf(sql, groupId, me.id))) return { error: "Only the owner and officers can post announcements." };
  await sql`INSERT INTO group_posts (group_id, user_id, body) VALUES (${groupId}, ${me.id}, ${body})`;
  await note(sql, groupId, me.id, "Posted an announcement");
  return { ok: true };
});
export async function postAnnouncement(input) { return announce(input); }
const unpost = action(z.object({ groupId: id, postId: id }), async (me, { groupId, postId }, sql) => {
  if (!(await staffOf(sql, groupId, me.id))) return { error: "Only the owner and officers can do that." };
  await sql`DELETE FROM group_posts WHERE id = ${postId} AND group_id = ${groupId}`;
  await note(sql, groupId, me.id, "Deleted an announcement");
  return { ok: true };
});
export async function deleteAnnouncement(input) { return unpost(input); }

const shout = action(z.object({ groupId: id, text: z.string().trim().max(200, "Shouts can be up to 200 characters.") }), async (me, { groupId, text }, sql) => {
  if (!(await staffOf(sql, groupId, me.id))) return { error: "Only the owner and officers can post a shout." };
  await sql`UPDATE groups SET shout = ${text} WHERE id = ${groupId}`;
  await note(sql, groupId, me.id, text ? "Posted a shout" : "Cleared the shout");
  return { ok: true };
});
export async function setShout(input) { return shout(input); }

const manage = action(z.object({ groupId: id, userId: id, what: z.enum(["accept", "remove", "promote", "demote"]) }), async (me, { groupId, userId, what }, sql) => {
  const [g] = await sql`SELECT g.owner_id, COALESCE((SELECT m.is_officer AND NOT m.pending FROM group_members m WHERE m.group_id = g.id AND m.user_id = ${me.id}), false) AS officer FROM groups g WHERE g.id = ${groupId} AND g.active`;
  const owner = g?.owner_id === me.id;
  if (!g || !(owner || g.officer)) return { error: "You can't manage this community." };
  if (userId === g.owner_id) return { error: "You can't change the owner." };
  if (what === "accept") await sql`UPDATE group_members SET pending = false WHERE group_id = ${groupId} AND user_id = ${userId}`;
  else if (what === "remove") {
    const rows = await sql`DELETE FROM group_members WHERE group_id = ${groupId} AND user_id = ${userId} AND (${owner}::boolean OR NOT is_officer) RETURNING 1`;
    if (!rows.length) return { error: "Only the owner can remove an officer." };
  } else if (!owner) return { error: "Only the owner can change ranks." };
  else await sql`UPDATE group_members SET is_officer = ${what === "promote"} WHERE group_id = ${groupId} AND user_id = ${userId} AND NOT pending`;
  await note(sql, groupId, me.id, `${{ accept: "Accepted", remove: "Removed", promote: "Promoted", demote: "Demoted" }[what]} member #${userId}`);
  return { ok: true };
});
export async function manageMember(input) { return manage(input); }

const report = action(z.object({
  userId: id.nullable(), subject: z.string().refine((s) => REPORT_SUBJECTS.includes(s) || GAME_REPORTS.includes(s), "Please select a category."),
  comment: z.string().trim().min(5, "Tell us what happened.").max(1000, "Comments can be up to 1,000 characters."),
}), async (me, r, sql) => {
  // Attach what the reported person said lately, since chat is only kept for two days.
  const said = r.userId ? await sql`SELECT body FROM chat_messages WHERE user_id = ${r.userId} ORDER BY id DESC LIMIT 8` : [];
  if (said.length) r.comment += `\n\nTheir last chat messages:\n${said.reverse().map((m) => m.body).join("\n")}`;
  const rows = await sql`INSERT INTO reports (reporter_id, user_id, subject, comment)
    SELECT ${me.id}::int, ${r.userId}::int, ${r.subject}, ${r.comment}
    WHERE (SELECT count(*) FROM reports WHERE reporter_id = ${me.id} AND created_at > now() - interval '1 day') < 20 RETURNING id`;
  return rows.length ? { ok: true } : { error: "You've sent a lot of reports today. Try again tomorrow." };
});
export async function sendReport(input) { return report(input); }

const codeText = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,30}$/, "Codes are 4 to 30 letters, numbers or dashes.");
const redeem = action(codeText, async (me, code, sql) => {
  try {
    const rows = await sql`WITH used AS (
        UPDATE redeem_codes SET uses_left = uses_left - 1 WHERE code = ${code} AND uses_left > 0 RETURNING code, amount
      ), claimed AS (
        INSERT INTO redemptions (code, user_id) SELECT code, ${me.id}::int FROM used RETURNING code
      ), paid AS (
        UPDATE users SET robux = robux + used.amount FROM used, claimed WHERE users.id = ${me.id}
      ), log AS (
        INSERT INTO transactions (user_id, kind, amount, note) SELECT ${me.id}::int, 'reward', amount, 'Redeemed code' FROM used, claimed
      ) SELECT amount FROM used`;
    return rows.length ? { ok: true, amount: rows[0].amount } : { error: "That code isn't valid or has run out." };
  } catch (error) {
    if (error.code === "23505") return { error: "You already used this code." };
    throw error;
  }
});
export async function redeemCode(code) { return redeem(code); }

// ---- playing ----
const say = action(z.object({ experienceId: id, channel: z.enum(["here", "global", "friends"]), body: z.string().trim().min(1).max(200, "Messages can be up to 200 characters.") }), async (me, { experienceId, channel, body }, sql) => {
  if (!me.can_chat) return { error: "Chat is off for this account." };
  const rows = await sql`INSERT INTO chat_messages (channel, experience_id, user_id, body)
    SELECT ${channel}, e.id, ${me.id}::int, ${cleanChat(body)} FROM experiences e WHERE e.id = ${experienceId} AND (e.is_public OR e.creator_id = ${me.id})
      AND (SELECT count(*) FROM chat_messages WHERE user_id = ${me.id} AND created_at > now() - interval '10 seconds') < 5 RETURNING id`;
  if (!rows.length) return { error: "You're sending messages too fast." };
  if (rows[0].id % 50 === 0) await sql`DELETE FROM chat_messages WHERE created_at < now() - interval '2 days'`;
  return { ok: true };
}, { quiet: true });
export async function sendChat(input) { return say(input); }
const inviteList = action(z.undefined(), async (me) => ({ ok: true, friends: await getFriendsForInvite(me.id) }), { quiet: true });
export async function listInvites() { return inviteList(undefined); }

const calendar = action(z.undefined(), async (me, _, sql) => {
  const [{ month, day }] = await sql`SELECT extract(month FROM now() AT TIME ZONE 'utc')::int AS month, extract(day FROM now() AT TIME ZONE 'utc')::int AS day`;
  if (month !== 12) return { error: "The calendar opens in December." };
  const rows = await sql`WITH opened AS (INSERT INTO calendar_claims (user_id, day) SELECT ${me.id}::int, (now() AT TIME ZONE 'utc')::date
      WHERE extract(day FROM now() AT TIME ZONE 'utc') = ${day} ON CONFLICT DO NOTHING RETURNING user_id
    ), paid AS (UPDATE users u SET robux = u.robux + ${calendarRox(day)}::int FROM opened WHERE u.id = opened.user_id)
    INSERT INTO transactions (user_id, kind, amount, note) SELECT user_id, 'reward', ${calendarRox(day)}::int, ${`Christmas Calendar, December ${day}`} FROM opened RETURNING amount`;
  return rows.length ? { ok: true, amount: rows[0].amount } : { error: "You already opened today's door." };
});
export async function openDoor() { return calendar(undefined); }

// Signed-out visitors can play too, so this one doesn't need an account.
export async function recordVisit(experienceId) {
  const parsed = id.safeParse(experienceId);
  if (!parsed.success) return;
  try { await db()`UPDATE experiences SET visits = LEAST(visits::bigint + 1, 2000000000) WHERE id = ${parsed.data} AND is_public`; }
  catch (error) { console.error("Could not count visit:", error.message); }
}

const score = action(z.object({ experienceId: id, points: z.number().int().min(0).max(1000000) }), async (me, { experienceId, points }, sql) => {
  const [row] = await sql`INSERT INTO scores (user_id, experience_id, best)
    SELECT ${me.id}::int, id, ${points}::int FROM experiences WHERE id = ${experienceId} AND (is_public OR creator_id = ${me.id})
    ON CONFLICT (user_id, experience_id) DO UPDATE SET best = GREATEST(scores.best, EXCLUDED.best), plays = scores.plays + 1, updated_at = now() RETURNING best`;
  return row ? { ok: true, best: row.best } : { error: "This experience is private." };
}, { quiet: true });
export async function saveScore(input) { return score(input); }

// ---- admin ----
const record = (sql, me, userId, what) => sql`INSERT INTO admin_log (admin_id, user_id, what) VALUES (${me.id}, ${userId}, ${what})`;

// Tools for one account. The founder can use them on anyone; other admins can't change staff accounts but their own.
const tool = (shape, run) => action(z.object({ userId: id, ...shape }), async (me, input, sql) => {
  const [user] = await sql`SELECT id, username, is_admin, is_owner FROM users WHERE id = ${input.userId}`;
  if (!user) return { error: "That account no longer exists." };
  if (!me.is_owner && user.id !== me.id && (user.is_admin || user.is_owner)) return { error: "Only the founder can change staff accounts." };
  return run(me, user, input, sql);
}, { admin: true });

const editAccount = tool({ displayName: z.string().trim().min(3, "Display name needs at least 3 characters.").max(20, "Display name can be up to 20 characters."), username: z.string().trim(), bio: z.string().trim().max(1000, "The bio can be up to 1,000 characters."), chat: z.boolean() },
  async (me, user, { displayName, username, bio, chat }, sql) => {
    if (username !== user.username) {
      if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return { error: "Usernames are 3 to 20 letters, numbers or underscores." };
      const [taken] = await sql`SELECT 1 FROM users WHERE lower(username) = lower(${username}) AND id <> ${user.id}`;
      if (taken) return { error: "That username is taken." };
    }
    const [before] = await sql`SELECT display_name, bio, COALESCE(can_chat, true) AS chat FROM users WHERE id = ${user.id}`;
    await sql`UPDATE users SET display_name = ${displayName}, username = ${username}, bio = ${bio}, can_chat = CASE WHEN ${chat}::boolean = COALESCE(can_chat, true) THEN can_chat ELSE ${chat}::boolean END WHERE id = ${user.id}`;
    const changes = [before.display_name !== displayName && `Display name: ${before.display_name} to ${displayName}`, user.username !== username && `Username: ${user.username} to ${username}`, before.bio !== bio && "Changed the bio", before.chat !== chat && (chat ? "Turned chat on" : "Turned chat off")].filter(Boolean);
    if (changes.length) await record(sql, me, user.id, changes.join(". "));
  });
export async function adminEditAccount(input) { return editAccount(input); }

const suspend = tool({ days: z.coerce.number().int().min(0).max(36500), reason: z.string().trim().max(200, "Keep the reason under 200 characters.").default("") }, async (me, user, { days, reason }, sql) => {
  if (user.id === me.id) return { error: "You can't suspend yourself." };
  if (user.is_owner) return { error: "The founder can't be suspended." };
  if (user.username === "roxel") return { error: "The official Roxel account can't be suspended." };
  await sql`UPDATE users SET banned_until = CASE WHEN ${days}::int = 0 THEN NULL ELSE now() + ${days}::int * interval '1 day' END, ban_reason = ${days ? reason : ""} WHERE id = ${user.id}`;
  if (days) await sql`DELETE FROM presence WHERE user_id = ${user.id}`;
  await record(sql, me, user.id, days ? `Suspended ${days >= 36500 ? "for good" : `for ${days} day${days === 1 ? "" : "s"}`}${reason ? `: ${reason}` : ""}` : "Lifted the suspension");
});
export async function adminSuspend(input) { return suspend(input); }

const accountItem = tool({ item: z.string().trim().min(1, "Enter an item's ID or name.").max(60), give: z.boolean() }, async (me, user, { item, give }, sql) => {
  const found = await sql`SELECT id, name, limited FROM items WHERE id = ${/^\d{1,9}$/.test(item) ? Number(item) : 0} OR lower(name) = lower(${item}) ORDER BY id LIMIT 2`;
  if (!found.length) return { error: "No item has that ID or name." };
  if (found.length > 1) return { error: "More than one item matches. Use the item's ID." };
  const [it] = found;
  if (give) {
    try {
      const rows = await sql`WITH it AS (SELECT id, limited, minted FROM items WHERE id = ${it.id} AND (limited IS NULL OR minted < limited) FOR UPDATE
        ), got AS (INSERT INTO inventory (user_id, item_id, serial) SELECT ${user.id}::int, id, CASE WHEN limited IS NOT NULL THEN minted + 1 END FROM it RETURNING item_id, serial)
        UPDATE items SET minted = COALESCE(got.serial, items.minted) FROM got WHERE items.id = got.item_id RETURNING items.id`;
      if (!rows.length) return { error: "Every copy of that limited is taken." };
    } catch (error) { if (error.code === "23505") return { error: "They already own that item." }; throw error; }
  } else {
    if (it.limited) return { error: "Limited copies can't be taken away, because each one is numbered and can be traded." };
    const [, rows] = await sql.transaction([sql`DELETE FROM equipped WHERE user_id = ${user.id} AND item_id = ${it.id}`, sql`DELETE FROM inventory WHERE user_id = ${user.id} AND item_id = ${it.id} RETURNING item_id`]);
    if (!rows.length) return { error: "They don't own that item." };
  }
  await record(sql, me, user.id, `${give ? "Gave" : "Removed"} item: ${it.name}`);
});
export async function adminAccountItem(input) { return accountItem(input); }

const givePlus = tool({ days: z.coerce.number().int("Enter whole days.").min(1, "Enter how many days.").max(3650) }, async (me, user, { days }, sql) => {
  await sql`UPDATE users SET plus_next = CASE WHEN plus_until > now() THEN plus_next ELSE now() + interval '7 days' END, plus_until = GREATEST(COALESCE(plus_until, now()), now()) + ${days}::int * interval '1 day' WHERE id = ${user.id}`;
  await record(sql, me, user.id, `Gave ${days} days of Roxel Plus`);
});
export async function adminGivePlus(input) { return givePlus(input); }

// For someone who is locked out. The founder types the new password; the old one can't be seen by anyone.
const resetPassword = tool({ password: z.string().min(15, "Use at least 15 characters.").max(72, "Use up to 72 characters.") }, async (me, user, { password: next }, sql) => {
  if (!me.is_owner) return { error: "Only the founder can set a new password." };
  if (user.id === me.id) return { error: "Change your own password in Account settings." };
  const [real] = await sql`SELECT password <> '!' AS ok FROM users WHERE id = ${user.id}`;
  if (!real.ok) return { error: "Demo accounts can't be signed in to." };
  await sql`UPDATE users SET password = ${await bcrypt.hash(next, 10)} WHERE id = ${user.id}`;
  await record(sql, me, user.id, "Set a new password");
  await sql`INSERT INTO messages (sender_id, recipient_id, body) SELECT id, ${user.id}::int, 'The Roxel team set a new password for your account. Change it in Account settings so only you know it.' FROM users WHERE username = 'roxel'`;
});
export async function adminSetPassword(input) { return resetPassword(input); }

const newCode = action(z.object({ code: codeText, amount: z.coerce.number().int().min(1, "Enter an amount.").max(1000000), uses: z.coerce.number().int().min(1, "Enter how many uses.").max(1000000) }),
  async (me, c, sql) => {
    const rows = await sql`INSERT INTO redeem_codes (code, amount, uses_left) VALUES (${c.code}, ${c.amount}, ${c.uses}) ON CONFLICT DO NOTHING RETURNING code`;
    return rows.length ? { ok: true } : { error: "That code already exists." };
  }, { admin: true });
export async function adminCreateCode(input) { return newCode(input); }

const resolve = action(z.object({ id, on: z.boolean() }), async (me, r, sql) => {
  await sql`UPDATE reports SET resolved = ${r.on} WHERE id = ${r.id}`;
}, { admin: true });
export async function adminResolveReport(input) { return resolve(input); }

const adjust = action(z.object({ userId: id, amount: z.coerce.number().int("Enter a whole number.").min(-1000000).max(1000000) }),
  async (me, { userId, amount }, sql) => {
    if (!amount) return { error: "Enter an amount, such as 500 or -200." };
    const rows = await sql`WITH changed AS (
        UPDATE users SET robux = robux + ${amount}::int
        WHERE id = ${userId} AND robux::bigint + ${amount}::int BETWEEN 0 AND 2000000000 RETURNING id
      ) INSERT INTO transactions (user_id, kind, amount, note)
      SELECT id, 'adjustment', ${amount}::int, ${`Adjusted by @${me.username}`} FROM changed RETURNING id`;
    if (!rows.length) return { error: "That would take the balance below zero." };
    await record(sql, me, userId, `${amount > 0 ? "Gave" : "Took"} ${Math.abs(amount)} Rox`);
  }, { admin: true });
export async function adminAdjustRox(input) { return adjust(input); }

const flag = action(z.object({ userId: id, field: z.enum(["verified", "admin"]), on: z.boolean() }),
  async (me, { userId, field, on }, sql) => {
    if (field === "verified") { await sql`UPDATE users SET is_verified = ${on} WHERE id = ${userId}`; await record(sql, me, userId, on ? "Verified the account" : "Removed verified"); return { ok: true }; }
    if (!me.is_owner) return { error: "Only the founder can change staff." };
    if (userId === me.id) return { error: "You can't remove your own admin access." };
    await sql`UPDATE users SET is_admin = ${on} WHERE id = ${userId} AND NOT is_owner`;
    await record(sql, me, userId, on ? "Made admin" : "Removed admin");
  }, { admin: true });
export async function adminSetFlag(input) { return flag(input); }

const verifyGroup = action(z.object({ groupId: id, on: z.boolean() }), async (me, { groupId, on }, sql) => {
  await sql`UPDATE groups SET is_verified = ${on} WHERE id = ${groupId}`;
}, { admin: true });
export async function adminVerifyGroup(input) { return verifyGroup(input); }

const listing = action(z.object({ kind: z.enum(["item", "experience"]), id, on: z.boolean() }),
  async (me, { kind, id: target, on }, sql) => {
    if (kind === "item") await sql`UPDATE items SET on_sale = ${on}, removed = removed AND NOT ${on}::boolean WHERE id = ${target} AND review IS NULL`;
    else await sql`UPDATE experiences SET is_public = ${on} WHERE id = ${target}`;
  }, { admin: true });
export async function adminSetListing(input) { return listing(input); }

// Someone's uploaded item: approve it, or turn it down. Either way they get a message.
const review = action(z.object({ itemId: id, ok: z.boolean() }), async (me, { itemId, ok }, sql) => {
  const [item] = ok
    ? await sql`WITH done AS (UPDATE items SET review = NULL, removed = false, on_sale = review_sale WHERE id = ${itemId} AND review IS NOT NULL RETURNING id, name, creator_id),
        kept AS (INSERT INTO inventory (user_id, item_id) SELECT creator_id, id FROM done ON CONFLICT DO NOTHING) SELECT * FROM done`
    : await sql`UPDATE items SET review = 'rejected' WHERE id = ${itemId} AND review = 'pending' RETURNING id, name, creator_id`;
  if (!item) return { error: "Someone already looked at this one." };
  const body = ok ? `Your item "${item.name}" was approved. You can wear it now, and change its price or sale on the Create page.` : `Your item "${item.name}" wasn't approved, so it won't be shown on Roxel.`;
  await sql`INSERT INTO messages (sender_id, recipient_id, body) SELECT id, ${item.creator_id}::int, ${body} FROM users WHERE username = 'roxel' AND id <> ${item.creator_id}`;
}, { admin: true });
export async function adminReviewItem(input) { return review(input); }

// ---- connecting a Roblox account ----
// People prove it's theirs by putting a code in their Roblox profile. Roxel never asks for a Roblox password.
const robloxProblem = (error) => { if (error instanceof RbxError) return { error: error.message }; throw error; };
const robloxStart = action(z.object({ username: z.string().trim().regex(/^\w{3,20}$/, "Enter your Roblox username.") }), async (me, { username }, sql) => {
  try {
    const user = await findRobloxUser(username), code = `roxel ${Array.from({ length: 4 }, () => WORDS[randomInt(WORDS.length)]).join(" ")}`;
    await sql`UPDATE users SET roblox_pending = ${JSON.stringify({ ...user, code, at: Date.now() })}::jsonb WHERE id = ${me.id}`;
    return { ok: true, name: user.name, code };
  } catch (error) { return robloxProblem(error); }
}, { quiet: true });
export async function startRoblox(input) { return robloxStart(input); }

const robloxFinish = action(z.undefined(), async (me, _, sql) => {
  const [{ roblox_pending: want }] = await sql`SELECT roblox_pending FROM users WHERE id = ${me.id}`;
  if (!want || Date.now() - want.at > 3600000) return { error: "That code is over an hour old. Start again." };
  try {
    if (!(await getRobloxAbout(want.id)).toLowerCase().includes(want.code)) return { error: `The code isn't in ${want.name}'s Roblox About yet. Save it there, wait a few seconds and try again.` };
  } catch (error) { return robloxProblem(error); }
  const rows = await sql`UPDATE users SET roblox_id = ${want.id}, roblox_name = ${want.name}, roblox_pending = NULL WHERE id = ${me.id} AND NOT EXISTS (SELECT 1 FROM users WHERE roblox_id = ${want.id} AND id <> ${me.id}) RETURNING id`;
  return rows.length ? { ok: true } : { error: "That Roblox account is already connected to another Roxel account." };
});
export async function finishRoblox() { return robloxFinish(); }

const robloxStop = action(z.undefined(), async (me, _, sql) => { await sql`UPDATE users SET roblox_id = NULL, roblox_name = NULL, roblox_pending = NULL WHERE id = ${me.id}`; });
export async function disconnectRoblox() { return robloxStop(); }

const limit = action(z.object({ itemId: id, copies: z.coerce.number().int("Enter a whole number.").min(1, "Enter how many copies.").max(1000000) }), async (me, { itemId, copies }, sql) => {
  const [{ result }] = await sql`SELECT make_limited(${itemId}::int, ${copies}::int) AS result`;
  return result === "ok" ? { ok: true } : { error: result === "few" ? "More people than that already own it." : "This item is already limited." };
}, { admin: true });
export async function adminMakeLimited(input) { return limit(input); }

const banner = action(z.object({ text: z.string().trim().max(120, "Keep it under 120 characters."), link: z.string().trim().max(200).refine((v) => !v || /^https:\/\/[^\s"<>]+$/.test(v), "The link has to start with https://") }), async (me, value, sql) => {
  await sql`INSERT INTO settings (key, value) VALUES ('banner', ${JSON.stringify(value)}::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
}, { admin: true });
export async function adminSetBanner(input) { return banner(input); }

const groupTools = action(z.object({ groupId: id, what: z.enum(["pictures", "active"]) }), async (me, { groupId, what }, sql) => {
  if (what === "pictures") await sql`UPDATE groups SET icon_id = NULL, cover_id = NULL WHERE id = ${groupId}`;
  else await sql`UPDATE groups SET active = NOT active WHERE id = ${groupId}`;
  await note(sql, groupId, me.id, what === "pictures" ? "An admin removed the pictures" : "An admin turned the community on or off");
}, { admin: true });
export async function adminGroupTool(input) { return groupTools(input); }
