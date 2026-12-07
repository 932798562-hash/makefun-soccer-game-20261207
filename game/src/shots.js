// The three staged scenes for screenshots: each one sets the world to a readable
// moment — kickoff, a shot on goal, and the full-time whistle — then the page
// paints it twice and raises window.__shotReady.

import { PHASE_FULLTIME, PHASE_PLAY } from './world.js';
import { GOAL_CY, PITCH, PITCH_CX, PITCH_CY } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

// A small deterministic shuffle so the staged scenes look alive, not lined up.
function shuffleSpots(players, seed) {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (const p of players) {
    if (p.role === 'GK') continue;
    p.x += (rnd() - 0.5) * 60;
    p.y += (rnd() - 0.5) * 70;
  }
}

export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  if (name === 'start') {
    // Kickoff: both teams in formation, the ball on the centre spot, 0:0, 01:30.
    shuffleSpots(s.players, 7);
    s.phase = PHASE_PLAY;
    s.freeze = 0;
    s.timeLeft = 90;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'play') {
    // A shot on goal: red lead 1:0, the clock has run, the red forward is shooting
    // from the edge of the box and the blue keeper is diving across his line.
    s.phase = PHASE_PLAY;
    s.freeze = 0;
    s.scoreRed = 1;
    s.scoreBlue = 0;
    s.timeLeft = 47;
    s.excitement = 0.7;
    const shooter = s.players[4]; // red forward
    const keeper = s.players[5]; // blue goalkeeper
    shooter.x = PITCH.x + PITCH.w - 260;
    shooter.y = GOAL_CY - 30;
    shooter.face = 0;
    keeper.x = PITCH.x + PITCH.w - 55;
    keeper.y = GOAL_CY + 40;
    const mid = s.players[3];
    mid.x = PITCH.x + PITCH.w - 380;
    mid.y = GOAL_CY + 90;
    const blueDf = s.players[6];
    blueDf.x = shooter.x - 55;
    blueDf.y = shooter.y + 35;
    const blueFw = s.players[9];
    blueFw.x = PITCH_CX + 120;
    blueFw.y = GOAL_CY - 120;
    // The ball is a rising shot, halfway to the blue goal.
    s.ball.owner = null;
    s.ball.x = PITCH.x + PITCH.w - 150;
    s.ball.y = GOAL_CY - 12;
    s.ball.z = 26;
    s.ball.vx = 700;
    s.ball.vy = -40;
    s.ball.vz = 120;
    s.ball.spin = 2.4;
    s.ball.lastTouch = 'red';
    s.controlled = 4;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Full time: red win 2:1, the whistle blown, the crowd on its feet.
    s.phase = PHASE_FULLTIME;
    s.timeLeft = 0;
    s.scoreRed = 2;
    s.scoreBlue = 1;
    s.excitement = 1;
    s.ball.owner = null;
    s.ball.x = PITCH_CX + 180;
    s.ball.y = PITCH_CY - 60;
    s.ball.z = 0;
    s.ball.vx = 0;
    s.ball.vy = 0;
    shuffleSpots(s.players, 21);
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_PLAY };
}
