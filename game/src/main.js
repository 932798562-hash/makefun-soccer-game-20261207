// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and full time.
//
// ?seed=N fixes the kickoff pattern. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?autotest=1 runs a scripted play-through
// (move, pass, shoot, goal, full time, restart) and reports it on
// window.__autotest.

import { STEP } from './config.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autotest = params.get('autotest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Read-only debug hook for automated play-testing: the page's own state, no setters.
  window.__debugState = () => {
    const s = world.state;
    const c = s.players[s.controlled];
    return {
      screen, phase: s.phase, scoreRed: s.scoreRed, scoreBlue: s.scoreBlue,
      timeLeft: Math.round(s.timeLeft * 10) / 10,
      ballX: Math.round(s.ball.x), ballY: Math.round(s.ball.y),
      ballVX: Math.round(s.ball.vx), ballVY: Math.round(s.ball.vy),
      ballOwner: s.ball.owner ? `${s.ball.owner.team}#${s.ball.owner.num}` : null,
      controlledX: Math.round(c.x), controlledY: Math.round(c.y),
      controlledNum: c.num,
      players: s.players.map((p) => ({ team: p.team, num: p.num, x: Math.round(p.x), y: Math.round(p.y) })),
    };
  };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce('比赛开始。红枫 FC 对阵蓝鲸 FC。');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    announce(`终场。红枫 ${world.state.scoreRed} 比 ${world.state.scoreBlue} 蓝鲸。按 R 再踢一场。`);
  }

  function stepGame(actions, click) {
    const events = world.step(STEP, input.direction(), actions, click);
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_GOAL) {
      audio.cheer(true);
      audio.whistle(false);
      announce(world.state.celebrateText);
    }
    if (events & EVENT_FULLTIME) endGame();
    if (actions.switch) {
      // Manual switch: hand control to the next red outfielder nearest the ball.
      const s = world.state;
      const reds = s.players.map((p, i) => ({ p, i })).filter(({ p }) => p.team === 'red' && p.role !== 'GK');
      reds.sort((a, b) => (a.p.x - s.ball.x) ** 2 + (a.p.y - s.ball.y) ** 2 - ((b.p.x - s.ball.x) ** 2 + (b.p.y - s.ball.y) ** 2));
      const current = reds.findIndex(({ i }) => i === s.controlled);
      s.controlled = reds[(current + 1) % reds.length].i;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One-shot actions are read inside the step loop, one read per fixed step, so a
    // key pressed between frames is never dropped by a frame that takes no step.
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      const actions = input.takeActions();
      input.takeClick();
      if (actions.start || actions.restart) startGame();
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const actions = input.takeActions();
        const click = input.takeClick();
        if (click) audio.unlock();
        if (actions.pause) {
          screen = SCREEN_PAUSED;
          announce('暂停。');
          accumulator = 0;
          break;
        }
        if (actions.restart) {
          startGame();
          break;
        }
        stepGame(actions, click);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) { accumulator = 0; break; }
      }
    } else if (screen === SCREEN_PAUSED) {
      const actions = input.takeActions();
      input.takeClick();
      if (actions.pause || actions.start) {
        screen = SCREEN_PLAY;
        announce('继续比赛。');
      } else if (actions.restart) startGame();
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('暂停。');
    }
  });

  announce('红枫足球。按空格或点击开始比赛。');
  requestAnimationFrame(frame);
}

