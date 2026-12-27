// Checks uploaded models and pictures. Shared by the Discord bot's uploads and the Create page.
import { isRbx } from "./rbx/rbxm";
import { convertRbx } from "./rbx/roblox";

export const MAX = { mesh: 3 * 1024 * 1024, texture: 3 * 1024 * 1024, icon: 2 * 1024 * 1024 };
export class BadFile extends Error {}

export function sniff(kind, bytes) {
  const head = bytes.subarray(0, 12).toString("latin1");
  if (kind === "mesh") {
    if (head.startsWith("glTF")) {
      let info;
      try { info = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8")); } catch { throw new BadFile("This .glb is damaged. Export it again."); }
      if (!info.meshes?.length) throw new BadFile("This .glb has no mesh in it.");
      if ([...(info.images ?? []), ...(info.buffers ?? [])].some((x) => x.uri && !x.uri.startsWith("data:"))) throw new BadFile("This .glb links to other files. Export it again with everything inside.");
      if ((info.extensionsRequired ?? []).some((x) => /draco|meshopt|basisu/i.test(x))) throw new BadFile("This .glb is compressed. Export it again with compression turned off.");
      return "model/gltf-binary";
    }
    const text = bytes.toString("utf8");
    if (/^v\s+-?[\d.]/m.test(text) && /^f\s+\d/m.test(text)) return "text/plain";
    throw new BadFile("The mesh must be a .rbxm, .rbxmx, .obj or .glb file.");
  }
  if (head.startsWith("\x89PNG")) return "image/png";
  if (head.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (head.startsWith("RIFF") && head.slice(8) === "WEBP") return "image/webp";
  throw new BadFile(`The ${kind} must be a PNG, JPG or WebP image.`);
}

// Gives { mime, data } ready to save. Roblox files are turned into a .glb, and say which kind of item they are.
export async function prepare(kind, bytes, accounts = []) {
  if (kind === "mesh" && isRbx(bytes)) {
    const { glb, type, on } = await convertRbx(bytes, { accounts });
    return { mime: "model/gltf-binary", data: glb.toString("base64"), roblox: true, type, fixed: Boolean(on) };
  }
  return { mime: sniff(kind, bytes), data: bytes.toString("base64") };
}
