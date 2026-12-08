// render.js — all drawing for Pocket Derby Soccer (canvas 2D, no assets).
// Draws the stands and crowd, striped pitch, goals with nets, players,
// ball, scoreboard, clock, menus, goal banner and the full-time screen.

import { VIEW, PITCH, GOAL, TEAMS, MATCH_SECONDS, TUNE } from './config.js';

// Deterministic crowd dots (seeded so screenshots are stable).
const crowd = [];
const flags = [];
const speckles = [];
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
      big: rnd() > 0.82,
    });
  }
  // Flags dotted through the stands (team colours, waving).
  const flagCols = ['#ff5a3c', '#2f7bff', '#ffd166', '#ffffff'];
  for (let i = 0; i < 10; i++) {
    flags.push({
      x: 60 + rnd() * (VIEW.w - 120),
      top: rnd() > 0.5,
      c: flagCols[i % flagCols.length],
      ph: rnd() * Math.PI * 2,
    });
  }
  // Grass speckles for a subtle pitch texture (kept sparse: dense
  // speckle noise bloats the PNG screenshots past the 256 KiB limit).
  for (let i = 0; i < 200; i++) {
    speckles.push({
      x: PITCH.x + rnd() * PITCH.w,
      y: PITCH.y + rnd() * PITCH.h,
      a: 0.03 + rnd() * 0.06,
      light: rnd() > 0.5,
    });
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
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

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, 320, VIEW.w / 2, VIEW.h / 2, 820);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

// Falling confetti rectangles, deterministic from index + time (used by the
// goal banner and the full-time screen so they animate without mutating state).
function drawConfettiRain(ctx, world, colors, n, fallSpeed) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sx = ((i * 137.5 + 61) % VIEW.w);
    const sy = (((i * 89.3) % VIEW.h) + world.time * fallSpeed * (0.7 + (i % 5) * 0.12)) % VIEW.h;
    const rot = world.time * (1 + (i % 3)) + i;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
  ctx.restore();
}

