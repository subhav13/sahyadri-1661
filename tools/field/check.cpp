#include "Battle.h"
#include "Pilot.h"
#include <cassert>
#include <chrono>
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
static void campaign()
{
    Session s(Mode::Story);
    s.tick({{}, 0, Action::Strike, false, false, true});
    assert(s.game.hero.action == Action::Rest);
    auto &g = s.game;
    g.stats.escapes = 23;
    g.units.back().p.x = -5;
    s.tick({});
    assert(g.stats.escapes == 24 && !g.finished());
    g.spawn(Role::Runner, {-5, 0});
    s.tick({});
    assert(g.stage == Stage::Defeat);
    s.retry();
    assert(g.stats.escapes == 0 && g.stage == Stage::Defend);
    g.elapsed = 3599;
    s.tick({});
    assert(g.stage == Stage::Standards);
    g.hero.hp = 0;
    s.tick({});
    assert(g.stage == Stage::Defeat);
    s.retry();
    std::array<int, 3> order = {0, 1, 2};
    do
    {
        Session route = s;
        auto &b = route.game;
        for (auto site : order)
        {
            b.hero.p = Sites[site];
            b.damage(site * 7, 160, {}, Cue::Heavy);
            route.tick({});
        }
        assert(b.flags == 3 && b.stage == Stage::Duel && b.units.size() == 1);
        b.hero.hp = 0;
        route.tick({});
        route.retry();
        assert(b.stage == Stage::Duel && b.units.front().hp == 500);
        for (int hp : {336, 335, 161, 160})
        {
            b.units[0].hp = hp;
            route.tick({});
            route.tick({});
            assert(b.phase == (hp > 335 ? 1 : hp > 160 ? 2 : 3));
            assert(b.units.size() == (hp > 335 ? 1 : 7));
        }
        b.damage(0, 160, {}, Cue::Heavy);
        route.tick({});
        assert(b.stage == Stage::Victory && b.melee == 0 && b.guns == 0);
        auto score = b.stats.score;
        frames(b, 120, {{}, 0, Action::Sweep});
        assert(b.stats.score == score && b.hero.hp == 100);
    } while (std::next_permutation(order.begin(), order.end()));
    puts("Escape boundary, checkpoints, all six standard orders and surrender passed");
}

static void replay(Mode mode, unsigned seed)
{
    Battle g(mode, seed);
    std::vector<Input> tape;
    struct ReplayFrame
    {
        Point hero;
        Stage stage;
        int clock, score, health;
        std::vector<Event> events;
    };
    std::vector<ReplayFrame> expected;
    while (!g.finished() && g.frame < 16000)
    {
        tape.push_back(pilot(g));
        g.step(tape.back());
        expected.push_back({g.hero.p, g.stage, g.clock, g.stats.score, g.hero.hp, g.events});
        int guns = 0, melee = 0;
        for (const auto &u : g.units)
            if (u.wind)
                (u.gun() ? guns : melee)++;
        assert(guns == g.guns && guns <= 1 && melee == g.melee && melee <= 4);
        for (int slot = 0; slot < 8; slot++)
            if (g.slots[slot] >= 0)
                assert(g.units[g.slots[slot]].slot == slot);
    }
    assert(g.stage == Stage::Victory);
    Battle other(mode, seed);
    for (std::size_t i = 0; i < tape.size(); ++i)
    {
        other.step(tape[i]);
        const auto &frame = expected[i];
        assert(other.hero.p.x == frame.hero.x && other.hero.p.y == frame.hero.y && other.stage == frame.stage);
        assert(other.clock == frame.clock && other.stats.score == frame.score && other.hero.hp == frame.health);
        assert(other.events.size() == frame.events.size());
        for (std::size_t j = 0; j < frame.events.size(); ++j)
        {
            const auto &a = frame.events[j], &b = other.events[j];
            assert(a.cue == b.cue && a.id == b.id && a.p.x == b.p.x && a.p.y == b.p.y);
        }
    }
    printf("mode %d seed %u frames %d clock %d HP %d score %d escapes %d parries %d\n", int(mode), seed,
           g.frame, g.clock, g.hero.hp, g.stats.score, g.stats.escapes, g.stats.parries);
}

static void timing(int count, bool fullTick)
{
    using Clock = std::chrono::steady_clock;
    auto g = lone();
    g.units.clear();
    // Hold the director on the standards stage so the same force remains active.
    g.stage = Stage::Standards;
    for (int i = 0; i < count; ++i)
        g.spawn(i % 11 ? Role::Infantry : Role::Gunner, {2. + i / 14, double(i % 14 - 7)});
    std::vector<double> times;
    for (int i = 0; i < 1860; ++i)
    {
        g.hero.invulnerable = 2;
        auto start = Clock::now();
        if (fullTick)
            g.step({});
        else
        {
            ++g.clock;
            g.crowd();
        }
        auto end = Clock::now();
        if (i >= 60)
            times.push_back(std::chrono::duration<double, std::micro>(end - start).count());
        g.events.clear();
    }
    assert(!g.finished() && g.units.size() == std::size_t(count));
    std::sort(times.begin(), times.end());
    printf("%d soldiers, %s, 1800 ticks in us: median %.2f p95 %.2f max %.2f\n",
           count, fullTick ? "full rules" : "crowd only", times[900], times[1709], times.back());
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
    campaign();
    for (auto mode : {Mode::Drill, Mode::Story, Mode::Score})
        for (unsigned seed = 1; seed <= 10; ++seed)
            replay(mode, seed);
    for (int count : {30, 60, 100, 140})
    {
        timing(count, false);
        timing(count, true);
    }
}
