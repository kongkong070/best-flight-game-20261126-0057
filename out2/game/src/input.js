// Keyboard and mouse input: pitch, roll, throttle, autopilot, mute, restart.
// Keys are read as a live state object each frame, so holding a key steers.

export function createInput() {
  const keys = new Set();
  const input = {
    pitch: 0,   // -1 (nose down) .. +1 (nose up)
    roll: 0,    // -1 (left) .. +1 (right)
    throttleUp: false,
    throttleDown: false,
    autopilot: false,
    muted: false,
    mouseX: 0,  // -1..1 look offset from mouse position
    mouseY: 0,
    onStart: null,
    onRestart: null,
    onToggleAutopilot: null,
    onToggleMute: null,
  };

  const KEYMAP = {
    KeyW: 'pitchUp', ArrowUp: 'pitchUp',
    KeyS: 'pitchDown', ArrowDown: 'pitchDown',
    KeyA: 'rollLeft', ArrowLeft: 'rollLeft',
    KeyD: 'rollRight', ArrowRight: 'rollRight',
    ShiftLeft: 'thrUp', ShiftRight: 'thrUp',
    ControlLeft: 'thrDown', ControlRight: 'thrDown',
  };

  function refresh() {
    const up = keys.has('pitchUp');
    const down = keys.has('pitchDown');
    input.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    const left = keys.has('rollLeft');
    const right = keys.has('rollRight');
    input.roll = (right ? 1 : 0) - (left ? 1 : 0);
    input.throttleUp = keys.has('thrUp');
    input.throttleDown = keys.has('thrDown');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && input.onStart) input.onStart();
    if (e.code === 'KeyR' && input.onRestart) input.onRestart();
    if (e.code === 'KeyP' && input.onToggleAutopilot) input.onToggleAutopilot();
    if (e.code === 'KeyM' && input.onToggleMute) input.onToggleMute();
    if (KEYMAP[e.code]) {
      keys.add(KEYMAP[e.code]);
      e.preventDefault();
      refresh();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) {
      keys.delete(KEYMAP[e.code]);
      refresh();
    }
  });
  window.addEventListener('blur', () => { keys.clear(); refresh(); });
  window.addEventListener('mousemove', (e) => {
    input.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    input.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  });

  // Touch: left half steers, right half is throttle.
  let touchId = null;
  window.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (touchId === null) {
        touchId = t.identifier;
        input.touchStartX = t.clientX;
        input.touchStartY = t.clientY;
      }
    }
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchId) {
        input.roll = Math.max(-1, Math.min(1, (t.clientX - input.touchStartX) / 90));
        input.pitch = Math.max(-1, Math.min(1, (input.touchStartY - t.clientY) / 90));
      }
    }
  }, { passive: true });
  window.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchId) {
        touchId = null;
        input.roll = 0;
        input.pitch = 0;
      }
    }
  }, { passive: true });

  return input;
}
