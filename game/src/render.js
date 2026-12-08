// Lantern Cup Soccer — the renderer: draws the whole match on a 2D canvas.
// Pure canvas-2d calls only, no DOM access, so the same code renders in the
// browser and under node for the screenshots.

import { PHYSICS, PITCH, TEAMS } from './config.js';
import { PHASE, formatClock, goalMouth, matchResultText, pitchBounds } from './world.js';

export const VIEW = { width: 1280, height: 720 };

function drawPitch(ctx) {
  const b = pitchBounds();
  // Mown stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#2a9c46';
    ctx.fillRect(b.left + (i * PITCH.width) / 10, b.top, PITCH.width / 10, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(b.left, b.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(b.left + PITCH.width / 2, b.top);
  ctx.lineTo(b.left + PITCH.width / 2, b.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(b.left + PITCH.width / 2, b.top + PITCH.height / 2, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.left + PITCH.width / 2, b.top + PITCH.height / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? b.left : b.right - PITCH.penaltyDepth;
    ctx.strokeRect(x0, b.top + (PITCH.height - PITCH.penaltyWidth) / 2, PITCH.penaltyDepth, PITCH.penaltyWidth);
    const smallDepth = 52;
    const smallWidth = 170;
    const sx = side === 0 ? b.left : b.right - smallDepth;
    ctx.strokeRect(sx, b.top + (PITCH.height - smallWidth) / 2, smallDepth, smallWidth);
    // Penalty spot.
    const spotX = side === 0 ? b.left + 82 : b.right - 82;
    ctx.beginPath();
    ctx.arc(spotX, b.top + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? b.left : b.right;
    for (const cy of [b.top, b.bottom]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawCrowd(ctx, match) {
  const excitement = match.crowdExcitement;
  const bounce = excitement > 0.7 ? 6 : 2;
  ctx.fillStyle = '#1d3a24';
  ctx.fillRect(0, 0, VIEW.width, PITCH.marginY - 14);
  ctx.fillRect(0, PITCH.marginY + PITCH.height + 14, VIEW.width, VIEW.height - PITCH.marginY - PITCH.height - 14);
  const colors = ['#ffd166', '#ef476f', '#f8f9fa', '#06d6a0', '#ff9f1c', '#c77dff'];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 64; col += 1) {
      const x = 14 + col * 20 + (row % 2) * 10;
      const y = 16 + row * 22 + Math.sin((col + match.elapsedSeconds * 6) * 0.7) * bounce * excitement;
      ctx.fillStyle = colors[(col + row * 7) % colors.length];
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 64; col += 1) {
      const x = 14 + col * 20 + (row % 2) * 10;
      const y = PITCH.marginY + PITCH.height + 30 + row * 22;
      ctx.fillStyle = colors[(col * 3 + row * 5) % colors.length];
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGoals(ctx) {
  const b = pitchBounds();
  for (const side of [0, 1]) {
    const mouth = goalMouth(side);
    const x = side === 0 ? b.left - PITCH.goalDepth : b.right;
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(x, mouth.top, PITCH.goalDepth, PITCH.goalMouth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(120,120,120,0.8)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + (i * PITCH.goalDepth) / 6, mouth.top);
      ctx.lineTo(x + (i * PITCH.goalDepth) / 6, mouth.bottom);
      ctx.stroke();
    }
    for (let i = 1; i < 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x, mouth.top + (i * PITCH.goalMouth) / 8);
      ctx.lineTo(x + PITCH.goalDepth, mouth.top + (i * PITCH.goalMouth) / 8);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    const postX = side === 0 ? b.left - 3 : b.right - 3;
    ctx.fillRect(postX, mouth.top - 4, 6, 8);
    ctx.fillRect(postX, mouth.bottom - 4, 6, 8);
  }
}

function drawPlayer(ctx, match, player, index) {
  const team = TEAMS[player.team];
  const isActive = index === match.activePlayerIndex && match.phase !== PHASE.TITLE;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PHYSICS.playerRadius + 3, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Active-player ring.
  if (isActive) {
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PHYSICS.playerRadius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: kit circle with a number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PHYSICS.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.slot + 1), player.x, player.y + 1);
  // Stamina bar above the active player.
  if (isActive) {
    const w = 40;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(player.x - w / 2, player.y - PHYSICS.playerRadius - 14, w, 6);
    ctx.fillStyle = player.stamina > 30 ? '#7CFC00' : '#ff5a5a';
    ctx.fillRect(player.x - w / 2, player.y - PHYSICS.playerRadius - 14, (w * player.stamina) / 100, 6);
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  const lift = ball.height;
  const shadowScale = Math.max(0.4, 1 - lift / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + PHYSICS.ballRadius + 2, PHYSICS.ballRadius * shadowScale, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, PHYSICS.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3.5, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + ball.spin;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Motion trail when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 350) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 34, by - (ball.vy / speed) * 34);
    ctx.lineTo(ball.x, by);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, match) {
  const b = pitchBounds();
  const boardW = 460;
  const boardH = 72;
  const x = (VIEW.width - boardW) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(10,20,14,0.92)';
  roundRect(ctx, x, y, boardW, boardH, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, boardW, boardH, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('FOX', x + 52, y + 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, x + boardW / 2, y + 27);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('HER', x + boardW - 52, y + 26);
  // Clock chip at the bottom of the board.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(formatClock(match.clockSeconds), x + boardW / 2, y + 58);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCenterBanner(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, VIEW.height / 2 - 92, VIEW.width, 184);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText(subtitle, VIEW.width / 2, VIEW.height / 2 + 34);
}

function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, VIEW.height - 30, VIEW.width, 30);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '17px sans-serif';
  ctx.fillText(
    'WASD / arrows — move   ·   Space — pass   ·   Click / Shift — shoot toward the mouse   ·   Tab — switch player   ·   R — restart',
    VIEW.width / 2,
    VIEW.height - 15,
  );
}

export function drawMatch(ctx, match) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, match);
  drawPitch(ctx);
  drawGoals(ctx);
  // The ball is drawn after the players so it stays visible at the carrier's feet.
  match.players.forEach((player, index) => drawPlayer(ctx, match, player, index));
  drawBall(ctx, match);
  drawScoreboard(ctx, match);

  if (match.phase === PHASE.TITLE) {
    drawCenterBanner(ctx, 'LANTERN CUP', 'Ember Foxes vs Azure Herons — press Enter to kick off');
    drawControlsHint(ctx);
  } else if (match.phase === PHASE.GOAL) {
    drawCenterBanner(ctx, 'GOAL!', `${TEAMS[match.lastScorer].name} score — ${match.score[0]}–${match.score[1]}`);
  } else if (match.phase === PHASE.FULL_TIME) {
    drawCenterBanner(ctx, 'FULL TIME', `${matchResultText(match)}  ·  ${match.score[0]}–${match.score[1]}  ·  press R to play again`);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Shots ${match.shotCount[0]}–${match.shotCount[1]}   ·   Passes ${match.passCount[0]}–${match.passCount[1]}`,
      VIEW.width / 2,
      VIEW.height / 2 + 74,
    );
  } else {
    drawControlsHint(ctx);
  }
}
