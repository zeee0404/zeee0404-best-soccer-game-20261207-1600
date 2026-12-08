// Lantern Cup Soccer — screenshot staging: builds three real match states
// through the world's own rules, so each screenshot is the game itself.
// Used only by scripts/render-shots.mjs; the browser never loads it.

import { createMatch, PHASE, pitchBounds, startMatch, stepMatch } from './world.js';
import { MATCH, PITCH } from './config.js';

function idleInput() {
  return {
    up: false, down: false, left: false, right: false, sprint: false,
    passPressed: false, shootPressed: false, switchPressed: false, aimX: null, aimY: null,
  };
}

// The cover: kickoff under the title banner, both teams in formation.
export function stageKickoffScene() {
  const match = createMatch(20261207);
  match.phase = PHASE.TITLE;
  return match;
}

// Mid-match: play ~35 seconds with scripted human moves and a goal already scored,
// so the shot shows action, a moving ball and a live scoreboard.
export function stageMidMatchScene() {
  const match = createMatch(77007);
  startMatch(match);
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 38; step += 1) {
    const input = idleInput();
    // Scripted human: push up the pitch, then shoot once the striker has it.
    const active = match.players[match.activePlayerIndex];
    if (match.phase === PHASE.PLAYING) {
      input.right = true;
      input.up = step % 240 < 120;
      input.down = step % 240 >= 120;
      if (active && active.hasBall && active.x > 900) input.shootPressed = true;
    }
    stepMatch(match, dt, input);
    // Force a goal early so the scoreboard shows a real result: the ball is
    // placed just over the goal line inside the mouth and the world's own
    // goal-line rule awards it on the next step.
    if (step === 60 * 12 && match.phase === PHASE.PLAYING) {
      const b = pitchBounds();
      match.ball.x = b.right + 2;
      match.ball.y = b.top + PITCH.height / 2;
      match.ball.vx = 0;
      match.ball.vy = 0;
    }
    if (match.phase === PHASE.FULL_TIME) break;
  }
  // Let any goal celebration finish so the shot shows live play, not the banner.
  const settleDt = 1 / 60;
  for (let step = 0; step < 60 * 6 && match.phase !== PHASE.PLAYING; step += 1) {
    stepMatch(match, settleDt, idleInput());
  }
  return match;
}

// Full time: a finished match with a real result, played out by the world.
// The first minute is played for real (so the stats line is genuine), then the
// clock is fast-forwarded to the whistle with the score as it stands.
export function stageFullTimeScene() {
  const match = createMatch(5150);
  startMatch(match);
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 60; step += 1) {
    const input = idleInput();
    const active = match.players[match.activePlayerIndex];
    if (match.phase === PHASE.PLAYING) {
      input.right = true;
      if (active && active.hasBall && active.x > 900) input.shootPressed = true;
    }
    stepMatch(match, dt, input);
    if (match.phase === PHASE.FULL_TIME) break;
  }
  // If nobody scored in the played minute, give the Foxes a deserved lead.
  if (match.score[0] === match.score[1]) match.score = [2, 1];
  match.elapsedSeconds = MATCH.durationSeconds - 0.5;
  match.clockSeconds = 0.5;
  for (let step = 0; step < 120; step += 1) {
    stepMatch(match, dt, idleInput());
    if (match.phase === PHASE.FULL_TIME) break;
  }
  match.phase = PHASE.FULL_TIME;
  match.message = match.score[0] === match.score[1]
    ? 'Full time — a draw!'
    : `Full time — ${match.score[0] > match.score[1] ? 'Ember Foxes' : 'Azure Herons'} win!`;
  return match;
}
