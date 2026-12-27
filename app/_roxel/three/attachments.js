// Attachment points: named spots on the figure that move with its joints. Each kind of item hangs from one of them.
// To add a new kind of item, add its point here, its label in lib/catalog.js, and a builder in figure.js.
// at: the middle the item turns and grows around. reach: how far the position sliders move it.
export const ATTACHMENTS = {
  Hat: { joint: "head", at: [0, 0.09, 0], reach: 0.15 },
  Hair: { joint: "head", at: [0, 0.05, 0], reach: 0.1 },
  Face: { joint: "head", at: [0, 0.02, 0.09], reach: 0.08 },
  Eyes: { joint: "head", at: [0, 0.035, 0.1], reach: 0.08 },
  Neck: { joint: "chest", at: [0, 0.54, 0], reach: 0.15 },
  Chest: { joint: "chest", at: [0, 0.3, 0.13], reach: 0.2 },
  Back: { joint: "chest", at: [0, 0.3, -0.15], reach: 0.35 },
  LeftHand: { joint: "armL", at: [0, -0.5, 0], reach: 0.2 },
  RightHand: { joint: "armR", at: [0, -0.5, 0], reach: 0.2 },
};
export const POINT_OF = { hat: "Hat", hair: "Hair", face: "Face", glasses: "Eyes", back: "Back" };
