#include "PassPilot.h"
#include <cassert>
#include <iostream>
#include <string>
using namespace Pass;

int main()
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
    std::array<int, 5> actions{};
    float distance = 0;
    for (int step = 0; step < 1800; ++step)
    {
        const float last = p.look;
        const Vec at = f.hero;
        const Input input = p.sample(f);
        assert(std::abs(last - input.yaw) < .065f);
        const auto old = f.action;
        f.step(input);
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
    for (int i = 1; i < 5; ++i)
        assert(actions[i] > 0);
}
