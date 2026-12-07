// The match state and its rules: players, the ball, goals, throw-ins, the clock,
// kickoffs and the full-time whistle. No drawing and no input handling live here;
// ai.js decides where the uncontrolled players run, render.js paints the state.

import {
  BALL_FRICTION, BALL_RADIUS, BLUE_FORMATION, GOAL_BOTTOM, GOAL_CY, GOAL_DEPTH,
  GOAL_TOP, GK_SPEED, MATCH_SECONDS, PASS_SPEED, PITCH, PITCH_CX, PITCH_CY,
  PLAYER_RADIUS, RED_FORMATION, SHOT_LIFT, SHOT_SPEED, SPRINT_SPEED, STEP,
  TEAM_BLUE, TEAM_RED, WALK_SPEED,
} from './config.js';
import { updateAiPlayers } from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_STEAL = 8;

// Phases of a match: kickoff freeze, open play, goal celebration, full time.
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const KICKOFF_FREEZE = 0.9; // seconds the teams stand still after a kickoff
const GOAL_CELEBRATION = 2.6; // seconds the goal banner and cheering crowd stay up
const RESTART_FREEZE = 0.6; // seconds after a throw-in before play resumes
const TRAP_SPEED = 520; // a ball slower than this can be trapped on contact
const STEAL_RADIUS = 24; // an opponent this close to the carrier can win the ball
const STEAL_CHANCE = 0.012; // per frame, per pressing opponent

function makePlayer(team, index, spot) {
  return {
    team,
    num: index + 1,
    role: spot.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    face: team === TEAM_RED ? 0 : Math.PI, // red faces right, blue faces left
    stamina: 100,
    tackleCd: 0,
    aiMoveX: 0,
    aiMoveY: 0,
    aiSprint: false,
    homeX: spot.x,
    homeY: spot.y,
  };
}

function clampToPitch(p, margin) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

export function createWorld() {
  const state = {
    phase: PHASE_KICKOFF,
    timeLeft: MATCH_SECONDS,
    scoreRed: 0,
    scoreBlue: 0,
    players: [],
    ball: { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: TEAM_RED },
    controlled: 4, // index into players[]; the red forward starts with the ball
    freeze: KICKOFF_FREEZE,
    celebrate: 0,
    celebrateText: '',
    kickoffTeam: TEAM_RED,
    excitement: 0, // 0..1, how wildly the crowd is jumping
    events: 0,
  };
  const world = { state };
  world.reset = () => resetMatch(world);
  world.step = (dt, dir, actions, click) => stepWorld(world, dt, dir, actions, click);
  world.kickoff = (team) => startKickoff(world, team);
  resetMatch(world);
  return world;
}

function resetMatch(world) {
  const s = world.state;
  s.phase = PHASE_KICKOFF;
  s.timeLeft = MATCH_SECONDS;
  s.scoreRed = 0;
  s.scoreBlue = 0;
  s.players = [
    ...RED_FORMATION.map((spot, i) => makePlayer(TEAM_RED, i, spot)),
    ...BLUE_FORMATION.map((spot, i) => makePlayer(TEAM_BLUE, i, spot)),
  ];
  s.ball = { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: TEAM_RED };
  s.kickoffTeam = TEAM_RED;
  s.controlled = 4;
  s.freeze = KICKOFF_FREEZE;
  s.celebrate = 0;
  s.celebrateText = '';
  s.excitement = 0;
  placeKickoff(s, TEAM_RED);
}

function placeKickoff(s, team) {
  // Both teams walk back to formation; the kicking team's forward takes the centre spot.
  s.players.forEach((p) => { p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.stamina = 100; });
  const kicker = s.players.find((p) => p.team === team && p.role === 'FW');
  kicker.x = PITCH_CX;
  kicker.y = PITCH_CY;
  kicker.face = team === TEAM_RED ? 0 : Math.PI;
  s.ball.x = PITCH_CX;
  s.ball.y = PITCH_CY;
  s.ball.z = 0;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.vz = 0;
  s.ball.owner = kicker;
  s.ball.lastTouch = team;
  s.controlled = s.players.indexOf(kicker);
  s.phase = PHASE_KICKOFF;
  s.freeze = KICKOFF_FREEZE;
}

