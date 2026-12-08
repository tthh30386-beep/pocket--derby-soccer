// main.js — game loop and state machine for Pocket Derby Soccer.
// States: menu → playing ⇄ paused → goal → playing … → ended.
// ?shot=start|play|end freezes a screenshot-ready scene (see shots.js).

import { createInput } from './input.js';
import { createWorld, startMatch, stepWorld, resetKickoff } from './world.js';
import { drawMenu, drawGame } from './render.js';
import { applyShot } from './shots.js';
import { sfx, ensureAudio, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const world = createWorld();
// Testing hook: lets automated play-tests read match state (clock, score,
// state) without touching gameplay. Harmless in normal play.
window.__world = world;
const query = new URLSearchParams(window.location.search);
const shot = applyShot(world, query);
const frozen = shot !== null; // screenshot mode: render the preset, don't simulate

const buttons = [
  { id: '1p', label: '▶  1 PLAYER vs AI', x: 340, y: 362, w: 240, h: 56, color: '#ff5a3c', hover: false },
  { id: '2p', label: '▶▶  2 PLAYERS', x: 700, y: 362, w: 240, h: 56, color: '#2f7bff', hover: false },
];

function playEventSounds() {
  for (const ev of world.events) {
    if (ev === 'kick') sfx.kick(0.7);
    else if (ev === 'bounce') sfx.bounce();
    else if (ev === 'goal') sfx.goal();
    else if (ev === 'whistle') sfx.whistle(true);
  }
  world.events.length = 0;
}

function updateMenu() {
  for (const b of buttons) {
    b.hover =
      input.mouse.x >= b.x && input.mouse.x <= b.x + b.w &&
      input.mouse.y >= b.y && input.mouse.y <= b.y + b.h;
  }
  const click = input.consumeClick();
  if (click) {
    ensureAudio();
    for (const b of buttons) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        sfx.click();
        startMatch(world, b.id);
        return;
      }
    }
  }
  if (input.anyKey() || input.keys.has('Digit1')) {
    ensureAudio();
    startMatch(world, '1p');
  } else if (input.keys.has('Digit2')) {
    ensureAudio();
    startMatch(world, '2p');
  }
}

function updatePlaying(dt) {
  if (input.pausePressed()) {
    world.state = 'paused';
    return;
  }
  if (input.restartPressed()) {
    startMatch(world, world.mode);
    return;
  }
  stepWorld(world, input, dt);
  playEventSounds();
}

function updatePaused() {
  if (input.pausePressed()) {
    world.state = 'playing';
    return;
  }
  if (input.restartPressed()) {
    startMatch(world, world.mode);
    return;
  }
  if (input.keys.has('Escape')) world.state = 'menu';
}

function updateEnded() {
  if (input.restartPressed() || input.anyKey()) {
    startMatch(world, world.mode);
    return;
  }
  if (input.keys.has('Escape')) {
    world.state = 'menu';
    resetKickoff(world, 1);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (input.mutePressed()) toggleMute();

  if (!frozen) {
    if (world.state === 'menu') updateMenu();
    else if (world.state === 'playing') updatePlaying(dt);
    else if (world.state === 'paused') updatePaused();
    else if (world.state === 'goal') {
      stepWorld(world, input, dt);
      playEventSounds();
    } else if (world.state === 'ended') updateEnded();
  } else {
    // Screenshot mode: keep the crowd alive but never change the score/clock.
    world.time += dt;
  }

  if (world.state === 'menu') drawMenu(ctx, world, buttons);
  else drawGame(ctx, world, input);

  // Mute indicator.
  if (isMuted()) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,20,35,0.8)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('🔇 MUTED (M)', 1268, 700);
    ctx.restore();
  }

  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
