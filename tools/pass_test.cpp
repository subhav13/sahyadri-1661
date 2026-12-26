#include "PassFight.h"
#include <algorithm>
#include <cassert>
#include <cmath>
#include <iostream>
using namespace Pass;

static void advance(Fight &f, int ticks, Input control = {})
{
    for (int i = 0; i < ticks; i++)
    {
        f.step(control);
        control.pressed = Command::None;
    }
}
static Input press(Command cmd)
{
    Input input;
    input.pressed = cmd;
    return input;
}
static Fight incoming(int ticks)
{
    Fight f;
    f.add({1.67f, 0}, Role::Guard, 0);
    f.soldiers[0].state(Intent::Wind, ticks);
    return f;
}
static void defence()
{
    Input raised;
    raised.guard = true;
    auto hit = incoming(1);
    advance(hit, 1);
    assert(hit.hp == 91);
    auto late = incoming(11);
    advance(late, 11, raised);
    assert(late.hp == 100 && late.parries == 1 && late.counter == 0);
    advance(late, 22, press(Command::Strike));
    assert(late.yielded == 1 && late.hp == 100 && late.cue == Cue::Counter);
    advance(late, 75);
    assert(late.pose(0).clip == 13 && late.pose(0).phase == 1.f);
    auto early = incoming(12);
    advance(early, 12, raised);
    assert(early.parries == 0 && early.hp == 100 && early.stamina == 84);
    auto away = incoming(1);
    raised.yaw = 3.14159f;
    advance(away, 1, raised);
    assert(away.hp == 91);
    auto dodge = incoming(18);
    auto roll = press(Command::Roll);
    roll.move = {0, 1};
    advance(dodge, 21, roll);
    assert(std::abs(dodge.hero.y - 4.f) < .0001f && dodge.hp == 100);
    auto miss = incoming(4);
    miss.hero = {1.65f, 1.2f};
    float heading = miss.soldiers[0].yaw;
    advance(miss, 4);
    assert(miss.hp == 100 && miss.soldiers[0].yaw == heading);
}
static void openings()
{
    Fight f;
    f.add({2.11f, 0}, Role::Guard, 0);
    auto &s = f.soldiers[0];
    s.intent = Intent::Brace;
    f.toggleFocus(0);
    assert(f.focus == 0);
    advance(f, 12, press(Command::Strike));
    assert(s.hp == 45 && f.cue == Cue::Shield);
    advance(f, 10);
    // A late shove entered during strike recovery is buffered.
    advance(f, 17, press(Command::Shove));
    assert(s.broken > 0 && s.intent == Intent::Reel && f.cue == Cue::Open);
    assert(f.stamina == 86);
    f.toggleFocus(0);
    assert(f.focus == -1);
    advance(f, 25);
    Input run;
    run.move = {1, 0};
    advance(f, 14, run);
    advance(f, 20, press(Command::Strike));
    assert(s.hp == 27); // one and only one contact
    Fight crowd;
    for (int i = 0; i < 6; i++)
        crowd.add({1.45f + i * .37f, 0}, Role::Guard, 0);
    advance(crowd, 11, press(Command::Shove));
    int open = 0;
    for (int i = 0; i < 6; i++)
        open += crowd.soldiers[i].broken > 0;
    assert(open == 4);
}
static void tactics()
{
    Fight f;
    f.add({4.3f, -.2f}, Role::Guard, 0);
    f.add({6, 0}, Role::Captain, 0);
    f.add({5, 1}, Role::Scout, 0);
    Input block;
    block.guard = true;
    advance(f, 25, block);
    assert(f.soldiers[0].intent == Intent::Screen && f.soldiers[0].goal.x < f.soldiers[1].pos.x);
    assert(f.soldiers[2].intent == Intent::Flank && f.soldiers[2].goal.y > f.soldiers[2].pos.y);
    f.hero = {12, 0};
    advance(f, 6);
    assert(f.soldiers[0].intent == Intent::Search && f.soldiers[0].goal.x < .1f);
    Fight ranks;
    for (int i = 0; i < 6; ++i)
        ranks.add({2.5f, (i - 2.5f) * .71f}, Role::Scout, 0);
    ranks.add({6.1f, 0}, Role::Guard, 1);
    advance(ranks, 12);
    assert(ranks.soldiers[6].intent == Intent::Reserve);
    assert(ranks.soldiers[6].goal.x > 3.4f);
    ranks.soldiers[1].hp = 0;
    advance(ranks, 6);
    assert(ranks.soldiers[6].intent == Intent::Approach);
    Fight section;
    section.add({1.67f, 0}, Role::Captain, 0);
    section.add({3, 2}, Role::Guard, 0);
    section.add({7, -2}, Role::Scout, 0);
    section.add({8, 1}, Role::Guard, 1);
    section.soldiers[0].hp = 18;
    section.toggleFocus(0);
    advance(section, 13, press(Command::Strike));
    assert(section.captains == 1 && section.yielded == 1 && section.focus == -1);
    assert(section.soldiers[1].timer < section.soldiers[2].timer);
    advance(section, 60);
    assert(section.yielded == 3 && section.soldiers[3].hp > 0);
}
static void pressure()
{
    Fight f;
    for (int i = 0; i < Fight::Capacity; i++)
        f.add({float(i / 7) * 1.5f + 3.f, (i % 7 - 3) * 1.15f}, i % 3 == 0 ? Role::Guard : Role::Scout, 0);
    f.add({}, Role::Guard, 0);
    assert(f.size == Fight::Capacity);
    int worst = 0;
    for (int t = 0; t < 8000 && !f.ended(); ++t)
    {
        // Stress all 90 seconds even if the pilot misses a parry.
        f.hp = 100;
        Input command;
        command.yaw = t * .015f;
        command.move = facing(t * .009f);
        command.guard = (t % 170) < 45;
        if (t % 36 == 0)
            command.pressed = t % 72 == 0 ? Command::Shove : Command::Strike;
        f.step(command);
        int attacks = 0;
        for (int j = 0; j < f.size; ++j)
        {
            const auto &s = f.soldiers[j];
            attacks += s.intent == Intent::Wind;
            assert(s.pos.x >= -4.4f && s.pos.x <= 42.f && std::abs(s.pos.y) <= 4.35f);
            const auto frame = f.pose(j);
            assert(frame.phase >= 0.f && frame.phase <= 1 && frame.clip >= 0 && frame.clip < 18);
        }
        worst = std::max(worst, attacks);
        assert(attacks <= 3);
    }
    assert(f.tick == Fight::Limit && worst > 0);
    std::cout << f.size << " soldiers, " << f.tick << " simulation ticks, " << worst
              << " simultaneous windups at peak\n";
}
// An input-only encounter run. No writes to health, time or AI state.
// The pilot can see the telegraph at any angle and uses the same input path
// as the pawn. Its timing is deliberately more precise than human play.
static void survival()
{
    Fight f;
    for (int row = 0; row < 16; ++row)
        for (int k = 0; k < 7; ++k)
        {
            auto role = k == 3 && row % 5 == 0 ? Role::Captain
                        : (row + k) % 3 == 1   ? Role::Scout
                                               : Role::Guard;
            Vec pos{7.55f + 1.71f * row, (k - 3) * 1.19f};
            if (!row && k == 1)
            {
                pos = {3.26f, .12f};
                role = Role::Guard;
            }
            if (!row && k == 2)
            {
                pos = {5.05f, -2.2f};
                role = Role::Scout;
            }
            if (!row && k == 4)
            {
                pos = {5.63f, 2.35f};
                role = Role::Scout;
            }
            f.add(pos, role, (row + 2) / 5);
        }
    for (int t = 0; t < 7500 && !f.ended(); ++t)
    {
        Input input;
        int threat = f.danger();
        if (threat >= 0)
        {
            const auto &s = f.soldiers[threat];
            input.yaw = (s.pos - f.hero).angle();
            input.guard = s.timer <= 6;
        }
        if (!f.remaining && f.counter >= 0 && (threat < 0 || f.soldiers[threat].timer > 24))
            input.pressed = Command::Strike;
        f.step(input);
    }
    std::cout << "Input-only pilot: " << f.tick << " ticks, " << f.hp << " health, " << f.parries
              << " parries, " << f.captains << " captains yielded, " << f.yielded << " total surrendered\n";
    assert(f.ended() && f.hp > 0 && f.parries > 0 && f.yielded > 0);
}

int main()
{
    defence();
    openings();
    tactics();
    pressure();
    survival();
    std::cout << "Guard, parry timing, buffered shove, dodge, directions, morale and pressure passed\n";
}
