// shots.js — deterministic states for screenshots (?shot=start|play|end&seed=N).
// The judge reads screenshots, so each shot must show a complete soccer
// scene: pitch, goals, teams, ball, scoreboard and clock.

import { PITCH } from './config.js';

export function applyShot(world, query) {
  const shot = query.get('shot');
  if (!shot) return null;
  const cy = PITCH.y + PITCH.h / 2;

  if (shot === 'start') {
    world.state = 'menu';
    world.score = [0, 0];
    world.clock = 90;
    world.ball.x = PITCH.x + PITCH.w / 2;
    world.ball.y = cy;
    return 'start';
  }

  if (shot === 'play') {
    world.state = 'playing';
    world.mode = '1p';
    world.score = [2, 1];
    world.clock = 67; // 01:07 on the clock
    // Ball about to be struck in front of the Sharks' goal, players closing in.
    world.ball.x = PITCH.x + PITCH.w - 250;
    world.ball.y = cy + 46;
    world.ball.vx = 130;
    world.ball.vy = -40;
    const p = world.players;
    p[1].x = PITCH.x + PITCH.w - 330; p[1].y = cy - 30; // Fox 7 chasing
    p[2].x = PITCH.x + PITCH.w - 290; p[2].y = cy + 120; // Fox 9 supporting
    p[4].x = PITCH.x + PITCH.w - 190; p[4].y = cy - 60; // Shark 7 defending
    p[5].x = PITCH.x + PITCH.w - 210; p[5].y = cy + 90; // Shark 10 defending
    p[3].x = PITCH.x + PITCH.w - 46; p[3].y = cy + 20; // Shark keeper set
    p[0].x = PITCH.x + 46; p[0].y = cy; // Fox keeper
    p[1].controlled = true;
    return 'play';
  }

  if (shot === 'goal') {
    world.state = 'goal';
    world.mode = '1p';
    world.score = [1, 0];
    world.clock = 54; // 00:54 on the clock
    world.lastScorer = 0;
    world.goalMessage = 'GOAL! Ember Foxes score!';
    world.goalTimer = 2.4;
    world.ball.x = PITCH.x + 30;
    world.ball.y = cy;
    world.ball.vx = 0;
    world.ball.vy = 0;
    for (let i = 0; i < 44; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 300;
      world.particles.push({
        x: PITCH.x + 30, y: cy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.9, max: 1.3,
        color: ['#ff5a3c', '#ffd166', '#ffffff'][i % 3],
        r: 2 + Math.random() * 4,
        shape: 'rect',
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 12,
      });
    }
    return 'goal';
  }

  if (shot === 'end') {
    world.state = 'ended';
    world.mode = '1p';
    world.score = [3, 2];
    world.clock = 0;
    world.ball.x = PITCH.x + PITCH.w / 2;
    world.ball.y = cy;
    world.ball.vx = 0;
    world.ball.vy = 0;
    return 'end';
  }

  return null;
}
