#include "Battle.h"

namespace FirstLight
{
Battle::Battle(Mode selected, unsigned initialSeed) : mode(selected), seed(initialSeed)
{
    units.reserve(Budget);
    slots.fill(-1);
    advance(mode == Mode::Story ? Stage::Reveal : Stage::Defend);
}

void Battle::spawn(Role role, Point p, int squad)
{
    Unit u;
    u.p = u.home = u.goal = p;
    u.role = role;
    u.squad = squad;
    u.hp = role == Role::Captain    ? 500
           : role == Role::Standard ? 160
           : role == Role::Shield   ? 45
           : role == Role::Gunner   ? 20
                                    : 30;
    u.stride = random(100) * .01;
    for (int i = 0; i < int(units.size()); ++i)
        if (!alive(i) && units[i].down > 90)
        {
            if (hero.focus == i)
                hero.focus = -1;
            if (hero.counter == i)
                hero.counter = -1;
            units[i] = u;
            return;
        }
    if (units.size() < Budget)
        units.push_back(u);
}
void Battle::retire()
{
    units.clear();
    slots.fill(-1);
    guns = melee = nextCut = noiseUntil = 0;
    hero.focus = hero.counter = -1;
}
void Battle::advance(Stage next)
{
    stage = next;
    elapsed = 0;
    if (finished())
    {
        for (int i = 0; i < int(units.size()); ++i)
        {
            cancel(i);
            if (alive(i) && stage == Stage::Victory)
            {
                units[i].hp = 0;
                units[i].plan(Intent::Yield, units[i].p, "truce");
            }
        }
        hero.action = Action::Rest;
        hero.guard = hero.storm = hero.volley = 0;
        emit(stage == Stage::Victory ? Cue::Yield : Cue::Defeat, hero.p);
        return;
    }
    retire();
    if (stage == Stage::Reveal)
        return;
    spawn(Role::Shield, {1.65, 0}, 0);
    spawn(Role::Scout, {5, 3.8}, 0);
    spawn(Role::Scout, {5, -3.8}, 0);
    spawn(Role::Gunner, {11, 2}, 0);
    spawn(Role::Runner, {12, -5}, 0);
}

void Battle::yield(int id)
{
    auto &u = units[id];
    cancel(id);
    u.hp = 0;
    u.plan(Intent::Yield, u.p, "yielded");
    if (u.role != Role::Standard)
        return;
    ++flags;
    stats.score += 1500;
    hero.hp = std::min(100, hero.hp + 35);
    ++hero.charges;
    emit(Cue::Rout, u.p, id);
    for (int i = 0; i < int(units.size()); ++i)
    {
        auto &other = units[i];
        if (alive(i) && !other.boss() && (other.squad == u.squad || (u.p - other.p).length() <= 14))
        {
            cancel(i);
            other.hp = 0;
            other.morale = 0;
            other.plan(Intent::Yield, other.p, "standard fell");
        }
    }
    react(u.p, 55, 19);
}
void Battle::progress()
{
    if (!hero.hp)
    {
        advance(Stage::Defeat);
        return;
    }
    for (int i = 0; i < int(units.size()); ++i)
    {
        auto &u = units[i];
        if (alive(i) && u.role == Role::Runner && u.p.x <= -4)
        {
            cancel(i);
            u.hp = 0;
            u.escaped = true;
            ++stats.escapes;
            emit(Cue::Escape, u.p, i);
        }
    }
    if (elapsed == 300 || elapsed == 585 || elapsed == 850 || elapsed == 1110)
    {
        spawn(Role::Infantry, {hero.p.x + 5, 3}, 0);
        spawn(Role::Shield, {hero.p.x + 5, -2}, 0);
        spawn(Role::Runner, {hero.p.x + 7, -4}, 0);
    }
    if (elapsed == 1280)
        spawn(Role::Standard, {std::min(23., hero.p.x + 8), 0}, 0);
    if (elapsed >= 1800)
        advance(flags ? Stage::Victory : Stage::Defeat);
}

void Battle::step(Input input)
{
    events.clear();
    if (finished())
        return;
    ++frame;
    if (freeze || slow)
    {
        if (input.press != Action::Rest)
        {
            hero.buffer = input.press;
            hero.bufferLife = 9;
        }
        if (freeze)
        {
            --freeze;
            return;
        }
        --slow;
        if (slow % 5 != 0 && slow % 5 != 3)
            return;
    }
    ++clock;
    ++elapsed;
    if (clock == 1)
        emit(Cue::Horn, hero.p);
    player(input);
    crowd();
    if (hero.invulnerable)
        --hero.invulnerable;
    progress();
}
} // namespace FirstLight