function startKickoff(world, team) {
  const s = world.state;
  s.kickoffTeam = team;
  placeKickoff(s, team);
}

function teamOf(s, team) {
  return s.players.filter((p) => p.team === team);
}

function nearestPlayer(s, x, y, team, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of s.players) {
    if (team && p.team !== team) continue;
    if (exclude && p === exclude) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function updateControlled(s) {
  const ball = s.ball;
  if (ball.owner && ball.owner.team === TEAM_RED) {
    s.controlled = s.players.indexOf(ball.owner);
    return;
  }
  // No red player has the ball: control the red outfielder nearest to it.
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[i];
    if (p.team !== TEAM_RED || p.role === 'GK') continue;
    const d = (p.x - ball.x) ** 2 + (p.y - ball.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best !== null) s.controlled = best;
}

function passLaneClearance(s, fromX, fromY, toX, toY, team) {
  // The closest an opponent gets to the pass line: a pass through a crowd is cut out.
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len2 = dx * dx + dy * dy || 1;
  let worst = Infinity;
  for (const opp of s.players) {
    if (opp.team === team) continue;
    let t = ((opp.x - fromX) * dx + (opp.y - fromY) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(opp.x - (fromX + dx * t), opp.y - (fromY + dy * t));
    if (d < worst) worst = d;
  }
  return worst;
}

function passBall(s, dirX, dirY) {
  const ball = s.ball;
  const carrier = ball.owner;
  if (!carrier) return false;
  let dirLen = Math.hypot(dirX, dirY);
  if (dirLen < 0.1) { dirX = carrier.team === TEAM_RED ? 1 : -1; dirY = 0; dirLen = 1; }
  dirX /= dirLen;
  dirY /= dirLen;
  // Pick the teammate best aligned with the pass direction, nearest winning ties,
  // and penalise a lane an opponent can cut across.
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teamOf(s, carrier.team)) {
    if (mate === carrier) continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy) || 1;
    const align = (dx * dirX + dy * dirY) / dist;
    const lane = passLaneClearance(s, carrier.x, carrier.y, mate.x, mate.y, carrier.team);
    const score = align * 2 - dist / 900 - (lane < 60 ? (60 - lane) * 0.02 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  if (!best) return false;
  ball.passTarget = best;
  const aimX = best.x + best.vx * 0.25;
  const aimY = best.y + best.vy * 0.25;
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * PASS_SPEED;
  ball.vy = (dy / dist) * PASS_SPEED;
  ball.vz = 0;
  ball.owner = null;
  ball.kicker = carrier; // the passer cannot trap his own pass as it leaves his feet
  ball.kickTimer = 0.35;
  ball.lastTouch = carrier.team;
  carrier.face = Math.atan2(dy, dx);
  return true;
}

function shootBall(s, targetX, targetY) {
  const ball = s.ball;
  const carrier = ball.owner;
  if (!carrier) return false;
  const gx = targetX === undefined ? PITCH.x + PITCH.w : targetX;
  const gy = targetY === undefined ? GOAL_CY + (Math.random() - 0.5) * 70 : targetY;
  const dx = gx - ball.x;
  const dy = gy - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * SHOT_SPEED;
  ball.vy = (dy / dist) * SHOT_SPEED;
  ball.vz = SHOT_LIFT;
  ball.owner = null;
  ball.kicker = carrier; // the shooter cannot trap his own shot as it leaves his feet
  ball.kickTimer = 0.35;
  ball.passTarget = null;
  ball.lastTouch = carrier.team;
  carrier.face = Math.atan2(dy, dx);
  return true;
}

function moveBall(s, dt) {
  const ball = s.ball;
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its carrier, in the direction they face.
    const c = ball.owner;
    ball.x = c.x + Math.cos(c.face) * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.y = c.y + Math.sin(c.face) * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.spin += Math.hypot(c.vx, c.vy) * dt * 0.05;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.kickTimer > 0) ball.kickTimer -= dt;
  if (ball.z > 0) ball.vz -= 620 * dt;
  if (ball.z <= 0) { ball.z = 0; if (ball.vz < 0) ball.vz = 0; }
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (Math.hypot(ball.vx, ball.vy) < 8) { ball.vx = 0; ball.vy = 0; }
}

function checkBallOut(s) {
  const ball = s.ball;
  if (ball.owner) return;
  const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.w;
  // A goal: the ball crossed a goal line inside the mouth, past the goal depth.
  // A rising shot counts the moment it crosses the line, even while still in the air.
  if (ball.x < leftLine - GOAL_DEPTH && inMouth) return scoreGoal(s, TEAM_BLUE);
  if (ball.x > rightLine + GOAL_DEPTH && inMouth) return scoreGoal(s, TEAM_RED);
  if (ball.z > 2) return;
  // Out of bounds anywhere else: a quick throw-in to the team that did not touch it last.
  const out =
    ball.x < leftLine - 4 || ball.x > rightLine + 4 ||
    ball.y < PITCH.y - 4 || ball.y > PITCH.y + PITCH.h + 4;
  if (!out) return;
  const otherTeam = ball.lastTouch === TEAM_RED ? TEAM_BLUE : TEAM_RED;
  ball.x = Math.max(leftLine + 6, Math.min(rightLine - 6, ball.x));
  ball.y = Math.max(PITCH.y + 6, Math.min(PITCH.y + PITCH.h - 6, ball.y));
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.passTarget = null;
  const taker = nearestPlayer(s, ball.x, ball.y, otherTeam);
  if (taker) {
    taker.x = ball.x + (taker.team === TEAM_RED ? -24 : 24);
    taker.y = ball.y;
    clampToPitch(taker, PLAYER_RADIUS);
    ball.owner = taker;
    ball.lastTouch = otherTeam;
  }
  s.freeze = RESTART_FREEZE;
}

function scoreGoal(s, team) {
  if (team === TEAM_RED) s.scoreRed += 1;
  else s.scoreBlue += 1;
  s.phase = PHASE_GOAL;
  s.celebrate = GOAL_CELEBRATION;
  s.excitement = 1;
  const name = team === TEAM_RED ? '红枫 FC' : '蓝鲸 FC';
  s.celebrateText = `进球！${name} ${s.scoreRed} : ${s.scoreBlue}`;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.owner = null;
  s.ball.passTarget = null;
  s.events |= EVENT_GOAL;
}

function tryTraps(s) {
  const ball = s.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  // The player who just kicked it cannot trap it while it leaves his feet.
  const kickerImmune = ball.kickTimer > 0 ? ball.kicker : null;
  // The intended receiver meets the pass first and traps it from further out.
  if (ball.passTarget && ball.passTarget !== kickerImmune) {
    const p = ball.passTarget;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PLAYER_RADIUS + BALL_RADIUS + 12) {
      ball.owner = p;
      ball.lastTouch = p.team;
      ball.passTarget = null;
      ball.kicker = null;
      ball.kickTimer = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      return;
    }
  }
  for (const p of s.players) {
    if (p === kickerImmune) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    const reach = p.role === 'GK' && ball.z < 30 ? 30 : PLAYER_RADIUS + BALL_RADIUS + 4;
    if (d < reach && (speed < TRAP_SPEED || p.role === 'GK')) {
      ball.owner = p;
      ball.lastTouch = p.team;
      ball.passTarget = null;
      ball.kicker = null;
      ball.kickTimer = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      return;
    }
  }
}

