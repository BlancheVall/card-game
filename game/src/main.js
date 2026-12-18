// Emberfall — Duel of the Ash Warden.
// A complete card duel: you and the Warden each hold a hand from the same
// 24-card deck of Ember, Tide, Thorn and Stone. His intent is telegraphed,
// block absorbs damage, thorns bite back, and the second card of a suit
// in a turn resonates for +2. First to burn the other down wins.
//
// Controls: click a card (or press 1-7) to play it, E or the button ends
// your turn, H shows help, M mutes, R restarts after the duel.

import { buildDeck, cardById, SUITS, WARDEN_NAMES } from './cards.js';
import { W, H, rr, drawScene, drawWarden, drawCard, drawCardBack, drawLifeBar, drawSuitGlyph } from './art.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed')) || (Math.random() * 1e9) | 0;
function rng() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const MAX_HP = 40;
const HAND_SIZE = 5;
const HAND_MAX = 7;

function duelist(title) {
  return {
    title, hp: MAX_HP, maxHp: MAX_HP, block: 0, thorns: 0,
    energy: 3, maxEnergy: 3, hand: [], deck: [], discard: [],
    suitsPlayed: {}, hurtT: 0,
  };
}

const game = {
  screen: 'title', // title | battle | win | loss
  phase: 'player', // player | warden
  round: 1,
  player: duelist('You — the Ember Knight'),
  warden: duelist('The Ash Warden'),
  plan: [], intent: null,
  hover: -1, focus: 0,
  log: '', logT: 0,
  banner: null, ghost: null,
  floaters: [], particles: [],
  queue: [], queueT: 0,
  shake: 0, flashRed: 0, help: false,
  stats: { dealt: 0, taken: 0, played: 0, biggest: 0, resonances: 0 },
  time: 0,
};

function say(text) { statusEl.textContent = text; }
function setLog(text) { game.log = text; game.logT = 4; say(text); }

function drawCards(who, n) {
  for (let i = 0; i < n; i++) {
    if (who.hand.length >= HAND_MAX) return;
    if (who.deck.length === 0) {
      who.deck = who.discard.splice(0);
      for (let j = who.deck.length - 1; j > 0; j--) {
        const k = Math.floor(rng() * (j + 1));
        [who.deck[j], who.deck[k]] = [who.deck[k], who.deck[j]];
      }
      if (who.deck.length === 0) return;
    }
    who.hand.push(who.deck.pop());
  }
}

function maxEnergyFor(round) { return Math.min(5, 3 + Math.floor((round - 1) / 3)); }

function startBattle() {
  game.player = duelist('You — the Ember Knight');
  game.warden = duelist('The Ash Warden');
  game.player.deck = buildDeck(rng);
  game.warden.deck = buildDeck(rng);
  drawCards(game.player, HAND_SIZE);
  drawCards(game.warden, HAND_SIZE);
  game.round = 1;
  game.stats = { dealt: 0, taken: 0, played: 0, biggest: 0, resonances: 0 };
  game.floaters = []; game.particles = []; game.queue = [];
  game.ghost = null; game.banner = null;
  game.screen = 'battle';
  beginPlayerTurn(true);
  setLog('The Warden raises his cinder heart. Your move, knight.');
}

function beginPlayerTurn(first = false) {
  const p = game.player;
  p.block = 0; p.thorns = 0;
  p.maxEnergy = maxEnergyFor(game.round);
  p.energy = p.maxEnergy;
  p.suitsPlayed = {};
  if (!first) drawCards(p, Math.max(0, HAND_SIZE - p.hand.length));
  game.phase = 'player';
  game.focus = 0;
  planWarden();
}

function cardScore(card, who, foe) {
  let s = 0;
  if (card.atk) s += card.atk * 1.05 + (card.atk >= foe.hp + foe.block ? 40 : 0);
  if (card.blk) s += card.blk * (who.hp < 18 ? 0.85 : 0.55);
  if (card.thorns) s += card.thorns * 1.1;
  if (card.heal) s += card.heal * (who.hp <= who.maxHp - card.heal ? 0.95 : 0.15);
  if (card.draw) s += card.draw * 3.4;
  return s - card.cost * 0.4;
}

