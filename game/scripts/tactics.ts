import { Battle } from "../src/combat";
import { Game } from "../src/game";
import { plan, clearShot } from "../src/tactics";
import { C } from "../src/config";
import assert from "node:assert/strict";
const advance = (g: Battle, n: number) => {
  for (let i = 0; i < n; i++) g.step(1 / 60);
};
{
  const g = new Battle(),
    gun = g.spawn(0, 11, 2),
    ally = g.spawn(0, 4);
  gun.dist = 11;
  assert(!clearShot(g, gun, Math.PI));
  plan(g, gun, Math.PI);
  assert.equal(gun.intent, "relocate");
  assert.notEqual(gun.side, 0);
  ally.x = 2;
  assert(clearShot(g, gun, Math.PI));
  plan(g, gun, Math.PI);
  assert.equal(gun.intent, "aim");
  gun.pose("wind", 0.004);
  gun.aim = Math.PI;
  ally.x = 0;
  advance(g, 2);
  assert.equal(g.taken, 0, "Abort when an ally crosses at the shot");
  assert.equal(gun.state, "wait");
  ally.x = 2;
  gun.pose("wind", 0.004);
  advance(g, 1);
  assert.equal(g.h.hp, 100 - C.hurt[2]);
}
{
  const g = new Battle(),
    capt = g.spawn(0, 7, 3),
    shield = g.spawn(3, 6, 1, "post");
  capt.dist = 7;
  shield.dist = 6.7;
  shield.pose("idle", 0);
  plan(g, shield, Math.PI);
  assert.equal(shield.intent, "screen");
  assert(shield.goalZ < capt.z && shield.goalZ > g.h.z);
  capt.hp = 0;
  plan(g, shield, Math.PI);
  assert.equal(shield.intent, "brace");
  g.h.tx = 2;
  g.h.tz = 5;
  g.h.volleyT = 0.49;
  plan(g, shield, Math.PI);
  assert.equal(shield.intent, "scatter");
  g.h.volleyT = 0;
  g.h.state = "storm";
  shield.dist = 4;
  plan(g, shield, Math.PI);
  assert.equal(shield.intent, "withdraw");
}
{
  const g = new Battle(),
    b = g.spawn(0.35, 2);
  b.dist = 2;
  b.state = "idle";
  g.h.guard = 0.42;
  plan(g, b, Math.atan2(-b.x, -b.z));
  assert.equal(b.intent, "flank");
  assert(b.side < 0);
  g.input.focusRequested = true;
  advance(g, 1);
  assert.equal(g.focus, b);
  b.hp = 0;
  advance(g, 1);
  assert.equal(g.focus, undefined);
}
{
  const g = new Battle(),
    b = g.spawn(0, 1.6, 1),
    escort = g.spawn(1.42, 2, 0);
  escort.pose("idle", 0);
  b.aim = Math.PI;
  b.pose("wind", 0.04);
  g.input.block = true;
  advance(g, 5);
  assert.equal(g.counter, b);
  assert(escort.nerve > 0);
  g.input.block = false;
  g.input.queue("strike");
  advance(g, 28);
  assert(b.hp <= 0);
  assert.equal(g.counter, undefined);
}
{
  const g = new Game();
  g.start("hold");
  g.bot = true;
  let melee = 0,
    guns = 0;
  for (let i = 0; i < 5400; i++) {
    g.step(1 / 60);
    let m = 0,
      r = 0;
    for (const b of g.units) {
      if (b.hp <= 0 || !["close", "wind", "swing"].includes(b.state)) continue;
      if (b.kind === 2) r++;
      else m++;
    }
    melee = Math.max(melee, m);
    guns = Math.max(guns, r);
    assert(m <= 4 && r <= 1);
  }
  assert(melee > 0);
  console.log({ melee, guns });
}
console.log(
  "Shot lane, formation, volley reaction, storm retreat, flank, focus, riposte, morale and pressure checks passed",
);
