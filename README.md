# 红枫足球 — Red Maple Soccer

[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600/932798562-hash/makefun-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600/932798562-hash/makefun-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A hand-drawn 2D soccer game on canvas: 红枫 FC (red) against 蓝鲸 FC (blue),
5-a-side including goalkeepers, a full 90-second match with a scoreboard, a
clock, goal celebrations and a full-time whistle. Original teams, art and
sounds — no commercial game's names, characters or music.

## How to play

You control the red player nearest the ball (gold ring). Win the ball, work it
up the pitch and beat the blue keeper. The match lasts 90 seconds; the team
ahead at the whistle wins.

- **Move:** WASD or arrow keys. Hold **F** (or the right mouse button) to sprint — sprinting drains stamina, shown bottom-left.
- **Pass:** **J** or **Space** — the ball goes to the teammate best lined up with the direction you are moving; click anywhere else to pass that way.
- **Shoot:** **K** or **Shift** — a rising shot at the blue goal; click near the blue goal to aim the shot there.
- **Switch player:** **Q** or **Tab** hands control to the next red outfielder.
- **Pause / restart:** **P** pauses, **R** restarts the match.

Blue AI presses the carrier, tackles to win the ball back, and attacks your
goal when it has possession. Your red teammates run into space and chase loose
balls; both goalkeepers track the ball along their line and rush out to clear
a close ball. A ball out of play is a quick throw-in to the other team; a
goal brings a banner, a cheer from the stands and a kickoff for the team that
conceded. When the clock hits 00:00 the whistle blows three times and the
final score is shown — press R for another match.

## Run it

No build step, no network: everything the game loads is a file under `game/`.

```sh
node serve.ts
# open http://localhost:8080
```

## Screenshots

Three real renders of the game, in `screenshots/`:

1. `1-start.jpg` — kickoff: both teams in formation, ball on the centre spot, 0:0, clock 01:30.
2. `2-play.jpg` — a rising shot on the blue goal, red ahead 1:0, clock running, the keeper diving.
3. `3-end.jpg` — full time: red win 2:1, the final banner, the crowd on its feet.

## File layout

```
game/
  index.html        the page: one canvas, one module script
  src/
    main.js         boot, the frame loop, screens, the scripted ?autotest= play-through
    world.js        match state and rules: players, ball, goals, throw-ins, clock
    render.js       all drawing: pitch, goals, kits, ball, scoreboard, crowd, banners
    input.js        keyboard and mouse, one direction plus one-shot actions per frame
    ai.js           teammates' runs, blue pressing and attacking, goalkeepers
    audio.js        synthesised WebAudio sounds: kick, whistle, crowd cheer
    shots.js        the three staged ?shot= scenes for screenshots
    config.js       pitch geometry, match length, team names and colours
main.ts             hands the entry in: copies game/ and screenshots/ to /output,
                    writes /output/dossier.json with vendor/makefun-game.ts
serve.ts            local static server for game/ on http://localhost:8080
shots.json          the three screenshot scenes and their ?shot= queries
vendor/makefun-game.ts   the kit's dossier library, unchanged
```

## Credits

Built for the make.fun best-soccer-game-20261207-1600 bounty. All art is drawn
in code on canvas, all sounds are synthesised in WebAudio, and the teams are
invented for this game.
