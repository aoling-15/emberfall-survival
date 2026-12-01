// EMBERFALL world + rules: island generation, day/night, gathering, building,
// crafting, combat, bosses. Original code written for this entry.
import { BOSSES, COLS, DAY_LEN, MAX_NIGHT, NIGHT_LEN, RECIPES, ROWS, SHADE, SHELTERS, TILE, TOOLS, W, shelterById, toolById } from './data.js';
import { makeRng } from './rng.js';
import { sfx } from './audio.js';

const CX = 24;
const CY = 15;
const RX = 21;
const RY = 12.5;

export function tileIndex(tx, ty) {
  return ty * COLS + tx;
}

export function inBounds(tx, ty) {
  return tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS;
}

export function tileAt(G, tx, ty) {
  if (!inBounds(tx, ty)) return { t: 'sea', hp: 0 };
  return G.tiles[tileIndex(tx, ty)];
}

function structureAt(G, tx, ty) {
  return G.structures.find((s) => s.tx === tx && s.ty === ty) || null;
}

export function isWalkable(G, tx, ty) {
  if (!inBounds(tx, ty)) return false;
  const tile = tileAt(G, tx, ty);
  if (tile.t === 'sea' || tile.t === 'tree' || tile.t === 'rock') return false;
  if (tx === G.lighthouse.tx && ty === G.lighthouse.ty) return false;
  const s = structureAt(G, tx, ty);
  if (s && (s.kind === 'wall' || s.kind === 'tower' || s.kind === 'hut' || s.kind === 'forge')) return false;
  return true;
}

function canStandPixel(G, x, y) {
  const r = 9;
  const pts = [
    [x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r],
    [x, y - r], [x, y + r], [x - r, y], [x + r, y],
  ];
  return pts.every(([px, py]) => isWalkable(G, Math.floor(px / TILE), Math.floor(py / TILE)));
}

export function createGame(seed) {
  const rng = makeRng(seed);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const dx = (tx - CX + 0.5) / RX;
      const dy = (ty - CY + 0.5) / RY;
      const d = dx * dx + dy * dy;
      let t = 'sea';
      if (d <= 1) t = 'grass';
      else if (d <= 1.14) t = 'sand';
      tiles.push({ t, hp: 0, regrow: 0 });
    }
  }
  // Shore: sand tiles touching the sea are fishable.
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const tile = tiles[tileIndex(tx, ty)];
      if (tile.t !== 'sand') continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const n = inBounds(tx + dx, ty + dy) ? tiles[tileIndex(tx + dx, ty + dy)] : { t: 'sea' };
        return n.t === 'sea';
      });
      if (near) tile.t = 'shore';
    }
  }
  const G = {
    seed,
    rng,
    mode: 'title',
    frozen: false,
    endless: false,
    won: false,
    time: 0,
    day: 1,
    phase: 'day',
    phaseT: 0.12,
    tiles,
    structures: [],
    lighthouse: { tx: 24, ty: 7, hp: 150, maxHp: 150, beam: 0 },
    player: {
      x: 24 * TILE + 10, y: 17 * TILE + 10,
      hp: 100, maxHp: 100, hunger: 100,
      dir: 1, tool: 'axe', tools: ['axe'],
      inv: { wood: 0, stone: 0, berries: 0, fish: 0 },
      meals: [],
      attackCd: 0, hurtT: 0, swingT: 0, fishT: 0,
    },
    creatures: [],
    floaters: [],
    shots: [],
    msgs: [],
    ui: { craftOpen: false, buildOpen: false, buildSel: null },
    stats: { chopped: 0, mined: 0, fished: 0, cooked: 0, built: 0, kills: 0 },
    mouse: { x: 0, y: 0, inside: false },
    towerCd: 0,
    bossSpawned: false,
    bossWarned: false,
    nightSpawned: false,
    overReason: '',
  };
  const clearOf = (tx, ty, r) => Math.hypot(tx - 24, ty - 7) > r && Math.hypot(tx - 24, ty - 17) > r;
  const scatter = (type, count, hp) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 4000) {
      guard++;
      const tx = rng.int(2, COLS - 3);
      const ty = rng.int(2, ROWS - 3);
      const tile = tiles[tileIndex(tx, ty)];
      if (tile.t !== 'grass' || !clearOf(tx, ty, 3)) continue;
      tile.t = type;
      tile.hp = hp;
      placed++;
    }
  };
  scatter('tree', 26, 4);
  scatter('rock', 12, 3);
  scatter('bush', 10, 1);
  return G;
}