// The Warden commits to a plan at the start of your turn; the intent
// panel shows exactly what he will do, so every block is a real choice.
function planWarden() {
  const w = game.warden;
  const energy = maxEnergyFor(game.round);
  const suits = {};
  const pool = [...w.hand];
  const plan = [];
  let left = energy;
  // The Warden is mighty but deliberate: at most three cards a turn,
  // so his telegraphed intent stays answerable.
  while (plan.length < 3) {
    let best = null, bestScore = 1.2;
    for (const card of pool) {
      if (card.cost > left) continue;
      const bonus = suits[card.suit] ? 2.2 : 0;
      const s = cardScore(card, w, game.player) + bonus;
      if (s > bestScore) { bestScore = s; best = card; }
    }
    if (!best) break;
    plan.push(best);
    pool.splice(pool.indexOf(best), 1);
    left -= best.cost;
    suits[best.suit] = (suits[best.suit] || 0) + 1;
  }
  game.plan = plan;
  const intent = { atk: 0, blk: 0, heal: 0, draw: 0, cards: plan.length };
  const seen = {};
  for (const card of plan) {
    const bonus = seen[card.suit] ? 2 : 0;
    seen[card.suit] = (seen[card.suit] || 0) + 1;
    if (card.atk) intent.atk += card.atk + bonus;
    if (card.blk) intent.blk += card.blk + bonus;
    if (card.heal) intent.heal += card.heal + bonus;
    if (card.draw) intent.draw += card.draw;
  }
  game.intent = intent;
}

function burst(x, y, color, n = 22, speed = 190) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const v = speed * (0.3 + rng() * 0.9);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.55 + rng() * 0.6, t: 0, color, size: 2 + rng() * 3.4,
    });
  }
}

function floater(x, y, text, color, size = 30) {
  game.floaters.push({ x, y, text, color, size, t: 0, life: 1.25 });
}

function dealDamage(target, amount, source) {
  const blocked = Math.min(target.block, amount);
  target.block -= blocked;
  const through = amount - blocked;
  target.hp -= through;
  target.hurtT = 1;
  const isWarden = target === game.warden;
  const x = isWarden ? 640 : 300;
  const y = isWarden ? 215 : 545;
  if (through > 0) floater(x, y, `-${through}`, isWarden ? '#ffb347' : '#ff6b5e', through >= 10 ? 44 : 32);
  if (blocked > 0) floater(x, y - 38, `🛡 ${blocked} blocked`, '#9fd8e8', 21);
  burst(x, y + 20, isWarden ? '#ff8a4a' : '#ff5e4a', through >= 10 ? 36 : 20);
  game.shake = Math.max(game.shake, through >= 10 ? 9 : 5);
  if (!isWarden && through > 0) { game.flashRed = 0.55; sfx.hurt(); }
  if (isWarden) {
    game.stats.dealt += through;
    game.stats.biggest = Math.max(game.stats.biggest, through);
  } else game.stats.taken += through;
  if (target.thorns > 0 && source && source.hp > 0) {
    source.hp -= target.thorns;
    source.hurtT = 1;
    floater(isWarden ? 300 : 640, isWarden ? 545 : 215, `🌿 -${target.thorns}`, '#a8e07a', 24);
    if (source === game.warden) game.stats.dealt += target.thorns;
    else game.stats.taken += target.thorns;
  }
  checkEnd();
}

function checkEnd() {
  if (game.screen !== 'battle') return;
  if (game.warden.hp <= 0) {
    game.screen = 'win';
    game.queue = [];
    burst(640, 260, '#ffb347', 90, 320);
    burst(640, 260, '#ffe9b8', 50, 220);
    sfx.win();
    say('Victory. The ash lifts.');
  } else if (game.player.hp <= 0) {
    game.screen = 'loss';
    game.queue = [];
    sfx.loss();
    say('Defeat. The ember dies.');
  }
}

