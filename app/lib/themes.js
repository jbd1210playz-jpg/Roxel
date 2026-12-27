// Backgrounds and colors people can pick. A choice is a preset key or "custom:#rrggbb:#rrggbb".
const stars = "radial-gradient(1.5px 1.5px at 20px 30px,#fff,transparent),radial-gradient(1px 1px at 90px 70px,#cfe0ff,transparent),radial-gradient(1.5px 1.5px at 150px 120px,#ffffffb0,transparent),radial-gradient(1px 1px at 60px 160px,#fff,transparent)";
export const BACKGROUNDS = {
  midnight: { name: "Midnight", css: "linear-gradient(160deg,#0d1526,#1c2b4d)" },
  aurora: { name: "Aurora", css: "radial-gradient(120% 80% at 15% 0%,#1f7a6b99,transparent 60%),radial-gradient(90% 70% at 90% 10%,#5b3fa899,transparent 60%),#0c1420" },
  sunset: { name: "Sunset", css: "linear-gradient(180deg,#2b1b3d,#7a2f4f 55%,#b8593c)" },
  ocean: { name: "Ocean", css: "linear-gradient(180deg,#0f4c5c,#0a2a3a 60%,#071a26)" },
  forest: { name: "Forest", css: "linear-gradient(170deg,#1d3b2a,#0f2219)" },
  ember: { name: "Ember", css: "radial-gradient(110% 90% at 50% 110%,#9c3a1a,transparent 65%),#1b1212" },
  rose: { name: "Rose", css: "linear-gradient(150deg,#4a1f35,#2a1626)" },
  graphite: { name: "Graphite", css: "linear-gradient(180deg,#2f3339,#15171a)" },
  starfield: { name: "Starfield", css: `${stars},linear-gradient(180deg,#070b18,#141a33)`, size: "200px 200px,200px 200px,200px 200px,200px 200px,100% 100%" },
  grid: { name: "Grid", css: "linear-gradient(#ffffff0d 1px,transparent 1px),linear-gradient(90deg,#ffffff0d 1px,transparent 1px),linear-gradient(160deg,#172033,#0f1420)", size: "36px 36px,36px 36px,100% 100%" },
  carbon: { name: "Carbon", css: "repeating-linear-gradient(45deg,#ffffff08 0 4px,transparent 4px 8px),#17191c" },
  studio: { name: "Studio", css: "radial-gradient(70% 60% at 50% 40%,#6b7280,#2b2f36)" },
};
export const ACCENTS = { green: "#059669", blue: "#2563eb", purple: "#7c3aed", pink: "#db2777", red: "#dc2626", orange: "#c2570c", gold: "#a16207", teal: "#0f766e" };

const HEX = "#[0-9a-fA-F]{6}";
const CUSTOM = new RegExp(`^custom:(${HEX}):(${HEX})$`);
export const isBackground = (v) => v === "" || Object.hasOwn(BACKGROUNDS, v) || CUSTOM.test(v);
export const isAccent = (v) => v === "" || Object.hasOwn(ACCENTS, v) || new RegExp(`^${HEX}$`).test(v);

// CSS for a background. dim darkens custom colors so white text on top stays readable.
export function backgroundStyle(value, { dim = false } = {}) {
  if (!value) return {};
  const custom = CUSTOM.exec(value);
  if (custom) return { background: `${dim ? "linear-gradient(#0b0d10a6,#0b0d10a6)," : ""}linear-gradient(150deg,${custom[1]},${custom[2]})` };
  const preset = BACKGROUNDS[value];
  return preset ? { background: preset.css, ...(preset.size && { backgroundSize: preset.size }) } : {};
}

export function accentStyle(value) {
  const color = ACCENTS[value] ?? (isAccent(value) ? value : "");
  if (!color) return {};
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(color.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return { "--accent": color, "--accent-ink": 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? "#14171a" : "#ffffff" };
}

// The colors of a profile, all made from the one color its owner picked. Lightness is fixed so white text stays readable.
export function profilePalette(value) {
  const hex = ACCENTS[value] ?? (value && isAccent(value) ? value : "");
  if (!hex) return { page: "", vars: { "--pf-head": "#191a1f", "--pf-panel": "#272930", "--pf-strong": "#363a46", "--pf-line": "#32353f", "--pf-hero": "radial-gradient(90% 80% at 50% 18%,#363a46,#272930 58%,#191a1f)", "--pf-face": "#272930" } };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const s = Math.min(0.6, d ? d / (1 - Math.abs(2 * l - 1)) : 0) * 100;
  const tone = (light) => `hsl(${Math.round(h * 60)} ${Math.round(s)}% ${light}%)`;
  return { page: tone(9), vars: { "--pf-head": tone(13), "--pf-panel": tone(17.5), "--pf-strong": tone(25), "--pf-line": tone(29), "--pf-hero": `radial-gradient(90% 90% at 50% 20%,${tone(23)},${tone(13)})`, "--pf-face": tone(17.5) } };
}

export const EMBLEM_SHAPES = ["shield", "circle", "square", "hexagon", "diamond", "banner"];
export const EMBLEM_SYMBOLS = ["letter", "crown", "star", "bolt", "fire", "dragon", "gamepad", "ghost", "rocket", "skull", "leaf", "gem", "paw", "music", "anchor", "mountain", "heart", "hammer", "moon", "palette"];
export const GROUP_LOOK = { shape: "shield", symbol: "letter", color: "#2f4f8f", color2: "#ffffff", banner: "graphite" };
