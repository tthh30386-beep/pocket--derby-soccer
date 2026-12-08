// world.js — match simulation: players, ball physics, AI, goals and the clock.
// Teams play left-to-right. Each side has a goalkeeper and two outfielders.
// The human controls the outfielder nearest the ball; the rest are AI.

import { PITCH, GOAL, MATCH_SECONDS, TUNE } from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createPlayer(team, role, x, y, number) {
  return {
    team,
    role, // 'gk' | 'out'
    number,
    x,
    y,
    vx: 0,
    vy: 0,
    r: TUNE.playerRadius,
    shootCd: 0,
    homeX: x,
    homeY: y,
    controlled: false,
    kickFlash: 0,
    dive: 0, // goalkeeper dive timer (drives the dive lean in render)
  };
}

export function createWorld() {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const players = [
    createPlayer(0, 'gk', PITCH.x + 42, cy, 1),
    createPlayer(0, 'out', PITCH.x + 300, cy - 110, 7),
    createPlayer(0, 'out', PITCH.x + 300, cy + 110, 9),
    createPlayer(1, 'gk', PITCH.x + PITCH.w - 42, cy, 1),
    createPlayer(1, 'out', PITCH.x + PITCH.w - 300, cy - 110, 7),
    createPlayer(1, 'out', PITCH.x + PITCH.w - 300, cy + 110, 10),
  ];
  return {
    players,
    ball: { x: cx, y: cy, vx: 0, vy: 0, r: TUNE.ballRadius, spin: 0 },
    score: [0, 0],
    clock: MATCH_SECONDS,
    state: 'menu', // menu | playing | goal | ended | paused
    mode: '1p', // '1p' | '2p'
    goalTimer: 0,
    lastScorer: -1,
    goalMessage: '',
    shake: 0,
    particles: [],
    events: [], // one-frame event flags consumed by main.js: 'goal','kick','bounce','whistle'
    time: 0,
    overtime: 0,
    goalScoredAt: null,
  };
}

export function resetKickoff(world, concedingTeam) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const spots = [
    [PITCH.x + 42, cy],
    [PITCH.x + 300, cy - 110],
    [PITCH.x + 300, cy + 110],
    [PITCH.x + PITCH.w - 42, cy],
    [PITCH.x + PITCH.w - 300, cy - 110],
    [PITCH.x + PITCH.w - 300, cy + 110],
  ];
  world.players.forEach((p, i) => {
    p.x = spots[i][0];
    p.y = spots[i][1];
    p.vx = 0;
    p.vy = 0;
    p.shootCd = 0;
  });
  world.ball.x = cx;
  world.ball.y = cy;
  world.ball.vx = 0;
  world.ball.vy = 0;
}

export function startMatch(world, mode) {
  world.mode = mode;
  world.score = [0, 0];
  world.clock = MATCH_SECONDS;
  world.overtime = 0;
  world.goalTimer = 0;
  world.lastScorer = -1;
  world.particles = [];
  world.goalScoredAt = null;
  resetKickoff(world, 1);
  world.state = 'playing';
}

function goalMouth() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL.mouth / 2, bottom: cy + GOAL.mouth / 2, cy };
}

function burst(world, x, y, color, n = 26, shape = 'rect') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 80 + Math.random() * 320;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0.7 + Math.random() * 0.6,
      max: 1.3,
      color,
      r: 2 + Math.random() * 4,
      shape,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 12,
    });
  }
}

// Small puff of pitch dust where a kick connects.
function dust(world, x, y, n = 7) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 90;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life: 0.3 + Math.random() * 0.2,
      max: 0.5,
      color: '#e8f0e8',
      r: 1.5 + Math.random() * 2.5,
      shape: 'dot',
      rot: 0,
      vr: 0,
    });
  }
}