function playCard(card, actor) {
  const foe = actor === game.player ? game.warden : game.player;
  const idx = actor.hand.indexOf(card);
  if (idx === -1) return false;
  actor.hand.splice(idx, 1);
  actor.discard.push(card);
  actor.energy -= card.cost;
  const resonance = (actor.suitsPlayed[card.suit] || 0) >= 1;
  actor.suitsPlayed[card.suit] = (actor.suitsPlayed[card.suit] || 0) + 1;
  const bonus = resonance ? 2 : 0;
  const name = actor === game.warden ? (WARDEN_NAMES[card.id] || card.name) : card.name;

  game.ghost = { card, name, t: 0, who: actor === game.player ? 'player' : 'warden', resonance };
  sfx.play();
  if (resonance) {
    game.banner = { text: `✦ ${SUITS[card.suit].name.toUpperCase()} RESONANCE +2 ✦`, t: 0, color: SUITS[card.suit].color };
    sfx.resonance();
    if (actor === game.player) game.stats.resonances++;
  }
  const ax = actor === game.player ? 300 : 640;
  const ay = actor === game.player ? 545 : 235;
  if (card.blk) {
    actor.block += card.blk + bonus;
    floater(ax, ay - 30, `🛡 +${card.blk + bonus}`, '#9fd8e8', 26);
    sfx.block();
  }
  if (card.thorns) actor.thorns += card.thorns;
  if (card.heal) {
    const healed = Math.min(actor.maxHp - actor.hp, card.heal + bonus);
    actor.hp += healed;
    floater(ax, ay - 62, `+${healed} life`, '#7fe0a8', 26);
    burst(ax, ay, '#4fc3d9', 18, 130);
    sfx.heal();
  }
  if (card.draw) { drawCards(actor, card.draw); sfx.draw(); }
  if (card.atk) {
    sfx.hit(card.atk + bonus >= 10);
    dealDamage(foe, card.atk + bonus, actor);
  }
  if (actor === game.player) game.stats.played++;
  setLog(actor === game.player
    ? `You play ${name}${resonance ? ' — resonance!' : ''}.`
    : `The Warden plays ${name}${resonance ? ' — resonance!' : ''}.`);
  return true;
}

function tryPlayPlayer(index) {
  if (game.screen !== 'battle' || game.phase !== 'player' || game.help) return;
  const card = game.player.hand[index];
  if (!card) return;
  if (card.cost > game.player.energy) {
    sfx.denied();
    setLog(`Not enough energy for ${card.name} (costs ${card.cost}).`);
    game.shake = Math.max(game.shake, 3);
    return;
  }
  playCard(card, game.player);
  game.hover = -1;
}

function endTurn() {
  if (game.screen !== 'battle' || game.phase !== 'player') return;
  game.phase = 'warden';
  game.hover = -1;
  const w = game.warden;
  w.block = 0; w.thorns = 0;
  w.maxEnergy = maxEnergyFor(game.round);
  w.energy = w.maxEnergy;
  w.suitsPlayed = {};
  sfx.turn();
  setLog('The Warden stirs…');
  game.queueT = 0.85;
  game.queue = game.plan.filter((c) => w.hand.includes(c)).map((card) => () => {
    if (game.screen === 'battle') playCard(card, w);
  });
  game.queue.push(() => {
    if (game.screen !== 'battle') return;
    drawCards(w, Math.max(0, HAND_SIZE - w.hand.length));
    game.round++;
    beginPlayerTurn();
    setLog(`Round ${game.round}. The Warden intends ${intentText()}.`);
    sfx.turn();
  });
}

function intentText() {
  const i = game.intent;
  if (!i || i.cards === 0) return 'to brood';
  const parts = [];
  if (i.atk) parts.push(`${i.atk} damage`);
  if (i.blk) parts.push(`${i.blk} block`);
  if (i.heal) parts.push(`${i.heal} healing`);
  if (i.draw) parts.push('to draw');
  return parts.join(', ') || 'something';
}

// ---------- layout ----------
const CARD_W = 144, CARD_H = 204;
function handLayout() {
  const n = game.player.hand.length;
  const spacing = n <= 1 ? 0 : Math.min(118, 720 / (n - 1));
  const cx = W / 2 + 16;
  return game.player.hand.map((card, i) => {
    const off = i - (n - 1) / 2;
    const lifted = (game.hover === i || (game.focus === i && game.phase === 'player')) && game.screen === 'battle';
    return {
      card, i,
      x: cx + off * spacing,
      y: 666 + Math.abs(off) * 8 - (lifted ? 50 : 0),
      angle: off * 0.045,
      scale: lifted ? 1.14 : 1,
      lifted,
    };
  });
}
const END_BTN = { x: 1072, y: 548, w: 168, h: 62 };
const AGAIN_BTN = { x: W / 2 - 130, y: 612, w: 260, h: 60 };