export function addMsg(G, text) {
  G.msgs.push({ text, t: 0 });
  if (G.msgs.length > 5) G.msgs.shift();
}

export function addFloater(G, x, y, text, color) {
  G.floaters.push({ x, y, text, color: color || '#fff', t: 0 });
}

export function hasTool(G, id) {
  return G.player.tools.includes(id);
}

export function hasForge(G) {
  return G.structures.some((s) => s.kind === 'forge');
}

export function nearCampfire(G) {
  return G.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.tx * TILE + 10 - G.player.x, s.ty * TILE + 10 - G.player.y) < 100);
}

export function canAfford(G, cost) {
  return Object.entries(cost || {}).every(([k, v]) => (G.player.inv[k] || 0) >= v);
}

export function payCost(G, cost) {
  for (const [k, v] of Object.entries(cost || {})) G.player.inv[k] -= v;
}

export function isNight(G) {
  return G.phase === 'night';
}

export function darkness(G) {
  if (G.phase === 'day') return 0;
  const t = G.phaseT;
  if (t < 0.15) return t / 0.15;
  if (t > 0.85) return (1 - t) / 0.15;
  return 1;
}

function nearestInteractable(G) {
  const p = G.player;
  let best = null;
  let bestD = 40;
  const consider = (x, y, kind, ref) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bestD) {
      bestD = d;
      best = { kind, ref, x, y };
    }
  };
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const tile = G.tiles[tileIndex(tx, ty)];
      if (tile.t === 'tree' || tile.t === 'rock' || tile.t === 'bush') {
        consider(tx * TILE + 10, ty * TILE + 10, tile.t, { tx, ty });
      } else if (tile.t === 'shore') {
        consider(tx * TILE + 10, ty * TILE + 10, 'shore', { tx, ty });
      }
    }
  }
  for (const s of G.structures) {
    if (s.kind === 'campfire') consider(s.tx * TILE + 10, s.ty * TILE + 10, 'campfire', s);
  }
  return best;
}

export function interact(G) {
  if (G.mode !== 'play' || G.frozen) return;
  const p = G.player;
  const target = nearestInteractable(G);
  if (!target) {
    addMsg(G, 'Nothing to use here.');
    return;
  }
  const axeBonus = hasTool(G, 'axe') ? 1 : 0;
  if (target.kind === 'tree') {
    const tile = tileAt(G, target.ref.tx, target.ref.ty);
    tile.hp -= hasTool(G, 'axe') ? 2 : 1;
    sfx.chop();
    if (tile.hp <= 0) {
      tile.t = 'stump';
      const gain = 2 + axeBonus;
      p.inv.wood += gain;
      G.stats.chopped++;
      addFloater(G, target.x, target.y - 10, `+${gain} wood`, '#ffd27a');
      addMsg(G, `Chopped a tree. +${gain} wood.`);
    } else {
      addFloater(G, target.x, target.y - 10, 'chop!', '#ffd27a');
    }
  } else if (target.kind === 'rock') {
    const tile = tileAt(G, target.ref.tx, target.ref.ty);
    tile.hp -= hasTool(G, 'pickaxe') ? 2 : 1;
    sfx.chop();
    if (tile.hp <= 0) {
      tile.t = 'grass';
      const gain = hasTool(G, 'pickaxe') ? 2 : 1;
      p.inv.stone += gain;
      G.stats.mined++;
      addFloater(G, target.x, target.y - 10, `+${gain} stone`, '#c9d4e3');
      addMsg(G, `Mined a rock. +${gain} stone.`);
    } else {
      addFloater(G, target.x, target.y - 10, 'crack!', '#c9d4e3');
    }
  } else if (target.kind === 'bush') {
    const tile = tileAt(G, target.ref.tx, target.ref.ty);
    tile.t = 'sprout';
    tile.regrow = 30;
    p.inv.berries += 2;
    sfx.pickup();
    addFloater(G, target.x, target.y - 10, '+2 berries', '#ff8fb0');
    addMsg(G, 'Gathered berries. +2 berries.');
  } else if (target.kind === 'shore') {
    const nearHut = G.structures.some((s) => s.kind === 'hut' && Math.hypot(s.tx * TILE + 10 - p.x, s.ty * TILE + 10 - p.y) < 110);
    const hasRod = hasTool(G, 'rod');
    if (hasRod || G.rng.chance(0.5)) {
      const gain = (hasRod ? 1 : 0) + (nearHut ? 1 : 0) + (hasRod ? 0 : 0) + 1;
      p.inv.fish += gain;
      G.stats.fished++;
      sfx.pickup();
      addFloater(G, target.x, target.y - 10, `+${gain} fish`, '#7ad7ff');
      addMsg(G, `Caught a fish. +${gain} fish.`);
    } else {
      sfx.click();
      addFloater(G, target.x, target.y - 10, 'got away…', '#7ad7ff');
      addMsg(G, 'The fish got away. A rod would help.');
    }
  } else if (target.kind === 'campfire') {
    G.ui.craftOpen = true;
    G.ui.buildOpen = false;
    sfx.click();
    addMsg(G, 'Cooking at the campfire. Pick a recipe.');
  }
}

