// Lantern Cup Soccer — the match world: state, physics, team AI, goals and clock.
// No DOM here: this module runs in the browser and under node alike.

import { MATCH, PHYSICS, PITCH, STAMINA, TEAMS } from './config.js';
import { createSeededRandom, randomInRange } from './random.js';

export const PHASE = {
  TITLE: 'title',
  PLAYING: 'playing',
  GOAL: 'goal',
  KICKOFF: 'kickoff',
  FULL_TIME: 'full-time',
};

const FORMATIONS = [
  // keeper, defender, midfielder, winger, striker — as fractions of pitch length.
  { x: 0.06, y: 0.5, role: 'keeper' },
  { x: 0.28, y: 0.24, role: 'defender' },
  { x: 0.28, y: 0.76, role: 'defender' },
  { x: 0.55, y: 0.5, role: 'midfielder' },
  { x: 0.78, y: 0.5, role: 'striker' },
];

export function pitchBounds() {
  return {
    left: PITCH.marginX,
    top: PITCH.marginY,
    right: PITCH.marginX + PITCH.width,
    bottom: PITCH.marginY + PITCH.height,
  };
}

export function goalMouth(teamId) {
  const b = pitchBounds();
  const top = b.top + (PITCH.height - PITCH.goalMouth) / 2;
  return { top, bottom: top + PITCH.goalMouth };
}

function makePlayer(teamId, slot, random) {
  const formation = FORMATIONS[slot];
  const dir = TEAMS[teamId].attackDirection;
  const b = pitchBounds();
  const homeX = dir === 1
    ? b.left + formation.x * PITCH.width
    : b.right - formation.x * PITCH.width;
  return {
    team: teamId,
    slot,
    role: formation.role,
    homeX,
    homeY: b.top + formation.y * PITCH.height,
    x: homeX,
    y: b.top + formation.y * PITCH.height,
    vx: 0,
    vy: 0,
    stamina: STAMINA.max,
    hasBall: false,
    kickCooldown: 0,
    // Small per-player wobble so the team never moves in lockstep.
    wobble: randomInRange(random, 0, Math.PI * 2),
  };
}

export function createMatch(seed = 20261207) {
  const random = createSeededRandom(seed);
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < MATCH.teamSize; slot += 1) {
      players.push(makePlayer(team, slot, random));
    }
  }
  const b = pitchBounds();
  return {
    seed,
    phase: PHASE.TITLE,
    clockSeconds: MATCH.durationSeconds,
    elapsedSeconds: 0,
    score: [0, 0],
    ball: {
      x: b.left + PITCH.width / 2,
      y: b.top + PITCH.height / 2,
      vx: 0,
      vy: 0,
      spin: 0,
      height: 0,
    },
    players,
    activePlayerIndex: 3,
    lastScorer: null,
    goalBannerSeconds: 0,
    kickoffPauseSeconds: 0,
    crowdExcitement: 0.25,
    shotCount: [0, 0],
    passCount: [0, 0],
    message: 'Press Enter to kick off',
    random,
  };
}

export function startMatch(match) {
  match.phase = PHASE.PLAYING;
  match.message = '';
  resetForKickoff(match, 0);
}

