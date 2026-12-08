// Lantern Cup Soccer — the browser loop: wires input, world, render and sound
// together and runs the match at a fixed timestep.

import { createMatch, PHASE, startMatch, stepMatch } from './world.js';
import { drawMatch, VIEW } from './render.js';
import { attachInputListeners, consumeEdgeTriggers, createInputState } from './input.js';
import { createSoundBank } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const input = createInputState();
attachInputListeners(canvas, input);
const sounds = createSoundBank();

let match = createMatch(20261207);
let lastPhase = match.phase;
let lastTimestamp = performance.now();

function handlePhaseChanges() {
  if (match.phase === PHASE.GOAL && lastPhase !== PHASE.GOAL) sounds.goalCheer();
  if (match.phase === PHASE.FULL_TIME && lastPhase !== PHASE.FULL_TIME) sounds.whistle(true);
  if (match.phase === PHASE.PLAYING && lastPhase === PHASE.KICKOFF) sounds.whistle(false);
  lastPhase = match.phase;
}

function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  const edge = consumeEdgeTriggers(input);

  if (edge.restartPressed && (match.phase === PHASE.FULL_TIME || match.phase === PHASE.TITLE)) {
    match = createMatch(20261207 + Math.floor(Math.random() * 1000));
    lastPhase = match.phase;
  }
  if (edge.enterPressed && match.phase === PHASE.TITLE) {
    startMatch(match);
    sounds.whistle(false);
  }

  const frameInput = {
    up: input.up,
    down: input.down,
    left: input.left,
    right: input.right,
    sprint: input.sprint,
    passPressed: edge.passPressed,
    shootPressed: edge.shootPressed,
    switchPressed: edge.switchPressed,
    aimX: input.aimX,
    aimY: input.aimY,
  };
  if (match.phase === PHASE.PLAYING || match.phase === PHASE.KICKOFF || match.phase === PHASE.GOAL) {
    stepMatch(match, dt, frameInput);
  }
  handlePhaseChanges();
  drawMatch(ctx, match);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