export function attack(G) {
  if (G.mode !== 'play' || G.frozen) return;
  const p = G.player;
  if (p.attackCd > 0) return;
  p.attackCd = 0.45;
  p.swingT = 0.18;
  sfx.hit();
  const dmg = 10 + (hasTool(G, 'hammer') ? 8 : 0);
  let hit = null;
  let bestD = 64;
  for (const c of G.creatures) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) {
      bestD = d;
      hit = c;
    }
  }
  if (hit) {
    hit.hp -= dmg;
    addFloater(G, hit.x, hit.y - 18, `-${dmg}`, '#ff6b5e');
    if (hit.hp <= 0) killCreature(G, hit);
  }
}

export function attackAt(G, x, y) {
  if (G.mode !== 'play' || G.frozen) return;
  const p = G.player;
  let hit = null;
  let bestD = 44;
  for (const c of G.creatures) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      bestD = d;
      hit = c;
    }
  }
  if (hit && Math.hypot(hit.x - p.x, hit.y - p.y) < 110) {
    if (p.attackCd > 0) return;
    p.attackCd = 0.45;
    p.swingT = 0.18;
    sfx.hit();
    const dmg = 10 + (hasTool(G, 'hammer') ? 8 : 0);
    hit.hp -= dmg;
    addFloater(G, hit.x, hit.y - 18, `-${dmg}`, '#ff6b5e');
    if (hit.hp <= 0) killCreature(G, hit);
  }
}

function killCreature(G, c) {
  G.creatures = G.creatures.filter((o) => o !== c);
  G.stats.kills++;
  addFloater(G, c.x, c.y - 10, c.boss ? 'BOSS DOWN!' : '+1 kill', '#ffe066');
  if (c.boss) {
    G.player.inv.wood += 5;
    G.player.inv.stone += 5;
    addMsg(G, `${c.name} defeated! +5 wood, +5 stone.`);
    sfx.roar();
  }
}

export function eat(G) {
  if (G.mode !== 'play' || G.frozen) return;
  const p = G.player;
  if (p.meals.length === 0) {
    addMsg(G, 'No cooked food. Cook at a campfire (E).');
    return;
  }
  let best = 0;
  for (let i = 1; i < p.meals.length; i++) {
    if (p.meals[i].hunger > p.meals[best].hunger) best = i;
  }
  const meal = p.meals.splice(best, 1)[0];
  p.hunger = Math.min(100, p.hunger + meal.hunger);
  p.hp = Math.min(p.maxHp, p.hp + meal.hp);
  sfx.eat();
  addFloater(G, p.x, p.y - 22, `+${meal.hunger} hunger`, '#ffb066');
  addMsg(G, `Ate ${meal.name}. +${meal.hunger} hunger.`);
}