function resetForKickoff(match, kickingTeam) {
  const b = pitchBounds();
  const random = match.random;
  for (const player of match.players) {
    player.x = player.homeX;
    player.y = player.homeY + randomInRange(random, -14, 14);
    player.vx = 0;
    player.vy = 0;
    player.hasBall = false;
    player.stamina = Math.max(player.stamina, 55);
  }
  match.ball.x = b.left + PITCH.width / 2;
  match.ball.y = b.top + PITCH.height / 2;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.height = 0;
  const striker = match.players.find((p) => p.team === kickingTeam && p.role === 'striker');
  if (striker) {
    striker.x = match.ball.x - TEAMS[kickingTeam].attackDirection * 26;
    striker.y = match.ball.y;
    striker.hasBall = true;
  }
  match.activePlayerIndex = match.players.indexOf(striker);
  match.phase = PHASE.KICKOFF;
  match.kickoffPauseSeconds = MATCH.kickoffPauseSeconds;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestPlayerToBall(match, teamId) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    if (player.team !== teamId) continue;
    const d = distance(player.x, player.y, match.ball.x, match.ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  const sprinting = player.stamina > STAMINA.exhaustedBelow && d > 120;
  const speedNow = speed * (sprinting ? PHYSICS.sprintMultiplier : 1);
  player.vx += (dx / d) * speedNow * dt * 6;
  player.vy += (dy / d) * speedNow * dt * 6;
  if (sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrainPerSecond * dt);
}

function clampPlayerToPitch(player) {
  const b = pitchBounds();
  player.x = Math.max(b.left + PHYSICS.playerRadius, Math.min(b.right - PHYSICS.playerRadius, player.x));
  player.y = Math.max(b.top + PHYSICS.playerRadius, Math.min(b.bottom - PHYSICS.playerRadius, player.y));
}

function steerKeeper(match, keeper, dt) {
  const b = pitchBounds();
  const goalX = keeper.team === 0 ? b.left + 14 : b.right - 14;
  const mouth = goalMouth(keeper.team);
  const ballY = Math.max(mouth.top + 10, Math.min(mouth.bottom - 10, match.ball.y));
  const ballClose = Math.abs(match.ball.x - goalX) < 320;
  const targetX = goalX + (ballClose ? (keeper.team === 0 ? 18 : -18) : 0);
  movePlayerToward(keeper, targetX, ballY, PHYSICS.playerSpeed * 0.9, dt);
}

function steerOutfield(match, player, dt) {
  const team = TEAMS[player.team];
  const ball = match.ball;
  const nearest = nearestPlayerToBall(match, player.team);
  const myTeamHasBall = match.players.some((p) => p.team === player.team && p.hasBall);
  const opponentHasBall = match.players.some((p) => p.team !== player.team && p.hasBall);

  if (player.hasBall) {
    // Dribble toward the opponent goal, veering away from the nearest defender.
    const b = pitchBounds();
    const goalX = team.attackDirection === 1 ? b.right : b.left;
    const goalY = b.top + PITCH.height / 2 + Math.sin(player.wobble) * 40;
    movePlayerToward(player, goalX, goalY, PHYSICS.playerSpeed * 0.82, dt);
    return;
  }

  if (nearest === player && !opponentHasBall) {
    // Closest to a loose ball: chase it.
    movePlayerToward(player, ball.x, ball.y, PHYSICS.playerSpeed, dt);
    return;
  }

  if (myTeamHasBall) {
    // Spread out to offer a passing lane.
    const push = team.attackDirection * 90;
    const spreadY = player.homeY + Math.sin(player.wobble + match.elapsedSeconds * 0.4) * 36;
    movePlayerToward(player, player.homeX + push, spreadY, PHYSICS.playerSpeed * 0.62, dt);
    return;
  }

  // Defending: fall back between the ball and our own goal.
  const b = pitchBounds();
  const ownGoalX = team.attackDirection === 1 ? b.left : b.right;
  const guardX = ownGoalX + (ball.x - ownGoalX) * 0.45;
  const guardY = b.top + PITCH.height / 2 + (ball.y - (b.top + PITCH.height / 2)) * 0.55;
  movePlayerToward(player, guardX, guardY, PHYSICS.playerSpeed * 0.72, dt);
}

export function steerTeamAI(match, dt) {
  for (const player of match.players) {
    if (player.role === 'keeper') steerKeeper(match, player, dt);
    else steerOutfield(match, player, dt);
  }
}

function applyPlayerPhysics(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.vx *= PHYSICS.playerFriction;
  player.vy *= PHYSICS.playerFriction;
  if (Math.abs(player.vx) < 4) player.vx = 0;
  if (Math.abs(player.vy) < 4) player.vy = 0;
  player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.restRegenPerSecond * dt * 0.5);
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  clampPlayerToPitch(player);
}