// ---------- update ----------
function update(dt) {
  game.time += dt;
  if (game.logT > 0) game.logT -= dt;
  if (game.banner) { game.banner.t += dt; if (game.banner.t > 1.5) game.banner = null; }
  if (game.ghost) { game.ghost.t += dt; if (game.ghost.t > 1.15) game.ghost = null; }
  game.shake = Math.max(0, game.shake - dt * 26);
  game.flashRed = Math.max(0, game.flashRed - dt * 1.4);
  game.player.hurtT = Math.max(0, game.player.hurtT - dt * 2.4);
  game.warden.hurtT = Math.max(0, game.warden.hurtT - dt * 2.4);
  for (const f of game.floaters) { f.t += dt; f.y -= dt * 46; }
  game.floaters = game.floaters.filter((f) => f.t < f.life);
  for (const p of game.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 260 * dt; p.vx *= (1 - dt * 1.6);
  }
  game.particles = game.particles.filter((p) => p.t < p.life);
  if (game.queue.length && game.screen === 'battle') {
    game.queueT -= dt;
    if (game.queueT <= 0) {
      const fn = game.queue.shift();
      fn();
      game.queueT = 0.95;
    }
  }
}

// ---------- drawing ----------
function panel(x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(14,8,28,${alpha})`;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,110,.42)';
  ctx.lineWidth = 1.4;
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawIntent() {
  const i = game.intent;
  const lineCount = !i || i.cards === 0 ? 2
    : Math.min(3, [i.atk, i.blk, i.heal, i.draw].filter(Boolean).length);
  panel(34, 96, 252, 62 + lineCount * 26);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText("⚠ WARDEN'S INTENT", 54, 120);
  ctx.fillStyle = '#f7ead2';
  ctx.font = '17px Georgia, serif';
  if (!i || i.cards === 0) {
    ctx.fillText('He broods, and', 54, 152);
    ctx.fillText('plays nothing.', 54, 176);
    return;
  }
  const lines = [];
  if (i.atk) lines.push([`⚔  ${i.atk} damage to you`, '#ff9a7a']);
  if (i.blk) lines.push([`🛡  ${i.blk} block for him`, '#9fd8e8']);
  if (i.heal) lines.push([`✚  ${i.heal} life restored`, '#7fe0a8']);
  if (i.draw) lines.push([`🂠  draws ${i.draw} card${i.draw > 1 ? 's' : ''}`, '#e8c476']);
  lines.slice(0, 3).forEach(([text, color], k) => {
    ctx.fillStyle = color;
    ctx.fillText(text, 54, 150 + k * 26);
  });
}

function drawEnergy() {
  const p = game.player;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f7ead2';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('ENERGY', 44, 642);
  for (let i = 0; i < p.maxEnergy; i++) {
    const x = 128 + i * 34, y = 642;
    const on = i < p.energy;
    const g = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, 15);
    if (on) { g.addColorStop(0, '#ffe9b8'); g.addColorStop(0.6, '#f2a541'); g.addColorStop(1, '#b35c14'); }
    else { g.addColorStop(0, '#4a3a5e'); g.addColorStop(1, '#241838'); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(255,220,170,.8)' : 'rgba(255,220,170,.25)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (on) drawSuitGlyph(ctx, 'ember', x, y + 1, 17, '#5e2c06');
  }
  // Suits already played this turn (resonance tracker).
  const played = Object.keys(p.suitsPlayed);
  if (played.length && game.phase === 'player') {
    ctx.fillStyle = 'rgba(247,234,210,.85)';
    ctx.font = '14px Georgia, serif';
    ctx.fillText('resonance ready:', 44, 678);
    played.forEach((suit, i) => {
      drawSuitGlyph(ctx, suit, 172 + i * 30, 678, 24, SUITS[suit].color);
    });
  }
}

function drawPile(x, y, count, label) {
  drawCardBack(ctx, x, y, 74, 104, 0, game.time);
  ctx.fillStyle = 'rgba(10,6,22,.85)';
  ctx.beginPath(); ctx.arc(x + 30, y + 42, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,150,.7)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#f7ead2';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(count), x + 30, y + 43);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(247,234,210,.85)';
  ctx.fillText(label, x, y + 68);
}

function drawBattle() {
  const t = game.time;
  drawScene(ctx, t, 'dusk');

  drawWarden(ctx, W / 2, 300, 0.66, t, game.warden.hurtT);

  // Warden's hand, face down across the top.
  const wh = game.warden.hand;
  wh.forEach((card, i) => {
    const off = i - (wh.length - 1) / 2;
    drawCardBack(ctx, W / 2 + off * 82, 72 + Math.abs(off) * 7, 76, 106, off * 0.07, t);
  });
  if (wh.length) {
    ctx.font = 'italic 14px Georgia, serif';
    const label = `the Warden's hand · ${wh.length}`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(10,6,22,.72)';
    rr(ctx, W / 2 - tw / 2 - 14, 128, tw + 28, 26, 13);
    ctx.fill();
    ctx.fillStyle = 'rgba(247,234,210,.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, W / 2, 142);
  }

  drawIntent();
  drawLifeBar(ctx, 916, 128, 320, game.warden, true);
  drawLifeBar(ctx, 44, 558, 292, game.player, false);
  drawEnergy();
  drawPile(70, 430, game.player.deck.length, 'your deck');
  drawPile(1210, 430, game.player.discard.length, 'discard');

  // Round + controls hint.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7ead2';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(`Round ${game.round}`, 40, 44);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(247,234,210,.75)';
  ctx.fillText(game.phase === 'player' ? 'your turn' : "the Warden's turn", 40, 68);
  ctx.textAlign = 'right';
  ctx.fillText(`H help · M ${isMuted() ? 'unmute' : 'mute'}`, W - 40, 44);

  // Played-card ghost in the middle of the table.
  if (game.ghost) {
    const g = game.ghost;
    const a = g.t < 0.12 ? g.t / 0.12 : g.t > 0.85 ? Math.max(0, 1 - (g.t - 0.85) / 0.3) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    const rise = Math.sin(Math.min(1, g.t / 0.3) * Math.PI * 0.5) * 14;
    drawCard(ctx, g.card, W / 2, 464 - rise, 138, 195, {
      glow: true, displayName: g.name, resonance: g.resonance,
      angle: g.who === 'warden' ? 0.05 : -0.05,
    });
    ctx.restore();
  }

  // Log line.
  if (game.log && game.logT > 0) {
    ctx.font = 'italic 19px Georgia, serif';
    const tw = ctx.measureText(game.log).width;
    panel(W / 2 - tw / 2 - 22, 544, tw + 44, 38, 0.66);
    ctx.fillStyle = '#f7ead2';
    ctx.textAlign = 'center';
    ctx.fillText(game.log, W / 2, 564);
  }

  // Resonance banner.
  if (game.banner) {
    const b = game.banner;
    const a = b.t < 0.15 ? b.t / 0.15 : b.t > 1.1 ? Math.max(0, 1 - (b.t - 1.1) / 0.4) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(b.text, W / 2, 348);
    ctx.restore();
  }

  // End-turn button.
  const active = game.phase === 'player';
  const bg = ctx.createLinearGradient(0, END_BTN.y, 0, END_BTN.y + END_BTN.h);
  if (active) { bg.addColorStop(0, '#c75a24'); bg.addColorStop(1, '#8a3410'); }
  else { bg.addColorStop(0, '#3a2c50'); bg.addColorStop(1, '#241838'); }
  ctx.fillStyle = bg;
  rr(ctx, END_BTN.x, END_BTN.y, END_BTN.w, END_BTN.h, 14);
  ctx.fill();
  ctx.strokeStyle = active ? 'rgba(255,220,170,.85)' : 'rgba(255,220,170,.3)';
  ctx.lineWidth = 2;
  rr(ctx, END_BTN.x, END_BTN.y, END_BTN.w, END_BTN.h, 14);
  ctx.stroke();
  ctx.fillStyle = active ? '#fff3d6' : 'rgba(247,234,210,.55)';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(active ? 'End Turn  ⏎' : 'Warden…', END_BTN.x + END_BTN.w / 2, END_BTN.y + END_BTN.h / 2 + 1);
  if (active && game.player.energy > 0) {
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = 'rgba(247,234,210,.8)';
    ctx.fillText(`${game.player.energy} energy unspent`, END_BTN.x + END_BTN.w / 2, END_BTN.y + END_BTN.h + 18);
  }

  // Player hand (lifted card last, on top).
  const layout = handLayout();
  const ordered = [...layout].sort((a, b) => (a.lifted ? 1 : 0) - (b.lifted ? 1 : 0));
  for (const item of ordered) {
    const affordable = item.card.cost <= game.player.energy && game.phase === 'player';
    const resonanceReady = (game.player.suitsPlayed[item.card.suit] || 0) >= 1;
    drawCard(ctx, item.card, item.x, item.y, CARD_W * item.scale, CARD_H * item.scale, {
      angle: item.lifted ? 0 : item.angle,
      dim: !affordable,
      glow: item.lifted || (resonanceReady && affordable),
      resonance: resonanceReady && affordable,
    });
    // Number-key hint.
    ctx.fillStyle = 'rgba(10,6,22,.8)';
    ctx.beginPath();
    ctx.arc(item.x - CARD_W * item.scale / 2 + 4, item.y + CARD_H * item.scale / 2 - 4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,180,.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#f7ead2';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(item.i + 1), item.x - CARD_W * item.scale / 2 + 4, item.y + CARD_H * item.scale / 2 - 3);
  }
  if (game.player.hand.length === 0 && game.phase === 'player') {
    ctx.fillStyle = 'rgba(247,234,210,.85)';
    ctx.font = 'italic 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Your hand is empty — end the turn to draw.', W / 2, 700);
  }
}

