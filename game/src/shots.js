// EMBERFALL staged screenshot shots: ?shot=<name>&seed=<n> jumps straight into a
// frozen, reproducible scene. The game renders but does not advance time, so the
// capture is identical on every run with the same seed.
import { BOSSES } from './data.js';
import { TILE } from './data.js';

function place(G, kind, tx, ty) {
  G.structures.push({ kind, tx, ty, hp: 60, maxHp: 60 });
}

function spawnAt(G, type, x, y) {
  const base = type === 'shade'
    ? { type: 'shade', name: 'Shade', hp: 20, maxHp: 20, speed: 55, dmg: 5, color: '#1c1c2e', scale: 1, boss: false }
    : { ...BOSSES[G.day], x, y, boss: true, atkCd: 0, spawnT: 0 };
  const c = { ...base, x, y, atkCd: 0, spawnT: 0 };
  G.creatures.push(c);
  return c;
}

export const SHOT_NAMES = ['start', 'night', 'craft', 'boss'];

export function applyShot(G, name) {
  const p = G.player;
  G.mode = 'play';
  G.frozen = true;
  G.time = 123.4;
  G.ui.craftOpen = false;
  G.ui.buildOpen = false;
  G.ui.buildSel = null;
  G.creatures = [];
  G.structures = [];
  G.floaters = [];
  G.msgs = [];
  if (name === 'start') {
    // Day 1, morning: gathering + building, full HUD, campfire + wall built.
    G.day = 1;
    G.phase = 'day';
    G.phaseT = 0.25;
    p.x = 24 * TILE + 10;
    p.y = 16 * TILE + 10;
    p.hp = 100;
    p.hunger = 92;
    p.inv = { wood: 6, stone: 4, berries: 5, fish: 2 };
    p.meals = [{ name: 'Cooked Fish', hunger: 35, hp: 0 }];
    place(G, 'campfire', 22, 13);
    place(G, 'wall', 23, 11);
    G.msgs.push({ text: 'Chopped a tree. +3 wood.', t: 0 });
    G.msgs.push({ text: 'Gathered berries. +2 berries.', t: 0 });
    G.floaters.push({ x: p.x + 30, y: p.y - 24, text: '+3 wood', color: '#ffd27a', t: 0.2 });
  } else if (name === 'night') {
    // Night 2: shades closing on the lighthouse, torch lit.
    G.day = 2;
    G.phase = 'night';
    G.phaseT = 0.45;
    p.x = 24 * TILE + 10;
    p.y = 12 * TILE + 10;
    p.hp = 82;
    p.hunger = 64;
    p.tools = ['axe', 'pickaxe', 'rod', 'torch'];
    p.tool = 'torch';
    p.inv = { wood: 8, stone: 6, berries: 3, fish: 3 };
    p.meals = [{ name: 'Berry Stew', hunger: 30, hp: 5 }];
    place(G, 'campfire', 22, 13);
    place(G, 'wall', 22, 10);
    place(G, 'wall', 26, 10);
    place(G, 'tower', 25, 12);
    spawnAt(G, 'shade', 24 * TILE + 10, 4 * TILE);
    spawnAt(G, 'shade', 18 * TILE, 8 * TILE);
    spawnAt(G, 'shade', 30 * TILE, 9 * TILE);
    spawnAt(G, 'shade', 21 * TILE, 3 * TILE);
    spawnAt(G, 'shade', 28 * TILE, 5 * TILE);
    G.msgs.push({ text: 'Night 2: the shades are coming.', t: 0 });
  } else if (name === 'craft') {
    // Day 3: craft & cook panel open, forge + hut built.
    G.day = 3;
    G.phase = 'day';
    G.phaseT = 0.4;
    p.x = 22 * TILE + 10;
    p.y = 14 * TILE + 10;
    p.hp = 94;
    p.hunger = 71;
    p.tools = ['axe', 'pickaxe', 'rod', 'pot'];
    p.tool = 'pot';
    p.inv = { wood: 12, stone: 8, berries: 6, fish: 4 };
    p.meals = [
      { name: 'Cooked Fish', hunger: 35, hp: 0 },
      { name: 'Berry Stew', hunger: 30, hp: 5 },
    ];
    place(G, 'campfire', 22, 13);
    place(G, 'hut', 26, 14);
    place(G, 'forge', 20, 11);
    G.ui.craftOpen = true;
    G.msgs.push({ text: 'Cooked Berry Stew. Press Q to eat.', t: 0 });
  } else if (name === 'boss') {
    // Night 7: THE EMBER KING + shades, walls + tower + forge up.
    G.day = 7;
    G.phase = 'night';
    G.phaseT = 0.5;
    p.x = 24 * TILE + 10;
    p.y = 13 * TILE + 10;
    p.hp = 64;
    p.hunger = 48;
    p.tools = ['axe', 'pickaxe', 'rod', 'hammer', 'torch', 'pot'];
    p.tool = 'hammer';
    p.inv = { wood: 10, stone: 9, berries: 4, fish: 5 };
    p.meals = [{ name: 'Fish Soup', hunger: 45, hp: 10 }];
    place(G, 'campfire', 22, 13);
    place(G, 'wall', 22, 10);
    place(G, 'wall', 26, 10);
    place(G, 'wall', 24, 9);
    place(G, 'tower', 25, 12);
    place(G, 'forge', 20, 11);
    const boss = spawnAt(G, 'boss', 24 * TILE + 10, 4 * TILE);
    boss.hp = 190;
    spawnAt(G, 'shade', 20 * TILE, 6 * TILE);
    spawnAt(G, 'shade', 28 * TILE, 6 * TILE);
    spawnAt(G, 'shade', 24 * TILE, 2 * TILE);
    G.msgs.push({ text: 'BOSS NIGHT: THE EMBER KING has come!', t: 0 });
  }
}
