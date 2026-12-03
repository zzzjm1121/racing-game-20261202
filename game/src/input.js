// Ember Ridge GP — keyboard and mouse input, kept in one place.

export function makeInput() {
  const keys = new Set();
  const input = {
    keys,
    // True while the up/W key, the down/S key, and so on are held.
    get up() {
      return keys.has('ArrowUp') || keys.has('KeyW');
    },
    get down() {
      return keys.has('ArrowDown') || keys.has('KeyS');
    },
    get left() {
      return keys.has('ArrowLeft') || keys.has('KeyA');
    },
    get right() {
      return keys.has('ArrowRight') || keys.has('KeyD');
    },
    get brake() {
      return keys.has('Space');
    },
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        keys.add(e.code);
      });
      window.addEventListener('keyup', (e) => keys.delete(e.code));
      window.addEventListener('blur', () => keys.clear());
    },
    // One-shot key presses, consumed by the menu screens.
    pressed(code) {
      if (keys.has(code)) {
        keys.delete(code);
        return true;
      }
      return false;
    },
  };
  return input;
}
