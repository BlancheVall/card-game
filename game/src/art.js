// All of Emberfall's painting: the ash-dusk arena, the Warden, and the
// cards themselves. Pure canvas, no images, no fonts off the network.

import { SUITS } from './cards.js';

export const W = 1280;
export const H = 800;

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ridge(ctx, baseY, amp, seed, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, H);
  for (let x = -20; x <= W + 20; x += 40) {
    const y = baseY
      - Math.abs(Math.sin(x * 0.004 + seed)) * amp
      - Math.sin(x * 0.013 + seed * 2.7) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, H);
  ctx.closePath();
  ctx.fill();
}

// mood: 'dusk' | 'dawn' (win) | 'dark' (loss/title)
export function drawScene(ctx, t, mood = 'dusk') {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (mood === 'dawn') {
    sky.addColorStop(0, '#2b3a6e'); sky.addColorStop(0.45, '#8a5a7d');
    sky.addColorStop(0.75, '#e08a5a'); sky.addColorStop(1, '#f7c873');
  } else if (mood === 'dark') {
    sky.addColorStop(0, '#070510'); sky.addColorStop(0.55, '#150d24');
    sky.addColorStop(1, '#241233');
  } else {
    sky.addColorStop(0, '#160b2e'); sky.addColorStop(0.42, '#3c1a4d');
    sky.addColorStop(0.72, '#8a3550'); sky.addColorStop(1, '#d96b3f');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars fading toward the horizon.
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 130; i++) {
    const x = (i * 173.3) % W;
    const y = (i * 97.7) % 380;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.globalAlpha = tw * (1 - y / 420) * (mood === 'dawn' ? 0.35 : 0.85);
    ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;

  // The great ember moon.
  const mx = 1010, my = mood === 'dawn' ? 300 : 168, mr = 96;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.1);
  halo.addColorStop(0, mood === 'dark' ? 'rgba(190,170,255,.20)' : 'rgba(255,170,90,.34)');
  halo.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - mr * 3.1, my - mr * 3.1, mr * 6.2, mr * 6.2);
  const moon = ctx.createRadialGradient(mx - 30, my - 34, 12, mx, my, mr);
  if (mood === 'dark') { moon.addColorStop(0, '#e8e2ff'); moon.addColorStop(1, '#8f84c4'); }
  else { moon.addColorStop(0, '#ffe9bd'); moon.addColorStop(0.7, '#ffb066'); moon.addColorStop(1, '#e87c42'); }
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,50,30,.16)';
  for (const [cx, cy, cr] of [[-34, 18, 17], [26, -40, 12], [44, 34, 9], [-8, -14, 7]]) {
    ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, 0, Math.PI * 2); ctx.fill();
  }

  ridge(ctx, 470, 120, 1.3, mood === 'dawn' ? '#5a3d63' : '#33183f');
  ridge(ctx, 545, 95, 4.1, mood === 'dawn' ? '#45304f' : '#24102f');
  ridge(ctx, 630, 70, 7.9, mood === 'dawn' ? '#33243d' : '#170a21');

  // The duelling table: a broad stone arc across the lower frame.
  const table = ctx.createLinearGradient(0, 470, 0, H);
  table.addColorStop(0, mood === 'dawn' ? '#4a3550' : '#2c1a3d');
  table.addColorStop(1, '#12081f');
  ctx.fillStyle = table;
  ctx.beginPath();
  ctx.ellipse(W / 2, 1010, 880, 560, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,100,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(W / 2, 1010, 880, 560, 0, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  // Rune circle etched in the table's heart.
  ctx.save();
  ctx.translate(W / 2, 505);
  ctx.scale(1, 0.34);
  ctx.strokeStyle = 'rgba(255,150,80,.20)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 300, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,150,80,.12)';
  ctx.beginPath(); ctx.arc(0, 0, 262, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 0.03;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(255,180,110,.35)';
    ctx.fillRect(276, -3, 14, 6);
    ctx.restore();
  }
  ctx.restore();

  // Drifting ash and embers.
  for (let i = 0; i < 70; i++) {
    const speed = 9 + (i % 5) * 4;
    const x = ((i * 211.7 + t * speed * 0.6) % (W + 60)) - 30;
    const y = H - ((i * 137.3 + t * speed) % (H + 40));
    const flick = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2 + i * 2.3));
    ctx.fillStyle = i % 3 === 0
      ? `rgba(255,${140 + (i % 60)},60,${0.75 * flick})`
      : `rgba(230,220,235,${0.30 * flick})`;
    const s = i % 4 === 0 ? 3 : 1.8;
    ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
  }

  // Vignette.
  const vg = ctx.createRadialGradient(W / 2, H / 2, 340, W / 2, H / 2, 860);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,2,10,.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

