// Bonfire Keeper — keyboard and mouse input.
// Reads the raw events once and hands the game a clean, frame-stable
// picture: which way the Keeper should walk, where the mouse aims,
// and which one-shot actions were pressed this frame.
//
// Discrete presses (throw, dash) are buffered for a short window, so
// a press that lands a hair before its cooldown ends still fires
// instead of vanishing. The buffer is game-time-agnostic wall time
// on the press itself, and it is cleared the moment the action fires
// — one press, one action, never two.

const BUFFER_MS = 150;

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mouseX: 640,
    mouseY: 300,
    mouseDown: false,
    throwAt: 0,
    dashAt: 0,
    pressedPause: false,
    pressedMute: false,
    pressedRestart: false,
    pressedStart: false,
  };

  function axisFor(neg, pos) {
    const n = keys.has(neg) ? 1 : 0;
    const p = keys.has(pos) ? 1 : 0;
    return p - n;
  }

  function buffered(at) {
    return at !== 0 && performance.now() - at <= BUFFER_MS;
  }

  const input = {
    state,
    // Normalised walk direction for this frame, or {x:0, y:0}.
    // Diagonals are normalised, so moving diagonally is never faster.
    move() {
      const x = axisFor('KeyA', 'KeyD') + axisFor('ArrowLeft', 'ArrowRight');
      const y = axisFor('KeyW', 'KeyS') + axisFor('ArrowUp', 'ArrowDown');
      const len = Math.hypot(x, y);
      if (len === 0) return { x: 0, y: 0 };
      return { x: x / len, y: y / len };
    },
    aim() {
      return { x: state.mouseX, y: state.mouseY };
    },
    // A held mouse button throws continuously; a Space press stays
    // buffered until the throw cooldown lets it fire. An expired
    // buffer is cleared lazily so no stale press can fire later.
    takeThrow() {
      if (state.throwAt !== 0 && performance.now() - state.throwAt > BUFFER_MS) state.throwAt = 0;
      return state.mouseDown || buffered(state.throwAt);
    },
    clearThrow() {
      state.throwAt = 0;
    },
    takeDash() {
      if (state.dashAt !== 0 && performance.now() - state.dashAt > BUFFER_MS) state.dashAt = 0;
      return buffered(state.dashAt);
    },
    clearDash() {
      state.dashAt = 0;
    },
    takePause() {
      const v = state.pressedPause;
      state.pressedPause = false;
      return v;
    },
    takeMute() {
      const v = state.pressedMute;
      state.pressedMute = false;
      return v;
    },
    takeRestart() {
      const v = state.pressedRestart;
      state.pressedRestart = false;
      return v;
    },
    takeStart() {
      const v = state.pressedStart;
      state.pressedStart = false;
      return v;
    },
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) state.throwAt = performance.now();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (!e.repeat) state.dashAt = performance.now();
    }
    if (e.code === 'KeyP' && !e.repeat) state.pressedPause = true;
    if (e.code === 'KeyM' && !e.repeat) state.pressedMute = true;
    if (e.code === 'KeyR' && !e.repeat) state.pressedRestart = true;
    if (e.code === 'Enter' && !e.repeat) state.pressedStart = true;
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    state.throwAt = 0;
    state.dashAt = 0;
    state.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    // Aim in the game's own 1280x720 space, whatever the window size.
    state.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    state.mouseY = ((e.clientY - r.top) / r.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      state.mouseDown = true;
      state.pressedStart = true;
    }
  });
  window.addEventListener('mouseup', () => {
    state.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}
