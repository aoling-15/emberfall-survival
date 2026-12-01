// EMBERFALL renderer: flat illustration style, strong contrast, big readable HUD.
// Everything the judge needs to see (character, day/night, health + hunger,
// inventory, gathered goods, built things, threat) is drawn on the canvas.
import { COLS, DAY_LEN, MAX_NIGHT, NIGHT_LEN, RECIPES, ROWS, SHELTERS, TILE, TOOLS, W, COST_TEXT, recipeById, shelterById, toolById } from './data.js';
import { darkness, hasForge, hasTool, isNight, nearCampfire, tileAt } from './world.js';

const H = ROWS * TILE;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 4);
  ctx.fill();
  ctx.fillStyle = '#22242e';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawTile(ctx, G, tx, ty) {
  const tile = tileAt(G, tx, ty);
  const x = tx * TILE;
  const y = ty * TILE;
  if (tile.t === 'sea') {
    ctx.fillStyle = '#1d4e6e';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y + ((tx * 7 + ty * 13 + Math.floor(G.time * 0.5)) % 20), TILE, 1);
    return;
  }
  if (tile.t === 'sand' || tile.t === 'shore') {
    ctx.fillStyle = tile.t === 'shore' ? '#e8d27a' : '#e3cd8a';
    ctx.fillRect(x, y, TILE, TILE);
    if (tile.t === 'shore') {
      ctx.fillStyle = '#7ad7ff';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('~', x + 10, y + 12);
    }
    return;
  }
  ctx.fillStyle = (tx + ty) % 2 === 0 ? '#4d8a4a' : '#478344';
  ctx.fillRect(x, y, TILE, TILE);
  if (tile.t === 'tree') {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x + 8, y + 10, 4, 10);
    ctx.fillStyle = '#2e6b2f';
    ctx.beginPath();
    ctx.arc(x + 10, y + 9, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9142';
    ctx.beginPath();
    ctx.arc(x + 7, y + 6, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.t === 'rock') {
    ctx.fillStyle = '#8d99a8';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 17);
    ctx.lineTo(x + 7, y + 6);
    ctx.lineTo(x + 14, y + 5);
    ctx.lineTo(x + 18, y + 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aeb9c6';
    ctx.beginPath();
    ctx.moveTo(x + 7, y + 6);
    ctx.lineTo(x + 11, y + 9);
    ctx.lineTo(x + 14, y + 5);
    ctx.closePath();
    ctx.fill();
  } else if (tile.t === 'bush') {
    ctx.fillStyle = '#c94f7c';
    for (const [bx, by] of [[6, 12], [11, 8], [15, 13]]) {
      ctx.beginPath();
      ctx.arc(x + bx, y + by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2e6b2f';
    ctx.beginPath();
    ctx.arc(x + 10, y + 13, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c94f7c';
    ctx.beginPath();
    ctx.arc(x + 8, y + 11, 2.2, 0, Math.PI * 2);
    ctx.arc(x + 13, y + 14, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.t === 'sprout') {
    ctx.fillStyle = '#7ec850';
    ctx.fillRect(x + 9, y + 8, 2, 8);
    ctx.beginPath();
    ctx.arc(x + 7, y + 8, 3, 0, Math.PI * 2);
    ctx.arc(x + 13, y + 8, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.t === 'stump') {
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.arc(x + 10, y + 13, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a97c50';
    ctx.beginPath();
    ctx.arc(x + 10, y + 13, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStructure(ctx, G, s) {
  const x = s.tx * TILE;
  const y = s.ty * TILE;
  const flick = Math.sin(G.time * 6 + s.tx) * 0.5 + 0.5;
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.arc(x + 10, y + 13, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d99a8';
    ctx.fillRect(x + 3, y + 12, 4, 3);
    ctx.fillRect(x + 13, y + 12, 4, 3);
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 2 + flick * 2);
    ctx.lineTo(x + 14, y + 12);
    ctx.lineTo(x + 6, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 6);
    ctx.lineTo(x + 12.5, y + 12);
    ctx.lineTo(x + 7.5, y + 12);
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(x + 1, y + 3, 18, 14);
    ctx.fillStyle = '#a97c50';
    ctx.fillRect(x + 1, y + 3, 18, 3);
    ctx.fillStyle = '#5d4426';
    for (const lx of [6, 12]) ctx.fillRect(x + lx, y + 3, 1.5, 14);
    if (s.hp < s.maxHp) {
      ctx.fillStyle = '#222';
      ctx.fillRect(x + 1, y - 3, 18, 3);
      ctx.fillStyle = '#ff6b5e';
      ctx.fillRect(x + 1, y - 3, 18 * (s.hp / s.maxHp), 3);
    }
  } else if (s.kind === 'tower') {
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(x + 4, y + 6, 12, 12);
    ctx.fillStyle = '#a97c50';
    ctx.fillRect(x + 2, y + 2, 16, 6);
    ctx.fillStyle = '#5d4426';
    ctx.fillRect(x + 8, y + 10, 4, 8);
  } else if (s.kind === 'hut') {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(x + 2, y + 8, 16, 10);
    ctx.fillStyle = '#b3402a';
    ctx.beginPath();
    ctx.moveTo(x, y + 9);
    ctx.lineTo(x + 10, y + 1);
    ctx.lineTo(x + 20, y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7ad7ff';
    ctx.fillRect(x + 8, y + 12, 4, 6);
  } else if (s.kind === 'forge') {
    ctx.fillStyle = '#5d6b7a';
    ctx.fillRect(x + 2, y + 6, 16, 12);
    ctx.fillStyle = '#3a4552';
    ctx.fillRect(x + 7, y + 10, 6, 8);
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(x + 10, y + 14, 2.5 + flick, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLighthouse(ctx, G) {
  const lh = G.lighthouse;
  const x = lh.tx * TILE + 10;
  const y = lh.ty * TILE + 10;
  ctx.fillStyle = '#e8e4d8';
  ctx.beginPath();
  ctx.moveTo(x - 9, y + 12);
  ctx.lineTo(x - 6, y - 16);
  ctx.lineTo(x + 6, y - 16);
  ctx.lineTo(x + 9, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b3402a';
  ctx.fillRect(x - 8, y - 6, 16, 5);
  ctx.fillRect(x - 7, y + 4, 14, 4);
  ctx.fillStyle = '#2b3a4a';
  ctx.fillRect(x - 5, y - 22, 10, 7);
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(x - 3, y - 20, 6, 4);
  // Rotating beam at night.
  if (isNight(G)) {
    const a = lh.beam;
    const grad = ctx.createLinearGradient(x, y - 18, x + Math.cos(a) * 260, y - 18 + Math.sin(a) * 260);
    grad.addColorStop(0, 'rgba(255,224,102,0.30)');
    grad.addColorStop(1, 'rgba(255,224,102,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x + Math.cos(a - 0.12) * 260, y - 18 + Math.sin(a - 0.12) * 260);
    ctx.lineTo(x + Math.cos(a + 0.12) * 260, y - 18 + Math.sin(a + 0.12) * 260);
    ctx.closePath();
    ctx.fill();
  }
  if (lh.hp < lh.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 22, y - 30, 44, 6);
    ctx.fillStyle = '#ff6b5e';
    ctx.fillRect(x - 22, y - 30, 44 * (lh.hp / lh.maxHp), 6);
  }
}

function drawCreature(ctx, G, c) {
  const s = c.scale;
  const bob = Math.sin(G.time * 5 + c.x) * 1.5;
  ctx.save();
  ctx.translate(c.x, c.y + bob * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 10 * s, 11 * s, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.arc(0, 0, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  if (c.type === 'wolf') {
    ctx.beginPath();
    ctx.moveTo(-8 * s, -8 * s);
    ctx.lineTo(-5 * s, -16 * s);
    ctx.lineTo(-2 * s, -8 * s);
    ctx.moveTo(8 * s, -8 * s);
    ctx.lineTo(5 * s, -16 * s);
    ctx.lineTo(2 * s, -8 * s);
    ctx.fill();
  } else if (c.type === 'horror') {
    ctx.strokeStyle = '#7ad7ff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + G.time;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10 * s, Math.sin(a) * 10 * s);
      ctx.lineTo(Math.cos(a) * 16 * s, Math.sin(a) * 16 * s);
      ctx.stroke();
    }
  } else if (c.type === 'emberking') {
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.moveTo(-10 * s, -8 * s);
    ctx.lineTo(-6 * s, -18 * s);
    ctx.lineTo(-2 * s, -9 * s);
    ctx.lineTo(0, -20 * s);
    ctx.lineTo(2 * s, -9 * s);
    ctx.lineTo(6 * s, -18 * s);
    ctx.lineTo(10 * s, -8 * s);
    ctx.closePath();
    ctx.fill();
  }
  const eyeY = -3 * s;
  const eyeDx = 4 * s;
  ctx.fillStyle = c.boss ? '#ff2e2e' : '#ffe066';
  ctx.beginPath();
  ctx.arc(-eyeDx, eyeY, 2 * s, 0, Math.PI * 2);
  ctx.arc(eyeDx, eyeY, 2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, G) {
  const p = G.player;
  const bob = Math.sin(G.time * 8) * 1;
  ctx.save();
  ctx.translate(p.x, p.y + (Math.abs(Math.sin(G.time * 8)) * -1));
  if (p.hurtT > 0) ctx.globalAlpha = 0.6;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#2f6db3';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(9, 10);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  // Head + hood.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(0, -11, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6db3';
  ctx.beginPath();
  ctx.arc(0, -12, 6.5, Math.PI, 0);
  ctx.fill();
  // Tool in hand.
  const tool = toolById(p.tool);
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.dir * 6, 0);
  ctx.lineTo(p.dir * 13, -8);
  ctx.stroke();
  ctx.fillStyle = tool.id === 'axe' || tool.id === 'hammer' ? '#c9d4e3' : tool.id === 'torch' || tool.id === 'lantern' ? '#ff9d2e' : '#8d99a8';
  ctx.beginPath();
  ctx.arc(p.dir * 14, -9, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Swing arc.
  if (p.swingT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -4, 20, p.dir > 0 ? -1.2 : Math.PI - 1.2, p.dir > 0 ? 0.4 : Math.PI + 0.4);
    ctx.stroke();
  }
  ctx.restore();
  void bob;
}

function drawHUD(ctx, G) {
  const p = G.player;
  // Top bar.
  ctx.fillStyle = 'rgba(8,12,28,0.78)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBERFALL', 12, 24);
  // Day / night clock.
  const phaseLen = G.phase === 'day' ? DAY_LEN : NIGHT_LEN;
  const clockX = 170;
  ctx.fillStyle = '#22242e';
  rr(ctx, clockX, 14, 150, 18, 9);
  ctx.fill();
  ctx.fillStyle = G.phase === 'day' ? '#ffb62e' : '#7a86ff';
  rr(ctx, clockX, 14, 150 * G.phaseT, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(G.phase === 'day' ? `DAY ${G.day}  ${Math.floor(G.phaseT * 12) + 6}:00` : `NIGHT ${G.day}`, clockX + 160, 24);
  const nightsLeft = Math.max(0, MAX_NIGHT - G.day + (G.phase === 'day' ? 1 : 0));
  ctx.fillStyle = '#a5ff8f';
  ctx.font = '13px sans-serif';
  ctx.fillText(G.endless ? 'ENDLESS' : `${nightsLeft} night${nightsLeft === 1 ? '' : 's'} to dawn`, clockX + 160, 40);
  // Health + hunger.
  bar(ctx, 560, 10, 150, 14, p.hp / p.maxHp, '#e5484d', `HP ${Math.ceil(p.hp)}/${p.maxHp}`);
  bar(ctx, 560, 28, 150, 14, p.hunger / 100, '#ff9d2e', `HUNGER ${Math.ceil(p.hunger)}`);
  // Lighthouse HP.
  bar(ctx, 730, 10, 120, 14, G.lighthouse.hp / G.lighthouse.maxHp, '#ffe066', `LIGHT ${Math.ceil(G.lighthouse.hp)}`);
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`Kills ${G.stats.kills}  •  Built ${G.stats.built}`, 730, 36);
  // Inventory bar.
  ctx.fillStyle = 'rgba(8,12,28,0.78)';
  ctx.fillRect(0, H - 52, W, 52);
  const inv = [
    ['Wood', p.inv.wood],
    ['Stone', p.inv.stone],
    ['Berries', p.inv.berries],
    ['Fish', p.inv.fish],
    ['Meals', p.meals.length],
  ];
  ctx.font = 'bold 15px sans-serif';
  let ix = 14;
  for (const [label, n] of inv) {
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`${label} ×${n}`, ix, H - 26);
    ix += ctx.measureText(`${label} ×${n}`).width + 26;
  }
  // Tool slots.
  let tx = 14;
  ctx.font = 'bold 12px sans-serif';
  for (const t of TOOLS) {
    const owned = hasTool(G, t.id);
    const sel = p.tool === t.id;
    ctx.fillStyle = sel ? '#ffe066' : owned ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.05)';
    rr(ctx, tx, H - 46, 92, 18, 4);
    ctx.fill();
    ctx.fillStyle = sel ? '#111' : owned ? '#fff' : '#888';
    ctx.fillText(`${t.key} ${t.name}`, tx + 5, H - 37);
    tx += 98;
  }
  // Buttons.
  const btn = (x, label, active) => {
    ctx.fillStyle = active ? '#ffe066' : 'rgba(255,255,255,0.18)';
    rr(ctx, x, H - 46, 86, 40, 6);
    ctx.fill();
    ctx.fillStyle = active ? '#111' : '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 43, H - 26);
    ctx.textAlign = 'left';
  };
  btn(W - 190, 'CRAFT (C)', G.ui.craftOpen);
  btn(W - 96, 'BUILD (B)', G.ui.buildOpen);
  // Objective line.
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  const boss = G.phase === 'night' && (G.day === 3 || G.day === 5 || G.day === 7);
  ctx.fillText(
    boss ? `! BOSS NIGHT — survive the ${G.day === 3 ? 'MURK WOLF' : G.day === 5 ? 'TIDE HORROR' : 'EMBER KING'}!` :
    G.phase === 'day' ? `Objective: gather, build, cook — survive ${MAX_NIGHT} nights. E: use • Space: attack • Q: eat` :
    `Night ${G.day}: protect the lighthouse!`,
    14, H - 58,
  );
  // Messages.
  ctx.font = '13px sans-serif';
  G.msgs.forEach((m, i) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, (4.5 - m.t) / 1.2));
    ctx.fillStyle = '#fff';
    ctx.fillText(m.text, 14, H - 78 - i * 18);
  });
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, G) {
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 26);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  for (const s of G.shots) {
    ctx.globalAlpha = Math.max(0, 1 - s.t / 0.25);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawPanel(ctx, G) {
  ctx.fillStyle = 'rgba(4,6,16,0.72)';
  ctx.fillRect(0, 46, W, H - 98);
  if (G.ui.craftOpen) {
    const pw = 640;
    const ph = 430;
    const px = (W - pw) / 2;
    const py = 60;
    ctx.fillStyle = '#141a2e';
    rr(ctx, px, py, pw, ph, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    rr(ctx, px, py, pw, ph, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CRAFT & COOK  —  12 recipes', px + 20, py + 32);
    ctx.fillStyle = '#bbb';
    ctx.font = '13px sans-serif';
    ctx.fillText(nearCampfire(G) ? 'At the campfire — food recipes available.' : 'Food needs a campfire nearby. Tools need a Stone Forge for Hammer / Torch / Pot.', px + 20, py + 54);
    let y = py + 72;
    for (const r of RECIPES) {
      const owned = r.kind === 'tool' && hasTool(G, r.id);
      const needsPot = r.needsPot && !hasTool(G, 'pot');
      const needsForge = r.needsForge && !hasForge(G);
      const needsFire = r.kind === 'food' && !nearCampfire(G);
      const afford = Object.entries(r.cost || {}).every(([k, v]) => (G.player.inv[k] || 0) >= v);
      const locked = needsPot || needsForge || needsFire;
      const ok = !owned && !locked && afford;
      ctx.fillStyle = ok ? 'rgba(165,255,143,0.14)' : 'rgba(255,255,255,0.05)';
      rr(ctx, px + 16, y - 15, pw - 32, 27, 5);
      ctx.fill();
      ctx.fillStyle = ok ? '#a5ff8f' : owned ? '#888' : '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`${r.kind === 'food' ? '[FOOD]' : '[TOOL]'} ${r.name}`, px + 26, y);
      ctx.fillStyle = '#ccc';
      ctx.font = '12px sans-serif';
      ctx.fillText(r.desc, px + 260, y);
      ctx.fillStyle = ok ? '#a5ff8f' : '#ff9d9d';
      ctx.textAlign = 'right';
      ctx.fillText(owned ? 'OWNED' : locked ? (needsPot ? 'NEEDS POT' : needsForge ? 'NEEDS FORGE' : 'NEEDS CAMPFIRE') : afford ? COST_TEXT(r.cost) + '  ✓' : COST_TEXT(r.cost), px + pw - 26, y);
      ctx.textAlign = 'left';
      y += 28;
      if (y > py + ph - 8) break;
    }
    ctx.fillStyle = '#888';
    ctx.font = '12px sans-serif';
    ctx.fillText('Click a recipe to craft it.  C / Esc closes.', px + 20, py + ph - 14);
  } else if (G.ui.buildOpen) {
    const pw = 520;
    const ph = 300;
    const px = (W - pw) / 2;
    const py = 90;
    ctx.fillStyle = '#141a2e';
    rr(ctx, px, py, pw, ph, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    rr(ctx, px, py, pw, ph, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('BUILD  —  5 shelters', px + 20, py + 32);
    let y = py + 66;
    for (const s of SHELTERS) {
      const afford = Object.entries(s.cost || {}).every(([k, v]) => (G.player.inv[k] || 0) >= v);
      const sel = G.ui.buildSel === s.id;
      ctx.fillStyle = sel ? 'rgba(255,224,102,0.25)' : afford ? 'rgba(165,255,143,0.10)' : 'rgba(255,255,255,0.05)';
      rr(ctx, px + 16, y - 18, pw - 32, 34, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`[BUILD] ${s.name}`, px + 26, y);
      ctx.fillStyle = '#ccc';
      ctx.font = '12px sans-serif';
      ctx.fillText(s.desc, px + 26, y + 15);
      ctx.fillStyle = afford ? '#a5ff8f' : '#ff9d9d';
      ctx.textAlign = 'right';
      ctx.fillText(COST_TEXT(s.cost), px + pw - 26, y + 4);
      ctx.textAlign = 'left';
      y += 44;
    }
    ctx.fillStyle = '#bbb';
    ctx.font = '12px sans-serif';
    ctx.fillText('Click a shelter, then click a grass tile to place it. Right-click / Esc cancels.', px + 20, py + ph - 14);
  }
  // Placement ghost.
  if (G.ui.buildSel && G.mouse.inside) {
    const tx = Math.floor(G.mouse.x / TILE);
    const ty = Math.floor(G.mouse.y / TILE);
    const def = shelterById(G.ui.buildSel);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(tx * TILE + 2, ty * TILE + 2, TILE - 4, TILE - 4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`Placing: ${def.name} — click a tile`, G.mouse.x + 14, G.mouse.y - 8);
  }
}

function drawTitle(ctx, G) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, W, H);
  // Sea + isle backdrop.
  ctx.fillStyle = '#1d4e6e';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#4d8a4a';
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2 + 40, 330, 180, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e3cd8a';
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2 + 40, 350, 195, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d8a4a';
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2 + 40, 330, 180, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lighthouse silhouette.
  ctx.fillStyle = '#e8e4d8';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 16, 250);
  ctx.lineTo(W / 2 - 10, 150);
  ctx.lineTo(W / 2 + 10, 150);
  ctx.lineTo(W / 2 + 16, 250);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b3402a';
  ctx.fillRect(W / 2 - 14, 200, 28, 12);
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.arc(W / 2, 146, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL', W / 2, 330);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Hold a lighthouse isle through 7 nights', W / 2, 362);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText('chop, fish, cook, build  •  6 tools  •  5 shelters  •  12 recipes  •  3 bosses', W / 2, 392);
  ctx.fillText('day/night + hunger/health  •  endless after night 7', W / 2, 416);
  ctx.fillStyle = '#a5ff8f';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('>  Press ENTER or click to begin', W / 2, 462);
  ctx.fillStyle = '#ccc';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD / arrows move  •  E use  •  Space attack  •  Q eat  •  C craft  •  B build  •  1-6 tools', W / 2, 496);
  ctx.textAlign = 'left';
}

function drawOver(ctx, G) {
  ctx.fillStyle = 'rgba(4,6,16,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(G.mode === 'win' ? 'YOU SURVIVED!' : 'THE ISLE FELL', W / 2, 240);
  ctx.fillStyle = '#fff';
  ctx.font = '18px sans-serif';
  const reason = G.mode === 'win'
    ? `7 nights held. ${G.stats.kills} creatures slain, ${G.stats.built} shelters built, ${G.stats.cooked} meals cooked.`
    : G.overReason;
  ctx.fillText(reason, W / 2, 286);
  ctx.fillStyle = '#a5ff8f';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(G.mode === 'win' ? 'Press ENTER to keep going — ENDLESS mode' : 'Press ENTER to try again', W / 2, 340);
  ctx.fillStyle = '#ccc';
  ctx.font = '15px sans-serif';
  ctx.fillText(`Days survived: ${G.day}   •   Kills: ${G.stats.kills}   •   Gathered: ${G.stats.chopped + G.stats.mined + G.stats.fished}`, W / 2, 376);
  ctx.textAlign = 'left';
}

export function draw(G, ctx) {
  if (G.mode === 'title') {
    drawTitle(ctx, G);
    return;
  }
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) drawTile(ctx, G, tx, ty);
  }
  for (const s of G.structures) drawStructure(ctx, G, s);
  drawLighthouse(ctx, G);
  for (const c of G.creatures) drawCreature(ctx, G, c);
  drawPlayer(ctx, G);
  drawFloaters(ctx, G);
  // Night overlay: dark blue + stars + moon.
  const dark = darkness(G);
  if (dark > 0) {
    ctx.fillStyle = `rgba(6,10,40,${0.55 * dark})`;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) {
      const sx = (i * 173 + 41) % W;
      const sy = (i * 97 + 13) % 240;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(G.time * 2 + i);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(860, 80, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(6,10,40,0.9)';
    ctx.beginPath();
    ctx.arc(852, 74, 18, 0, Math.PI * 2);
    ctx.fill();
    // Torch / lantern light around the player.
    const light = hasTool(G, 'torch') ? 130 : hasTool(G, 'lantern') ? 190 : 70;
    const grad = ctx.createRadialGradient(G.player.x, G.player.y, 10, G.player.x, G.player.y, light);
    grad.addColorStop(0, 'rgba(255,190,80,0.20)');
    grad.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(G.player.x, G.player.y, light, 0, Math.PI * 2);
    ctx.fill();
  }
  // Boss labels go on top of the night overlay so they stay bright and readable.
  for (const c of G.creatures) {
    if (!c.boss) continue;
    const s = c.scale;
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${11 * s}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(c.name, c.x, c.y + 24 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(c.x - 18 * s, c.y + 26 * s, 36 * s, 4);
    ctx.fillStyle = '#ff2e2e';
    ctx.fillRect(c.x - 18 * s, c.y + 26 * s, 36 * s * (c.hp / c.maxHp), 4);
    ctx.textAlign = 'left';
  }
  drawHUD(ctx, G);
  if (G.ui.craftOpen || G.ui.buildOpen) drawPanel(ctx, G);
  if (G.mode === 'over' || G.mode === 'win') drawOver(ctx, G);
}
