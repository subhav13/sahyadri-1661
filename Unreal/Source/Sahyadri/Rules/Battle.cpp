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
    elapsed = 0;
    hero.action = hero.buffer = Action::Rest;
    hero.guard = hero.bufferLife = hero.volley = hero.storm = 0;
    if (stage == Stage::Standards)
    {
        for (int i = 0; i < 3; ++i)
        {
            auto site = Sites[i];
            spawn(Role::Standard, site, i);
            for (int j = 0; j < 6; ++j)
            {
                auto role = j == 0 || (i != 1 && j == 1) ? Role::Shield
                            : i != 0 && j >= 4           ? Role::Gunner
                            : j == 2                     ? Role::Scout
                                                         : Role::Infantry;
                Point pos = site + Point{j >= 4 ? 3. : -2., (j % 3 - 1) * 1.45};
                confine(pos);
                spawn(role, pos, i);
            }
        }
        return;
    }
    if (stage == Stage::Duel)
    {
        spawn(Role::Captain, {165, 0});
        return;
    }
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
void Battle::pressure()
{
    int tier = mode == Mode::Score ? elapsed / 1080 : 0;
    if (elapsed % (180 - tier * 22) == 0)
    {
        ++wave;
        double side = random(2) ? 1 : -1;
        double x = std::max(11., hero.p.x + 7);
        spawn(wave % 4 == 0 ? Role::Shield : Role::Infantry, {x, side * (1 + random(4))}, wave);
        if (wave % 3 == 0)
            spawn(Role::Scout, {x, -side * 4}, wave);
        if (wave % 5 == 0)
            spawn(Role::Gunner, {x + 2, side * 6}, wave);
        if (tier >= 2)
            spawn(Role::Infantry, {x + 2, -side * 3}, wave);
    }
    if (mode == Mode::Story && elapsed % 125 == 0)
        spawn(Role::Runner, {10, random(2) ? -4. : 4.}, wave);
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
            if (mode == Mode::Story && stats.escapes % 3 == 0)
                --stats.allies;
            emit(Cue::Escape, u.p, i);
        }
    }
    if (stage == Stage::Standards)
    {
        if (flags == 3)
            advance(Stage::Duel);
        return;
    }
    if (stage == Stage::Duel)
    {
        if (!alive(0))
        {
            advance(Stage::Victory);
            return;
        }
        if (phase == 1 && units[0].hp <= 335)
        {
            phase = 2;
            emit(Cue::Phase, units[0].p);
            for (int i = 0; i < 6; ++i)
                spawn(i % 2 ? Role::Infantry : Role::Scout, {164. + i % 3 * 2, i < 3 ? -5. : 5.});
        }
        if (phase == 2 && units[0].hp <= 160)
        {
            phase = 3;
            emit(Cue::Phase, units[0].p);
        }
        return;
    }
    if (mode == Mode::Story && stats.escapes >= 25)
    {
        advance(Stage::Defeat);
        return;
    }
    if (mode != Mode::Drill)
    {
        if (mode == Mode::Story && elapsed >= 3600)
            advance(Stage::Standards);
        else if (mode == Mode::Score && elapsed >= 5400)
            advance(Stage::Victory);
        else
            pressure();
        return;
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
    if (stage == Stage::Reveal)
    {
        if (++elapsed == 480 || input.skip)
        {
            advance(Stage::Defend);
            emit(Cue::Horn, hero.p);
        }
        return;
    }
    ++clock;
    ++elapsed;
    if (clock == 1 && mode != Mode::Story)
        emit(Cue::Horn, hero.p);
    player(input);
    if (stage != Stage::Duel || alive(0))
        crowd();
    if (hero.invulnerable)
        --hero.invulnerable;
    progress();
}
} // namespace FirstLight
