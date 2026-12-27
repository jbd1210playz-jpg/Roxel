"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db, getMe } from "./data";
import { DEVICES, GENRES, ITEM_TYPES, REPORT_SUBJECTS, SKIN_COLORS } from "./catalog";

// Every action returns { ok: true, ... } or { error: "message" }.
// The user always comes from the session, never from the form.
const id = z.coerce.number().int().positive().max(999999999);
const refresh = () => revalidatePath("/", "layout");

function action(schema, run, { admin = false } = {}) {
  return async (input) => {
    try {
      const me = await getMe();
      if (!me) return { error: "Log in to do that." };
      if (admin && !me.is_admin) return { error: "Admins only." };
      const parsed = schema.safeParse(input);
      if (!parsed.success) return { error: parsed.error.issues[0].message };
      const result = await run(me, parsed.data, db());
      if (!result?.error) refresh();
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
        SELECT id, name, price, creator_id FROM items WHERE id = ${itemId} AND on_sale AND price = ${price}
      ), debit AS (
        UPDATE users u SET robux = u.robux - item.price FROM item
        WHERE u.id = ${me.id} AND u.robux >= item.price RETURNING u.robux
      ), owned AS (
        INSERT INTO inventory (user_id, item_id) SELECT ${me.id}::int, item.id FROM item, debit RETURNING item_id
      ), credit AS (
        UPDATE users u SET robux = u.robux + item.price FROM item, owned WHERE u.id = item.creator_id AND item.price > 0
      ), sold AS (
        UPDATE items SET sales = items.sales + 1 FROM owned WHERE items.id = owned.item_id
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
  const [item] = await sql`SELECT price, on_sale FROM items WHERE id = ${itemId}`;
  if (!item) return { error: "This item no longer exists." };
  if (!item.on_sale) return { error: "This item is off sale." };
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

const skin = action(z.enum(SKIN_COLORS), async (me, color, sql) => {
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
  next: z.string().min(6, "New password needs at least 6 characters.").max(72, "New password can be up to 72 characters."),
}), async (me, { current, next }, sql) => {
  const [row] = await sql`SELECT password FROM users WHERE id = ${me.id}`;
  if (!(await bcrypt.compare(current, row.password))) return { error: "Current password is wrong." };
  await sql`UPDATE users SET password = ${await bcrypt.hash(next, 10)} WHERE id = ${me.id}`;
});
export async function changePassword(input) { return password(input); }

// ---- create ----
const name = z.string().trim().min(3, "Name needs at least 3 characters.").max(50, "Name can be up to 50 characters.");
const description = z.string().trim().max(1000, "Description can be up to 1,000 characters.");
const experienceSchema = z.object({
  id: id.optional(), name, description, genre: z.enum(GENRES), isPublic: z.boolean(),
  maxPlayers: z.coerce.number().int().min(1, "Server size must be 1 to 100.").max(100, "Server size must be 1 to 100."),
  devices: z.array(z.enum(Object.keys(DEVICES))).min(1, "Pick at least one device."),
});
const experience = action(experienceSchema, async (me, e, sql) => {
  if (e.id) {
    const rows = await sql`UPDATE experiences SET name = ${e.name}, description = ${e.description}, genre = ${e.genre},
      is_public = ${e.isPublic}, max_players = ${e.maxPlayers}, devices = ${e.devices}, updated_at = now()
      WHERE id = ${e.id} AND creator_id = ${me.id} RETURNING id`;
    return rows.length ? { ok: true } : { error: "You can only edit your own experiences." };
  }
  await sql`INSERT INTO experiences (name, description, genre, creator_id, is_public, max_players, devices)
    VALUES (${e.name}, ${e.description}, ${e.genre}, ${me.id}, ${e.isPublic}, ${e.maxPlayers}, ${e.devices})`;
});
export async function saveExperience(input) { return experience(input); }

const color = z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a color.");
const itemSchema = z.object({
  id: id.optional(), name, description, onSale: z.boolean(),
  type: z.enum(Object.keys(ITEM_TYPES)), style: z.string(), color, color2: color,
  price: z.coerce.number().int("Price must be a whole number.").min(0, "Price can't be negative.").max(1000000, "Price can be up to 1,000,000."),
}).refine((i) => ITEM_TYPES[i.type].styles.includes(i.style), "Pick a style.");
const item = action(itemSchema, async (me, i, sql) => {
  if (i.id) {
    // Type and artwork stay fixed after publishing so buyers keep what they bought.
    const rows = await sql`UPDATE items SET name = ${i.name}, description = ${i.description}, price = ${i.price},
      on_sale = ${i.onSale} WHERE id = ${i.id} AND creator_id = ${me.id} RETURNING id`;
    return rows.length ? { ok: true } : { error: "You can only edit your own items." };
  }
  await sql`WITH made AS (
      INSERT INTO items (name, description, type, style, color, color2, price, on_sale, creator_id)
      VALUES (${i.name}, ${i.description}, ${i.type}, ${i.style}, ${i.color}, ${i.color2}, ${i.price}, ${i.onSale}, ${me.id})
      RETURNING id, creator_id
    ) INSERT INTO inventory (user_id, item_id) SELECT creator_id, id FROM made`;
});
export async function saveItem(input) { return item(input); }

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
    return rows.length ? { ok: true, id: rows[0].group_id } : { error: "You can own up to 10 groups." };
  } catch (error) {
    if (error.code === "23505") return { error: "That group name is taken." };
    throw error;
  }
});
export async function createGroup(input) { return group(input); }

