// EMBERFALL bootstrap: canvas, game loop, keyboard + mouse input, shot hooks.
// ?shot=start|night|craft|boss&seed=N jumps into a frozen staged scene.
import { COLS, ROWS, TILE, TOOLS, RECIPES, SHELTERS } from './data.js';
import { attack, attackAt, craft, createGame, eat, interact, placeAt, selectBuild, stepGame } from './world.js';
import { draw } from './render.js';
import { initAudio, sfx } from './audio.js';
import { SHOT_NAMES, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '1', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 1;
const shot = params.get('shot') || '';

let G = createGame(seed);
if (shot && SHOT_NAMES.includes(shot)) {
  applyShot(G, shot);
}

const keys = new Set();

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function startGame() {
  initAudio();
  if (G.mode === 'title' || G.mode === 'over') {
    const keepSeed = G.seed;
    G = createGame(keepSeed);
    G.mode = 'play';
    sfx.click();
  } else if (G.mode === 'win') {
    G.mode = 'play';
    G.endless = true;
    G.day = 8;
    G.phase = 'day';
    G.phaseT = 0;
    sfx.click();
  }
}

function craftPanelHit(G, x, y) {
  // Craft panel rows: panel at px=(960-640)/2=160, py=60; rows start y=60+72, 28px each.
  const px = 160;
  const py = 60;
  if (x < px + 16 || x > px + 640 - 16) return false;
  const row = Math.floor((y - (py + 72) + 14) / 28);
  if (row < 0 || row >= RECIPES.length) return false;
  const r = craft(G, RECIPES[row].id);
  if (!r.ok) {
    const msgs = G.msgs;
    msgs.push({ text: r.reason || 'Cannot craft.', t: 0 });
    if (msgs.length > 5) msgs.shift();
  }
  return true;
}

function buildPanelHit(G, x, y) {
  // Build panel: px=(960-520)/2=220, py=90; rows start y=90+66, 44px each.
  const px = 220;
  const py = 90;
  if (x < px + 16 || x > px + 520 - 16) return false;
  const row = Math.floor((y - (py + 66) + 18) / 44);
  if (row < 0 || row >= SHELTERS.length) return false;
  selectBuild(G, SHELTERS[row].id);
  return true;
}

function buttonHit(G, x, y) {
  // Bottom-right buttons: CRAFT at x 770..856, BUILD at 864..950, y H-46..H-6.
  const H = ROWS * TILE;
  if (y < H - 46 || y > H - 6) return false;
  if (x >= 770 && x <= 856) {
    G.ui.craftOpen = !G.ui.craftOpen;
    if (G.ui.craftOpen) G.ui.buildOpen = false;
    sfx.click();
    return true;
  }
  if (x >= 864 && x <= 950) {
    G.ui.buildOpen = !G.ui.buildOpen;
    if (G.ui.buildOpen) G.ui.craftOpen = false;
    sfx.click();
    return true;
  }
  return false;
}

canvas.addEventListener('mousemove', (e) => {
  const pos = canvasPos(e);
  G.mouse.x = pos.x;
  G.mouse.y = pos.y;
  G.mouse.inside = true;
});

canvas.addEventListener('mouseleave', () => {
  G.mouse.inside = false;
});

canvas.addEventListener('click', (e) => {
  initAudio();
  const pos = canvasPos(e);
  const x = pos.x;
  const y = pos.y;
  if (G.mode === 'title' || G.mode === 'over' || G.mode === 'win') {
    startGame();
    return;
  }
  if (G.mode !== 'play' || G.frozen) return;
  if (G.ui.craftOpen && craftPanelHit(G, x, y)) return;
  if (G.ui.buildOpen && G.ui.buildSel && buildPanelHit(G, x, y)) return;
  if (G.ui.buildOpen && G.ui.buildSel) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) {
      placeAt(G, tx, ty);
      return;
    }
  }
  if (G.ui.buildOpen && buildPanelHit(G, x, y)) return;
  if (buttonHit(G, x, y)) return;
  attackAt(G, x, y);
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  G.ui.buildSel = null;
  G.ui.buildOpen = false;
});

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  initAudio();
  if (e.code === 'Enter') {
    if (G.mode === 'title' || G.mode === 'over' || G.mode === 'win') startGame();
    return;
  }
  if (G.mode !== 'play' || G.frozen) return;
  if (e.code === 'KeyE') interact(G);
  else if (e.code === 'Space') attack(G);
  else if (e.code === 'KeyQ') eat(G);
  else if (e.code === 'KeyC') {
    G.ui.craftOpen = !G.ui.craftOpen;
    if (G.ui.craftOpen) G.ui.buildOpen = false;
    sfx.click();
  } else if (e.code === 'KeyB') {
    G.ui.buildOpen = !G.ui.buildOpen;
    if (G.ui.buildOpen) {
      G.ui.craftOpen = false;
      if (!G.ui.buildSel) G.ui.buildSel = 'wall';
    }
    sfx.click();
  } else if (e.code === 'Escape') {
    G.ui.craftOpen = false;
    G.ui.buildOpen = false;
    G.ui.buildSel = null;
  } else if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    const tool = TOOLS[n - 1];
    if (tool && G.player.tools.includes(tool.id)) {
      G.player.tool = tool.id;
      sfx.click();
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepGame(G, dt, keys);
  draw(G, ctx);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
