import { Quality } from "../src/quality";
import { Battle } from "../src/combat";
import { Game } from "../src/game";
import { pass } from "../src/missions";
import assert from "node:assert/strict";
const tick = (b: Battle, n: number) => {
  for (let i = 0; i < n; i++) b.step(1 / 60);
};
{
  let g = new Battle(),
    b = g.spawn(0, 1.8, 1);
  g.hit("strike");
  assert.equal(b.hp, 45);
  g.hit("shove");
  assert(b.broken > 0);
  g.hit("strike");
  assert.equal(b.hp, 21);
}
{
  const g = new Battle(),
    b = g.spawn(0, 1.4);
  b.aim = Math.PI;
  b.pose("wind", 0.1);
  g.input.block = true;
  tick(g, 8);
  assert.equal(g.h.hp, 100);
  assert.equal(g.parries, 1);
  assert.equal(b.state, "stun");
  g.hit("strike");
  assert(b.hp <= 0);
}
{
  const g = new Battle();
  g.input.queue("dodge");
  tick(g, 21);
  assert(Math.abs(g.h.z - 4) < 0.01);
}
{
  const g = new Battle(),
    b = g.spawn(0, 6);
  g.input.queue("volley");
  tick(g, 44);
  assert.equal(b.hp, 30);
  tick(g, 8);
  assert(b.hp <= 0);
}
{
  const g = new Battle(),
    b = g.spawn(0, 1),
    o = g.spawn(0, 1.8);
  g.hit("shove");
  tick(g, 12);
  assert(b.vz > 0 && o.state === "tumble");
}
{
  const g = new Game();
  g.start("story", true);
  g.escaped = pass.limit;
  g.step(1 / 60);
  assert.equal(g.status, "loss");
  assert.equal(g.allies.length, 9);
  for (let s = 1; s <= 3; s++) {
    g.enter(s);
    g.h.hp = 0;
    g.step(1 / 60);
    assert.equal(g.status, "loss");
    let t = performance.now();
    g.retry();
    assert(performance.now() - t < 2000);
    assert.equal(g.status, "play");
    assert.equal(g.h.hp, 100);
    assert.equal(g.stage, s);
  }
}
{
  const g = new Game();
  g.start("hold");
  g.bot = true;
  tick(g, 5500);
  assert.equal(g.status, "win");
  assert(g.score > 0);
  assert.equal(g.best, 0, "automated play must not set a personal record");
  g.retry();
  tick(g, 300);
  const clock = g.elapsed;
  const health = g.h.hp;
  const score = g.score;
  g.takeControl();
  assert(!g.bot && g.assisted);
  assert.equal(g.input.press, "");
  assert.equal(g.input.keys.size, 0);
  assert.deepEqual([g.elapsed, g.h.hp, g.score], [clock, health, score]);
  g.finish(false);
  assert.equal(g.best, 0);
  g.retry();
  assert(!g.assisted);
  g.input.queue("shove");
  tick(g, 25);
  assert(g.score > 0);
  g.finish(false);
  assert.equal(g.best, g.score, "manual runs retain the best score");
  g.retry();
  assert.equal(g.score, 0);
  assert.equal(g.status, "play");
}
console.log("Combat, defence, checkpoints, score mode and replay passed");

{
  const q = new Quality(false, false, false, 2);
  for (let i = 0; i < 150; i++) q.sample(1 / 14);
  assert.equal(q.density, q.minimum);
  assert.equal(q.ratio, 0.18);
  for (let i = 0; i < 1600; i++) q.sample(1 / 60);
  assert.equal(q.density, q.maximum);
  assert.equal(q.ratio, 1);
}
