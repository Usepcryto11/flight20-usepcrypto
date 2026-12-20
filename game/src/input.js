// Sayap Pagi input: keyboard flight controls plus gentle mouse steering and click-to-drop.
// Keys: W/S throttle, arrows pitch/bank, A/D bank, Space drop, P pause, M mute, R restart.

export function createPilotInput(canvas, handlers) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0.5,
    mouseY: 0.5,
    mouseActiveUntil: 0,
    /** Combined roll/pitch/throttle for this frame, keyboard first, mouse as a gentle trim. */
    readFlightControls(now) {
      let roll = 0;
      let pitch = 0;
      let throttleDelta = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;
      if (keys.has('ArrowUp')) pitch += 1;
      if (keys.has('ArrowDown')) pitch -= 1;
      if (keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 0.85;
      if (keys.has('KeyS') || keys.has('ControlLeft') || keys.has('ControlRight')) throttleDelta -= 0.85;
      if (roll === 0 && pitch === 0 && now < input.mouseActiveUntil) {
        roll = Math.max(-1, Math.min(1, (input.mouseX - 0.5) * 2.6));
        pitch = Math.max(-1, Math.min(1, (0.46 - input.mouseY) * 2.4));
        if (Math.abs(roll) < 0.08) roll = 0;
        if (Math.abs(pitch) < 0.08) pitch = 0;
      }
      return { roll, pitch, throttleDelta };
    },
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) handlers.onKeyPress(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) / rect.width;
    input.mouseY = (event.clientY - rect.top) / rect.height;
    input.mouseActiveUntil = performance.now() / 1000 + 2.5;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onCanvasClick(x, y);
  });

  return input;
}
