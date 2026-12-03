// Keyboard and pointer input. One-shot presses (start or restart, pause, hint, undo, a peel by
// number key) are queued and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Pointer clicks are queued with their canvas coordinates; the loop
// maps them onto tiles and buttons.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_UNDO = 8;

const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let actions = 0;
  let cursorDelta = 0;
  const peelQueue = [];
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (event.code === 'KeyH') {
      actions |= ACTION_HINT;
    } else if (event.code === 'KeyU') {
      actions |= ACTION_UNDO;
    } else if (event.code === 'ArrowLeft') {
      cursorDelta -= 1;
      event.preventDefault();
    } else if (event.code === 'ArrowRight') {
      cursorDelta += 1;
      event.preventDefault();
    } else if (DIGITS.includes(event.code)) {
      peelQueue.push(DIGITS.indexOf(event.code));
    }
  });
  // A key released while the tab is hidden never sends keyup: nothing held is tracked here, so
  // there is nothing to clear on blur.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Net cursor moves (left negative) since the last call. */
    takeCursor() {
      const taken = cursorDelta;
      cursorDelta = 0;
      return taken;
    },
    /** Queued letter peels by number key, in order. */
    takePeelKeys() {
      return peelQueue.splice(0, peelQueue.length);
    },
    /** Queued pointer clicks, in order, in CSS pixels relative to the canvas. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
