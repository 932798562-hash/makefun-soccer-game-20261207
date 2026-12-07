// The brains of everyone the human does not control: red teammates run into space
// and chase loose balls, blue opponents press the carrier and attack, and both
// goalkeepers guard their line and rush out when the ball comes close.

import { GOAL_CY, PITCH, PITCH_CX, PITCH_CY, TEAM_BLUE, TEAM_RED } from './config.js';

const CHASE_RADIUS = 260; // a blue outfielder this close to the ball hunts it
const SUPPORT_SHIFT = 0.35; // how far a formation slides toward the ball

function toward(p, tx, ty, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) { p.aiMoveX = 0; p.aiMoveY = 0; return; }
  const s = Math.min(1, dist / 60) * (speed ?? 1);
  p.aiMoveX = (dx / dist) * s;
  p.aiMoveY = (dy / dist) * s;
}

function holdSpot(p, hx, hy, ballX) {
  // A support spot: home position slid toward the ball so the shape stays compact.
  const tx = hx + (ballX - PITCH_CX) * SUPPORT_SHIFT * (p.team === TEAM_RED ? 1 : 1);
  toward(p, tx, hy, 0.8);
}

function moveGoalkeeper(p, ball, ownGoalX) {
  // Shuffle along the line tracking the ball, and rush out to clear a close loose ball.
  const lineX = ownGoalX + (ownGoalX < PITCH_CX ? 26 : -26);
  const ballClose = Math.hypot(ball.x - p.x, ball.y - p.y) < 170 && !ball.owner;
  if (ballClose) {
    toward(p, ball.x, ball.y, 1);
    p.aiSprint = true;
    return;
  }
  const targetY = Math.max(PITCH_CY - 55, Math.min(PITCH_CY + 55, ball.y));
  toward(p, lineX, targetY, 0.9);
  p.aiSprint = false;
}

function attackWithBall(p, ball, attackGoalX) {
  // The blue carrier dribbles at the red goal, veering away from the nearest red shirt.
  const dx = attackGoalX - p.x;
  const dy = GOAL_CY - p.y;
  const dist = Math.hypot(dx, dy) || 1;
  p.aiMoveX = dx / dist;
  p.aiMoveY = dy / dist;
  p.aiSprint = Math.hypot(ball.x - p.x, ball.y - p.y) < 40;
}

function defendWithoutBall(p, ball, s) {
  const isBlue = p.team === TEAM_BLUE;
  const dBall = Math.hypot(p.x - ball.x, p.y - ball.y);
  // The nearest outfielder presses the carrier; the rest hold their shape.
  let nearest = null;
  let nearestD = Infinity;
  for (const mate of s.players) {
    if (mate.team !== p.team || mate.role === 'GK') continue;
    const d = Math.hypot(mate.x - ball.x, mate.y - ball.y);
    if (d < nearestD) { nearestD = d; nearest = mate; }
  }
  if (p === nearest && dBall < CHASE_RADIUS * 2.2) {
    toward(p, ball.x, ball.y, 1);
    p.aiSprint = dBall > 90;
    return;
  }
  // Loose ball: the nearest player of either side runs to win it.
  if (!ball.owner && p === nearest) {
    toward(p, ball.x, ball.y, 1);
    p.aiSprint = dBall > 90;
    return;
  }
  holdSpot(p, p.homeX, p.homeY, ball.x);
  p.aiSprint = false;
}

function supportAttack(p, ball, s) {
  // Red teammates without the ball: push up into space ahead of it, staying onside-ish
  // by keeping a lane open toward the blue goal. The pass target sprints to meet
  // the ball instead of holding its lane.
  if (ball.passTarget === p && !ball.owner) {
    toward(p, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, 1);
    p.aiSprint = true;
    return;
  }
  const isBlue = p.team === TEAM_BLUE;
  const attackDir = isBlue ? -1 : 1;
  const ahead = ball.x + attackDir * 150;
  const laneY = p.homeY + (ball.y - PITCH_CY) * 0.3;
  if (!ball.owner) {
    toward(p, ball.x, ball.y, 0.9);
    p.aiSprint = false;
    return;
  }
  toward(p, Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, ahead)), laneY, 0.75);
  p.aiSprint = false;
}

/** Decide a move vector for every player except the human-controlled one. */
export function updateAiPlayers(s, dt) {
  const ball = s.ball;
  const controlled = s.players[s.controlled];
  for (const p of s.players) {
    if (p === controlled) continue;
    p.aiMoveX = 0;
    p.aiMoveY = 0;
    p.aiSprint = false;
    if (p.role === 'GK') {
      moveGoalkeeper(p, ball, p.team === TEAM_RED ? PITCH.x : PITCH.x + PITCH.w);
      continue;
    }
    if (ball.owner === p) {
      if (p.team === TEAM_BLUE) attackWithBall(p, ball, PITCH.x);
      else supportAttack(p, ball, s);
      continue;
    }
    const myTeamHasBall = ball.owner && ball.owner.team === p.team;
    if (myTeamHasBall) supportAttack(p, ball, s);
    else defendWithoutBall(p, ball, s);
  }
}
