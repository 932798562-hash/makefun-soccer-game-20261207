// Shared constants for the soccer game: pitch geometry, match length, team names.
// Every number here is in logical canvas pixels; the renderer scales 1280x800 to the window.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The pitch sits between the scoreboard/crowd strip at the top and the hint bar at the bottom.
export const PITCH = { x: 70, y: 120, w: 1140, h: 600 };
export const PITCH_CX = PITCH.x + PITCH.w / 2; // 640
export const PITCH_CY = PITCH.y + PITCH.h / 2; // 420

// Goal mouths: the opening in each goal line. Goals stand just outside the pitch.
export const GOAL_TOP = 350;
export const GOAL_BOTTOM = 490;
export const GOAL_CY = (GOAL_TOP + GOAL_BOTTOM) / 2; // 420
export const GOAL_DEPTH = 30;

export const MATCH_SECONDS = 90; // a full match lasts 90 seconds of play
export const STEP = 1 / 60; // fixed physics step

export const TEAM_RED = 'red';
export const TEAM_BLUE = 'blue';
export const RED_NAME = '红枫 FC';
export const BLUE_NAME = '蓝鲸 FC';
export const RED_COLOR = '#e63946';
export const RED_DARK = '#9d1b25';
export const BLUE_COLOR = '#2a6fd6';
export const BLUE_DARK = '#17457f';

export const PLAYER_RADIUS = 17;
export const BALL_RADIUS = 10;

export const WALK_SPEED = 175; // px per second
export const SPRINT_SPEED = 255;
export const GK_SPEED = 165;
export const PASS_SPEED = 560;
export const SHOT_SPEED = 830;
export const SHOT_LIFT = 250; // upward speed of a shot, so it rises and drops
export const BALL_FRICTION = 0.4; // per second, exponential damping of a free ball

// Starting spots, 5v5 including the goalkeeper. Red attacks the right goal.
export const RED_FORMATION = [
  { role: 'GK', x: 115, y: 420 },
  { role: 'DF', x: 320, y: 275 },
  { role: 'DF', x: 320, y: 565 },
  { role: 'MF', x: 540, y: 330 },
  { role: 'FW', x: 720, y: 420 },
];
export const BLUE_FORMATION = [
  { role: 'GK', x: 1165, y: 420 },
  { role: 'DF', x: 960, y: 275 },
  { role: 'DF', x: 960, y: 565 },
  { role: 'MF', x: 740, y: 330 },
  { role: 'FW', x: 560, y: 420 },
];
