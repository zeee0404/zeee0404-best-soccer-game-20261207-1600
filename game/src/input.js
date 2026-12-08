// Lantern Cup Soccer — keyboard and mouse input for the browser.
// Produces a plain input snapshot the world reads each frame; edge-triggered
// actions (pass, shoot, switch) are consumed once by the game loop.

export function createInputState() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    passPressed: false,
    shootPressed: false,
    switchPressed: false,
    enterPressed: false,
    restartPressed: false,
    aimX: null,
    aimY: null,
    mouseX: null,
    mouseY: null,
  };
}

const KEY_MAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

export function attachInputListeners(canvas, input) {
  function onKeyDown(event) {
    const field = KEY_MAP[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      input.passPressed = true;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      input.enterPressed = true;
    } else if (event.code === 'KeyR') {
      input.restartPressed = true;
    } else if (event.code === 'Tab') {
      input.switchPressed = true;
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const field = KEY_MAP[event.code];
    if (field) input[field] = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    input.aimX = input.mouseX;
    input.aimY = input.mouseY;
    input.shootPressed = true;
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
}

export function consumeEdgeTriggers(input) {
  const edge = {
    passPressed: input.passPressed,
    shootPressed: input.shootPressed,
    switchPressed: input.switchPressed,
    enterPressed: input.enterPressed,
    restartPressed: input.restartPressed,
  };
  input.passPressed = false;
  input.shootPressed = false;
  input.switchPressed = false;
  input.enterPressed = false;
  input.restartPressed = false;
  return edge;
}
