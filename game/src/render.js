// Everything the eye sees, painted on one canvas in logical 1280x800 coordinates:
// mown stripes and chalk lines, two goals with nets, corner flags, two teams in
// readable kits with numbers, a spinning ball, the scoreboard and clock up top,
// a bouncing crowd, and the title, goal and full-time banners.

import {
  BALL_RADIUS, BLUE_COLOR, BLUE_DARK, BLUE_NAME, GOAL_BOTTOM, GOAL_CY, GOAL_DEPTH,
  GOAL_TOP, PITCH, PITCH_CX, PITCH_CY, PLAYER_RADIUS, RED_COLOR, RED_DARK, RED_NAME,
  TEAM_BLUE, TEAM_RED, VIEW_H, VIEW_W,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#a8dadc', '#ff8fa3'];

// A fixed crowd: the same faces in the same seats every frame, so they read as people.
function makeCrowd(seed) {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rows = [];
  for (const y of [78, 96, 742, 762]) {
    const row = [];
    for (let x = 24; x < VIEW_W - 20; x += 26) {
      row.push({ x: x + rnd() * 12, y: y + rnd() * 6, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], ph: rnd() * Math.PI * 2 });
    }
    rows.push(row);
  }
  return rows;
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

function drawPitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359235';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  // Hand-drawn grass flecks.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const x = PITCH.x + ((i * 173) % PITCH.w);
    const y = PITCH.y + ((i * 97) % PITCH.h);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 7, y + 2);
    ctx.stroke();
  }
  // Chalk lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and goal areas, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), PITCH_CY - 165, 150, 330);
    ctx.strokeRect(Math.min(bx, bx + dir * 60), PITCH_CY - 95, 60, 190);
    ctx.beginPath();
    ctx.arc(bx + dir * 105, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(bx + dir * 105, PITCH_CY, 70, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(bx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const inner = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const outer = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w + GOAL_DEPTH;
    const x0 = Math.min(inner, outer);
    // Net: a pale mesh box behind the goal line.
    ctx.fillStyle = 'rgba(240,244,255,0.28)';
    ctx.fillRect(x0, GOAL_TOP, GOAL_DEPTH, GOAL_BOTTOM - GOAL_TOP);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let y = GOAL_TOP; y <= GOAL_BOTTOM; y += 14) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + GOAL_DEPTH, y); ctx.stroke();
    }
    for (let x = x0; x <= x0 + GOAL_DEPTH; x += 10) {
      ctx.beginPath(); ctx.moveTo(x, GOAL_TOP); ctx.lineTo(x, GOAL_BOTTOM); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(inner, GOAL_TOP);
    ctx.lineTo(inner, GOAL_BOTTOM);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(inner, GOAL_TOP);
    ctx.lineTo(outer, GOAL_TOP);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(inner, GOAL_BOTTOM);
    ctx.lineTo(outer, GOAL_BOTTOM);
    ctx.stroke();
  }
  // Corner flags.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  for (const [fx, fy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 22);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 22);
    ctx.lineTo(fx + 12, fy - 17);
    ctx.lineTo(fx, fy - 12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCrowd(ctx, rows, time, excitement) {
  for (const row of rows) {
    for (const fan of row) {
      const jump = excitement > 0.05 ? Math.abs(Math.sin(time * 7 + fan.ph)) * 12 * excitement : 0;
      ctx.fillStyle = fan.c;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump + 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, p, isControlled, time) {
  const shirt = p.team === TEAM_RED ? RED_COLOR : BLUE_COLOR;
  const dark = p.team === TEAM_RED ? RED_DARK : BLUE_DARK;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently.
  if (isControlled) {
    ctx.strokeStyle = `rgba(255,209,102,${0.75 + 0.25 * Math.sin(time * 5)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 26);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: a hand-drawn kit with a darker band and a white number.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS - 5, 0, Math.PI);
  ctx.stroke();
  // Facing tick: the direction the player is looking.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.face) * (PLAYER_RADIUS - 4), p.y + Math.sin(p.face) * (PLAYER_RADIUS - 4));
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_RADIUS + 6), p.y + Math.sin(p.face) * (PLAYER_RADIUS + 6));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 1);
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.45; // a rising shot lifts off its shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS, BALL_RADIUS + ball.z * 0.02, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  // Spinning black patches, so the ball reads at speed.
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5, by + Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, s) {
  const w = 560;
  const x = (VIEW_W - w) / 2;
  ctx.fillStyle = 'rgba(10,20,14,0.92)';
  roundRect(ctx, x, 8, w, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, 8, w, 58, 12);
  ctx.stroke();
  ctx.font = 'bold 21px sans-serif';
  ctx.textBaseline = 'middle';
  // Red team chip.
  ctx.fillStyle = RED_COLOR;
  roundRect(ctx, x + 14, 20, 26, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(RED_NAME, x + 48, 34);
  // Blue team chip.
  ctx.fillStyle = BLUE_COLOR;
  roundRect(ctx, x + w - 170, 20, 26, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(BLUE_NAME, x + w - 136, 34);
  // The score and the clock, big in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${s.scoreRed} : ${s.scoreBlue}`, VIEW_W / 2, 29);
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(formatClock(s.timeLeft), VIEW_W / 2, 53);
}

function drawHud(ctx, s, screen) {
  const controlled = s.players[s.controlled];
  // Stamina bar for the controlled player.
  ctx.fillStyle = 'rgba(10,20,14,0.85)';
  roundRect(ctx, 24, VIEW_H - 44, 220, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#3da33d';
  const sw = 150 * (controlled ? controlled.stamina / 100 : 0);
  roundRect(ctx, 34, VIEW_H - 36, Math.max(4, sw), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('体力', 190, VIEW_H - 29);
  // Controls, always visible.
  ctx.textAlign = 'center';
  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD/方向键 移动 · J/空格 传球 · K/Shift 射门 · F 冲刺 · Q 换人 · 点击传球/射门 · P 暂停 · R 重开', VIEW_W / 2, VIEW_H - 14);
}

function drawBanner(ctx, text, sub, color) {
  ctx.fillStyle = 'rgba(10,20,14,0.88)';
  roundRect(ctx, VIEW_W / 2 - 330, 250, 660, 130, 16);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  roundRect(ctx, VIEW_W / 2 - 330, 250, 660, 130, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(text, VIEW_W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px sans-serif';
  ctx.fillText(sub, VIEW_W / 2, 348);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = makeCrowd(20261208);
  let time = 0;

  function fitCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = VIEW_W * dpr;
    canvas.height = VIEW_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  return {
    draw(s, screen) {
      time += 1 / 60;
      // The stands behind everything.
      ctx.fillStyle = '#1d5c2e';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#245c33';
      ctx.fillRect(0, 70, VIEW_W, 40);
      ctx.fillRect(0, 730, VIEW_W, 70);
      drawCrowd(ctx, crowd, time, s.excitement);
      drawPitch(ctx);
      drawGoals(ctx);
      // The ball under the players, then the players sorted by height.
      drawBall(ctx, s.ball);
      const order = [...s.players].sort((a, b) => a.y - b.y);
      for (const p of order) {
        drawPlayer(ctx, p, screen === SCREEN_PLAY && s.players[s.controlled] === p, time);
      }
      drawScoreboard(ctx, s);
      drawHud(ctx, s, screen);

      if (screen === SCREEN_TITLE) {
        ctx.fillStyle = 'rgba(8,16,10,0.72)';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 64px sans-serif';
        ctx.fillText('红枫足球', VIEW_W / 2, 250);
        ctx.fillStyle = '#ffffff';
        ctx.font = '28px sans-serif';
        ctx.fillText('红枫 FC vs 蓝鲸 FC · 90 秒决胜', VIEW_W / 2, 315);
        ctx.font = '20px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText('WASD / 方向键移动 · J / 空格传球 · K / Shift 射门 · F 冲刺 · Q 换人', VIEW_W / 2, 375);
        ctx.fillText('鼠标点击：点对方球门方向射门，点其他方向传球', VIEW_W / 2, 408);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText('按 空格 或 点击 开始比赛', VIEW_W / 2, 480);
      } else if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(8,16,10,0.6)';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        drawBanner(ctx, '暂停', '按 P 继续 · 按 R 重新开球', '#ffffff');
      } else if (s.phase === 'goal') {
        drawBanner(ctx, s.celebrateText, '观众在欢呼！', '#ffd166');
      } else if (screen === SCREEN_OVER) {
        const won = s.scoreRed > s.scoreBlue;
        const draw = s.scoreRed === s.scoreBlue;
        drawBanner(
          ctx,
          draw ? '平局！' : won ? '红枫 FC 获胜！' : '蓝鲸 FC 获胜',
          `终场比分 ${RED_NAME} ${s.scoreRed} : ${s.scoreBlue} ${BLUE_NAME} · 按 R 再踢一场`,
          won ? '#ffd166' : '#ffffff',
        );
      }
    },
  };
}
