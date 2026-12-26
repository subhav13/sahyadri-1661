#include "PassPilot.h"
#include "PassFoley.h"
#include "PassView.h"
#include <cassert>
#include <fstream>
#include <iostream>
#include <string>
using namespace Pass;

// Flat-ground approximation. Test the line from the camera to a point
// 1.32 m up the officer's torso against each standing opponent's column.
static bool blocked(const Fight &fight, float yaw, float pitch)
{
    const float tilt = pitch * .01745329252f;
    const Vec forward = facing(yaw);
    const float pivotY = fight.hero.y + .56f * forward.right().y;
    const float span = View::arm(pivotY, -forward.y * std::cos(tilt), false) * std::cos(tilt);
    for (int i = 0; i < fight.size; ++i)
    {
        const auto &s = fight.soldiers[i];
        const Vec gap = s.pos - fight.hero;
        const float back = -gap.dot(forward);
        if (!s.hp || back < .35f || back > span + .30f)
            continue;
        const float fraction = back / span;
        const float across = gap.dot(forward.right()) - .56f * fraction;
        const float height = 1.32f + .05f * fraction + back * std::tan(tilt);
        if (std::abs(across) < .40f && height < 1.90f)
            return true;
    }
    return false;
}

int main(int argc, char **argv)
{
    Fight f;
    std::string name;
    Vec pos;
    int squad;
    while (std::cin >> name >> pos.x >> pos.y >> squad)
    {
        assert(name == "Scout" || name == "Captain" || name == "Guard");
        f.add(pos, name == "Captain" ? Role::Captain : name == "Scout" ? Role::Scout : Role::Guard, squad);
    }
    assert(f.size == 112 && f.soldiers[0].role == Role::Guard);
    Pilot p;
    View view;
    int low = 0, raised = 0;
    Foley foley;
    std::ofstream events;
    if (argc == 2)
    {
        events.open(argv[1]);
        assert(events);
        events << "step,sound,db,pitch\n";
    }
    std::array<int, 4> count{};
    std::array<int, 5> actions{};
    float distance = 0;
    for (int step = 0; step < 1800; ++step)
    {
        const float last = p.look;
        const Vec at = f.hero;
        const Input input = p.sample(f);
        assert(std::abs(last - input.yaw) < .065f);
        const auto old = f.action;
        const int frozen = f.freeze;
        const int impacts = count[int(Sound::Ward)];
        foley.advance(f, input, [&](SoundEvent e) {
            assert(!frozen && e.step == step + 1 && e.db < 0 && e.pitch > .7f && e.pitch < 1.2f);
            ++count.at(int(e.sound));
            if (events.is_open())
                events << e.step << ',' << int(e.sound) << ',' << e.db << ',' << e.pitch << '\n';
        });
        assert(count[int(Sound::Ward)] - impacts == int(f.freeze > frozen));
        const float lastLift = view.lift;
        view.advance(f, p.look);
        assert(view.lift >= 0 && view.lift <= 13 && std::abs(view.lift - lastLift) <= .40001f);
        assert(view.pitch(-5) == -5 && view.pitch(30) == 30);
        if (step % 2 == 1)
        {
            low += blocked(f, p.look, 11);
            raised += blocked(f, p.look, view.pitch(11));
        }
        distance += (f.hero - at).length();
        if (old != f.action)
            ++actions[int(f.action)];
        if ((step+1) % 300 == 0)
            std::cout << (step + 1)/60 << " s: " << f.tick << " ticks, HP " << f.hp << ", " << f.parries
                      << " parries, " << f.yielded << " surrendered, " << distance << " m traveled\n";
    }
    std::cout << "Strike / shove / sweep / roll: ";
    for (int i = 1; i < 5; ++i)
        std::cout << actions[i] << ' ';
    std::cout << std::endl;
    assert(!f.ended() && f.yielded && f.parries && distance > 5);
    std::cout << "Treads / swings / impacts / clangs: ";
    for (int n : count)
    {
        assert(n > 0);
        std::cout << n << ' ';
    }
    std::cout << std::endl;
    assert(foley.step == 1800 && count[int(Sound::Steel)] >= f.parries);
    std::cout << "Potential torso obstructions over 900 views, fixed / assisted: "
              << low << " / " << raised << std::endl;
    assert(low > 0 && raised * 3 < low);
    view.assist = false;
    for (int i = 0; i < 240; ++i)
        view.advance(f, p.look);
    assert(view.lift < .02f);
    for (int i = 1; i < 5; ++i)
        assert(actions[i] > 0);
}
