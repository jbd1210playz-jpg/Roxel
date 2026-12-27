// What a place is made of. Shared by the editor, the game and the server.
export const SERVICES = ["Workspace", "Players", "Lighting", "ReplicatedFirst", "ReplicatedStorage", "ServerScriptService", "ServerStorage", "StarterGui", "StarterPack", "StarterPlayer", "SoundService"];

const base = { Position: ["v3", [0, 0, 0]], Size: ["v3", [4, 1, 2]], Orientation: ["v3", [0, 0, 0]] };
const part = {
  ...base, Color: ["color", "#a3a2a5"], Material: ["enum", "Plastic", ["Plastic", "SmoothPlastic", "Neon", "Glass", "Metal", "DiamondPlate", "Wood", "WoodPlanks", "Brick", "Cobblestone", "Concrete", "Slate", "Marble", "Grass", "Sand", "Ice", "Fabric"]],
  Surface: ["enum", "Smooth", ["Smooth", "Studs", "Inlets", "Grid"]],
  Transparency: ["number", 0], Anchored: ["bool", true], CanCollide: ["bool", true],
};
const box = {
  Position: ["udim2", [0, 0, 0, 0]], Size: ["udim2", [0, 200, 0, 50]], AnchorPoint: ["v2", [0, 0]], Visible: ["bool", true],
  BackgroundColor3: ["color", "#26282d"], BackgroundTransparency: ["number", 0], CornerRadius: ["number", 8],
};
const text = { ...box, Text: ["string", "Label"], TextColor3: ["color", "#ffffff"], TextSize: ["number", 18] };
const script = { Source: ["source", ""], Enabled: ["bool", true] };

// class: [icon letter color, properties]
export const CLASSES = {
  Part: { icon: "▣", color: "#8ab4f8", props: { Shape: ["enum", "Block", ["Block", "Ball", "Cylinder", "Wedge"]], ...part } },
  SpawnLocation: { icon: "✦", color: "#7ee0a3", props: { ...part, Size: ["v3", [6, 1, 6]], Color: ["color", "#5f6670"], Surface: ["enum", "Studs", part.Surface[2]] } },
  Model: { icon: "❒", color: "#f2b866", props: {} },
  Folder: { icon: "▤", color: "#f2d066", props: {} },
  Script: { icon: "≡", color: "#8ab4f8", props: script },
  LocalScript: { icon: "≡", color: "#9ee07e", props: script },
  ModuleScript: { icon: "≡", color: "#d59cf2", props: { Source: ["source", "local module = {}\n\nreturn module\n"] } },
  PointLight: { icon: "☀", color: "#ffe08a", props: { Color: ["color", "#ffffff"], Brightness: ["number", 1], Range: ["number", 16], Enabled: ["bool", true] } },
  ClickDetector: { icon: "☝", color: "#c0c4cc", props: { MaxActivationDistance: ["number", 32] } },
  RemoteEvent: { icon: "⚡", color: "#f2b866", props: {} },
  BindableEvent: { icon: "⚡", color: "#c0c4cc", props: {} },
  IntValue: { icon: "#", color: "#c0c4cc", props: { Value: ["number", 0] } },
  NumberValue: { icon: "#", color: "#c0c4cc", props: { Value: ["number", 0] } },
  StringValue: { icon: "“", color: "#c0c4cc", props: { Value: ["string", ""] } },
  BoolValue: { icon: "?", color: "#c0c4cc", props: { Value: ["bool", false] } },
  ScreenGui: { icon: "▭", color: "#8ae0e0", props: { Enabled: ["bool", true] } },
  Frame: { icon: "▭", color: "#8ae0e0", props: box },
  TextLabel: { icon: "T", color: "#8ae0e0", props: { ...text, Text: ["string", "Label"] } },
  TextButton: { icon: "T", color: "#8ae0e0", props: { ...text, Text: ["string", "Button"], BackgroundColor3: ["color", "#059669"] } },
};
// Services with settings of their own.
export const SERVICE_PROPS = {
  Workspace: { Gravity: ["number", 196.2] },
  Players: { RespawnTime: ["number", 3] },
  Lighting: { ClockTime: ["number", 14], Brightness: ["number", 2], Ambient: ["color", "#8a8f98"], FogColor: ["color", "#c9e1f2"], FogEnd: ["number", 900] },
  StarterPlayer: { CharacterWalkSpeed: ["number", 16], CharacterJumpPower: ["number", 50], CharacterSprintSpeed: ["number", 0] },
};
export const propsOf = (node) => (node.service ? SERVICE_PROPS[node.class] ?? {} : CLASSES[node.class].props);
export const defaultsOf = (cls) => Object.fromEntries(Object.entries(CLASSES[cls].props).map(([k, [, v]]) => [k, structuredClone(v)]));

