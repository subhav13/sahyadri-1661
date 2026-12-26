#include "Battle.h"

namespace FirstLight
{
int Battle::target(double yaw, double range) const
{
    int nearest = -1;
    for (int i = 0; i < int(units.size()); ++i)
    {
        const Point delta = units[i].p - hero.p;
        if (alive(i) && delta.length() < range && delta.unit().dot(direction(yaw)) >= .5 &&
            clear(hero.p, units[i].p))
        {
            range = delta.length();
            nearest = i;
        }
    }
    return nearest;
}

void Battle::player(Input input)
{
    auto &h = hero;
    if (input.focus)
        h.focus = h.focus < 0 ? target(input.yaw, 14) : -1;
    if (!alive(h.focus) || (units[h.focus].p - h.p).length() > 16)
        h.focus = -1;
    if (!alive(h.counter) || !units[h.counter].stun)
        h.counter = -1;
    if (input.press != Action::Rest)
    {
        h.buffer = input.press;
        h.bufferLife = 9;
    }
    if (h.age >= h.duration ||
        (h.action != Action::Dodge && h.age > h.impact + 3 && (input.guard || h.buffer == Action::Dodge)))
        h.action = Action::Rest;
    double desired = h.focus < 0 ? input.yaw : (units[h.focus].p - h.p).angle();
    if (h.action == Action::Rest)
    {
        h.yaw = turn(h.yaw, desired, .25);
        const auto action = h.buffer;
        auto begin = [&](int duration, int impact) {
            h.action = action;
            h.duration = duration;
            h.impact = impact;
            h.age = 0;
            h.aim = direction(h.yaw);
            ++h.swing;
            h.contacts = 0;
            h.bufferLife = 0;
            noise = h.p;
            noiseUntil = clock + 16;
        };
        if (action == Action::Strike)
        {
            int id = h.counter >= 0 ? h.counter : h.focus >= 0 ? h.focus : target(desired, 2.65);
            if (id >= 0)
                h.yaw = (units[id].p - h.p).angle();
            h.combo = clock - h.lastCut > 53 ? 1 : h.combo % 3 + 1;
            h.lastCut = clock;
            begin(h.combo == 3 ? 35 : 26, h.combo == 3 ? 14 : 10);
        }
        else if (action == Action::Shove && !h.shoveCD)
        {
            begin(29, 8);
            h.shoveCD = 56;
        }
        else if (action == Action::Sweep && !h.sweepCD)
        {
            begin(44, 15);
            h.sweepCD = 54;
        }
        else if (action == Action::Dodge)
        {
            begin(21, 21);
            h.dash = input.move.length() > .1 ? input.move.unit() : h.aim.right();
            h.invulnerable = 12;
        }
        else if (action == Action::Storm && h.resolve >= 100)
        {
            begin(25, 8);
            h.resolve = 0;
            h.storm = 360;
            emit(Cue::Storm, h.p);
        }
        else if (action == Action::Volley && h.charges && !h.volley)
        {
            begin(18, 6);
            --h.charges;
            h.volley = 48;
            int id = h.focus >= 0 ? h.focus : target(h.yaw, 18);
            h.volleyPoint = id >= 0 ? units[id].p : h.p + h.aim * 7;
            emit(Cue::Warning, h.volleyPoint);
        }
    }
    if (!h.bufferLife || !--h.bufferLife)
        h.buffer = Action::Rest;
    h.guard = input.guard && h.action == Action::Rest ? h.guard + 1 : 0;
    const double speed = h.action == Action::Rest && !h.guard ? 6 : 2;
    Point desiredV = input.move * (speed / std::max(1., input.move.length()));
    h.velocity = h.velocity + (desiredV - h.velocity) * .25;
    Point delta = h.action == Action::Dodge ? h.dash * (4. / 21) : h.velocity * (1. / 60);
    h.p = h.p + delta;
    confine(h.p);
    if (stage == Stage::Defend)
        h.p.x = std::min(22., h.p.x);
    h.stride += delta.length() * .51;
    if (h.action != Action::Rest && ++h.age >= h.impact && h.age < h.impact + 4)
        hitWindow();
    if (h.volley && !--h.volley)
    {
        emit(Cue::Arrows, h.volleyPoint);
        for (int i = 0; i < int(units.size()); ++i)
            if (alive(i) && (units[i].p - h.volleyPoint).length() <= 5)
                damage(i, 36, {}, Cue::Hit);
    }
    if (h.storm && !--h.storm)
        h.resolve = 0;
    if (h.storm && h.storm % 15 == 0)
        for (int i = 0; i < int(units.size()); ++i)
            if (alive(i) && (units[i].p - h.p).length() <= 3.5 && clear(h.p, units[i].p))
                damage(i, 20, {}, Cue::Hit);
    if (h.shoveCD)
        --h.shoveCD;
    if (h.sweepCD)
        --h.sweepCD;
}

void Battle::hitWindow()
{
    auto &h = hero;
    bool shove = h.action == Action::Shove, sweep = h.action == Action::Sweep;
    if (!shove && !sweep && h.action != Action::Strike)
        return;
    for (int i = 0; i < int(units.size()); ++i)
    {
        Unit &u = units[i];
        if (u.lastSwing == h.swing)
            continue;
        if (!alive(i))
            continue;
        const Point delta = u.p - h.p;
        if (delta.length() > (shove ? 4 : sweep ? 2.8 : 2.2) || !clear(h.p, u.p))
            continue;
        if (!sweep && delta.unit().dot(h.aim) < std::cos((shove ? 34 : 50) * Pi / 180))
            continue;
        if (shove && h.contacts >= 4)
            break;
        ++h.contacts;
        u.lastSwing = h.swing;
        bool counter = h.counter == i && u.stun && !sweep && !shove;
        if (shove)
        {
            cancel(i);
            u.broken = 156;
            u.stun = 29;
            u.impulse = delta.unit() * 6;
            emit(Cue::Open, u.p, i);
            continue;
        }
        bool shield = u.role == Role::Shield || (u.role == Role::Captain && phase == 1);
        if (!counter && shield && !u.broken && direction(u.yaw).dot(delta.unit()) < -.342)
        {
            emit(Cue::Block, u.p, i);
            freeze = 2;
            continue;
        }
        bool heavy = !sweep && h.combo == 3;
        damage(i,
               counter ? 60
               : sweep ? 14
               : heavy ? 30
                       : 18,
               delta.unit() * (heavy ? 15 : 2),
               counter ? Cue::Counter
               : heavy ? Cue::Heavy
                       : Cue::Hit);
        if (counter)
            h.counter = -1;
        freeze = heavy || counter ? 4 : 2;
        h.resolve = std::min(100, h.resolve + 4);
    }
}

void Battle::damage(int id, int amount, Point impulse, Cue cue)
{
    auto &u = units[id];
    if (!alive(id) || finished())
        return;
    emit(cue, u.p, id);
    u.hp -= amount;
    u.impulse = impulse;
    if (!u.boss() || cue == Cue::Counter || cue == Cue::Heavy)
    {
        cancel(id);
        u.stun = 12;
    }
    if (clock - stats.lastHit > 120)
        stats.chain = 0;
    stats.lastHit = clock;
    stats.longest = std::max(stats.longest, ++stats.chain);
    stats.score += (u.hp <= 0 ? 150 : 35) * std::min(6, 1 + stats.chain / 5);
    if (u.hp <= 0)
        yield(id);
}

void Battle::release(int id)
{
    auto &u = units[id];
    const auto delta = hero.p - u.p;
    const auto axis = (u.lock - u.p).unit();
    const bool gun = u.gun();
    const int follow = u.combo;
    cancel(id);
    u.recovery = gun ? 140 : u.boss() ? 54 : 72;
    if (gun)
    {
        if (!lane(id, u.p + axis * std::max((u.lock - u.p).length(), delta.dot(axis))))
        {
            u.plan(Intent::Relocate, u.p + axis.right() * 2, "lane crossed");
            emit(Cue::Hold, u.p, id);
            u.recovery = 34;
            return;
        }
        emit(Cue::Shot, u.p, id);
    }
    bool contact = gun ? delta.dot(axis) > 0 && delta.length() < 19 && std::abs(delta.dot(axis.right())) <= .4
                       : delta.length() <= 2.05 && axis.dot(delta.unit()) >= .55;
    bool front = direction(hero.yaw).dot(delta.unit()) <= -std::cos(70 * Pi / 180);
    if (contact && clear(u.p, hero.p) && !hero.invulnerable)
    {
        if (hero.guard && front)
        {
            if (hero.guard <= 11 && !gun)
            {
                ++stats.parries;
                hero.counter = id;
                hero.resolve = std::min(100, hero.resolve + 12);
                u.stun = 90;
                slow = 18;
                emit(Cue::Parry, u.p, id);
                react(u.p, 26, 4.8);
                return;
            }
            emit(Cue::Block, hero.p, id);
        }
        else
        {
            hero.hp = std::max(0, hero.hp - (gun ? 14 : u.boss() ? 16 : 9));
            hero.invulnerable = 26;
            stats.chain = 0;
            ++stats.hits;
            emit(Cue::Hurt, hero.p, id);
        }
    }
    if (follow && hero.hp && u.visible && delta.length() <= 2.4)
    {
        // New telegraph and direction for each cut of an officer's sequence.
        u.recovery = 0;
        commit(id);
        u.combo = follow - 1;
        u.wind = u.duration = (u.role == Role::Captain && phase == 3 && follow == 1) ? 51 : 24;
    }
}
} // namespace FirstLight
