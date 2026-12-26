#include "PassPilot.h"
#include <godot_cpp/classes/ref_counted.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/godot.hpp>
#include <godot_cpp/variant/packed_float32_array.hpp>

using namespace godot;

// PassFight owns all simulation. The bridge exchanges metres, radians and
// animation indices. One Godot physics tick drives one step of the UE rules.
class PassSession : public RefCounted
{
    GDCLASS(PassSession, RefCounted)
    Pass::Fight fight;
    Pass::Pilot pilot;
    float aim = 0;

  protected:
    static void _bind_methods()
    {
        ClassDB::bind_method(D_METHOD("start", "formation"), &PassSession::start);
        ClassDB::bind_method(D_METHOD("control", "x", "y", "yaw", "block", "command", "lock", "demo"),
                             &PassSession::control);
        ClassDB::bind_method(D_METHOD("snapshot"), &PassSession::snapshot);
    }

  public:
    void start(const PackedFloat32Array &formation)
    {
        fight = {};
        pilot = {};
        aim = 0;
        for (int i = 0; i + 3 < formation.size(); i += 4)
            fight.add({formation[i], formation[i + 1]},
                      Pass::Role(std::clamp(int(formation[i + 2]), 0, 2)), int(formation[i + 3]));
    }

    void control(float x, float y, float yaw, bool block, int command, bool lock, bool demo)
    {
        if (demo)
        {
            const auto intent = pilot.sample(fight);
            aim = intent.yaw;
            fight.step(intent);
            return;
        }
        if (lock)
            fight.toggleFocus(aim);
        if (fight.focus >= 0)
        {
            const auto line = fight.soldiers[fight.focus].pos - fight.hero;
            aim += std::clamp(Pass::deltaAngle(line.angle(), aim), -.1f, .1f);
        }
        else
            aim = yaw;
        const auto front = Pass::facing(aim);
        fight.step({front * x + front.right() * y, aim, block, Pass::Command(std::clamp(command, 0, 4))});
    }

    PackedFloat32Array snapshot() const
    {
        PackedFloat32Array state;
        // Header followed by 5 floats per fighter, officer first.
        const auto &g = fight;
        state.resize(16 + (g.size + 1) * 5);
        float *out = state.ptrw();
        const int threat = g.danger();
        *out++ = aim;
        *out++ = float(g.hp);
        *out++ = g.stamina;
        *out++ = float(g.tick);
        *out++ = float(g.parries);
        *out++ = float(g.yielded);
        *out++ = float(g.cue);
        *out++ = float(g.freeze);
        *out++ = float(g.focus);
        *out++ = float(g.ended());
        *out++ = float(threat);
        *out++ = threat < 0 ? 0.f : float(g.soldiers[threat].timer);
        *out++ = threat < 0 ? 0.f : float(g.soldiers[threat].duration);
        *out++ = float(g.combo);
        *out++ = g.velocity.length();
        *out++ = float(pilot.steps);
        auto write = [&](Pass::Vec pos, float yaw, Pass::Pose pose) {
            *out++ = pos.x;
            *out++ = pos.y;
            *out++ = yaw;
            *out++ = float(pose.clip);
            *out++ = pose.phase;
        };
        write(g.hero, g.yaw, g.heroPose());
        for (int i = 0; i < g.size; ++i)
            write(g.soldiers[i].pos, g.soldiers[i].yaw, g.pose(i));
        return state;
    }
};

static void initialize_pass(ModuleInitializationLevel level)
{
    if (level == MODULE_INITIALIZATION_LEVEL_SCENE)
        ClassDB::register_class<PassSession>();
}

static void uninitialize_pass(ModuleInitializationLevel) {}

extern "C" GDExtensionBool GDE_EXPORT pass_library_init(
    GDExtensionInterfaceGetProcAddress get_proc, GDExtensionClassLibraryPtr library,
    GDExtensionInitialization *initialization)
{
    GDExtensionBinding::InitObject init(get_proc, library, initialization);
    init.register_initializer(initialize_pass);
    init.register_terminator(uninitialize_pass);
    init.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE);
    return init.init();
}