export const newId = () => Math.random().toString(36).slice(2, 10);
export const make = (cls, props = {}, children = []) => { const { Name = cls, ...rest } = props; return { id: newId(), class: cls, name: Name, props: { ...defaultsOf(cls), ...rest }, children }; };
export const isPart = (node) => node.class === "Part" || node.class === "SpawnLocation";
export const isScript = (node) => ["Script", "LocalScript", "ModuleScript"].includes(node.class);
export const isGui = (node) => ["Frame", "TextLabel", "TextButton"].includes(node.class);

export function emptyPlace() {
  const services = SERVICES.map((name) => ({ id: name, class: name, name, service: true, props: Object.fromEntries(Object.entries(SERVICE_PROPS[name] ?? {}).map(([k, [, v]]) => [k, v])), children: [] }));
  const place = { version: 1, services };
  services[0].children.push(
    make("Part", { Name: "Baseplate", Position: [0, -8, 0], Size: [200, 16, 200], Color: "#5b8a55", Surface: "Studs" }),
    make("SpawnLocation", { Position: [0, 0.5, 0] }),
  );
  services[5].children.push(make("Script", { Source: 'print("Hello from Roxel!")\n' }));
  return place;
}

const BRICK = { Color: "#b06a4f", Material: "Brick" };
const wall = (Name, Size, Position, look) => make("Part", { Name, Size, Position, ...look });
// Things to drop in, with working scripts to learn from.
export const TOOLBOX = {
  "Brick wall": () => ["Workspace", wall("Brick wall", [16, 10, 1], [0, 5, -14], { Color: "#a5533f", Material: "Brick" })],
  "Studded wall": () => ["Workspace", wall("Studded wall", [16, 8, 2], [0, 4, 14], { Color: "#3f77c9", Surface: "Studs" })],
  "Doorway": () => ["Workspace", make("Model", { Name: "Doorway" }, [wall("Left", [5, 10, 1], [-5.5, 5, -18], BRICK), wall("Right", [5, 10, 1], [5.5, 5, -18], BRICK), wall("Top", [6, 3, 1], [0, 8.5, -18], BRICK)])],
  "Window wall": () => ["Workspace", make("Model", { Name: "WindowWall" }, [wall("Bottom", [16, 3, 1], [0, 1.5, -22], BRICK), wall("Top", [16, 3, 1], [0, 8.5, -22], BRICK), wall("Left", [5, 4, 1], [-5.5, 5, -22], BRICK), wall("Right", [5, 4, 1], [5.5, 5, -22], BRICK), wall("Glass", [6, 4, 0.4], [0, 5, -22], { Color: "#bfe4ff", Material: "Glass" })])],
  "Stairs": () => ["Workspace", make("Model", { Name: "Stairs" }, Array.from({ length: 10 }, (_, i) => wall(`Step${i + 1}`, [8, 1, 2], [18, 0.5 + i, -i * 2], { Color: "#b9b3a7", Surface: "Studs" })))],
  "House": () => ["Workspace", make("Model", { Name: "House" }, [
    wall("Floor", [24, 1, 20], [-34, 0.5, 0], { Color: "#9a6b43", Material: "WoodPlanks" }), wall("Back", [24, 11, 1], [-34, 6.5, -9.5], BRICK), wall("LeftWall", [1, 11, 18], [-45.5, 6.5, 0], BRICK), wall("RightWall", [1, 11, 18], [-22.5, 6.5, 0], BRICK),
    wall("FrontLeft", [9, 11, 1], [-41.5, 6.5, 9.5], BRICK), wall("FrontRight", [9, 11, 1], [-26.5, 6.5, 9.5], BRICK), wall("OverDoor", [6, 3, 1], [-34, 10.5, 9.5], BRICK),
    make("Part", { Name: "RoofFront", Shape: "Wedge", Size: [26, 7, 11], Position: [-34, 15.5, 5.5], Color: "#7a3b32", Material: "Slate" }), make("Part", { Name: "RoofBack", Shape: "Wedge", Size: [26, 7, 11], Position: [-34, 15.5, -5.5], Orientation: [0, 180, 0], Color: "#7a3b32", Material: "Slate" }),
  ])],
  "Kill brick": () => ["Workspace", make("Part", { Name: "KillBrick", Position: [12, 0.5, 0], Size: [8, 1, 8], Color: "#e23b3b", Material: "Neon" }, [make("Script", { Source: `local brick = script.Parent

brick.Touched:Connect(function(hit)
	local humanoid = hit.Parent:FindFirstChild("Humanoid")
	if humanoid then
		humanoid.Health = 0
	end
end)
` })])],
  "Coin": () => ["Workspace", make("Part", { Name: "Coin", Shape: "Cylinder", Position: [-12, 3, 0], Size: [0.4, 3, 3], Color: "#f2c33c", Material: "Metal", CanCollide: false }, [make("Script", { Source: `local coin = script.Parent
local ready = true

coin.Touched:Connect(function(hit)
	local player = game.Players:GetPlayerFromCharacter(hit.Parent)
	if player and ready then
		ready = false
		coin.Transparency = 1
		local stats = player:FindFirstChild("leaderstats")
		if stats then
			stats.Coins.Value = stats.Coins.Value + 1
		end
		task.wait(5)
		coin.Transparency = 0
		ready = true
	end
end)

while true do
	coin.Orientation = coin.Orientation + Vector3.new(0, 4, 0)
	task.wait()
end
` })])],
  "Leaderboard": () => ["ServerScriptService", make("Script", { Name: "Leaderboard", Source: `game.Players.PlayerAdded:Connect(function(player)
	local leaderstats = Instance.new("Folder")
	leaderstats.Name = "leaderstats"
	leaderstats.Parent = player

	local coins = Instance.new("IntValue")
	coins.Name = "Coins"
	coins.Parent = leaderstats
end)
` })],
  "Moving platform": () => ["Workspace", make("Part", { Name: "Platform", Position: [0, 4, -20], Size: [8, 1, 8], Color: "#2f6fde" }, [make("Script", { Source: `local TweenService = game:GetService("TweenService")
local platform = script.Parent
local start = platform.Position
local info = TweenInfo.new(3)

while true do
	TweenService:Create(platform, info, { Position = start + Vector3.new(0, 0, -20) }):Play()
	task.wait(4)
	TweenService:Create(platform, info, { Position = start }):Play()
	task.wait(4)
end
` })])],
  "Bounce pad": () => ["Workspace", make("Part", { Name: "BouncePad", Position: [12, 0.5, 14], Size: [6, 1, 6], Color: "#f2a541", Material: "Neon" }, [make("Script", { Source: `script.Parent.Touched:Connect(function(hit)
	local root = hit.Parent:FindFirstChild("HumanoidRootPart")
	if root then
		root.AssemblyLinearVelocity = Vector3.new(0, 110, 0)
	end
end)
` })])],
  "Shop button": () => ["StarterGui", make("ScreenGui", { Name: "ShopGui" }, [make("TextButton", { Name: "SpeedButton", Text: "Go faster!", Position: [0, 20, 0.5, -25], Size: [0, 150, 0, 50] }, [make("LocalScript", { Source: `local player = game.Players.LocalPlayer
local button = script.Parent

button.MouseButton1Click:Connect(function()
	local character = player.Character
	if character then
		character.Humanoid.WalkSpeed = 32
		button.Text = "Zoom!"
	end
end)
` })])])],
};