// The Ash Warden: hooded, antlered, eyes like banked coals.
export function drawWarden(ctx, cx, cy, scale, t, hurt = 0) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 1.1) * 4);
  ctx.scale(scale, scale);
  if (hurt > 0) ctx.translate((Math.random() - 0.5) * 10 * hurt, 0);

  // Aura.
  const aura = ctx.createRadialGradient(0, -40, 20, 0, -40, 230);
  aura.addColorStop(0, 'rgba(255,90,40,.20)');
  aura.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(-240, -280, 480, 480);

  // Cloak.
  const cloak = ctx.createLinearGradient(0, -190, 0, 190);
  cloak.addColorStop(0, '#2e2145'); cloak.addColorStop(0.6, '#1b1230'); cloak.addColorStop(1, '#0d0719');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -196);
  ctx.bezierCurveTo(74, -190, 96, -110, 104, -30);
  ctx.bezierCurveTo(118, 70, 138, 150, 158, 196);
  ctx.lineTo(96, 176); ctx.lineTo(58, 200); ctx.lineTo(18, 178);
  ctx.lineTo(-22, 202); ctx.lineTo(-62, 176); ctx.lineTo(-100, 198);
  ctx.lineTo(-158, 196);
  ctx.bezierCurveTo(-138, 140, -116, 60, -104, -34);
  ctx.bezierCurveTo(-94, -112, -72, -190, 0, -196);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,80,.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ember trim down the front.
  ctx.strokeStyle = 'rgba(255,122,60,.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -92);
  ctx.bezierCurveTo(6, -10, -4, 90, 2, 182);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const y = -60 + i * 52;
    ctx.fillStyle = `rgba(255,${150 - i * 12},70,${0.85 - i * 0.1})`;
    ctx.beginPath(); ctx.arc(1 + Math.sin(i * 2.1) * 3, y, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  // Antlers.
  ctx.strokeStyle = '#0f0a1c';
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(side * 34, -178);
    ctx.bezierCurveTo(side * 88, -214, side * 128, -258, side * 140, -316);
    ctx.stroke();
    ctx.lineWidth = 7;
    for (const [bx, by, ex, ey] of [[74, -206, 96, -262], [108, -242, 148, -282], [128, -282, 176, -300]]) {
      ctx.beginPath();
      ctx.moveTo(side * bx, by);
      ctx.quadraticCurveTo(side * (bx + 16), by - 26, side * ex, ey);
      ctx.stroke();
    }
    // Ember tips.
    ctx.fillStyle = 'rgba(255,150,70,.9)';
    ctx.beginPath(); ctx.arc(side * 140, -316, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Hood and face void.
  const hood = ctx.createRadialGradient(0, -150, 8, 0, -140, 86);
  hood.addColorStop(0, '#3a2a58'); hood.addColorStop(1, '#17102a');
  ctx.fillStyle = hood;
  ctx.beginPath();
  ctx.moveTo(0, -212);
  ctx.bezierCurveTo(58, -208, 76, -158, 68, -104);
  ctx.bezierCurveTo(62, -62, 34, -40, 0, -38);
  ctx.bezierCurveTo(-34, -40, -62, -62, -68, -104);
  ctx.bezierCurveTo(-76, -158, -58, -208, 0, -212);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#05030c';
  ctx.beginPath();
  ctx.ellipse(0, -128, 42, 54, 0, 0, Math.PI * 2);
  ctx.fill();

  // Coal eyes.
  const blink = (t % 4.7) > 4.55 ? 0.12 : 1;
  for (const side of [-1, 1]) {
    const eg = ctx.createRadialGradient(side * 17, -138, 1, side * 17, -138, 17);
    eg.addColorStop(0, 'rgba(255,200,110,.95)');
    eg.addColorStop(0.4, 'rgba(255,110,40,.75)');
    eg.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(side * 17, -138, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.ellipse(side * 17, -138, 5.5, 3.4 * blink, side * -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  // A thin ember mouth-line.
  ctx.strokeStyle = 'rgba(255,130,60,.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-11, -96);
  ctx.quadraticCurveTo(0, -91, 11, -96);
  ctx.stroke();

  // Clawed hands cradling a cinder heart.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#120b22';
    ctx.beginPath();
    ctx.ellipse(side * 52, 44, 26, 15, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0a0616';
    ctx.lineWidth = 5;
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.moveTo(side * (36 + f * 9), 52);
      ctx.quadraticCurveTo(side * (24 + f * 7), 66, side * (15 + f * 8), 60);
      ctx.stroke();
    }
  }
  const pulse = 1 + Math.sin(t * 2.6) * 0.12;
  const heart = ctx.createRadialGradient(0, 34, 2, 0, 34, 44 * pulse);
  heart.addColorStop(0, 'rgba(255,230,170,1)');
  heart.addColorStop(0.35, 'rgba(255,140,50,.9)');
  heart.addColorStop(1, 'rgba(255,80,30,0)');
  ctx.fillStyle = heart;
  ctx.beginPath(); ctx.arc(0, 34, 44 * pulse, 0, Math.PI * 2); ctx.fill();
  drawSuitGlyph(ctx, 'ember', 0, 34, 30, '#fff3d6');

  ctx.restore();
}

// Suit glyphs, drawn as little paintings.
export function drawSuitGlyph(ctx, suit, cx, cy, size, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 50, size / 50);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (suit === 'ember') {
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.bezierCurveTo(20, -18, 34, -2, 30, 20);
    ctx.bezierCurveTo(26, 40, 12, 48, 0, 48);
    ctx.bezierCurveTo(-16, 48, -30, 36, -30, 16);
    ctx.bezierCurveTo(-30, -4, -14, -16, -8, -34);
    ctx.bezierCurveTo(-4, -22, 2, -18, 6, -12);
    ctx.bezierCurveTo(4, -26, 0, -36, 0, -46);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'tide') {
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    for (const dy of [-22, 2, 26]) {
      ctx.beginPath();
      ctx.moveTo(-42, dy);
      ctx.bezierCurveTo(-22, dy - 18, -8, dy + 14, 8, dy);
      ctx.bezierCurveTo(22, dy - 12, 34, dy - 8, 42, dy - 2);
      ctx.stroke();
    }
  } else if (suit === 'thorn') {
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.bezierCurveTo(34, -26, 40, 14, 12, 40);
    ctx.bezierCurveTo(4, 47, -4, 47, -12, 40);
    ctx.bezierCurveTo(-40, 14, -34, -26, 0, -48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,30,8,.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.quadraticCurveTo(4, 0, 0, 44);
    ctx.stroke();
    ctx.lineWidth = 4;
    for (const [dy, dir] of [[-16, 1], [2, -1], [18, 1]]) {
      ctx.beginPath();
      ctx.moveTo(0, dy);
      ctx.quadraticCurveTo(dir * 14, dy - 6, dir * 24, dy - 16);
      ctx.stroke();
    }
  } else { // stone
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(34, -16);
    ctx.lineTo(22, 38);
    ctx.lineTo(-22, 38);
    ctx.lineTo(-34, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,8,.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -48); ctx.lineTo(0, 38);
    ctx.moveTo(-34, -16); ctx.lineTo(34, -16);
    ctx.moveTo(0, -16); ctx.lineTo(-22, 38);
    ctx.moveTo(0, -16); ctx.lineTo(22, 38);
    ctx.stroke();
  }
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const lines = [];
  for (const part of text.split('\n')) {
    const words = part.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
      else line = test;
    }
    lines.push(line);
  }
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineH));
  return lines.length;
}

