# Roxel avatars

Every ready-made avatar on Roxel is listed in **`avatars.json`**, and the one new players start with is in **`default.json`**. Add yours to that file, put its 3D files in **`files/`**, and commit to `master`. The list starts empty. Vercel rebuilds the site and the avatar appears in Avatar > Characters.

Admin > Avatars shows what loaded, and says what is wrong if one was skipped.

## The default avatar

New players start as the avatar in **`default.json`**, and so do people playing without an account. Edit it to change that. Keep its id as `default`. You can add a second one with the id `default-2`, which is used when someone picks Male at sign-up. The settings are the same as below, including `body` with your own meshes.

Changing it affects new accounts. People already wearing the default get the new version of each piece they still have on.

## Add an avatar

1. On GitHub, open `avatars/files`, choose **Add file > Upload files**, and upload your meshes and textures. A folder per avatar keeps things tidy, such as `files/my-knight/head.glb`.
2. Open `avatars.json`, choose the pencil, and add a block after the last one. Remember the comma between blocks.

```json
{
  "id": "my-knight",
  "name": "My Knight",
  "description": "Optional.",
  "price": 100,
  "colors": "#e8b48c",
  "body": {
    "head":     { "mesh": "my-knight/head.glb", "texture": "my-knight/head.png" },
    "torso":    { "mesh": "my-knight/torso.glb" },
    "leftArm":  { "mesh": "my-knight/arm-left.glb" },
    "rightArm": { "mesh": "my-knight/arm-right.glb" },
    "leftLeg":  { "mesh": "my-knight/leg.glb" },
    "rightLeg": { "mesh": "my-knight/leg.glb" }
  },
  "wear": [
    { "type": "hat", "name": "Knight Helmet", "mesh": "my-knight/helmet.obj", "texture": "my-knight/helmet.png" },
    { "type": "back", "style": "cape", "color": "#c8323f", "color2": "#8a1e29" }
  ]
}
```

| Setting | What it does |
| --- | --- |
| `id` | Small letters, numbers and dashes. Must be unique. Don't change it later, or it becomes a new avatar. |
| `name`, `description` | Shown on the site. |
| `price` | In Rox. `0` is free. |
| `colors` | One color for the whole body, or one for each part: `{ "head": "#...", "torso": "#...", "leftArm": "#...", "rightArm": "#...", "leftLeg": "#...", "rightLeg": "#..." }` |
| `body` | Optional. Replaces parts of the body with your meshes. Leave out the parts you don't want to change. |
| `wear` | Optional. What it wears, one of each type. |

## What it can wear

Use a built-in `style` with `color` and `color2`:

| `type` | `style` |
| --- | --- |
| `hat` | cap, beanie, crown, wizard, headphones, antenna, party |
| `hair` | spikes, bob, curls, bun |
| `face` | smile, grin, wink, sleepy, surprised |
| `glasses` | shades, round, square, visor |
| `shirt` | tee, stripes, hoodie, jacket, star |
| `pants` | jeans, shorts, joggers, checks |
| `back` | wings, cape, backpack |

Or your own `mesh`, with an optional `texture`, for a `hat`, `hair`, `face`, `glasses` or `back`.

## 3D files

- Roblox `.rbxm` files don't work here, because they usually only hold a link to a mesh. Export the mesh itself: in Roblox Studio, right-click it and choose Export Selection for an `.obj` with its texture.
- `.glb` is best because it can hold its own colors and textures. `.obj` works too, usually with a `texture`.
- Up to 3 MB each. Textures are PNG, JPG or WebP. Turn off Draco and Meshopt compression when you export.
- Save each body part as its own file, standing upright and facing front (in Blender, facing -Y).
- Any size works. Each part is scaled to the height of the one it replaces and lined up with its joint, so it moves with the walk, run and jump animations.
- Shirts and pants don't show on body parts you replace.
- Only add files you made or have permission to use. That rules out Roblox's own characters and catalog items.

## Change or remove one

Edit its block and commit. People who have it get the new version. If you delete a block, nobody new can get that avatar, and people who have it keep it.

To check the file on your own computer first, run `npm run avatars:check`.
