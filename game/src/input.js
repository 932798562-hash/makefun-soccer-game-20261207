// Keyboard and mouse input, read once per frame as a direction plus a set of
// one-shot actions. The canvas reports clicks in logical 1280x800 coordinates.

export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_SWITCH = 'switch';
export const ACTION_RESTART = 'restart';
export const ACTION_START = 'start';
export const ACTION_PAUSE = 'pause';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const queued = new Set();
  let click = null;
  let sprintHeld = false;
  // Test drive: the ?autotest= driver steers through here instead of the keyboard.
  const test = { dir: null, actions: new Set(), click: null };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'KeyJ' || event.code === 'Space') queued.add(ACTION_PASS);
    if (event.code === 'KeyK' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') queued.add(ACTION_SHOOT);
    if (event.code === 'KeyQ' || event.code === 'Tab') queued.add(ACTION_SWITCH);
    if (event.code === 'KeyR') queued.add(ACTION_RESTART);
    if (event.code === 'Enter' || event.code === 'Space') queued.add(ACTION_START);
    if (event.code === 'KeyP' || event.code === 'Escape') queued.add(ACTION_PAUSE);
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 800 / rect.height;
    click = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
      button: event.button,
    };
  }

  function onMouseUp(event) {
    if (event.button === 2) sprintHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Normalised movement direction for this frame, from keys or the test driver. */
    direction() {
      if (test.dir) return test.dir;
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) { x += move[0]; y += move[1]; }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },

    /** One-shot actions queued since the last call, plus whether sprint is held. */
    takeActions() {
      const actions = {
        pass: queued.has(ACTION_PASS),
        shoot: queued.has(ACTION_SHOOT),
        switch: queued.has(ACTION_SWITCH),
        restart: queued.has(ACTION_RESTART),
        start: queued.has(ACTION_START),
        pause: queued.has(ACTION_PAUSE),
        sprint: held.has('KeyF') || sprintHeld,
      };
      for (const a of test.actions) actions[a] = true;
      test.actions.clear();
      queued.clear();
      return actions;
    },

    /** The latest mouse click, once; a right click sprints while held. */
    takeClick() {
      const c = click ?? test.click;
      click = null;
      test.click = null;
      if (c && c.button === 2) { sprintHeld = true; return null; }
      return c;
    },

    /** Autotest hook: steer the game without a keyboard. */
    drive(dir, actionNames, clickPoint) {
      test.dir = dir;
      test.actions = new Set(actionNames ?? []);
      test.click = clickPoint ?? null;
    },
  };
}
