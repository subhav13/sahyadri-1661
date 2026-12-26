import assert from "node:assert/strict";
import { Game } from "../src/game";
for (let j = 0; j < 10; j++) {
  const g = new Game();
  g.seed = j * 71 + 1;
  g.count = j % 2 ? 45 : 140;
  g.start();
  g.bot = true;
  for (let i = 0; i < 60 * 300 && g.status === "play"; i++) g.step(1 / 60);
  console.log(
    j,
    g.status,
    g.stage,
    g.flags,
    g.escaped,
    g.h.hp,
    g.h.z.toFixed(1),
    g.boss?.hp,
    g.score,
    g.time.toFixed(1),
  );
  assert.equal(g.status, "win");
}