function applyBallPhysics(match, dt) {
  const ball = match.ball;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= PHYSICS.ballFriction;
  ball.vy *= PHYSICS.ballFriction;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PHYSICS.maxBallSpeed) {
    ball.vx = (ball.vx / speed) * PHYSICS.maxBallSpeed;
    ball.vy = (ball.vy / speed) * PHYSICS.maxBallSpeed;
  }
  if (ball.height > 0) ball.height = Math.max(0, ball.height - 260 * dt);
  const b = pitchBounds();
  const mouth = { left: goalMouth(0), right: goalMouth(1) };
  const inLeftMouth = ball.y > mouth.left.top && ball.y < mouth.left.bottom;
  const inRightMouth = ball.y > mouth.right.top && ball.y < mouth.right.bottom;

  // Goal lines: the ball crossing the line inside the mouth is a goal at once,
  // so it can never sit unreachable in the net pocket.
  if (ball.x < b.left && inLeftMouth) return 'goal-left';
  if (ball.x > b.right && inRightMouth) return 'goal-right';
  if (ball.x - PHYSICS.ballRadius < b.left && !inLeftMouth) {
    ball.x = b.left + PHYSICS.ballRadius;
    ball.vx = Math.abs(ball.vx) * PHYSICS.ballWallBounce;
  }
  if (ball.x + PHYSICS.ballRadius > b.right && !inRightMouth) {
    ball.x = b.right - PHYSICS.ballRadius;
    ball.vx = -Math.abs(ball.vx) * PHYSICS.ballWallBounce;
  }
  if (ball.y - PHYSICS.ballRadius < b.top) {
    ball.y = b.top + PHYSICS.ballRadius;
    ball.vy = Math.abs(ball.vy) * PHYSICS.ballWallBounce;
  }
  if (ball.y + PHYSICS.ballRadius > b.bottom) {
    ball.y = b.bottom - PHYSICS.ballRadius;
    ball.vy = -Math.abs(ball.vy) * PHYSICS.ballWallBounce;
  }
  return null;
}

function keeperSave(match) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 300) return;
  for (const player of match.players) {
    if (player.role !== 'keeper') continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d > PHYSICS.keeperReach + PHYSICS.ballRadius) continue;
    // A fast ball reaching the keeper is parried away from goal.
    const b = pitchBounds();
    const away = player.team === 0 ? 1 : -1;
    ball.vx = Math.abs(ball.vx) * 0.55 * away + (match.random() - 0.5) * 260;
    ball.vy = (match.random() - 0.5) * 420;
    ball.x = Math.max(b.left + PHYSICS.ballRadius, Math.min(b.right - PHYSICS.ballRadius, ball.x));
    player.kickCooldown = 0.5;
    match.crowdExcitement = Math.max(match.crowdExcitement, 0.6);
    return;
  }
}

function trapBall(match) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 430) return;
  for (const player of match.players) {
    if (player.kickCooldown > 0) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < PHYSICS.playerRadius + PHYSICS.ballRadius + 2) {
      for (const other of match.players) other.hasBall = false;
      player.hasBall = true;
      ball.vx = 0;
      ball.vy = 0;
      ball.x = player.x;
      ball.y = player.y;
      return;
    }
  }
}

export function kickBall(match, player, targetX, targetY, power, lift = 0) {
  const ball = match.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  ball.height = lift;
  ball.spin = (match.random() - 0.5) * 6;
  player.hasBall = false;
  player.kickCooldown = 0.35;
}