function drawTitle() {
  const t = game.time;
  drawScene(ctx, t, 'dark');
  drawWarden(ctx, 905, 420, 1.02, t, 0);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = 'rgba(255,122,60,.65)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 104px Georgia, serif';
  ctx.fillText('EMBERFALL', 74, 168);
  ctx.restore();
  ctx.fillStyle = '#ffb347';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('Duel of the Ash Warden', 80, 232);
  ctx.strokeStyle = 'rgba(255,170,100,.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(80, 268); ctx.lineTo(560, 268); ctx.stroke();
  drawSuitGlyph(ctx, 'ember', 590, 268, 30, '#ff8a4a');

  panel(74, 300, 540, 252, 0.72);
  ctx.fillStyle = '#f7ead2';
  ctx.font = '19px Georgia, serif';
  const lines = [
    'One deck. Four suits. Forty life each.',
    '',
    '⚔  Ember burns · 🛡 Stone endures',
    '✚  Tide mends and draws · 🌿 Thorn bites back',
    '',
    "His intent is written plain — block what you",
    'must, strike when you can. Play a second card',
    'of a suit in one turn and it resonates: +2.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 102, 336 + i * 27));

  // A fan of the four suits.
  const fan = ['pyre', 'moonwell', 'thornwall', 'aegis'];
  fan.forEach((id, i) => {
    const off = i - 1.5;
    drawCard(ctx, cardById(id), 306 + off * 124, 676 + Math.abs(off) * 9, 124, 176, {
      angle: off * 0.06, glow: i === 1,
    });
  });

  const pulse = 0.72 + Math.sin(t * 3) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255,150,70,.8)';
  ctx.shadowBlur = 18;
  ctx.fillText('Click or press Enter to begin the duel', 905, 712);
  ctx.restore();
  ctx.fillStyle = 'rgba(247,234,210,.7)';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('mouse or keys 1-7 play a card · E ends turn · H help · M mute', 905, 748);
}