function drawCrowd(ctx, world) {
  // Stands.
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(0, 0, VIEW.w, 78);
  ctx.fillRect(0, VIEW.h - 66, VIEW.w, 66);
  ctx.fillStyle = '#243b5e';
  ctx.fillRect(0, 78, VIEW.w, 6);
  ctx.fillRect(0, VIEW.h - 72, VIEW.w, 6);
  // Stand tier shading: a darker back row band.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 0, VIEW.w, 16);
  ctx.fillRect(0, VIEW.h - 66, VIEW.w, 12);
  // Crowd dots, with a travelling "Mexican wave" and excited jumping.
  const excited = world.state === 'goal' || world.state === 'ended';
  for (const c of crowd) {
    const wave = Math.max(0, Math.sin(world.time * 2.0 - c.x * 6.5)) * (excited ? 9 : 5);
    const bounce = Math.sin(world.time * 2.4 + c.ph) * 1.6 - wave;
    const y = c.top ? 14 + c.y * 52 + bounce : VIEW.h - 56 + c.y * 44 + bounce;
    ctx.fillStyle = c.c;
    ctx.beginPath();
    ctx.arc(c.x * VIEW.w, y, c.big ? 4.4 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Raised arms on the biggest fans when the crowd is excited.
    if (c.big && wave < -4) {
      ctx.strokeStyle = c.c;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(c.x * VIEW.w - 3, y - 2);
      ctx.lineTo(c.x * VIEW.w - 6, y - 9);
      ctx.moveTo(c.x * VIEW.w + 3, y - 2);
      ctx.lineTo(c.x * VIEW.w + 6, y - 9);
      ctx.stroke();
    }
  }
  // Waving flags.
  for (const f of flags) {
    const y = f.top ? 20 : VIEW.h - 58;
    const sway = Math.sin(world.time * 4 + f.ph) * 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(f.x, y);
    ctx.lineTo(f.x, y - 16);
    ctx.stroke();
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.moveTo(f.x, y - 16);
    ctx.lineTo(f.x + 15 + sway, y - 12);
    ctx.lineTo(f.x, y - 8);
    ctx.closePath();
    ctx.fill();
  }
  // Floodlight glow strips.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, VIEW.w, 10);
  // Ad boards: bottom strip + vertical side boards.
  const ads = ['POCKET DERBY', 'EMBER FOXES', 'AZURE SHARKS', 'MAKE.FUN', '★ 3 v 3 ★'];
  const adCols = ['#12263f', '#7a1f0e', '#12263f', '#123a2a', '#12263f'];
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ay = PITCH.y + PITCH.h + 5;
  const ah = 20;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = adCols[i];
    ctx.fillRect(PITCH.x + (PITCH.w / 5) * i, ay, PITCH.w / 5, ah);
    ctx.fillStyle = i === 1 ? '#ffb199' : i === 2 ? '#9dc2ff' : '#e2e8f0';
    ctx.fillText(ads[i], PITCH.x + (PITCH.w / 5) * (i + 0.5), ay + ah / 2 + 0.5);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.save();
  ctx.translate(30, PITCH.y + PITCH.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('POCKET DERBY', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(VIEW.w - 30, PITCH.y + PITCH.h / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('DERBY ★ SOCCER', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes (12, alternating greens).
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#349636';
    ctx.fillRect(x + (w / 12) * i, y, w / 12 + 1, h);
  }
  // Subtle grass texture.
  for (const s of speckles) {
    ctx.fillStyle = s.light ? `rgba(255,255,255,${s.a})` : `rgba(0,0,0,${s.a})`;
    ctx.fillRect(s.x, s.y, 2, 2);
  }
  // Soft light pooling on the centre of the pitch.
  const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 60, x + w / 2, y + h / 2, 560);
  glow.addColorStop(0, 'rgba(255,255,255,0.07)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);
  // Line work: soft dark underlay, then crisp white lines.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 7;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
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
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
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
    const frontX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const backX = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w + GOAL.depth;
    const x0 = Math.min(frontX, backX);
    // Soft shadow under the goal frame.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x0 - 2, top + 4, GOAL.depth + 4, GOAL.mouth);
    // Net body: darker toward the back so it reads as a box.
    const grad = ctx.createLinearGradient(frontX, 0, backX, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.20)');
    grad.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, top, GOAL.depth, GOAL.mouth);
    // Net mesh: fine grid + faint diagonals for a woven look.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const yy = top + (GOAL.mouth / 8) * i;
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      ctx.lineTo(x0 + GOAL.depth, yy);
      ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const xx = x0 + (GOAL.depth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(xx, top);
      ctx.lineTo(xx, top + GOAL.mouth);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(x0, top);
    ctx.lineTo(x0 + GOAL.depth, top + GOAL.mouth);
    ctx.moveTo(x0 + GOAL.depth, top);
    ctx.lineTo(x0, top + GOAL.mouth);
    ctx.stroke();
    // Back bar of the net.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(backX - 2, top, 4, GOAL.mouth);
    // Crossbar: white bar across the mouth on the goal line.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(frontX - 3, top - 2, 6, GOAL.mouth + 4);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(frontX - 3, top - 2, 6, 4);
    // Posts: round, with a highlight so they read as tubes.
    for (const py of [top, top + GOAL.mouth]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(frontX, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(frontX - 2, py - 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, p, ball, world) {
  const team = TEAMS[p.team];
  const speed = Math.hypot(p.vx, p.vy);
  const moving = speed > 30;
  // Run cycle: faster when sprinting. Bob + swinging feet while moving,
  // gentle idle sway while standing.
  const phase = world.time * (7 + speed * 0.045) + p.number * 1.7;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3.4 : Math.sin(world.time * 2 + p.number) * 0.9;
  const dirX = speed > 1 ? p.vx / speed : p.team === 0 ? 1 : -1;
  const dirY = speed > 1 ? p.vy / speed : 0;
  const lean = clamp(p.vx * 0.00045, -0.22, 0.22);
  const diving = p.dive > 0;
  const diveTilt = diving ? clamp(p.vy * 0.004, -0.55, 0.55) + (p.team === 0 ? 0.25 : -0.25) : 0;

  // Shadow: shrinks and fades slightly as the player bobs up.
  ctx.fillStyle = `rgba(0,0,0,${0.28 - bob * 0.012})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + p.r * 0.9, p.r * (0.98 - bob * 0.02), p.r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Feet: two shoes swinging fore/aft along the run direction.
  if (moving || p.kickFlash > 0) {
    for (let f = 0; f < 2; f++) {
      const s = Math.sin(phase + f * Math.PI);
      const fx = p.x + dirX * s * 8 - dirY * (f === 0 ? 5 : -5);
      const fy = p.y + p.r * 0.74 + dirY * s * 8;
      ctx.fillStyle = team.dark;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 6, 3.6, Math.atan2(dirY, dirX), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Kicking leg: reaches toward the ball on a kick flash.
  if (p.kickFlash > 0 && ball) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x + (dx / len) * p.r * 0.4, p.y + (dy / len) * p.r * 0.4);
    ctx.lineTo(p.x + (dx / len) * (p.r + 12), p.y + (dy / len) * (p.r + 12));
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Body: leans into the run, tilts hard on a goalkeeper dive.
  ctx.save();
  ctx.translate(p.x, p.y - bob);
  ctx.rotate(lean + diveTilt);
  if (diving) ctx.scale(1.18, 0.86);
  const grad = ctx.createRadialGradient(-5, -6, 3, 0, 0, p.r + 2);
  grad.addColorStop(0, team.color);
  grad.addColorStop(1, team.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = team.trim;
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, 1);
  // Goalkeeper gloves: white ring.
  if (p.role === 'gk') {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Controlled-player ring + arrow.
  if (p.controlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y - bob, p.r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    const arrowBob = Math.sin(world.time * 5) * 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - bob - p.r - 22 + arrowBob);
    ctx.lineTo(p.x - 7, p.y - bob - p.r - 10 + arrowBob);
    ctx.lineTo(p.x + 7, p.y - bob - p.r - 10 + arrowBob);
    ctx.closePath();
    ctx.fill();
  }
  // Kick flash.
  if (p.kickFlash > 0) {
    ctx.strokeStyle = `rgba(255,209,102,${Math.min(1, p.kickFlash * 4)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - bob, p.r + 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion trail: fading ghosts behind a fast ball.
  if (speed > 80) {
    const ux = ball.vx / speed;
    const uy = ball.vy / speed;
    for (let i = 4; i >= 1; i--) {
      const tx = ball.x - ux * speed * 0.028 * i;
      const ty = ball.y - uy * speed * 0.028 * i;
      ctx.fillStyle = `rgba(255,255,255,${0.22 - i * 0.04})`;
      ctx.beginPath();
      ctx.arc(tx, ty, ball.r * (1 - i * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
  }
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
  // Gloss highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(ball.x - 4, ball.y - 5, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    if (pt.shape === 'rect') {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      ctx.fillRect(-pt.r, -pt.r * 0.6, pt.r * 2, pt.r * 1.2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  const w = 520;
  const h = 56;
  const x = VIEW.w / 2 - w / 2;
  const y = 12;
  const progress = 1 - Math.max(0, world.clock) / MATCH_SECONDS;
  ctx.save();
  if (world.state === 'goal') {
    // Gold pulse on the board while a goal is being celebrated.
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 18 + Math.sin(world.time * 8) * 8;
  }
  const panel = ctx.createLinearGradient(x, y, x, y + h);
  panel.addColorStop(0, '#16283f');
  panel.addColorStop(1, '#0a1423');
  ctx.fillStyle = panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = world.state === 'goal' ? '#ffd166' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = world.state === 'goal' ? 2.5 : 1.5;
  ctx.stroke();
  // Match-progress bar along the bottom of the board.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 12, y + h - 7, w - 24, 4, 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, x + 12, y + h - 7, Math.max(8, (w - 24) * progress), 4, 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team chips with full names.
  ctx.fillStyle = TEAMS[0].color;
  roundRect(ctx, x + 12, y + 11, 92, 30, 6);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].color;
  roundRect(ctx, x + w - 104, y + 11, 92, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FOXES', x + 58, y + 27);
  ctx.fillText('SHARKS', x + w - 58, y + 27);
  // Score.
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, VIEW.w / 2, y + 26);
  // Clock pill.
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, VIEW.w / 2 - 46, y + h - 2, 92, 24, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1a202c';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(fmtClock(world.clock), VIEW.w / 2, y + h + 11);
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
  ctx.fillStyle = 'rgba(10,20,35,0.78)';
  roundRect(ctx, 60, VIEW.h - 52, VIEW.w - 120, 30, 8);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px system-ui, sans-serif';
  // Left: movement + shoot for the active mode.
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[0].color;
  ctx.beginPath();
  ctx.arc(84, VIEW.h - 37, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  const left =
    world.mode === '1p'
      ? 'P1  WASD move  ·  SPACE shoot  ·  SHIFT sprint'
      : 'P1  WASD + SPACE      P2  Arrows + ENTER';
  ctx.fillText(left, 98, VIEW.h - 37);
  // Right: pause / restart / mute.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('P pause  ·  R restart  ·  M mute', VIEW.w - 84, VIEW.h - 36);
  ctx.restore();
}

function drawTrophy(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const gold = ctx.createLinearGradient(-30, -34, 30, 20);
  gold.addColorStop(0, '#ffe082');
  gold.addColorStop(0.5, '#ffd166');
  gold.addColorStop(1, '#e8a91c');
  ctx.fillStyle = gold;
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  // Cup bowl.
  ctx.beginPath();
  ctx.moveTo(-26, -32);
  ctx.lineTo(26, -32);
  ctx.bezierCurveTo(26, -6, 14, 4, 0, 4);
  ctx.bezierCurveTo(-14, 4, -26, -6, -26, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Handles.
  ctx.beginPath();
  ctx.arc(-28, -20, 9, Math.PI * 0.5, Math.PI * 1.5, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(28, -20, 9, Math.PI * 1.5, Math.PI * 0.5, true);
  ctx.stroke();
  // Stem + base.
  ctx.fillRect(-4, 4, 8, 14);
  ctx.fillRect(-16, 18, 32, 6);
  ctx.fillRect(-20, 24, 40, 5);
  // Star on the bowl.
  ctx.fillStyle = '#b8860b';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, -16);
  ctx.restore();
}

export function drawMenu(ctx, world, buttons) {
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  // Line the teams up for the title shot.
  for (const p of world.players) drawPlayer(ctx, p, world.ball, world);
  drawBall(ctx, world.ball);
  drawVignette(ctx);
  // Bouncing ball above the title panel.
  const bbY = 128 - Math.abs(Math.sin(world.time * 2.2)) * 26;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(VIEW.w / 2, 136, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  drawBall(ctx, { x: VIEW.w / 2, y: bbY, vx: 0, vy: 0, r: 15, spin: world.time * 2 });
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
  // Team badges flanking the title.
  ctx.save();
  ctx.textBaseline = 'middle';
  for (const [cx, team, label] of [
    [VIEW.w / 2 - 318, TEAMS[0], 'FOX'],
    [VIEW.w / 2 + 318, TEAMS[1], 'SHK'],
  ]) {
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(cx, 258, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = team.trim;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(label, cx, 259);
  }
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Ember Foxes  vs  Azure Sharks  ·  3 v 3  ·  90-second matches', VIEW.w / 2, 302);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('First to the final whistle wins. Score more goals than the other side.', VIEW.w / 2, 330);
  // Buttons with a drop shadow and a hover lift.
  for (const b of buttons) {
    const hover = b.hover;
    const by = hover ? b.y - 2 : b.y;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    roundRect(ctx, b.x + 3, by + 5, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = hover ? b.color : b.color + 'cc';
    roundRect(ctx, b.x, by, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, by + b.h / 2 + 1);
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
  for (const p of world.players) drawPlayer(ctx, p, world.ball, world);
  drawBall(ctx, world.ball);
  drawParticles(ctx, world);
  ctx.restore();
  drawVignette(ctx);

  drawScoreboard(ctx, world);

  if (world.state === 'goal') {
    const progress = clamp(1 - world.goalTimer / TUNE.goalPause, 0, 1);
    const pop = 1 + 0.16 * Math.sin(progress * Math.PI);
    const scorerColor = world.lastScorer === 0 ? TEAMS[0].color : TEAMS[1].color;
    ctx.save();
    ctx.fillStyle = 'rgba(8,18,32,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    drawConfettiRain(ctx, world, [scorerColor, '#ffd166', '#ffffff'], 42, 130);
    ctx.translate(VIEW.w / 2, 330);
    ctx.scale(pop, pop);
    ctx.rotate(Math.sin(world.time * 3) * 0.02);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(10,20,35,0.9)';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('GOAL!', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(world.goalMessage, VIEW.w / 2, 395);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${TEAMS[0].short} ${world.score[0]} – ${world.score[1]} ${TEAMS[1].short}`, VIEW.w / 2, 435);
    ctx.restore();
  }

  if (world.state === 'paused') {
    ctx.save();
    ctx.fillStyle = 'rgba(8,18,32,0.65)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = 'rgba(10,20,35,0.85)';
    roundRect(ctx, VIEW.w / 2 - 260, 250, 520, 170, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.w / 2, 320);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('Press P to resume · R to restart · Esc for the menu', VIEW.w / 2, 378);
    ctx.restore();
  }

  if (world.state === 'ended') {
    const [a, b] = world.score;
    const winner = a === b ? null : a > b ? 0 : 1;
    ctx.save();
    ctx.fillStyle = 'rgba(8,18,32,0.78)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    if (winner !== null) {
      drawConfettiRain(ctx, world, [TEAMS[winner].color, '#ffd166', '#ffffff'], 48, 90);
    }
    ctx.fillStyle = 'rgba(10,20,35,0.85)';
    roundRect(ctx, VIEW.w / 2 - 300, 140, 600, 330, 20);
    ctx.fill();
    ctx.strokeStyle = winner === null ? 'rgba(255,255,255,0.25)' : TEAMS[winner].color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    if (winner !== null) drawTrophy(ctx, VIEW.w / 2, 218, 1);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.w / 2, winner !== null ? 292 : 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].short} ${a} – ${b} ${TEAMS[1].short}`, VIEW.w / 2, winner !== null ? 352 : 300);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = winner === null ? '#e2e8f0' : TEAMS[winner].color;
    ctx.fillText(
      winner === null ? "It's a draw!" : `${TEAMS[winner].name} win the derby!`,
      VIEW.w / 2,
      winner !== null ? 408 : 360,
    );
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Press R to play again · Esc for the menu', VIEW.w / 2, winner !== null ? 442 : 410);
    ctx.restore();
  }

  if (world.state === 'playing') drawHelpStrip(ctx, world);
  drawTouchControls(ctx, input);
}

export { fmtClock };
