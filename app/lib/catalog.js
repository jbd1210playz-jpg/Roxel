// Shared constants: safe to import from both server and client code.
export const ITEM_TYPES = {
  hat: { label: "Hats", one: "Hat", styles: ["cap", "beanie", "crown", "wizard", "headphones", "antenna", "party"] },
  hair: { label: "Hair", one: "Hair", styles: ["spikes", "bob", "curls", "bun"] },
  face: { label: "Faces", one: "Face", styles: ["smile", "grin", "wink", "sleepy", "surprised"] },
  glasses: { label: "Glasses", one: "Glasses", styles: ["shades", "round", "square", "visor"] },
  shirt: { label: "Shirts", one: "Shirt", styles: ["tee", "stripes", "hoodie", "jacket", "star"] },
  pants: { label: "Pants", one: "Pants", styles: ["jeans", "shorts", "joggers", "checks"] },
  back: { label: "Back", one: "Back accessory", styles: ["wings", "cape", "backpack"] },
};

// What people can design on the Create page. Hats, hair, glasses and back items are uploaded as meshes instead.
export const MADE_HERE = ["shirt", "pants", "face"];

// What the figure needs to draw an item.
export const drawable = ({ type, style, color, color2, mesh_id, texture_id, icon_id, adjust }) => ({ type, style, color, color2, ...(mesh_id && { mesh_id, texture_id, icon_id }), ...(adjust && { adjust }) });
export const adjustable = (item) => ["hat", "hair", "glasses", "back"].includes(item.type) || (item.type === "face" && Boolean(item.mesh_id));

export const SKIN_COLORS = [
  "#fbe0c8", "#f0c9a4", "#e8b48c", "#c98a5e", "#a86c43", "#8d5a3b", "#5f3b26", "#3f2719",
  "#9aa7b8", "#8fd3a8", "#7fb5f0", "#b79bea", "#f2a0b9", "#f4d35e",
];

// Body colors are kept as one color for everything, or six separated by commas in this order.
export const BODY_PARTS = { head: "Head", torso: "Torso", armL: "Left Arm", armR: "Right Arm", legL: "Left Leg", legR: "Right Leg" };
// Body parts with their own shape are items too. They come from avatars/avatars.json and aren't sold on their own.
export const typeName = (type) => ITEM_TYPES[type]?.one ?? BODY_PARTS[type] ?? "Item";
export function bodyColors(skin) {
  const list = String(skin || "#e8b48c").split(","), each = list.length === 6;
  return { each, ...Object.fromEntries(Object.keys(BODY_PARTS).map((k, i) => [k, each ? list[i] : list[0]])) };
}

export const GENRES = ["Social", "Obby", "Survival", "Tycoon", "Racing", "Battle", "Puzzle", "Simulator"];

export const DEVICES = { computer: "Computer", phone: "Phone", tablet: "Tablet", console: "Console" };

export const CHART_SECTIONS = {
  "top-trending": "Top Trending",
  "up-and-coming": "Up-and-Coming",
  "top-rated": "Top Rated",
  "most-visited": "Most Visited",
  "most-favorited": "Most Favorited",
};

export const REPORT_SUBJECTS = ["Swearing or bullying", "Scam or account trading", "Asking for personal information", "Inappropriate content", "Something else"];
// Reasons offered by the menu inside a game.
export const GAME_REPORTS = ["Swearing", "Bullying or harassment", "Hate or discrimination", "Scamming", "Dating or sexual content", "Asking for personal information", "Threats or self-harm", "Cheating or exploiting", "Bad name or avatar", "Something else"];

// The Christmas Calendar pays a little every day of December, and more on the 25th.
export const calendarRox = (day) => (day === 25 ? 250 : 25);
export const DEFAULT_BANNER = { text: "Our discord server →", link: "https://discord.gg/rodix" };

export const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "view";

export const compact = (n) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
export const commas = (n) => Number(n).toLocaleString("en-US");
export const shortDate = (d) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

export const DAILY = [50, 75, 100, 125, 150, 200, 350];
export const PLUS = { price: 350, days: 14, weekly: 250, card: "$3.99" };
export const INVITE = { you: 150, friend: 100, max: 50 };