// One card, face up. opts: {dim, glow, displayName, resonance}
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const suit = SUITS[card.suit];
  ctx.save();
  ctx.translate(x, y);
  if (opts.angle) ctx.rotate(opts.angle);

  // Shadow + glow.
  ctx.shadowColor = opts.glow ? suit.glow : 'rgba(0,0,0,.55)';
  ctx.shadowBlur = opts.glow ? 34 : 16;
  ctx.shadowOffsetY = 8;
  const body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  body.addColorStop(0, '#2b1e42');
  body.addColorStop(0.5, '#1e1433');
  body.addColorStop(1, '#140c26');
  ctx.fillStyle = body;
  rr(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Suit-coloured frame, double-ruled.
  ctx.strokeStyle = suit.color;
  ctx.lineWidth = opts.glow ? 3.4 : 2.4;
  rr(ctx, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,200,.22)';
  ctx.lineWidth = 1;
  rr(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 9);
  ctx.stroke();

  const u = w / 150; // unit scale (cards designed at 150 wide)

  // Art window.
  const aw = w - 26 * u, ah = h * 0.40, ax = -aw / 2, ay = -h / 2 + 34 * u;
  const art = ctx.createLinearGradient(0, ay, 0, ay + ah);
  art.addColorStop(0, suit.deep);
  art.addColorStop(1, '#120a24');
  ctx.fillStyle = art;
  rr(ctx, ax, ay, aw, ah, 8);
  ctx.fill();
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 8);
  ctx.clip();
  // Rays behind the glyph.
  ctx.translate(0, ay + ah / 2);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(aw * 0.62, -10 * u); ctx.lineTo(aw * 0.62, 10 * u);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  const glyphGlow = ctx.createRadialGradient(0, ay + ah / 2, 4, 0, ay + ah / 2, ah * 0.62);
  glyphGlow.addColorStop(0, suit.glow);
  glyphGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glyphGlow;
  ctx.fillRect(ax, ay, aw, ah);
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 8);
  ctx.clip();
  drawSuitGlyph(ctx, card.suit, 0, ay + ah / 2, ah * 0.60, suit.color);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,235,200,.3)';
  ctx.lineWidth = 1;
  rr(ctx, ax, ay, aw, ah, 8);
  ctx.stroke();

  // Name.
  ctx.fillStyle = '#f7ead2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let nameSize = 16.5 * u;
  ctx.font = `bold ${nameSize}px Georgia, 'Times New Roman', serif`;
  const label = opts.displayName || card.name;
  while (ctx.measureText(label).width > w - 44 * u && nameSize > 10 * u) {
    nameSize -= 1;
    ctx.font = `bold ${nameSize}px Georgia, 'Times New Roman', serif`;
  }
  ctx.fillText(label, 6 * u, -h / 2 + 19 * u);

  // Cost orb.
  const orb = ctx.createRadialGradient(-w / 2 + 13 * u, -h / 2 + 13 * u, 2, -w / 2 + 17 * u, -h / 2 + 17 * u, 17 * u);
  orb.addColorStop(0, '#ffe9b8');
  orb.addColorStop(0.55, '#f2a541');
  orb.addColorStop(1, '#b35c14');
  ctx.fillStyle = orb;
  ctx.beginPath(); ctx.arc(-w / 2 + 17 * u, -h / 2 + 17 * u, 15.5 * u, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(80,40,5,.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#3a1c04';
  ctx.font = `bold ${19 * u}px Georgia, serif`;
  ctx.fillText(String(card.cost), -w / 2 + 17 * u, -h / 2 + 18 * u);

  // Suit tag (or the resonance call, when this card would resonate).
  ctx.fillStyle = opts.resonance ? '#ffe9b8' : suit.color;
  ctx.font = `bold ${11.5 * u}px Georgia, serif`;
  ctx.fillText(opts.resonance ? '✦ RESONANCE +2' : suit.name.toUpperCase(), 0, ay + ah + 13 * u);

  // Effect text.
  ctx.fillStyle = '#e9dcC4';
  ctx.font = `${14.5 * u}px Georgia, serif`;
  wrapText(ctx, card.text, 0, ay + ah + 34 * u, w - 24 * u, 18 * u);

  // Headline value, bottom corners.
  const value = card.atk ?? card.blk ?? card.heal ?? (card.draw ? `+${card.draw}` : '');
  const kindWord = card.atk ? 'DMG' : card.blk ? 'BLOCK' : card.heal ? 'LIFE' : 'DRAW';
  ctx.fillStyle = suit.color;
  ctx.font = `bold ${25 * u}px Georgia, serif`;
  ctx.textAlign = 'right';
  ctx.fillText(String(value), w / 2 - 12 * u, h / 2 - 24 * u);
  ctx.font = `bold ${9.5 * u}px Georgia, serif`;
  ctx.fillStyle = 'rgba(247,234,210,.75)';
  ctx.fillText(kindWord, w / 2 - 12 * u, h / 2 - 9 * u);
  ctx.textAlign = 'left';
  drawSuitGlyph(ctx, card.suit, -w / 2 + 20 * u, h / 2 - 19 * u, 22 * u, suit.color);

  if (opts.dim) {
    ctx.fillStyle = 'rgba(8,5,18,.58)';
    rr(ctx, -w / 2, -h / 2, w, h, 14);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h, angle = 0, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  const body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  body.addColorStop(0, '#33204f');
  body.addColorStop(1, '#170d2c');
  ctx.fillStyle = body;
  rr(ctx, -w / 2, -h / 2, w, h, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255,150,80,.75)';
  ctx.lineWidth = 2;
  rr(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 10);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,180,.25)';
  ctx.lineWidth = 1;
  rr(ctx, -w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 8);
  ctx.stroke();
  // Diamond lattice.
  ctx.save();
  rr(ctx, -w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 8);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,170,100,.14)';
  ctx.lineWidth = 1.2;
  const step = w / 5;
  for (let i = -8; i < 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * step, -h / 2); ctx.lineTo(i * step + h / 2, h / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * step, -h / 2); ctx.lineTo(i * step - h / 2, h / 2); ctx.stroke();
  }
  ctx.restore();
  const pulse = 0.85 + Math.sin(t * 2.4 + x * 0.01) * 0.15;
  drawSuitGlyph(ctx, 'ember', 0, 0, h * 0.42 * pulse, '#ff8a4a');
  ctx.restore();
}