export function craft(G, id) {
  if (G.mode !== 'play' || G.frozen) return { ok: false, reason: 'not playing' };
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return { ok: false, reason: 'unknown recipe' };
  if (recipe.kind === 'food' && !nearCampfire(G)) return { ok: false, reason: 'Need a campfire nearby.' };
  if (recipe.needsPot && !hasTool(G, 'pot')) return { ok: false, reason: 'Needs the Cooking Pot.' };
  if (recipe.needsForge && !hasForge(G)) return { ok: false, reason: 'Needs a Stone Forge.' };
  if (recipe.kind === 'tool' && hasTool(G, recipe.id)) return { ok: false, reason: 'Already crafted.' };
  if (!canAfford(G, recipe.cost)) return { ok: false, reason: 'Not enough resources.' };
  payCost(G, recipe.cost);
  if (recipe.kind === 'food') {
    G.player.meals.push({ name: recipe.name, hunger: recipe.hunger, hp: recipe.hp });
    G.stats.cooked++;
    addMsg(G, `Cooked ${recipe.name}. Press Q to eat.`);
  } else {
    G.player.tools.push(recipe.id);
    G.player.tool = recipe.id;
    addMsg(G, `Crafted ${recipe.name}! (key ${toolById(recipe.id).key})`);
  }
  sfx.craft();
  return { ok: true };
}

export function selectBuild(G, kind) {
  if (G.mode !== 'play' || G.frozen) return;
  const def = shelterById(kind);
  if (!def) return;
  if (G.structures.filter((s) => s.kind === 'campfire').length >= 1 && kind === 'campfire') {
    addMsg(G, 'One campfire is enough.');
    return;
  }
  G.ui.buildSel = kind;
  G.ui.buildOpen = true;
  G.ui.craftOpen = false;
  sfx.click();
}

export function placeAt(G, tx, ty) {
  if (G.mode !== 'play' || G.frozen || !G.ui.buildSel) return false;
  const def = shelterById(G.ui.buildSel);
  const tile = tileAt(G, tx, ty);
  if (!inBounds(tx, ty) || (tile.t !== 'grass' && tile.t !== 'sand' && tile.t !== 'stump')) {
    addMsg(G, 'Cannot build there.');
    return false;
  }
  if (structureAt(G, tx, ty) || (tx === G.lighthouse.tx && ty === G.lighthouse.ty)) {
    addMsg(G, 'Occupied.');
    return false;
  }
  if (Math.hypot(tx * TILE + 10 - G.player.x, ty * TILE + 10 - G.player.y) < 24) {
    addMsg(G, 'Too close to you.');
    return false;
  }
  const cost = { ...def.cost };
  if (hasTool(G, 'hammer') && cost.wood) cost.wood = Math.max(0, cost.wood - 1);
  if (!canAfford(G, cost)) {
    addMsg(G, `Need ${Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ')}.`);
    return false;
  }
  payCost(G, cost);
  G.structures.push({ kind: def.id, tx, ty, hp: def.hp, maxHp: def.hp });
  G.stats.built++;
  sfx.craft();
  addFloater(G, tx * TILE + 10, ty * TILE - 6, `Built ${def.name}!`, '#a5ff8f');
  addMsg(G, `Built ${def.name}.`);
  if (def.id === 'campfire') addMsg(G, 'Press E at the campfire to cook.');
  G.ui.buildSel = null;
  G.ui.buildOpen = false;
  return true;
}

function spawnCreature(G, type, x, y) {
  const base = type === 'shade' ? SHADE : BOSSES[G.day] || BOSSES[7];
  const c = {
    type: base.type,
    name: base.name || base.type,
    x, y,
    hp: base.hp, maxHp: base.hp,
    speed: base.speed, dmg: base.dmg,
    color: base.color,
    scale: base.scale || 1,
    boss: type !== 'shade',
    atkCd: 0,
    spawnT: 0,
  };
  G.creatures.push(c);
  return c;
}

