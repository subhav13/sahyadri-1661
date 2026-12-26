#include "Battle.h"
#include "Pilot.h"
#include <cassert>
#include <cstdio>
using namespace FirstLight;
static Battle lone(Role role = Role::Infantry, Point p = {1.5, 0})
{
    Battle g;
    g.units.clear();
    g.spawn(role, p);
    return g;
}
static void frames(Battle &g, int n, Input in = {})
{
    for (int i = 0; i < n; ++i)
        g.step(in);
}
static bool event(const Battle &g, Cue cue)
{
    for (auto e : g.events)
        if (e.cue == cue)
            return true;
    return false;
}
static void combat()
{
    auto g = lone(Role::Shield);
    g.step({{}, 0, Action::Strike});
    frames(g, 15);
    assert(g.units[0].hp == 45);
    g = lone(Role::Shield);
    g.step({{}, 0, Action::Shove});
    frames(g, 7);
    assert(g.units[0].broken == 155 && event(g, Cue::Open));
    g = lone();
    g.step({{}, 0, Action::Strike});
    frames(g, 16);
    assert(g.units[0].hp == 12 && g.stats.chain == 1);
    for (int ticks : {11, 12})
    {
        g = lone();
        g.commit(0);
        g.units[0].wind = ticks;
        frames(g, ticks, {{}, 0, Action::Rest, true});
        assert(g.hero.hp == 100 && g.stats.parries == (ticks == 11));
        if (ticks == 11)
        {
            g.step({{}, 0, Action::Strike});
            frames(g, 35);
            assert(!g.alive(0) && g.melee == 0);
        }
    }
    for (double angle : {69., 71.})
    {
        g = lone(Role::Infantry, direction(angle * Pi / 180) * 1.5);
        g.commit(0);
        g.units[0].wind = 1;
        g.step({{}, 0, Action::Rest, true});
        assert((g.hero.hp == 100) == (angle < 70));
    }
    for (int tick : {12, 13})
    {
        g = lone();
        g.commit(0);
        g.units[0].wind = tick;
        g.step({{-1, 0}, 0, Action::Dodge});
        frames(g, tick - 2);
        g.hero.p = {.2, 0};
        g.step({});
        assert((g.hero.hp == 100) == (tick == 12));
    }
    g = lone();
    g.units.clear();
    g.step({{1, 0}, 0, Action::Dodge});
    frames(g, 20);
    assert(std::abs(g.hero.p.x - 4) < 1e-6);
    g = lone();
    g.commit(0);
    g.hero.p = {1.5, 1.5};
    frames(g, 36);
    assert(g.hero.hp == 100);
    g = lone(Role::Gunner, {10, 0});
    g.commit(0);
    g.units[0].wind = 1;
    g.spawn(Role::Infantry, {5, 0});
    g.step({});
    assert(event(g, Cue::Hold) && g.guns == 0 && g.hero.hp == 100);
}
static void tactics()
{
    auto g = lone(Role::Infantry, {39, 2});
    g.hero.p = {38, 2};
    g.sense(0);
    auto &u = g.units[0];
    assert(u.visible);
    g.hero.p = {43, 2};
    g.decide(0);
    assert(!u.visible && u.last.x == 38 && u.intent == Intent::Search);
    g.noise = {40, 0};
    g.noiseUntil = 16;
    g.decide(0);
    assert(u.sense == Sense::Sound && u.last.x == 40);
    g.clock = 200;
    g.decide(0);
    assert(u.sense == Sense::Unknown && u.intent == Intent::Watch);
    g = lone(Role::Shield, {4, 0});
    g.spawn(Role::Standard, {6, 0});
    g.sense(0);
    g.clock = 12;
    g.decide(0);
    assert(g.units[0].intent == Intent::Screen);
    g = lone(Role::Infantry, {4, 0});
    g.hero.guard = 24;
    g.clock = 12;
    g.sense(0);
    g.clock = 26;
    g.decide(0);
    assert(g.units[0].intent == Intent::Flank);
    g = lone();
    g.spawn(Role::Infantry, {2, 1});
    g.commit(0);
    g.units[0].wind = 1;
    g.step({{}, 0, Action::Rest, true});
    assert(g.units[1].fear && g.units[1].morale < 100);
    g = Battle();
    g.spawn(Role::Standard, {6, 0}, 0);
    g.damage(5, 160, {}, Cue::Heavy);
    assert(g.flags == 1 && g.hero.charges == 4 && !g.alive(1));
    g.damage(5, 160, {}, Cue::Hit);
    assert(g.stats.score == 1650);
}
int main()
{
    combat();
    tactics();
    puts("Combat and tactics passed");
    Battle drill;
    bool seen[24]{};
    while (!drill.finished())
    {
        drill.step(pilot(drill));
        for (auto e : drill.events)
            seen[int(e.cue)] = true;
    }
    for (auto cue : {Cue::Block, Cue::Open, Cue::Parry, Cue::Counter, Cue::Hold, Cue::Rout})
        assert(seen[int(cue)]);
    assert(drill.clock == 1800 && drill.stage == Stage::Victory);
    puts("30 second drill passed");
}
