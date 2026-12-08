// Keyboard and pointer input. Held keys give a movement vector and held sprint;
// one-shot presses (pass, shoot, tackle, confirm, pause) are queued as bit flags
// and taken once by the loop, so a press between frames is never lost or doubled.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;
export const ACTION_TACKLE = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyJ', 'Space']);
const SHOOT = new Set(['KeyK', 'Enter']);
const TACKLE = new Set(['KeyL', 'ShiftLeft', 'ShiftRight']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    if (!event.repeat) {
      if (PASS.has(event.code)) actions |= ACTION_PASS;
      if (SHOOT.has(event.code)) actions |= ACTION_SHOOT;
      if (TACKLE.has(event.code) && (event.code === 'KeyL')) actions |= ACTION_TACKLE;
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    }
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });

  return {
    /** Movement + held/one-shot controls for the human team, read once per step. */
    control() {
      const x = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
      const y = (held.has('ArrowDown') || held.has('KeyS') ? 1 : 0) - (held.has('ArrowUp') || held.has('KeyW') ? 1 : 0);
      const taken = actions; actions = 0;
      return {
        mx: x, my: y,
        sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
        pass: !!(taken & ACTION_PASS),
        shoot: !!(taken & ACTION_SHOOT),
        tackle: !!(taken & ACTION_TACKLE) || (held.has('KeyL')),
        confirm: !!(taken & ACTION_CONFIRM),
        pause: !!(taken & ACTION_PAUSE),
      };
    },
    takeActions() { const t = actions; actions = 0; return t; },
  };
}
