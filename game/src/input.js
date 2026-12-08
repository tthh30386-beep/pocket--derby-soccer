// input.js — keyboard, mouse and touch input for Pocket Derby Soccer.
// P1: WASD + Space (shoot) + Shift (sprint). P2: arrows + Enter + Right Shift.
// Mouse clicks the menu buttons; touch drags to move P1 and taps SHOOT.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered keys, consumed once per frame
  const mouse = { x: 0, y: 0, clicked: false, down: false };
  const touch = {
    active: false,
    id: null,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
    shootQueued: false,
  };

  const codeOf = (e) => e.code;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(codeOf(e));
    keys.add(codeOf(e));
  });
  window.addEventListener('keyup', (e) => keys.delete(codeOf(e)));
  window.addEventListener('blur', () => {
    keys.clear();
    pressed.clear();
  });

  function canvasPos(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * 1280, y: ((clientY - r.top) / r.height) * 720 };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    const p = canvasPos(t.clientX, t.clientY);
    touch.active = true;
    touch.id = t.identifier;
    touch.startX = p.x;
    touch.startY = p.y;
    touch.x = p.x;
    touch.y = p.y;
    // Right-bottom corner is the SHOOT button.
    if (p.x > 1080 && p.y > 560) touch.shootQueued = true;
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) {
        const p = canvasPos(t.clientX, t.clientY);
        touch.x = p.x;
        touch.y = p.y;
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) {
        touch.active = false;
        touch.id = null;
      }
    }
  });

  // Movement vector for a player: keyboard first, touch joystick second.
  function moveVector(up, down, left, right, isP1) {
    let x = 0;
    let y = 0;
    if (keys.has(up)) y -= 1;
    if (keys.has(down)) y += 1;
    if (keys.has(left)) x -= 1;
    if (keys.has(right)) x += 1;
    if (x === 0 && y === 0 && isP1 && touch.active) {
      const dx = touch.x - touch.startX;
      const dy = touch.y - touch.startY;
      const len = Math.hypot(dx, dy);
      if (len > 14) {
        x = dx / len;
        y = dy / len;
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  function consume(code) {
    if (pressed.has(code)) {
      pressed.delete(code);
      return true;
    }
    return false;
  }

  return {
    keys,
    mouse,
    touch,
    p1Move() {
      return moveVector('KeyW', 'KeyS', 'KeyA', 'KeyD', true);
    },
    p2Move() {
      return moveVector('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', false);
    },
    p1Shoot() {
      return consume('Space') || touch.shootQueued;
    },
    p2Shoot() {
      return consume('Enter');
    },
    p1Sprint() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    p2Sprint() {
      return keys.has('ShiftRight');
    },
    pausePressed() {
      return consume('KeyP') || consume('Escape');
    },
    restartPressed() {
      return consume('KeyR');
    },
    mutePressed() {
      return consume('KeyM');
    },
    anyKey() {
      return consume('Enter') || consume('Space');
    },
    consumeClick() {
      if (mouse.clicked) {
        mouse.clicked = false;
        return { x: mouse.x, y: mouse.y };
      }
      return null;
    },
    consumeTouchShoot() {
      if (touch.shootQueued) {
        touch.shootQueued = false;
        return true;
      }
      return false;
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