// ---- checking (used by the server before saving) ----
const num = (v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e6;
const CHECK = {
  v3: (v) => Array.isArray(v) && v.length === 3 && v.every(num), v2: (v) => Array.isArray(v) && v.length === 2 && v.every(num), udim2: (v) => Array.isArray(v) && v.length === 4 && v.every(num),
  color: (v) => /^#[0-9a-f]{6}$/i.test(v), number: num, bool: (v) => typeof v === "boolean", string: (v) => typeof v === "string" && v.length <= 2000, source: (v) => typeof v === "string" && v.length <= 60000,
};
// Returns a clean copy, or throws an Error with a message for the person.
export function cleanPlace(place) {
  let count = 0;
  const props = (schema, given = {}) => Object.fromEntries(Object.entries(schema).map(([key, [type, fallback, options]]) => {
    const v = given[key];
    return [key, (type === "enum" ? options.includes(v) : CHECK[type](v)) ? v : fallback];
  }));
  const walk = (node, depth) => {
    if (++count > 3000) throw new Error("A place can have up to 3,000 objects.");
    if (depth > 30) throw new Error("Objects are nested too deeply.");
    if (!Object.hasOwn(CLASSES, node?.class)) throw new Error("This place has an object Roxel doesn't know.");
    return { id: String(node.id).slice(0, 20), class: node.class, name: String(node.name).slice(0, 60) || node.class, props: props(CLASSES[node.class].props, node.props), children: (node.children ?? []).map((c) => walk(c, depth + 1)) };
  };
  return { version: 1, services: SERVICES.map((name) => { const s = place?.services?.find?.((x) => x.class === name); return { id: name, class: name, name, service: true, props: props(SERVICE_PROPS[name] ?? {}, s?.props), children: (s?.children ?? []).map((c) => walk(c, 0)) }; }) };
}
