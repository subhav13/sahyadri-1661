#include "Battle.h"

namespace FirstLight
{
bool clear(Point a, Point b)
{
    Point line = b - a;
    for (auto rock : Cover)
    {
        double t = std::clamp((rock.p - a).dot(line) / std::max(.0001, line.dot(line)), 0., 1.);
        if ((a + line * t - rock.p).length() < rock.radius)
            return false;
    }
    return true;
}
void confine(Point &p)
{
    p.x = std::clamp(p.x, -6., 180.);
    p.y = std::clamp(p.y, -8., 8.);
    for (auto rock : Cover)
    {
        Point offset = p - rock.p;
        if (offset.length() < rock.radius + .34)
            p = rock.p + (offset.length() < .001 ? Point{1, 0} : offset.unit()) * (rock.radius + .34);
    }
}
bool Battle::lane(int id, Point end) const
{
    const Point origin = units[id].p, axis = (end - origin).unit();
    if (!clear(origin, end))
        return false;
    for (const auto &other : units)
    {
        if (other.hp <= 0 || &other == &units[id])
            continue;
        Point v = other.p - origin;
        if (v.dot(axis) > .08 && v.dot(axis) < (end - origin).length() + .18 &&
            std::abs(v.dot(axis.right())) < .42)
            return false;
    }
    return true;
}
void Battle::sense(int id)
{
    auto &u = units[id];
    Point gap = hero.p - u.p;
    bool saw = u.visible;
    u.visible = gap.length() < (saw ? 22 : 18) &&
                (gap.length() < 2.5 || direction(u.yaw).dot(gap.unit()) > .15) && clear(u.p, hero.p);
    if (u.visible)
    {
        if (!saw)
            u.ready = clock + 10 + id % 9;
        u.last = hero.p;
        u.seen = clock;
        u.memory = clock + 180;
        u.sense = Sense::Sight;
    }
    else if (clock < noiseUntil && (noise - u.p).length() < 9)
    {
        u.last = noise;
        u.memory = clock + 90;
        u.sense = Sense::Sound;
    }
    else
    {
        for (const auto &near : units)
        {
            if (near.hp > 0 && near.squad == u.squad && near.visible && clock - near.seen < 6 &&
                (near.p - u.p).length() < 6 && clear(near.p, u.p))
            {
                u.last = near.last;
                u.memory = clock + 72;
                u.sense = Sense::Call;
                return;
            }
        }
        if (clock >= u.memory)
            u.sense = Sense::Unknown;
    }
}

void Battle::cancel(int id)
{
    auto &u = units[id];
    if (u.wind)
        (u.gun() ? guns : melee)--;
    if (u.slot >= 0)
        slots[u.slot] = -1;
    u.slot = -1;
    u.wind = 0;
    u.combo = 0;
}
void Battle::commit(int id)
{
    auto &u = units[id];
    u.lock = hero.p;
    u.yaw = (u.lock - u.p).angle();
    u.wind = u.duration = u.gun()                    ? 84
                          : u.role == Role::Captain  ? 47
                          : u.role == Role::Standard ? 41
                          : u.role == Role::Shield   ? 43
                                                     : 36;
    u.combo = u.role == Role::Captain ? (phase == 3 ? 2 : 1) : u.role == Role::Standard ? 1 : 0;
    if (u.gun())
        ++guns;
    else
    {
        ++melee;
        nextCut = clock + 13;
    }
    emit(u.gun() ? Cue::Aim : Cue::Wind, u.p, id);
}
void Battle::react(Point where, int strength, double radius)
{
    for (int i = 0; i < int(units.size()); ++i)
    {
        auto &u = units[i];
        if (!alive(i) || u.boss() || (u.p - where).length() > radius)
            continue;
        u.morale = std::max(0, u.morale - strength);
        u.fear = 35 + (100 - u.morale) / 2;
        cancel(i);
        u.plan(Intent::Recoil, u.p + (u.p - where).unit() * 2, "formation shaken");
    }
}
void Battle::decide(int id)
{
    Unit &u = units[id];
    sense(id);
    if (u.wind || u.stun)
        return;
    if (u.slot >= 0)
    {
        slots[u.slot] = -1;
        u.slot = -1;
    }
    if (u.fear)
        return;
    if (u.role == Role::Runner && stage == Stage::Defend)
    {
        double side = u.home.y > 0 ? 1 : -1;
        if (u.visible && std::abs(u.last.y - u.p.y) < 1.5 && u.p.x > u.last.x)
            side = u.last.y > 0 ? -1 : 1;
        u.plan(Intent::Escape, {-6, side * 5}, "western gap");
        return;
    }
    if (!u.visible)
    {
        if (clock < u.memory)
            u.plan(Intent::Search, u.last, "lost contact");
        else
            u.plan(Intent::Watch, u.home, "on post");
        return;
    }
    Point outward = u.p - u.last;
    double dist = outward.length();
    double side = id % 2 ? 1 : -1;
    if (!u.boss() && hero.volley > 0 && hero.volley < 39 && (hero.volleyPoint - u.p).length() < 5)
    {
        u.plan(Intent::Recoil, u.p + (u.p - hero.volleyPoint).unit() * 4, "incoming arrows");
        return;
    }
    if (!u.boss() && hero.storm && dist < 5)
    {
        u.plan(Intent::Recoil, u.last + outward.unit() * 6, "storm");
        return;
    }
    if (u.gun())
    {
        if (!lane(id, u.last))
        {
            double flank = std::abs(u.p.y) > 6 ? (u.p.y > 0 ? -1 : 1) : side;
            u.plan(Intent::Relocate, u.p + outward.unit().right() * (flank * 3), "friendly in lane");
        }
        else
        {
            u.plan(Intent::Aim, u.last + outward.unit() * 11, "clear lane");
            if (!guns && !u.recovery && dist < 18 && clock >= u.ready)
                commit(id);
        }
        return;
    }
    if (u.recovery || clock < u.ready)
    {
        u.plan(Intent::Recover, u.last + outward.unit() * 2.7, "reset stance");
        return;
    }
    if (u.role == Role::Shield && !u.broken && dist > 2.4)
    {
        for (auto &leader : units)
            if (leader.hp > 0 && leader.boss() && leader.squad == u.squad && (leader.p - u.p).length() < 7 &&
                (leader.p - u.last).length() > 3)
            {
                u.plan(Intent::Screen, leader.p + (u.last - leader.p).unit() * 1.5, "protect officer");
                return;
            }
    }
    const bool flank = (u.role == Role::Scout || hero.guard > 20) && dist < 7 &&
                       outward.unit().dot(direction(hero.yaw)) > .25 && !u.boss();
    if (flank)
    {
        u.plan(Intent::Flank, u.last + direction(hero.yaw + side * 1.6) * 2.6, "open angle");
        return;
    }
    int preferred = int(std::round(outward.angle() * 4 / Pi)) + 8;
    for (int offset : {0, 1, -1, 2, -2})
    {
        int slot = (preferred + offset) % 8;
        if (slots[slot] >= 0)
            continue;
        slots[slot] = id;
        u.slot = slot;
        break;
    }
    if (u.slot < 0 || melee >= 4)
    {
        u.plan(Intent::Watch, u.last + outward.unit() * 4, "ring occupied");
        return;
    }
    u.plan(Intent::Close, u.last + direction(u.slot * Pi / 4) * 1.48, "angle reserved");
    if (dist <= 1.78 && clock >= nextCut)
        commit(id);
}

void Battle::crowd()
{
    // A linked list per 1 m cell. Keep ids stable for focus, reactions and replays.
    constexpr int Width = 19;
    std::array<int, 190 * Width> head;
    std::array<int, Budget> links{};
    head.fill(-1);
    auto cell = [](Point p) { return int(p.x + 7) * Width + int(p.y + 9); };
    for (int i = 0; i < int(units.size()); ++i)
    {
        if (!alive(i))
            continue;
        int bin = cell(units[i].p);
        links[i] = head[bin];
        head[bin] = i;
    }
    for (int i = 0; i < int(units.size()); ++i)
    {
        auto &u = units[i];
        if (!alive(i))
        {
            ++u.down;
            continue;
        }
        if (u.broken)
            --u.broken;
        if (u.stun)
            --u.stun;
        if (u.fear)
            --u.fear;
        if (u.recovery)
            --u.recovery;
        if ((clock + i) % 6 == 0)
            decide(i);
        if (u.wind)
        {
            if (u.wind == 1)
                release(i);
            else
                --u.wind;
            if (!hero.hp)
                break;
            continue;
        }
        Point delta = u.goal - u.p;
        if (!clear(u.p, u.goal))
        {
            // Pass a circular obstruction tangentially, without cutting through its collision.
            for (auto rock : Cover)
            {
                Point r = u.p - rock.p;
                if (r.length() < rock.radius + 1.4 && r.dot(delta) < 0)
                {
                    delta = r.right().unit() * (r.right().dot(delta) < 0 ? -1 : 1);
                    break;
                }
            }
        }
        double speed = u.intent == Intent::Escape ? 3.9 : u.intent == Intent::Recoil ? 3.6 : 2.65;
        Point wish = delta.unit() * std::min(speed, delta.length() * 4);
        auto separate = [&](Point d) {
            double dist = d.length();
            if (dist < .83)
                wish = wish + (dist < .001 ? direction(i * 2.4) : d.unit()) * ((.83 - dist) * 9);
        };
        separate(u.p - hero.p);
        int bin = cell(u.p);
        for (int dx = -1; dx <= 1; ++dx)
            for (int dy = -1; dy <= 1; ++dy)
                for (int j = head[bin + dx * Width + dy]; j >= 0; j = links[j])
                {
                    if (i == j || !alive(j))
                        continue;
                    Point diff = u.p - units[j].p;
                    separate(diff);
                    if (diff.length() < .8 && u.impulse.dot(diff) < -4)
                        units[j].impulse = u.impulse * .45;
                }
        u.velocity = u.stun ? Point{} : u.velocity + (wish - u.velocity) * .18;
        Point before = u.p;
        u.p = u.p + (u.velocity + u.impulse) * (1. / 60);
        u.impulse = u.impulse * .9;
        confine(u.p);
        u.stride += (u.p - before).length() * .55;
        Point look = u.visible && u.intent != Intent::Escape ? u.last - u.p : delta;
        if (!u.stun && look.length() > .03)
            u.yaw = turn(u.yaw, look.angle(), .105);
    }
}
} // namespace FirstLight
