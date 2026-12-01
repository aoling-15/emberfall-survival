// EMBERFALL content data: tools, shelters, recipes, bosses, tuning.
// The quantified list is the leader format: 6 tools, 5 shelters, 12 recipes,
// 3 bosses, 7 nights, endless after night 7.

export const TILE = 20;
export const COLS = 48;
export const ROWS = 30;
export const W = COLS * TILE; // 960
export const H = ROWS * TILE; // 600

export const DAY_LEN = 75; // seconds of daylight per day
export const NIGHT_LEN = 45; // seconds of night per night
export const MAX_NIGHT = 7; // survive 7 nights, then endless mode

// ---- Tools: 6, selected with keys 1-6. Tools 2-3 craft anywhere;
// tools 4-6 need a Stone Forge built first. ----
export const TOOLS = [
  { id: 'axe', name: 'Wood Axe', key: '1', cost: null, desc: 'Chop trees. +1 wood per chop.', start: true },
  { id: 'pickaxe', name: 'Stone Pickaxe', key: '2', cost: { wood: 3, stone: 2 }, desc: 'Mine rocks. +1 stone per hit.' },
  { id: 'rod', name: 'Fishing Rod', key: '3', cost: { wood: 2, stone: 1 }, desc: 'Fish at the shore. Always a catch.' },
  { id: 'hammer', name: 'War Hammer', key: '4', cost: { wood: 4, stone: 4 }, needsForge: true, desc: '+8 attack damage. Builds cost 1 less wood.' },
  { id: 'torch', name: 'Ember Torch', key: '5', cost: { wood: 1, fish: 1 }, needsForge: true, desc: 'Big light radius. Shades keep their distance.' },
  { id: 'pot', name: 'Cooking Pot', key: '6', cost: { wood: 2, stone: 3 }, needsForge: true, desc: 'Unlocks advanced cooking at the campfire.' },
];

// ---- Shelters: 5, placed with the build menu (B). ----
export const SHELTERS = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 3 }, hp: 60, desc: 'Cook here. Warm light.' },
  { id: 'wall', name: 'Wooden Wall', cost: { wood: 2 }, hp: 40, desc: 'Blocks creatures. They attack it first.' },
  { id: 'tower', name: 'Watchtower', cost: { wood: 6, stone: 2 }, hp: 80, desc: 'Auto-shoots the nearest creature.' },
  { id: 'hut', name: 'Fishing Hut', cost: { wood: 4, stone: 2 }, hp: 60, desc: '+1 fish when fishing nearby.' },
  { id: 'forge', name: 'Stone Forge', cost: { wood: 3, stone: 5 }, hp: 100, desc: 'Unlocks War Hammer, Torch and Pot.' },
];

// ---- Recipes: 12 = 6 foods + 6 tools. Foods need a campfire nearby;
// advanced foods (3-6) also need the Cooking Pot. ----
export const RECIPES = [
  { id: 'cooked-fish', kind: 'food', name: 'Cooked Fish', cost: { fish: 1 }, hunger: 35, hp: 0, desc: '+35 hunger' },
  { id: 'grilled-berries', kind: 'food', name: 'Grilled Berries', cost: { berries: 2 }, hunger: 20, hp: 0, desc: '+20 hunger' },
  { id: 'berry-stew', kind: 'food', name: 'Berry Stew', cost: { berries: 3 }, hunger: 30, hp: 5, needsPot: true, desc: '+30 hunger, +5 HP' },
  { id: 'fish-soup', kind: 'food', name: 'Fish Soup', cost: { fish: 1, berries: 2 }, hunger: 45, hp: 10, needsPot: true, desc: '+45 hunger, +10 HP' },
  { id: 'smoked-fish', kind: 'food', name: 'Smoked Fish', cost: { fish: 2 }, hunger: 50, hp: 0, needsPot: true, desc: '+50 hunger' },
  { id: 'ember-tea', kind: 'food', name: 'Ember Tea', cost: { berries: 2, wood: 1 }, hunger: 15, hp: 15, needsPot: true, desc: '+15 hunger, +15 HP' },
  { id: 'pickaxe', kind: 'tool', name: 'Stone Pickaxe', cost: { wood: 3, stone: 2 }, desc: 'Mine rocks. +1 stone per hit.' },
  { id: 'rod', kind: 'tool', name: 'Fishing Rod', cost: { wood: 2, stone: 1 }, desc: 'Fish at the shore. Always a catch.' },
  { id: 'hammer', kind: 'tool', name: 'War Hammer', cost: { wood: 4, stone: 4 }, needsForge: true, desc: '+8 attack damage. Builds cost 1 less wood.' },
  { id: 'torch', kind: 'tool', name: 'Ember Torch', cost: { wood: 1, fish: 1 }, needsForge: true, desc: 'Big light radius. Shades keep distance.' },
  { id: 'pot', kind: 'tool', name: 'Cooking Pot', cost: { wood: 2, stone: 3 }, needsForge: true, desc: 'Unlocks advanced cooking.' },
  { id: 'lantern', kind: 'tool', name: 'Storm Lantern', cost: { wood: 2, fish: 1 }, needsForge: true, desc: 'Huge light radius at night.' },
];

// ---- Bosses: one per boss night (3, 5, 7). ----
export const BOSSES = {
  3: { type: 'wolf', name: 'MURK WOLF', hp: 70, speed: 95, dmg: 8, color: '#5b4a8a', scale: 1.6 },
  5: { type: 'horror', name: 'TIDE HORROR', hp: 130, speed: 45, dmg: 14, color: '#2e6f6a', scale: 2.0 },
  7: { type: 'emberking', name: 'THE EMBER KING', hp: 220, speed: 60, dmg: 20, color: '#b3402a', scale: 2.4 },
};

export const SHADE = { type: 'shade', name: 'Shade', hp: 20, speed: 55, dmg: 5, color: '#1c1c2e', scale: 1.0 };

export const COST_TEXT = (cost) =>
  Object.entries(cost || {})
    .map(([k, v]) => `${v} ${k}`)
    .join(' + ');

export const toolById = (id) => TOOLS.find((t) => t.id === id);
export const shelterById = (id) => SHELTERS.find((s) => s.id === id);
export const recipeById = (id) => RECIPES.find((r) => r.id === id);