function spawnNight(G) {
  const night = G.day;
  const count = 2 + night + (G.endless ? Math.max(0, night - MAX_NIGHT) : 0);
  const edgeSpots = [];
  for (let i = 0; i < count + 4; i++) {
    const tx = G.rng.int(3, COLS - 4);
    const ty = G.rng.pick([3, 4, ROWS - 4, ROWS - 5]);
    edgeSpots.push([tx * TILE + 10, ty * TILE + 10]);
  }
  for (let i = 0; i < count; i++) {
    const [x, y] = edgeSpots[i % edgeSpots.length];
    spawnCreature(G, 'shade', x, y);
  }
  const bossDef = BOSSES[night] || (G.endless && night % 3 === 0 ? BOSSES[7] : null);
  if (bossDef) {
    const [x, y] = edgeSpots[count % edgeSpots.length];
    const boss = spawnCreature(G, 'boss', x, y);
    addMsg(G, `BOSS NIGHT: ${bossDef.name} has come!`);
    sfx.roar();
    if (night === 5) {
      spawnCreature(G, 'shade', x + 30, y);
      spawnCreature(G, 'shade', x - 30, y);
    }
  } else {
    addMsg(G, `Night ${night}: the shades are coming.`);
  }
  G.nightSpawned = true;
}

function movePlayer(G, dt, keys) {
  const p = G.player;
  let dx = 0;
  let dy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  if (dx === 0 && dy === 0) return;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  if (dx !== 0) p.dir = dx > 0 ? 1 : -1;
  const speed = 135;
  const nx = p.x + dx * speed * dt;
  if (canStandPixel(G, nx, p.y)) p.x = nx;
  const ny = p.y + dy * speed * dt;
  if (canStandPixel(G, p.x, ny)) p.y = ny;
  p.x = Math.max(12, Math.min(W - 12, p.x));
  p.y = Math.max(12, Math.min(600 - 12, p.y));
}

function updateCreatures(G, dt) {
  const p = G.player;
  const lh = { x: G.lighthouse.tx * TILE + 10, y: G.lighthouse.ty * TILE + 10 };
  for (const c of [...G.creatures]) {
    c.atkCd -= dt;
    c.spawnT += dt;
    if (c.boss && c.type === 'emberking' && c.spawnT > 8) {
      c.spawnT = 0;
      const minions = G.creatures.filter((o) => !o.boss).length;
      if (minions < 4) spawnCreature(G, 'shade', c.x + 24, c.y + 10);
    }
    // Target: nearest of player, lighthouse, wall.
    let tx = p.x;
    let ty = p.y;
    let target = 'player';
    let bestD = Math.hypot(p.x - c.x, p.y - c.y);
    const dl = Math.hypot(lh.x - c.x, lh.y - c.y);
    if (dl < bestD) {
      bestD = dl;
      tx = lh.x;
      ty = lh.y;
      target = 'lighthouse';
    }
    let wallTarget = null;
    for (const s of G.structures) {
      if (s.kind !== 'wall') continue;
      const d = Math.hypot(s.tx * TILE + 10 - c.x, s.ty * TILE + 10 - c.y);
      if (d < bestD) {
        bestD = d;
        wallTarget = s;
        target = 'wall';
      }
    }
    if (wallTarget) {
      tx = wallTarget.tx * TILE + 10;
      ty = wallTarget.ty * TILE + 10;
    }
    const d = Math.hypot(tx - c.x, ty - c.y);
    const torch = hasTool(G, 'torch') || hasTool(G, 'lantern');
    const repelled = target === 'player' && torch && d < 46 && c.type === 'shade';
    if (d > 26 && !repelled) {
      const sp = c.speed * (G.phase === 'night' ? 1 : 0.7);
      c.x += ((tx - c.x) / d) * sp * dt;
      c.y += ((ty - c.y) / d) * sp * dt;
    } else if (c.atkCd <= 0 && d <= 30) {
      c.atkCd = 1.0;
      if (target === 'player') {
        p.hp -= c.dmg;
        p.hurtT = 0.3;
        sfx.hurt();
        addFloater(G, p.x, p.y - 22, `-${c.dmg} HP`, '#ff6b5e');
      } else if (target === 'lighthouse') {
        G.lighthouse.hp -= c.dmg;
        addFloater(G, lh.x, lh.y - 22, `-${c.dmg}`, '#ff6b5e');
      } else if (wallTarget) {
        wallTarget.hp -= c.dmg;
        if (wallTarget.hp <= 0) {
          G.structures = G.structures.filter((s) => s !== wallTarget);
          addMsg(G, 'A wall was destroyed!');
        }
      }
    }
  }
}