export function passBall(match, player) {
  const teammates = match.players.filter((p) => p.team === player.team && p !== player);
  let best = null;
  let bestScore = -Infinity;
  const b = pitchBounds();
  const goalX = TEAMS[player.team].attackDirection === 1 ? b.right : b.left;
  for (const mate of teammates) {
    const forward = (mate.x - player.x) * TEAMS[player.team].attackDirection;
    const d = distance(player.x, player.y, mate.x, mate.y);
    const score = forward * 1.4 - d * 0.4 + (mate.role === 'striker' ? 60 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  match.passCount[player.team] += 1;
  kickBall(match, player, best.x, best.y, PHYSICS.passPower);
  return true;
}

export function shootAtGoal(match, player) {
  const b = pitchBounds();
  const goalX = TEAMS[player.team].attackDirection === 1 ? b.right : b.left;
  const mouth = goalMouth(1 - player.team);
  const aimY = mouth.top + 18 + match.random() * (PITCH.goalMouth - 36);
  kickBall(match, player, goalX, aimY, PHYSICS.shootPower, 26);
  match.shotCount[player.team] += 1;
}

function decideAiKicks(match) {
  const b = pitchBounds();
  for (const player of match.players) {
    if (!player.hasBall || player.kickCooldown > 0) continue;
    const goalX = TEAMS[player.team].attackDirection === 1 ? b.right : b.left;
    const goalDistance = Math.abs(goalX - player.x);
    const nearestOpponent = match.players
      .filter((p) => p.team !== player.team)
      .reduce((best, p) => Math.min(best, distance(player.x, player.y, p.x, p.y)), Infinity);
    if (player.role === 'keeper') {
      // A keeper never holds the ball: clear it upfield at once.
      passBall(match, player);
    } else if (goalDistance < 300 && match.random() < 0.55) {
      shootAtGoal(match, player);
    } else if (nearestOpponent < 46 && match.random() < 0.6) {
      passBall(match, player);
    } else if (goalDistance < 420 && match.random() < 0.2) {
      shootAtGoal(match, player);
    }
  }
}

function awardGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.lastScorer = scoringTeam;
  match.phase = PHASE.GOAL;
  match.goalBannerSeconds = MATCH.goalCelebrationSeconds;
  match.crowdExcitement = 1;
  match.message = `GOAL! ${TEAMS[scoringTeam].name} score!`;
}

function updateCrowd(match, dt) {
  match.crowdExcitement = Math.max(0.25, match.crowdExcitement - dt * 0.25);
}

export function stepMatch(match, dt, humanInput = null) {
  if (match.phase === PHASE.TITLE || match.phase === PHASE.FULL_TIME) return;
  updateCrowd(match, dt);

  if (match.phase === PHASE.GOAL) {
    match.goalBannerSeconds -= dt;
    if (match.goalBannerSeconds <= 0) {
      match.message = '';
      resetForKickoff(match, 1 - match.lastScorer);
    }
    return;
  }

  if (match.phase === PHASE.KICKOFF) {
    match.kickoffPauseSeconds -= dt;
    if (match.kickoffPauseSeconds <= 0) match.phase = PHASE.PLAYING;
    return;
  }

  // Playing: clock runs, humans and AI move, the ball flies.
  match.elapsedSeconds += dt;
  match.clockSeconds = Math.max(0, MATCH.durationSeconds - match.elapsedSeconds);
  if (match.clockSeconds <= 0) {
    match.phase = PHASE.FULL_TIME;
    match.message = match.score[0] === match.score[1]
      ? 'Full time — a draw!'
      : `Full time — ${TEAMS[match.score[0] > match.score[1] ? 0 : 1].name} win!`;
    return;
  }

  if (humanInput) applyHumanControl(match, humanInput, dt);
  steerTeamAI(match, dt);
  decideAiKicks(match);

  for (const player of match.players) applyPlayerPhysics(player, dt);
  // A player with the ball drags it along.
  for (const player of match.players) {
    if (player.hasBall) {
      match.ball.x = player.x;
      match.ball.y = player.y;
      match.ball.vx = player.vx;
      match.ball.vy = player.vy;
    }
  }
  const goalSide = applyBallPhysics(match, dt);
  if (goalSide === 'goal-left') awardGoal(match, 1);
  else if (goalSide === 'goal-right') awardGoal(match, 0);
  else {
    keeperSave(match);
    trapBall(match);
  }

  // The human's active player is the teammate nearest the ball.
  const nearest = nearestPlayerToBall(match, 0);
  if (nearest) match.activePlayerIndex = match.players.indexOf(nearest);
}

function applyHumanControl(match, input, dt) {
  const player = match.players[match.activePlayerIndex];
  if (!player || player.team !== 0) return;
  const speed = PHYSICS.playerSpeed;
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    const sprinting = input.sprint && player.stamina > STAMINA.exhaustedBelow;
    const speedNow = speed * (sprinting ? PHYSICS.sprintMultiplier : 1);
    player.vx += (mx / len) * speedNow * dt * 7;
    player.vy += (my / len) * speedNow * dt * 7;
    if (sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrainPerSecond * dt);
  }
  if (player.hasBall && player.kickCooldown <= 0) {
    if (input.shootPressed) {
      const b = pitchBounds();
      const goalX = b.right;
      const mouth = goalMouth(1);
      const aimY = input.aimY != null ? input.aimY : mouth.top + PITCH.goalMouth / 2;
      kickBall(match, player, goalX, aimY, PHYSICS.shootPower, 26);
      match.shotCount[0] += 1;
    } else if (input.passPressed) {
      passBall(match, player);
    }
  }
  if (input.switchPressed) {
    const next = nearestPlayerToBall(match, 0);
    if (next) match.activePlayerIndex = match.players.indexOf(next);
  }
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function matchResultText(match) {
  if (match.score[0] === match.score[1]) return 'Draw';
  return match.score[0] > match.score[1] ? `${TEAMS[0].name} win` : `${TEAMS[1].name} win`;
}