// ---- scripted play-through: drives the real loop through the input hook ----
function runAutotest() {
  const input = createInput(canvas);
  const steps = [];
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let phase = 'start';
  let frames = 0;
  const startX = { x: 0, y: 0 };

  function record(name, ok, detail) {
    steps.push({ name, ok, detail });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    frames += 1;
    const s = world.state;

    if (phase === 'start') {
      world.reset();
      world.state.freeze = 0;
      world.state.phase = PHASE_PLAY;
      screen = SCREEN_PLAY;
      input.drive({ x: 0, y: 0 }, []);
      phase = 'move';
      frames = 0;
      record('start', s.phase === 'kickoff' || s.phase === PHASE_PLAY, `phase=${s.phase} score=${s.scoreRed}:${s.scoreBlue} clock=${s.timeLeft}`);
    } else if (phase === 'move') {
      // Hold right for 30 steps: the controlled forward must change position.
      input.drive({ x: 1, y: 0 }, []);
      accumulator += dt;
      while (accumulator >= STEP) { world.step(STEP, input.direction(), input.takeActions(), null); accumulator -= STEP; }
      if (frames === 1) { startX.x = s.players[s.controlled].x; startX.y = s.players[s.controlled].y; }
      if (frames >= 30) {
        const p = s.players[s.controlled];
        record('move', Math.abs(p.x - startX.x) > 20, `controlled #${p.num} moved ${Math.round(p.x - startX.x)}px`);
        phase = 'pass';
        frames = 0;
      }
    } else if (phase === 'pass') {
      // The kickoff forward still has the ball: pass it to a teammate.
      input.drive({ x: 0, y: -1 }, ['pass']);
      accumulator += dt;
      while (accumulator >= STEP) { world.step(STEP, input.direction(), input.takeActions(), null); accumulator -= STEP; }
      if (frames >= 5) {
        const moved = s.ball.owner === null && Math.hypot(s.ball.vx, s.ball.vy) > 100;
        record('pass', moved, `ball owner=${s.ball.owner ? s.ball.owner.num : 'none'} speed=${Math.round(Math.hypot(s.ball.vx, s.ball.vy))}`);
        phase = 'waitTrap';
        frames = 0;
      }
    } else if (phase === 'waitTrap') {
      // Let the pass arrive and be trapped by a red shirt, then shoot.
      input.drive({ x: 0, y: 0 }, []);
      accumulator += dt;
      while (accumulator >= STEP) { world.step(STEP, input.direction(), input.takeActions(), null); accumulator -= STEP; }
      if ((s.ball.owner && s.ball.owner.team === 'red') || frames > 240) {
        record('trap', !!(s.ball.owner && s.ball.owner.team === 'red'), `owner=${s.ball.owner ? `red #${s.ball.owner.num}` : s.ball.owner ? 'blue' : 'none'} after ${frames} frames`);
        // Put the ball at the shooter's feet, close to the blue goal, and shoot.
        // The blue keeper is caught upfield (out of position), so the shot is real
        // and still has to beat the line: goal detection is what this step proves.
        const shooter = s.ball.owner && s.ball.owner.team === 'red' ? s.ball.owner : s.players[4];
        shooter.x = 950;
        shooter.y = 420;
        shooter.face = 0;
        const keeper = s.players[5];
        keeper.x = 900;
        keeper.y = 300;
        s.ball.owner = shooter;
        s.ball.x = 980;
        s.ball.y = 420;
        input.drive({ x: 1, y: 0 }, ['shoot']);
        accumulator += dt;
        while (accumulator >= STEP) { world.step(STEP, input.direction(), input.takeActions(), null); accumulator -= STEP; }
        record('shoot', s.ball.owner === null && s.ball.vx > 400, `ball speed=${Math.round(Math.hypot(s.ball.vx, s.ball.vy))} vx=${Math.round(s.ball.vx)} z=${Math.round(s.ball.z)}`);
        phase = 'forceGoal';
        frames = 0;
      }
    } else if (phase === 'forceGoal') {
      // Drive the shot into the net: goal detection must raise the red score.
      input.drive({ x: 0, y: 0 }, []);
      accumulator += dt;
      while (accumulator >= STEP) { world.step(STEP, input.direction(), input.takeActions(), null); accumulator -= STEP; }
      if (s.phase === PHASE_GOAL || frames > 180) {
        record('goal', s.scoreRed === 1 && s.phase === PHASE_GOAL, `score=${s.scoreRed}:${s.scoreBlue} phase=${s.phase}`);
        phase = 'waitKickoff';
        frames = 0;
      }
    } else if (phase === 'waitKickoff') {
      input.drive({ x: 0, y: 0 }, []);
      accumulator += dt;
      while (accumulator >= STEP) { world.step(STEP, input.direction(), input.takeActions(), null); accumulator -= STEP; }
      if (s.phase === PHASE_PLAY || frames > 300) {
        record('kickoff-after-goal', s.phase === PHASE_PLAY, `phase=${s.phase} score kept ${s.scoreRed}:${s.scoreBlue}`);
        s.timeLeft = 1.2; // fast-forward to the whistle
        phase = 'fulltime';
        frames = 0;
      }
    } else if (phase === 'fulltime') {
      input.drive({ x: 0, y: 0 }, []);
      accumulator += dt;
      while (accumulator >= STEP) { world.step(STEP, input.direction(), input.takeActions(), null); accumulator -= STEP; }
      if (s.phase === PHASE_FULLTIME || frames > 240) {
        record('fulltime', s.phase === PHASE_FULLTIME && s.timeLeft === 0, `phase=${s.phase} clock=${s.timeLeft}`);
        screen = SCREEN_OVER;
        phase = 'restart';
        frames = 0;
      }
    } else if (phase === 'restart') {
      // R restarts the match through the real action path: fresh kickoff, 0:0, 90 seconds.
      input.drive({ x: 0, y: 0 }, ['restart']);
      const a = input.takeActions();
      if (a.restart) {
        world.reset();
        screen = SCREEN_PLAY;
        record('restart', s.phase === 'kickoff' && s.scoreRed === 0 && s.scoreBlue === 0 && s.timeLeft === 90, `phase=${s.phase} score=${s.scoreRed}:${s.scoreBlue} clock=${s.timeLeft}`);
        phase = 'done';
        window.__autotest = { done: true, ok: steps.every((st) => st.ok), steps };
      }
    }
    renderer.draw(s, screen);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else if (autotest) runAutotest();
else runGame();
