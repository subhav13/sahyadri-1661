// Record player intent on the game's outer 60 Hz clock, then remove the bot.
// A keyframe persists until the next one. A queued command is a pulse.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { Game } from "../src/game";
import { C } from "../src/config";
import { pass } from "../src/missions";
type Cue = [number, number, number, number, string];
const path = new URL("../reference/umberkhind.json", import.meta.url);
const seed = 1,
  slots = 45,
  hz = 60;
const rounded = (n: number) => Math.round(n * 1000) / 1000 + 0;
function simulate(tape?: Cue[]) {
  const game = new Game();
  game.seed = seed;
  game.count = slots;
  game.start("story");
  const input = game.input,
    original = input.queue.bind(input);
  const commands: Cue[] = [];
  let pulse = "",
    cursor = 0,
    frame = 0,
    prior = "",
    last = "";
  const markers: Record<string, number> = {};
  const events: Record<string, number> = {};
  const samples: unknown[] = [];
  input.queue = (command: string) => {
    pulse = command;
    original(command);
  };
  game.event = (kind) => {
    events[kind] = (events[kind] || 0) + 1;
    markers[kind] ??= frame;
  };
  for (; frame < hz * 300 && game.status === "play"; frame++) {
    if (tape) {
      if (tape[cursor]?.[0] === frame) {
        const [, angle, forward, guard, command] = tape[cursor++];
        input.angle = angle;
        input.keys.clear();
        if (forward) input.keys.add("KeyW");
        input.block = !!guard;
        if (command) original(command);
      }
    } else if (game.stage > 0) {
      pulse = "";
      game.auto();
      assert(
        [...input.keys].every((k) => k === "KeyW"),
        "Extend the tape schema when adding movement axes",
      );
      const state = [
        input.angle,
        +input.keys.has("KeyW"),
        +input.block,
      ] as const;
      const signature = state.join(",");
      if (pulse || signature !== prior) commands.push([frame, ...state, pulse]);
      prior = signature;
    }
    game.step(1 / hz);
    const phase = [
      game.stage,
      game.flags,
      game.boss?.phase || 0,
      game.status,
    ].join("/");
    if (frame % 60 === 0 || phase !== last) {
      samples.push([
        frame,
        phase,
        rounded(game.h.x),
        rounded(game.h.z),
        game.h.hp,
        game.score,
        game.escaped,
        game.parries,
        game.boss?.hp ?? null,
      ]);
      last = phase;
    }
  }
  if (tape) assert.equal(cursor, tape.length, "Unconsumed replay events");
  assert.equal(game.status, "win");
  return {
    commands: tape ?? commands,
    markers,
    events,
    samples,
    frames: frame,
    final: {
      result: game.status,
      score: game.score,
      chain: game.longest,
      parries: game.parries,
      hits: game.taken,
      standing: game.standing,
      scoreClockSeconds: rounded(game.time),
    },
  };
}
const format = {
  version: 1,
  seed,
  slots,
  hz,
  commandFields: [
    "frame0",
    "aimRadiansFromForward",
    "forwardHeld",
    "blockHeld",
    "queueOnce",
  ],
  sampleFields: [
    "frame0",
    "stage/flags/captainPhase/status",
    "rightMetres",
    "forwardMetres",
    "health",
    "score",
    "escaped",
    "parries",
    "captainHealth",
  ],
  mission: pass,
  tuning: C,
};
const fresh = simulate();
assert.deepEqual(
  simulate(fresh.commands),
  fresh,
  "Replay diverged from live decisions",
);
if (process.argv.includes("--record")) {
  writeFileSync(path, JSON.stringify({ ...format, ...fresh }) + "\n");
}
const saved = JSON.parse(readFileSync(path, "utf8"));
assert.deepEqual(
  { ...format, ...simulate(saved.commands) },
  saved,
  "Saved reference changed. Review before recording a replacement.",
);
console.log(
  "Fixed-step campaign reproduced",
  saved.frames,
  "ticks",
  saved.commands.length,
  "input changes",
  saved.final,
);
