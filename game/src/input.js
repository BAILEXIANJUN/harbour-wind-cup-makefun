// Keyboard control for the human's Coral player.
// WASD / arrows move, Shift sprints, J passes, K shoots, L tackles.
// P, Enter and R are one-shot presses the boot code polls with consume().

const HELD = new Set();
const PRESSED = new Set();

export function attachInput(target) {
  target.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) PRESSED.add(e.code);
    HELD.add(e.code);
  });
  target.addEventListener('keyup', (e) => HELD.delete(e.code));
  target.addEventListener('blur', () => {
    HELD.clear();
    PRESSED.clear();
  });
}

export function consume(code) {
  if (!PRESSED.has(code)) return false;
  PRESSED.delete(code);
  return true;
}

// The human's intent this frame, as the world understands it.
export function readMove() {
  let x = 0;
  let y = 0;
  if (HELD.has('KeyA') || HELD.has('ArrowLeft')) x -= 1;
  if (HELD.has('KeyD') || HELD.has('ArrowRight')) x += 1;
  if (HELD.has('KeyW') || HELD.has('ArrowUp')) y -= 1;
  if (HELD.has('KeyS') || HELD.has('ArrowDown')) y += 1;
  const len = Math.sqrt(x * x + y * y) || 1;
  return {
    x: x / len,
    y: y / len,
    moving: x !== 0 || y !== 0,
    sprint: HELD.has('ShiftLeft') || HELD.has('ShiftRight'),
    pass: HELD.has('KeyJ'),
    shoot: HELD.has('KeyK'),
    tackle: HELD.has('KeyL'),
  };
}