function drawEnd(win) {
  const t = game.time;
  drawScene(ctx, t, win ? 'dawn' : 'dark');
  if (win) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    drawWarden(ctx, 640, 430, 0.8, t, 0);
    ctx.restore();
  } else {
    drawWarden(ctx, 640, 360, 0.92, t, 0);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = win ? 'rgba(255,190,100,.8)' : 'rgba(255,80,40,.6)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = win ? '#fff3d6' : '#ffd9c4';
  ctx.font = 'bold 88px Georgia, serif';
  ctx.fillText(win ? 'THE ASH LIFTS' : 'THE EMBER DIES', W / 2, 150);
  ctx.restore();
  ctx.fillStyle = win ? '#ffe9c4' : '#ffb59a';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText(
    win ? 'The Warden bows, and dawn comes back to the valley.' : 'The Warden gathers your ash into his cloak.',
    W / 2, 212,
  );

  panel(W / 2 - 280, 268, 560, 300, 0.8);
  const s = game.stats;
  const rows = [
    ['Rounds fought', String(game.round)],
    ['Life remaining', win ? `${Math.max(0, game.player.hp)} / ${MAX_HP}` : '0'],
    ['Damage dealt', String(s.dealt)],
    ['Biggest single hit', String(s.biggest)],
    ['Cards played', String(s.played)],
    ['Resonances struck', String(s.resonances)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 312 + i * 42;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(247,234,210,.85)';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(label, W / 2 - 230, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(value, W / 2 + 230, y);
    if (i < rows.length - 1) {
      ctx.strokeStyle = 'rgba(255,200,150,.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 230, y + 21);
      ctx.lineTo(W / 2 + 230, y + 21);
      ctx.stroke();
    }
  });

  const bg = ctx.createLinearGradient(0, AGAIN_BTN.y, 0, AGAIN_BTN.y + AGAIN_BTN.h);
  bg.addColorStop(0, '#c75a24'); bg.addColorStop(1, '#8a3410');
  ctx.fillStyle = bg;
  rr(ctx, AGAIN_BTN.x, AGAIN_BTN.y, AGAIN_BTN.w, AGAIN_BTN.h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,.85)';
  ctx.lineWidth = 2;
  rr(ctx, AGAIN_BTN.x, AGAIN_BTN.y, AGAIN_BTN.w, AGAIN_BTN.h, 14);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 23px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(win ? 'Duel again  (R)' : 'Rise and retry  (R)', W / 2, AGAIN_BTN.y + AGAIN_BTN.h / 2 + 1);
}