function towerShoot(G, dt) {
  G.towerCd -= dt;
  if (G.towerCd > 0) return;
  const towers = G.structures.filter((s) => s.kind === 'tower');
  if (towers.length === 0 || G.creatures.length === 0) return;
  for (const t of towers) {
    const tx = t.tx * TILE + 10;
    const ty = t.ty * TILE + 10;
    let best = null;
    let bestD = 150;
    for (const c of G.creatures) {
      const d = Math.hypot(c.x - tx, c.y - ty);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) {
      G.towerCd = 1.2;
      best.hp -= 1;
      G.shots.push({ x1: tx, y1: ty - 14, x2: best.x, y2: best.y, t: 0 });
      if (best.hp <= 0) killCreature(G, best);
      return;
    }
  }
}

export function stepGame(G, dt, keys) {
  if (G.mode !== 'play' || G.frozen) return;
  G.time += dt;
  const p = G.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  // Hunger drains; starving drains health.
  p.hunger = Math.max(0, p.hunger - dt * 0.42);
  if (p.hunger <= 0) {
    p.hp -= dt * 2;
    if (Math.floor(G.time * 2) !== Math.floor((G.time - dt) * 2)) {
      addFloater(G, p.x, p.y - 22, 'starving!', '#ffb066');
    }
  }
  // Day / night clock.
  const len = G.phase === 'day' ? DAY_LEN : NIGHT_LEN;
  G.phaseT += dt / len;
  if (G.phaseT >= 1) {
    G.phaseT = 0;
    if (G.phase === 'day') {
      G.phase = 'night';
      G.nightSpawned = false;
      spawnNight(G);
    } else {
      G.phase = 'day';
      G.day++;
      G.creatures = G.creatures.filter((c) => c.boss);
      if (G.day > MAX_NIGHT && !G.endless && !G.won) {
        G.won = true;
        G.mode = 'win';
        addMsg(G, 'You survived 7 nights!');
        return;
      }
      addMsg(G, `Day ${G.day} dawns. ${G.day <= MAX_NIGHT ? `${MAX_NIGHT - G.day + 1} nights left.` : 'Endless mode.'}`);
    }
  }
  // Bush regrowth.
  for (const tile of G.tiles) {
    if (tile.t === 'sprout') {
      tile.regrow -= dt;
      if (tile.regrow <= 0) {
        tile.t = 'bush';
        tile.hp = 1;
      }
    }
  }
  movePlayer(G, dt, keys);
  updateCreatures(G, dt);
  towerShoot(G, dt);
  G.lighthouse.beam += dt * 0.9;
  for (const f of G.floaters) f.t += dt;
  G.floaters = G.floaters.filter((f) => f.t < 1.4);
  for (const s of G.shots) s.t += dt;
  G.shots = G.shots.filter((s) => s.t < 0.25);
  for (const m of G.msgs) m.t += dt;
  G.msgs = G.msgs.filter((m) => m.t < 4.5);
  // Lose conditions.
  if (p.hp <= 0) {
    p.hp = 0;
    G.mode = 'over';
    G.overReason = 'You fell on the isle. The light keeps burning without you.';
  } else if (G.lighthouse.hp <= 0) {
    G.lighthouse.hp = 0;
    G.mode = 'over';
    G.overReason = 'The lighthouse light went out. The dark took the isle.';
  }
}
