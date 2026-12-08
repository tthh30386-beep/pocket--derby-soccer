// render.js — all drawing for Pocket Derby Soccer (canvas 2D, no assets).
// Draws the stands and crowd, striped pitch, goals with nets, players,
// ball, scoreboard, clock, menus, goal banner and the full-time screen.

import { VIEW, PITCH, GOAL, TEAMS, MATCH_SECONDS } from './config.js';

// Deterministic crowd dots (seeded so screenshots are stable).
const crowd = [];
{
  let s = 1234567;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const palette = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#a8dadc', '#ff8fa3'];
  for (let i = 0; i < 420; i++) {
    crowd.push({
      x: rnd(),
      y: rnd(),
      top: rnd() > 0.5,
      c: palette[Math.floor(rnd() * palette.length)],
      ph: rnd() * Math.PI * 2,
    });
  }
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world) {
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(0, 0, VIEW.w, 78);
  ctx.fillRect(0, VIEW.h - 66, VIEW.w, 66);
  ctx.fillStyle = '#243b5e';
  ctx.fillRect(0, 78, VIEW.w, 6);
  ctx.fillRect(0, VIEW.h - 72, VIEW.w, 6);
  for (const c of crowd) {
    const bounce = Math.sin(world.time * 2.4 + c.ph) * 1.6;
    const y = c.top ? 14 + c.y * 52 + bounce : VIEW.h - 56 + c.y * 44 + bounce;
    ctx.fillStyle = c.c;
    ctx.beginPath();
    ctx.arc(c.x * VIEW.w, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow strips.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, VIEW.w, 10);
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359636';
    ctx.fillRect(x + (w / 10) * i, y, w / 10 + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(x, y + h / 2 - 130, 130, 260);
  ctx.strokeRect(x + w - 130, y + h / 2 - 130, 130, 260);
  ctx.strokeRect(x, y + h / 2 - 70, 52, 140);
  ctx.strokeRect(x + w - 52, y + h / 2 - 70, 52, 140);
  // Penalty spots.
  ctx.beginPath();
  ctx.arc(x + 96, y + h / 2, 4, 0, Math.PI * 2);
  ctx.arc(x + w - 96, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [x, y, 0],
    [x + w, y, Math.PI / 2],
    [x + w, y + h, Math.PI],
    [x, y + h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  const top = cy - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    const gw = GOAL.depth;
    // Net (checkered).
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(side === 0 ? gx : gx, top, gw, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const yy = top + (GOAL.mouth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, yy);
      ctx.lineTo(gx + gw, yy);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      const xx = gx + (gw / 3) * i;
      ctx.beginPath();
      ctx.moveTo(xx, top);
      ctx.lineTo(xx, top + GOAL.mouth);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(PITCH.x - 6, top - 5, 8, 10);
    ctx.fillRect(PITCH.x - 6, top + GOAL.mouth - 5, 8, 10);
    ctx.fillRect(PITCH.x + PITCH.w - 2, top - 5, 8, 10);
    ctx.fillRect(PITCH.x + PITCH.w - 2, top + GOAL.mouth - 5, 8, 10);
  }
}

function drawPlayer(ctx, p) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + p.r * 0.85, p.r * 0.95, p.r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 3, p.x, p.y, p.r + 2);
  grad.addColorStop(0, team.color);
  grad.addColorStop(1, team.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = team.trim;
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);
  // Goalkeeper gloves: white ring.
  if (p.role === 'gk') {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Controlled-player ring + arrow.
  if (p.controlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.r - 22);
    ctx.lineTo(p.x - 7, p.y - p.r - 10);
    ctx.lineTo(p.x + 7, p.y - p.r - 10);
    ctx.closePath();
    ctx.fill();
  }
  // Kick flash.
  if (p.kickFlash > 0) {
    ctx.strokeStyle = `rgba(255,209,102,${p.kickFlash * 4})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + ball.r * 0.9, ball.r, ball.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, ball.r + 1);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Spinning pentagon dots.
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5.5, ball.y + Math.sin(a) * 5.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  const w = 460;
  const h = 52;
  const x = VIEW.w / 2 - w / 2;
  const y = 14;
  ctx.save();
  ctx.fillStyle = 'rgba(10,20,35,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team chips.
  ctx.fillStyle = TEAMS[0].color;
  roundRect(ctx, x + 12, y + 12, 62, 28, 6);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].color;
  roundRect(ctx, x + w - 74, y + 12, 62, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('FOX', x + 43, y + 27);
  ctx.fillText('SHK', x + w - 43, y + 27);
  // Score.
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, VIEW.w / 2, y + 26);
  // Clock pill.
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, VIEW.w / 2 - 42, y + h - 4, 84, 22, 10);
  ctx.fill();
  ctx.fillStyle = '#1a202c';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(fmtClock(world.clock), VIEW.w / 2, y + h + 7);
  ctx.restore();
}

function drawTouchControls(ctx, input) {
  if (!('ontouchstart' in window) && !input.touch.active) return;
  // Virtual joystick base.
  const jx = 130;
  const jy = VIEW.h - 110;
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(jx, jy, 52, 0, Math.PI * 2);
  ctx.stroke();
  const dx = input.touch.active ? input.touch.x - input.touch.startX : 0;
  const dy = input.touch.active ? input.touch.y - input.touch.startY : 0;
  const len = Math.hypot(dx, dy);
  const cl = len > 34 ? 34 / len : 1;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(jx + dx * cl, jy + dy * cl, 22, 0, Math.PI * 2);
  ctx.fill();
  // SHOOT button.
  ctx.fillStyle = 'rgba(255,90,60,0.75)';
  ctx.beginPath();
  ctx.arc(1150, VIEW.h - 100, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOOT', 1150, VIEW.h - 100);
  ctx.restore();
}

function drawHelpStrip(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,20,35,0.72)';
  roundRect(ctx, 60, VIEW.h - 52, VIEW.w - 120, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mode = world.mode === '1p' ? 'P1  WASD move · SPACE shoot · SHIFT sprint' : 'P1  WASD + SPACE   ·   P2  Arrows + ENTER';
  ctx.fillText(`${mode}      P pause · R restart · M mute · Click the buttons with the mouse`, VIEW.w / 2, VIEW.h - 37);
  ctx.restore();
}

export function drawMenu(ctx, world, buttons) {
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  // Line the teams up for the title shot.
  for (const p of world.players) drawPlayer(ctx, p);
  drawBall(ctx, world.ball);
  // Title panel.
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,32,0.82)';
  roundRect(ctx, VIEW.w / 2 - 360, 150, 720, 300, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('★  POCKET DERBY  ★', VIEW.w / 2, 196);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SOCCER', VIEW.w / 2, 262);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Ember Foxes  vs  Azure Sharks  ·  3 v 3  ·  90-second matches', VIEW.w / 2, 302);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('First to the final whistle wins. Score more goals than the other side.', VIEW.w / 2, 330);
  // Buttons.
  for (const b of buttons) {
    const hover = b.hover;
    ctx.fillStyle = hover ? b.color : b.color + 'cc';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('P1: WASD + SPACE shoot · P2: Arrows + ENTER shoot · P pause · M mute', VIEW.w / 2, 428);
  ctx.restore();
}

export function drawGame(ctx, world, input) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of world.players) drawPlayer(ctx, p);
  drawBall(ctx, world.ball);
  drawParticles(ctx, world);
  ctx.restore();

  drawScoreboard(ctx, world);

  if (world.state === 'goal') {
    ctx.save();
    ctx.fillStyle = 'rgba(8,18,32,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('GOAL!', VIEW.w / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(world.goalMessage, VIEW.w / 2, 385);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${TEAMS[0].short} ${world.score[0]} – ${world.score[1]} ${TEAMS[1].short}`, VIEW.w / 2, 425);
    ctx.restore();
  }

  if (world.state === 'paused') {
    ctx.save();
    ctx.fillStyle = 'rgba(8,18,32,0.65)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.w / 2, 330);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('Press P to resume · R to restart · Esc for the menu', VIEW.w / 2, 380);
    ctx.restore();
  }

  if (world.state === 'ended') {
    const [a, b] = world.score;
    const winner = a === b ? null : a > b ? 0 : 1;
    ctx.save();
    ctx.fillStyle = 'rgba(8,18,32,0.78)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.w / 2, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].short} ${a} – ${b} ${TEAMS[1].short}`, VIEW.w / 2, 320);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = winner === null ? '#e2e8f0' : TEAMS[winner].color;
    ctx.fillText(
      winner === null ? "It's a draw!" : `${TEAMS[winner].name} win the derby!`,
      VIEW.w / 2,
      380,
    );
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Press R to play again · Esc for the menu', VIEW.w / 2, 430);
    ctx.restore();
  }

  if (world.state === 'playing') drawHelpStrip(ctx, world);
  drawTouchControls(ctx, input);
}

export { fmtClock };