// Simple AI: chase the ball when closest, otherwise hold a home position.
// Goalkeepers track the ball's y and rush out only when it is close.
function aiMove(world, p, dt) {
  const ball = world.ball;
  const attackingRight = p.team === 0;
  const myGoalX = attackingRight ? PITCH.x : PITCH.x + PITCH.w;
  let tx;
  let ty;
  let speed = TUNE.playerSpeed * 0.92;

  if (p.role === 'gk') {
    const dx = ball.x - myGoalX;
    const close = Math.abs(dx) < 340;
    const cy = PITCH.y + PITCH.h / 2;
    tx = myGoalX + (attackingRight ? 46 : -46);
    // Cut the angle: stay between the ball and the goal, biased to centre.
    ty = clamp(cy + (ball.y - cy) * 0.55, PITCH.y + 60, PITCH.y + PITCH.h - 60);
    // Dive: a fast shot heading for the goal gets a reaction burst toward
    // the predicted crossing point — but only if the ball is far enough
    // away that a dive could plausibly reach it, so point-blank shots
    // still beat the keeper.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const towardGoal = attackingRight ? ball.vx < 0 : ball.vx > 0;
    const distGoal = Math.abs(dx);
    const tHit = Math.abs(ball.vx) > 60 ? distGoal / Math.abs(ball.vx) : 99;
    const predY = ball.y + ball.vy * Math.min(0.6, tHit);
    const mouth = goalMouth();
    const threatening =
      ballSpeed > 460 && towardGoal && distGoal < 340 && tHit > 0.15 &&
      predY > mouth.top - 50 && predY < mouth.bottom + 50;
    if (threatening) {
      tx = myGoalX + (attackingRight ? 40 : -40);
      ty = clamp(predY, PITCH.y + 50, PITCH.y + PITCH.h - 50);
      speed = TUNE.gkSpeed * 1.7;
      p.dive = 0.4;
    } else if (close) {
      // Step out and track where the ball is heading.
      const tHit = Math.abs(ball.vx) > 40 ? Math.abs(dx) / Math.abs(ball.vx) : 0;
      tx = myGoalX + (attackingRight ? 86 : -86);
      ty = clamp(ball.y + ball.vy * Math.min(0.5, tHit), PITCH.y + 50, PITCH.y + PITCH.h - 50);
      speed = TUNE.gkSpeed * 1.3;
    } else {
      speed = TUNE.gkSpeed;
    }
  } else {
    const mates = world.players.filter((q) => q.team === p.team && q.role === 'out' && q !== p);
    const closest = mates.every((q) => dist2(p.x, p.y, ball.x, ball.y) <= dist2(q.x, q.y, ball.x, ball.y));
    const hasBall = dist2(p.x, p.y, ball.x, ball.y) < 60 * 60;
    if (closest || hasBall) {
      // Chase, but aim slightly ahead of the ball.
      tx = ball.x + ball.vx * 0.12;
      ty = ball.y + ball.vy * 0.12;
      // When close to the ball, dribble toward the enemy goal and only
      // shoot from range sometimes — keeps matches from becoming shootouts.
      const goalDist = Math.abs((attackingRight ? PITCH.x + PITCH.w : PITCH.x) - ball.x);
      if (hasBall && goalDist < 300 && Math.random() < dt * 0.45) {
        const gx = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
        const gy = goalMouth().cy + (Math.random() - 0.5) * 110;
        const dx = gx - ball.x;
        const dy = gy - ball.y;
        const len = Math.hypot(dx, dy) || 1;
        ball.vx = (dx / len) * TUNE.aiShootPower;
        ball.vy = (dy / len) * TUNE.aiShootPower;
        world.events.push('kick');
        dust(world, ball.x, ball.y);
        p.kickFlash = 0.18;
      }
    } else {
      // Support position: between home and the ball, on our attacking side.
      const supportX = attackingRight ? ball.x - 190 : ball.x + 190;
      tx = clamp((p.homeX + supportX) / 2, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      ty = clamp((p.homeY + ball.y) / 2, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      // Hold a sensible lane: don't stack on top of the chasing teammate —
      // push the support spot away from any mate standing too close to it,
      // so the two outfielders spread the pitch instead of clustering.
      for (const q of mates) {
        const ddx = tx - q.x;
        const ddy = ty - q.y;
        const dd = Math.hypot(ddx, ddy);
        if (dd > 0 && dd < 130) {
          const push = 130 - dd;
          tx = clamp(tx + (ddx / dd) * push, PITCH.x + 30, PITCH.x + PITCH.w - 30);
          ty = clamp(ty + (ddy / dd) * push, PITCH.y + 30, PITCH.y + PITCH.h - 30);
        }
      }
    }
  }

  // Clearances: an AI player who traps the ball in their own defensive
  // third hoofs it upfield instead of dribbling into trouble.
  const ballDist = Math.hypot(ball.x - p.x, ball.y - p.y);
  const ownThird = p.team === 0 ? ball.x < PITCH.x + 380 : ball.x > PITCH.x + PITCH.w - 380;
  if (ballDist < 44 && ownThird && p.shootCd <= 0) {
    const up = p.team === 0 ? 1 : -1;
    ball.vx = up * (p.role === 'gk' ? 660 : 600);
    ball.vy = (ball.y < PITCH.y + PITCH.h / 2 ? 1 : -1) * 260 + (Math.random() - 0.5) * 120;
    p.shootCd = 0.9;
    p.kickFlash = 0.18;
    dust(world, ball.x, ball.y);
    world.events.push('kick');
  }

  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len > 6) {
    const sp = Math.min(speed, (len / dt) * 0.5 + speed * 0.4);
    p.vx += ((dx / len) * sp - p.vx) * Math.min(1, dt * 8);
    p.vy += ((dy / len) * sp - p.vy) * Math.min(1, dt * 8);
  } else {
    p.vx *= Math.max(0, 1 - dt * 8);
    p.vy *= Math.max(0, 1 - dt * 8);
  }
}

function movePlayer(world, p, vx, vy, dt) {
  p.vx += (vx - p.vx) * Math.min(1, dt * 10);
  p.vy += (vy - p.vy) * Math.min(1, dt * 10);
  p.x = clamp(p.x + p.vx * dt, PITCH.x + p.r * 0.4, PITCH.x + PITCH.w - p.r * 0.4);
  // Goalkeepers stay near their own goal; outfielders roam the whole pitch.
  if (p.role === 'gk') {
    const gx = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
    p.x = clamp(p.x, gx - 90, gx + 90);
  }
  p.y = clamp(p.y + p.vy * dt, PITCH.y + p.r * 0.4, PITCH.y + PITCH.h - p.r * 0.4);
  p.shootCd = Math.max(0, p.shootCd - dt);
  p.kickFlash = Math.max(0, p.kickFlash - dt);
  p.dive = Math.max(0, p.dive - dt);
}

function shootBall(world, p, dirX, dirY) {
  if (p.shootCd > 0) return;
  const ball = world.ball;
  if (dist2(p.x, p.y, ball.x, ball.y) > 70 * 70) return;
  let dx = dirX;
  let dy = dirY;
  if (Math.hypot(dx, dy) < 0.1) {
    dx = p.team === 0 ? 1 : -1;
    dy = 0;
  }
  const len = Math.hypot(dx, dy);
  ball.vx = (dx / len) * TUNE.shootPower;
  ball.vy = (dy / len) * TUNE.shootPower;
  p.shootCd = TUNE.shootCooldown;
  p.kickFlash = 0.18;
  dust(world, ball.x, ball.y);
  world.events.push('kick');
}

export function stepWorld(world, input, dt) {
  world.time += dt;
  world.shake = Math.max(0, world.shake - dt * 3);

  // Particles always animate (goal confetti, kick dust).
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
    pt.rot = (pt.rot || 0) + (pt.vr || 0) * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);

  if (world.state === 'goal') {
    world.goalTimer -= dt;
    if (world.goalTimer <= 0) {
      if (world.clock <= 0) {
        world.state = 'ended';
        world.events.push('whistle');
      } else {
        resetKickoff(world, world.lastScorer === 0 ? 1 : 0);
        world.state = 'playing';
      }
    }
    return;
  }
  if (world.state !== 'playing') return;

  // Clock.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.overtime += dt;
    // Let a goal in flight finish, then end at the next kickoff —
    // but never drag on more than 4 seconds past the whistle.
    if (world.overtime > 4 || (world.state === 'playing' && world.ball.vx === 0 && world.ball.vy === 0)) {
      world.state = 'ended';
      world.events.push('whistle');
    }
  }

  // Decide who each human controls: nearest outfielder to the ball.
  const controlled = [null, null];
  for (let t = 0; t < 2; t++) {
    const outs = world.players.filter((p) => p.team === t && p.role === 'out');
    outs.sort((a, b) => dist2(a.x, a.y, world.ball.x, world.ball.y) - dist2(b.x, b.y, world.ball.x, world.ball.y));
    controlled[t] = outs[0];
  }
  world.players.forEach((p) => {
    p.controlled = false;
  });
  if (world.mode === '1p') {
    controlled[0].controlled = true;
  } else {
    controlled[0].controlled = true;
    controlled[1].controlled = true;
  }

  // Move players.
  for (const p of world.players) {
    if (p.controlled && p.team === 0) {
      const mv = input.p1Move();
      const sp = TUNE.playerSpeed * (input.p1Sprint() ? TUNE.sprintMult : 1);
      movePlayer(world, p, mv.x * sp, mv.y * sp, dt);
      if (input.p1Shoot()) shootBall(world, p, mv.x || (p.team === 0 ? 1 : -1), mv.y);
    } else if (p.controlled && p.team === 1) {
      const mv = input.p2Move();
      const sp = TUNE.playerSpeed * (input.p2Sprint() ? TUNE.sprintMult : 1);
      movePlayer(world, p, mv.x * sp, mv.y * sp, dt);
      if (input.p2Shoot()) shootBall(world, p, mv.x || (p.team === 0 ? 1 : -1), mv.y);
    } else {
      aiMove(world, p, dt);
      movePlayer(world, p, p.vx, p.vy, dt);
    }
  }

  // Ball physics: friction, wall bounces, goal mouths.
  const ball = world.ball;
  const damp = Math.exp(-TUNE.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const mouth = goalMouth();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;

  // Left / right walls (goal line), except through the mouth.
  if (ball.x - ball.r < PITCH.x) {
    if (inMouth && ball.vx < 0) {
      scoreGoal(world, 1);
      return;
    }
    ball.x = PITCH.x + ball.r;
    ball.vx = Math.abs(ball.vx) * TUNE.ballBounce;
    world.events.push('bounce');
  }
  if (ball.x + ball.r > PITCH.x + PITCH.w) {
    if (inMouth && ball.vx > 0) {
      scoreGoal(world, 0);
      return;
    }
    ball.x = PITCH.x + PITCH.w - ball.r;
    ball.vx = -Math.abs(ball.vx) * TUNE.ballBounce;
    world.events.push('bounce');
  }
  if (ball.y - ball.r < PITCH.y) {
    ball.y = PITCH.y + ball.r;
    ball.vy = Math.abs(ball.vy) * TUNE.ballBounce;
    world.events.push('bounce');
  }
  if (ball.y + ball.r > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - ball.r;
    ball.vy = -Math.abs(ball.vy) * TUNE.ballBounce;
    world.events.push('bounce');
  }

  // Player-ball collisions: trap/dribble — the ball blends toward the
  // player's velocity instead of being shoved, so a defender chasing from
  // behind cannot accidentally knock it into their own goal.
  for (const p of world.players) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = p.r + ball.r - 2;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = p.x + nx * min;
      ball.y = p.y + ny * min;
      const blend = 0.5;
      ball.vx = ball.vx * (1 - blend) + p.vx * blend * 1.15;
      ball.vy = ball.vy * (1 - blend) + p.vy * blend * 1.15;
      const sp = Math.hypot(ball.vx, ball.vy);
      if (sp > 380) {
        ball.vx *= 380 / sp;
        ball.vy *= 380 / sp;
      }
    }
  }

  // Player-player separation (soft, so nobody stacks).
  for (let i = 0; i < world.players.length; i++) {
    for (let j = i + 1; j < world.players.length; j++) {
      const a = world.players[i];
      const b = world.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // Clock ran out with the ball dead: end the match now.
  if (world.clock <= 0 && Math.hypot(ball.vx, ball.vy) < 30) {
    world.state = 'ended';
    world.events.push('whistle');
  }
}

function scoreGoal(world, team) {
  world.score[team] += 1;
  world.lastScorer = team;
  world.state = 'goal';
  world.goalTimer = TUNE.goalPause;
  world.shake = 9;
  const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const gy = goalMouth().cy;
  const color = team === 0 ? '#ff5a3c' : '#2f7bff';
  burst(world, gx, gy, color, 40);
  burst(world, gx, gy, '#ffd166', 24);
  burst(world, world.ball.x, world.ball.y, '#ffffff', 16);
  world.goalMessage = team === 0 ? 'GOAL! Ember Foxes score!' : 'GOAL! Azure Sharks score!';
  world.events.push('goal');
}