// Ornate life bar with block/thorns badges. Returns nothing.
export function drawLifeBar(ctx, x, y, w, who, alignRight = false) {
  const frac = Math.max(0, who.hp / who.maxHp);
  ctx.save();
  ctx.translate(x, y);
  // Plate.
  ctx.fillStyle = 'rgba(14,8,28,.78)';
  rr(ctx, -8, -30, w + 16, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,110,.4)';
  ctx.lineWidth = 1.4;
  rr(ctx, -8, -30, w + 16, 58, 12);
  ctx.stroke();
  ctx.fillStyle = '#f7ead2';
  ctx.font = "bold 17px Georgia, serif";
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(who.title, alignRight ? w : 2, -16);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = alignRight ? 'left' : 'right';
  ctx.fillText(`${Math.max(0, who.hp)} / ${who.maxHp}`, alignRight ? 2 : w, -16);
  // Bar.
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  rr(ctx, 0, -2, w, 16, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  if (frac > 0.35) { grad.addColorStop(0, '#e8542e'); grad.addColorStop(1, '#ffb347'); }
  else { grad.addColorStop(0, '#a11616'); grad.addColorStop(1, '#e83a2e'); }
  ctx.fillStyle = grad;
  if (frac > 0) {
    ctx.save();
    rr(ctx, 0, -2, w, 16, 8);
    ctx.clip();
    ctx.fillRect(alignRight ? w * (1 - frac) : 0, -2, w * frac, 16);
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.fillRect(alignRight ? w * (1 - frac) : 0, -2, w * frac, 6);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,220,180,.45)';
  ctx.lineWidth = 1.2;
  rr(ctx, 0, -2, w, 16, 8);
  ctx.stroke();
  // Block / thorns badges.
  let bx = alignRight ? w - 4 : 4;
  const badge = (text, color) => {
    ctx.font = 'bold 13px Georgia, serif';
    const tw = ctx.measureText(text).width + 18;
    const rx = alignRight ? bx - tw : bx;
    ctx.fillStyle = 'rgba(10,6,22,.85)';
    rr(ctx, rx, 18, tw, 22, 11);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    rr(ctx, rx, 18, tw, 22, 11);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, rx + tw / 2, 30);
    bx += alignRight ? -(tw + 8) : tw + 8;
  };
  if (who.block > 0) badge(`🛡 ${who.block} block`, '#9fd8e8');
  if (who.thorns > 0) badge(`🌿 thorns ${who.thorns}`, '#a8e07a');
  ctx.restore();
}