const membership = action(z.object({ groupId: id, on: z.boolean() }), async (me, { groupId, on }, sql) => {
  if (on) {
    await sql`INSERT INTO group_members (group_id, user_id) VALUES (${groupId}, ${me.id}) ON CONFLICT DO NOTHING`;
    return { ok: true };
  }
  const rows = await sql`DELETE FROM group_members m USING groups g WHERE g.id = m.group_id AND m.group_id = ${groupId}
    AND m.user_id = ${me.id} AND g.owner_id <> ${me.id} RETURNING 1`;
  return rows.length ? { ok: true } : { error: "The owner can't leave their own group." };
});
export async function setGroupMembership(input) { return membership(input); }

const report = action(z.object({
  userId: id.nullable(), subject: z.string().refine((s) => REPORT_SUBJECTS.includes(s), "Please select a category."),
  comment: z.string().trim().min(5, "Tell us what happened.").max(1000, "Comments can be up to 1,000 characters."),
}), async (me, r, sql) => {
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
        INSERT INTO transactions (user_id, kind, amount, note) SELECT ${me.id}::int, 'adjustment', amount, 'Redeemed code' FROM used, claimed
      ) SELECT amount FROM used`;
    return rows.length ? { ok: true, amount: rows[0].amount } : { error: "That code isn't valid or has run out." };
  } catch (error) {
    if (error.code === "23505") return { error: "You already used this code." };
    throw error;
  }
});
export async function redeemCode(code) { return redeem(code); }

// ---- admin ----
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
    return rows.length ? { ok: true } : { error: "That would take the balance below zero." };
  }, { admin: true });
export async function adminAdjustRox(input) { return adjust(input); }

const flag = action(z.object({ userId: id, field: z.enum(["verified", "admin"]), on: z.boolean() }),
  async (me, { userId, field, on }, sql) => {
    if (field === "admin") {
      if (userId === me.id) return { error: "You can't remove your own admin access." };
      await sql`UPDATE users SET is_admin = ${on} WHERE id = ${userId}`;
    } else await sql`UPDATE users SET is_verified = ${on} WHERE id = ${userId}`;
  }, { admin: true });
export async function adminSetFlag(input) { return flag(input); }

const listing = action(z.object({ kind: z.enum(["item", "experience"]), id, on: z.boolean() }),
  async (me, { kind, id: target, on }, sql) => {
    if (kind === "item") await sql`UPDATE items SET on_sale = ${on} WHERE id = ${target}`;
    else await sql`UPDATE experiences SET is_public = ${on} WHERE id = ${target}`;
  }, { admin: true });
export async function adminSetListing(input) { return listing(input); }