function drawHelp() {
  ctx.fillStyle = 'rgba(5,3,12,.72)';
  ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 360, 130, 720, 540, 0.94);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText('How the duel works', W / 2, 182);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7ead2';
  ctx.font = '19px Georgia, serif';
  const lines = [
    '•  You and the Ash Warden start at 40 life, five cards in hand.',
    '•  Energy refills each turn (3, growing to 5). A card costs the',
    '    number in its amber orb. Click it, or press its number key.',
    "•  The Warden's intent panel shows exactly what he will play",
    '    after your turn — spend block before the blow lands.',
    '•  Block absorbs damage, then fades at the start of your turn.',
    '•  Thorns wound anyone who strikes you while they last.',
    '•  Resonance: the second card of a suit in one turn gains +2',
    '    to its damage, block and healing. Chain suits on purpose.',
    '•  You draw back up to five cards each round; when the deck',
    '    runs out, the discard is shuffled back in.',
    '•  E or the button ends your turn. H closes this. M mutes.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2 - 310, 238 + i * 31));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('click anywhere to return to the duel', W / 2, 632);
}

function draw() {
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  if (game.shake > 0) {
    ctx.translate((rng() - 0.5) * game.shake, (rng() - 0.5) * game.shake);
  }
  if (game.screen === 'title') drawTitle();
  else if (game.screen === 'battle') drawBattle();
  else drawEnd(game.screen === 'win');

  // Particles and floaters ride above every screen.
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.font = `bold ${f.size}px Georgia, serif`;
    ctx.shadowColor = 'rgba(0,0,0,.7)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;

  if (game.flashRed > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 820);
    g.addColorStop(0, 'rgba(200,30,20,0)');
    g.addColorStop(1, `rgba(200,30,20,${game.flashRed * 0.5})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (game.help) drawHelp();
}

// ---------- input ----------
function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * W,
    y: ((ev.clientY - rect.top) / rect.height) * H,
  };
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

canvas.addEventListener('pointermove', (ev) => {
  const p = toGame(ev);
  game.hover = -1;
  if (game.screen !== 'battle' || game.phase !== 'player') return;
  const layout = handLayout();
  for (let i = layout.length - 1; i >= 0; i--) {
    const item = layout[i];
    const w = CARD_W * item.scale, h = CARD_H * item.scale;
    if (Math.abs(p.x - item.x) <= w / 2 && Math.abs(p.y - item.y) <= h / 2) {
      game.hover = i;
      game.focus = i;
      break;
    }
  }
  canvas.style.cursor = game.hover >= 0 || inRect(p, END_BTN) ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  const p = toGame(ev);
  if (game.help) { game.help = false; return; }
  if (game.screen === 'title') { startBattle(); return; }
  if (game.screen === 'win' || game.screen === 'loss') {
    if (inRect(p, AGAIN_BTN)) startBattle();
    return;
  }
  if (game.phase !== 'player') return;
  if (inRect(p, END_BTN)) { endTurn(); return; }
  const layout = handLayout();
  for (let i = layout.length - 1; i >= 0; i--) {
    const item = layout[i];
    const w = CARD_W * item.scale, h = CARD_H * item.scale;
    if (Math.abs(p.x - item.x) <= w / 2 && Math.abs(p.y - item.y) <= h / 2) {
      tryPlayPlayer(i);
      return;
    }
  }
});

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { ensureAudio(); toggleMute(); return; }
  if (key === 'h') { game.help = !game.help; return; }
  if (game.help) { if (key === 'escape' || key === 'enter') game.help = false; return; }
  ensureAudio();
  if (game.screen === 'title') {
    if (key === 'enter' || key === ' ') startBattle();
    return;
  }
  if (game.screen === 'win' || game.screen === 'loss') {
    if (key === 'r' || key === 'enter') startBattle();
    return;
  }
  if (game.phase !== 'player') return;
  if (key >= '1' && key <= '7') tryPlayPlayer(Number(key) - 1);
  else if (key === 'e' || key === 'enter') {
    if (key === 'enter' && game.focus < game.player.hand.length && ev.shiftKey === false && game.hover >= 0) {
      tryPlayPlayer(game.focus);
    } else endTurn();
  } else if (key === 'arrowleft') game.focus = Math.max(0, game.focus - 1);
  else if (key === 'arrowright') game.focus = Math.min(game.player.hand.length - 1, game.focus + 1);
  else if (key === ' ') { ev.preventDefault(); tryPlayPlayer(game.focus); }
});

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = Math.round(W * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(H * scale * (window.devicePixelRatio || 1));
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
  canvas.style.left = `${Math.round((window.innerWidth - W * scale) / 2)}px`;
  canvas.style.top = `${Math.round((window.innerHeight - H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', resize);
resize();

// ---------- screenshot staging (real renders, arranged states) ----------
function stageShot(name) {
  if (name === 'title') { game.screen = 'title'; return; }
  startBattle();
  const p = game.player, w = game.warden;
  if (name === 'battle') {
    game.round = 4;
    p.hp = 26; p.block = 7; p.energy = 2; p.maxEnergy = 4;
    p.suitsPlayed = { ember: 1 };
    p.hand = ['pyre', 'thornwall', 'riptide', 'cinder', 'moonwell'].map((id) => ({ ...cardById(id), uid: 900 + id.length }));
    p.deck = p.deck.slice(0, 11);
    p.discard = p.discard.concat(p.deck.splice(0, 6));
    w.hp = 21; w.block = 5;
    w.hand = w.hand.slice(0, 5);
    game.intent = { atk: 11, blk: 7, heal: 0, draw: 0, cards: 3 };
    game.ghost = { card: cardById('cinder'), name: 'Cinder Slash', t: 0.05, who: 'player', resonance: true };
    game.banner = { text: '✦ EMBER RESONANCE +2 ✦', t: 0.05, color: '#ff7a3c' };
    game.floaters = [
      { x: 640, y: 196, text: '-8', color: '#ffb347', size: 42, t: 0.05, life: 2.6 },
      { x: 806, y: 232, text: '🛡 3 blocked', color: '#9fd8e8', size: 21, t: 0.05, life: 2.6 },
    ];
    game.hover = -1; game.focus = -1;
    setLog('You play Cinder Slash — resonance!');
    game.logT = 99;
  } else if (name === 'win' || name === 'loss') {
    game.round = 9;
    p.hp = name === 'win' ? 13 : 0;
    w.hp = name === 'win' ? 0 : 9;
    game.stats = { dealt: 41, taken: 21, played: 17, biggest: 15, resonances: 5 };
    game.screen = name;
  }
}
if (SHOT) stageShot(SHOT);

// Test hooks for the playtest script (harmless in production).
window.__emberfall = { game, startBattle, tryPlayPlayer, endTurn };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
