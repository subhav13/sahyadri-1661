#pragma once
#include "Battle.h"

namespace FirstLight
{
// A controller for unattended replays. Only produces public inputs.
inline Input pilot(const Battle &g)
{
    const auto &h = g.hero;
    Input in;
    double nearest = 1000;
    int target = -1;
    int warning = 999;
    for (int i = 0; i < int(g.units.size()); ++i)
    {
        if (!g.alive(i))
            continue;
        const auto &u = g.units[i];
        double distance = (u.p - h.p).length();
        if (u.wind && u.wind < warning && (u.gun() || distance < 2.1))
        {
            warning = u.wind;
            in.yaw = (u.p - h.p).angle();
        }
        double cost = distance + (u.gun() ? 3 : 0);
        if (g.stage == Stage::Standards && !u.boss() && distance > 3)
            cost += 180;
        if (g.stage == Stage::Defend && g.mode != Mode::Drill && u.p.x > 6)
            cost += 80;
        if (h.counter == i)
            cost = 0;
        if (cost < nearest)
        {
            target = i;
            nearest = cost;
        }
    }
    if (g.mode == Mode::Drill)
    {
        if (g.clock < 26)
        {
            if (!g.frame)
                in.press = Action::Strike;
            return in;
        }
        if (g.clock < 62)
        {
            in.press = Action::Shove;
            return in;
        }
        if (g.clock < 220 && !g.stats.parries)
        {
            in.guard = warning <= 7;
            return in;
        }
    }
    if (warning <= 8)
    {
        in.guard = true;
        return in;
    }
    if (target < 0)
        return in;
    auto &u = g.units[target];
    Point gap = u.p - h.p;
    in.yaw = gap.angle();
    if (nearest > 75 && g.stage == Stage::Defend)
    {
        in.move = (Point{} - h.p).unit();
        return in;
    }
    if (gap.length() > 1.36)
        in.move = gap.unit();
    for (auto rock : Cover)
    {
        Point d = h.p - rock.p;
        if (d.length() < rock.radius + .8 && d.dot(gap) < 0 && !clear(h.p, u.p))
            in.move = d.right().unit() * (d.right().dot(gap) < 0 ? -1 : 1);
    }
    if (h.action != Action::Rest)
        return in;
    bool shield = (u.role == Role::Shield || (u.role == Role::Captain && g.phase == 1)) && !u.broken;
    if (h.counter >= 0)
        in.press = Action::Strike;
    else if (h.resolve >= 100 && gap.length() < 3)
        in.press = Action::Storm;
    else if (shield && !h.shoveCD && gap.length() < 2.8)
        in.press = Action::Shove;
    else if (gap.length() < 2.12)
        in.press = Action::Strike;
    else if (gap.length() > 5 && gap.length() < 12 && h.charges && g.mode != Mode::Drill)
        in.press = Action::Volley;
    return in;
}
} // namespace FirstLight