function trySteals(s) {
  const ball = s.ball;
  const carrier = ball.owner;
  if (!carrier) return;
  for (const p of s.players) {
    if (p.team === carrier.team || p.tackleCd > 0) continue;
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (d < STEAL_RADIUS && Math.random() < STEAL_CHANCE) {
      ball.owner = p;
      ball.lastTouch = p.team;
      p.tackleCd = 1.2;
      p.face = Math.atan2(carrier.y - p.y, carrier.x - p.x);
      s.events |= EVENT_STEAL;
      return;
    }
  }
}

function stepWorld(world, dt, dir, actions, click) {
  const s = world.state;
  s.events = 0;
  if (s.phase === PHASE_FULLTIME) {
    s.excitement = Math.max(0, s.excitement - dt * 0.2);
    return s.events;
  }
  if (s.phase === PHASE_GOAL) {
    s.celebrate -= dt;
    s.excitement = Math.max(0.6, s.excitement - dt * 0.15);
    moveBall(s, dt);
    if (s.celebrate <= 0) {
      // The team that conceded kicks off again.
      const conceded = s.ball.x < PITCH_CX ? TEAM_RED : TEAM_BLUE;
      startKickoff(world, conceded);
    }
    return s.events;
  }
  if (s.freeze > 0) {
    s.freeze -= dt;
    if (s.freeze <= 0 && s.phase === PHASE_KICKOFF) s.phase = PHASE_PLAY;
    return s.events;
  }
  if (s.phase !== PHASE_PLAY) return s.events;

  // The clock runs only while the ball is in play.
  s.timeLeft -= dt;
  if (s.timeLeft <= 0) {
    s.timeLeft = 0;
    s.phase = PHASE_FULLTIME;
    s.excitement = 0.8;
    s.events |= EVENT_FULLTIME;
    return s.events;
  }
  s.excitement = Math.max(0, s.excitement - dt * 0.25);

  updateAiPlayers(s, dt);
  const controlled = s.players[s.controlled];

  // The human player: WASD / arrows move, F sprints (stamina drains), J or Space
  // passes, K or Shift shoots, Q or Tab switches to the next red outfielder.
  const sprinting = actions.sprint && controlled.stamina > 1 && (dir.x !== 0 || dir.y !== 0);
  const speed = controlled.role === 'GK' ? GK_SPEED : sprinting ? SPRINT_SPEED : WALK_SPEED;
  controlled.vx = dir.x * speed;
  controlled.vy = dir.y * speed;
  if (dir.x !== 0 || dir.y !== 0) controlled.face = Math.atan2(dir.y, dir.x);
  if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - 26 * dt);
  else controlled.stamina = Math.min(100, controlled.stamina + 13 * dt);

  for (const p of s.players) {
    if (p === controlled) continue;
    const pSpeed = p.role === 'GK' ? GK_SPEED : p.aiSprint && p.stamina > 1 ? SPRINT_SPEED : WALK_SPEED;
    p.vx = p.aiMoveX * pSpeed;
    p.vy = p.aiMoveY * pSpeed;
    if (p.aiSprint && p.stamina > 1) p.stamina = Math.max(0, p.stamina - 22 * dt);
    else p.stamina = Math.min(100, p.stamina + 11 * dt);
    if (p.aiMoveX !== 0 || p.aiMoveY !== 0) p.face = Math.atan2(p.aiMoveY, p.aiMoveX);
  }

  for (const p of s.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.tackleCd > 0) p.tackleCd -= dt;
    clampToPitch(p, PLAYER_RADIUS);
  }

  // Ball actions from the human player, then the ball itself.
  if (s.ball.owner === controlled) {
    if (actions.pass) {
      const px = click ? click.x - s.ball.x : dir.x;
      const py = click ? click.y - s.ball.y : dir.y;
      if (passBall(s, px, py)) s.events |= EVENT_KICK;
    } else if (actions.shoot) {
      if (shootBall(s)) s.events |= EVENT_KICK;
    } else if (click) {
      // A mouse click near the blue goal shoots at that spot, anywhere else passes that way.
      if (click.x > PITCH.x + PITCH.w - 220) {
        if (shootBall(s, click.x, click.y)) s.events |= EVENT_KICK;
      } else if (passBall(s, click.x - s.ball.x, click.y - s.ball.y)) {
        s.events |= EVENT_KICK;
      }
    }
  } else if (click && s.ball.owner === null) {
    // Clicking a loose ball sends the nearest red player chasing it: handled by AI.
  }

  moveBall(s, dt);
  tryTraps(s);
  trySteals(s);
  checkBallOut(s);
  updateControlled(s);
  return s.events;
}

export { STEP };
