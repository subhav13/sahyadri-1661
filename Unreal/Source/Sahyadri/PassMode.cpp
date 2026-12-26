#include "PassMode.h"
#include "Animation/AnimSequence.h"
#include "Animation/AnimSingleNodeInstance.h"
#include "Animation/SkeletalMeshActor.h"
#include "Camera/CameraComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/Canvas.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/ConfigCacheIni.h"
#include "Modules/ModuleManager.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundWave.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Sahyadri, "Sahyadri");

namespace
{
using namespace FirstLight;
FVector WorldPoint(Point P, double Height = 1)
{
    return {P.x * 100, P.y * 100, Height};
}
const TCHAR *SaveSection = TEXT("FirstLight");
const TCHAR *Styles[] = {TEXT("Guard"), TEXT("Scout"), TEXT("Captain")};
const TCHAR *Cues[] = {TEXT("Horn"), TEXT("Guard"), TEXT("Steel"), TEXT("Ring"),   TEXT("Cloth"),   TEXT("Breath"),
                       TEXT("Step"), TEXT("Water"), TEXT("Shot"),  TEXT("Volley"), TEXT("Retreat"), TEXT("Birds")};
} // namespace

APassMode::APassMode()
{
    DefaultPawnClass = APassPawn::StaticClass();
    HUDClass = APassHUD::StaticClass();
}

APassPawn::APassPawn()
{
    PrimaryActorTick.bCanEverTick = true;
    Eye = CreateDefaultSubobject<UCameraComponent>(TEXT("Shoulder"));
    SetRootComponent(Eye);
    Eye->FieldOfView = 75;
    CueAttenuation = CreateDefaultSubobject<USoundAttenuation>(TEXT("PassCueAttenuation"));
    CueAttenuation->Attenuation.bSpatialize = true;
    CueAttenuation->Attenuation.AttenuationShapeExtents = FVector(250, 0, 0);
    CueAttenuation->Attenuation.FalloffDistance = 2800;
}

void FPassModel::Pose(FirstLight::Point Point, double Yaw, int32 Clip, double Progress, float Offset,
                      double Height)
{
    Actor->SetActorHiddenInGame(false);
    Actor->SetActorLocationAndRotation(WorldPoint(Point, Height + 1),
                                       FRotator(0, FMath::RadiansToDegrees(Yaw) + Offset, 0));
    if (auto *Track = Actor->GetSkeletalMeshComponent()->GetSingleNodeInstance())
    {
        float Frame = Clip * 24.f + 23.f * FMath::Clamp(float(Progress), 0.f, 1.f);
        Track->SetPosition(Frame * Track->GetLength() / 431.f, false);
    }
}

void APassPawn::BeginPlay()
{
    Super::BeginPlay();
    Sources.SetNumZeroed(3);
    Takes.SetNum(4);
    for (TActorIterator<ASkeletalMeshActor> It(GetWorld()); It; ++It)
    {
        if (It->Tags.Num() < 2)
            continue;
        int Style = It->ActorHasTag("Officer") ? 3 : INDEX_NONE;
        for (int I = 0; I < 3; ++I)
            if (It->ActorHasTag(Styles[I]))
                Style = I;
        if (Style == INDEX_NONE)
            continue;
        auto *Track = LoadObject<UAnimSequence>(nullptr, *It->Tags[1].ToString());
        if (!Track)
            continue;
        Takes[Style] = Track;
        auto *Mesh = It->GetSkeletalMeshComponent();
        Mesh->PlayAnimation(Track, false);
        Mesh->SetPlayRate(0.f);
        if (Style == 3)
        {
            Hero = {*It, Track, Style};
            FVector Right = Mesh->GetSocketLocation(TEXT("Thigh_R")) - Mesh->GetSocketLocation(TEXT("Thigh_L"));
            if (Right.Size2D() > 1)
                Facing = 90 - Right.Rotation().Yaw + It->GetActorRotation().Yaw;
        }
        else
        {
            It->SetActorHiddenInGame(true);
            if (!Sources[Style])
                Sources[Style] = *It;
            else
                Models.Add(FPassModel{*It, Track, Style});
        }
    }
    for (TActorIterator<AActor> It(GetWorld()); It; ++It)
    {
        if (It->ActorHasTag("Standard"))
            Standards.Add(*It);
        if (It->ActorHasTag("Matchlock"))
            Matchlocks.Add(*It);
        if (It->ActorHasTag("Truce"))
            WhiteFlag = *It;
    }
    for (const auto *Label : Cues)
    {
        FString Path = FString::Printf(TEXT("/Game/Pass/Audio/%s/%s.%s"), Label, Label, Label);
        if (auto *Wave = LoadObject<USoundWave>(nullptr, *Path))
            Sounds.Add(FName(Label), Wave);
    }
    GConfig->GetInt(SaveSection, TEXT("Best"), Best, GGameUserSettingsIni);
    bReady = Hero.Actor && !Sources.Contains(nullptr) && Models.Num() >= FirstLight::Budget;
    if (bReady)
        Present(0);
}

void APassPawn::Skin(int32 Index, int32 Style)
{
    auto &Model = Models[Index];
    if (Model.Skin == Style)
        return;
    auto *Source = Sources[Style]->GetSkeletalMeshComponent();
    auto *Mesh = Model.Actor->GetSkeletalMeshComponent();
    Mesh->SetSkeletalMesh(Source->GetSkeletalMeshAsset());
    Mesh->EmptyOverrideMaterials();
    for (int I = 0; I < Source->GetNumMaterials(); ++I)
        Mesh->SetMaterial(I, Source->GetMaterial(I));
    Model.Skin = Style;
    Model.Take = Takes[Style];
    Mesh->PlayAnimation(Model.Take, false);
    Mesh->SetPlayRate(0);
}

void APassPawn::ResetInput()
{
    Accumulator = 0;
    Pending = {};
    bRelease = true;
    Run.game.hero.buffer = FirstLight::Action::Rest;
    Run.game.hero.bufferLife = 0;
}

void APassPawn::Tick(float Dt)
{
    using namespace FirstLight;
    Super::Tick(Dt);
    auto *PC = Cast<APlayerController>(GetController());
    if (!PC || !bReady)
        return;
    auto Press = [PC](FKey K) { return PC->WasInputKeyJustPressed(K); };
    auto Held = [PC](FKey K) { return PC->IsInputKeyDown(K); };
    auto &G = Run.game;
    if (Press(EKeys::One) || Press(EKeys::Two) || Press(EKeys::Three))
    {
        Run = Session(Press(EKeys::One) ? Mode::Drill : Press(EKeys::Two) ? Mode::Story : Mode::Score);
        bPaused = false;
        Yaw = 0;
        EndTime = NoticeTime = Kick = 0;
        ResetInput();
    }
    if (Press(EKeys::F3))
        bDebug = !bDebug;
    if (Press(EKeys::F4))
        bSteady = !bSteady;
    if (Press(EKeys::F5))
        bLarge = !bLarge;
#if !UE_BUILD_SHIPPING
    if (Press(EKeys::F8))
        Facing += 90;
#endif
    if (Press(EKeys::Escape) || Press(EKeys::P) || Press(EKeys::Gamepad_Special_Right))
    {
        bPaused = !bPaused;
        ResetInput();
    }
    if (bPaused)
        return;
    if (Press(EKeys::Enter) || (Press(EKeys::Gamepad_Special_Left) && G.finished()))
    {
        if (G.stage == Stage::Defeat && G.mode == Mode::Story)
            Run.retry();
        else if (G.stage != Stage::Reveal)
            Run = Session(G.mode);
        else
            Pending.skip = true;
        EndTime = NoticeTime = Kick = 0;
        Yaw = 0;
        bool Skip = Pending.skip;
        ResetInput();
        Pending.skip = Skip;
    }
    if (G.finished())
    {
        EndTime += Dt;
        Present(Dt);
        return;
    }
    float X = 0, Y = 0;
    PC->GetInputMouseDelta(X, Y);
    auto Axis = [PC](FKey K) {
        float V = PC->GetInputAnalogKeyState(K);
        return FMath::Abs(V) > .16f ? V : 0.f;
    };
    Yaw += X * .16 + Axis(EKeys::Gamepad_RightX) * Dt * 155;
    Pitch = FMath::Clamp(Pitch - Y * .14 - Axis(EKeys::Gamepad_RightY) * Dt * 105, -4., 34.);
    if (G.alive(G.hero.focus))
    {
        double Goal = (G.units[G.hero.focus].p - G.hero.p).angle();
        Yaw = FMath::RadiansToDegrees(turn(FMath::DegreesToRadians(Yaw), Goal, Dt * 6.));
    }
    Pending.yaw = FMath::DegreesToRadians(Yaw);
    Point Forward = direction(Pending.yaw);
    Pending.move = Forward * (Held(EKeys::W) - Held(EKeys::S) + Axis(EKeys::Gamepad_LeftY)) +
                   Forward.right() * (Held(EKeys::D) - Held(EKeys::A) + Axis(EKeys::Gamepad_LeftX));
    bool Attack = Held(EKeys::LeftMouseButton) || Held(EKeys::J) || Held(EKeys::Gamepad_FaceButton_Left);
    bool Guard = Held(EKeys::RightMouseButton) || Held(EKeys::K) || Held(EKeys::Gamepad_LeftShoulder) ||
                 Held(EKeys::Gamepad_LeftTrigger);
    if (bRelease)
    {
        Pending.move = {};
        bRelease = Attack || Guard;
    }
    else
    {
        Pending.guard = Guard;
        Pending.focus |= Press(EKeys::T) || Press(EKeys::MiddleMouseButton) || Press(EKeys::Gamepad_Special_Left);
        if (Press(EKeys::SpaceBar) || Press(EKeys::Gamepad_FaceButton_Bottom))
            Pending.press = Action::Dodge;
        else if (Press(EKeys::Q) || Press(EKeys::Gamepad_FaceButton_Right))
            Pending.press = Action::Shove;
        else if (Press(EKeys::F) || Press(EKeys::Gamepad_FaceButton_Top))
            Pending.press = Action::Sweep;
        else if (Press(EKeys::E) || Press(EKeys::Gamepad_RightShoulder))
            Pending.press = Action::Volley;
        else if (Press(EKeys::R) || Press(EKeys::Gamepad_RightTrigger))
            Pending.press = Action::Storm;
        else if (Attack && Pending.press == Action::Rest)
            Pending.press = Action::Strike;
        Pending.skip |= Attack || Pending.press == Action::Dodge;
    }
    NoticeTime = FMath::Max(0.f, NoticeTime - Dt);
    Accumulator += FMath::Min(.25f, Dt);
    while (Accumulator >= 1. / 60 && !G.finished())
    {
        const auto Previous = G.stage;
        const int Step = int(G.hero.stride * 2);
        Run.tick(Pending);
        Accumulator -= 1. / 60;
        Pending.press = Action::Rest;
        Pending.focus = Pending.skip = false;
        for (auto Event : G.events)
            Feedback(Event);
        if (Step != int(G.hero.stride * 2))
            Sound(FMath::Abs(G.hero.p.x - 44) < 3 ? "Water" : "Step", G.hero.p, .18f);
        if (Previous == Stage::Reveal && G.stage != Previous)
            ResetInput();
    }
    if (G.finished() && G.mode == Mode::Score && G.stats.score > Best)
    {
        Best = G.stats.score;
        GConfig->SetInt(SaveSection, TEXT("Best"), Best, GGameUserSettingsIni);
        GConfig->Flush(false, GGameUserSettingsIni);
    }
    Present(Dt);
}

void APassPawn::Sound(FName Name, FirstLight::Point Point, float Gain)
{
    if (auto *Wave = Sounds.Find(Name))
    {
        UGameplayStatics::PlaySoundAtLocation(this, Wave->Get(), WorldPoint(Point, 125), Gain, 1.f, 0.f,
                                              CueAttenuation.Get());
    }
}

void APassPawn::Feedback(const FirstLight::Event &Event)
{
    using namespace FirstLight;
    const TCHAR *Label = nullptr;
    FName Sample;
    switch (Event.cue)
    {
    case Cue::Horn:
        Sample = "Horn";
        break;
    case Cue::Block:
        Sample = "Guard";
        Label = TEXT("Blocked");
        Kick = 2;
        break;
    case Cue::Open:
        Sample = "Guard";
        Label = TEXT("Guard open");
        Kick = 3;
        break;
    case Cue::Hit:
        Sample = "Steel";
        Kick = 2;
        break;
    case Cue::Counter:
        Label = TEXT("Counter");
        Sample = "Ring";
        Kick = 4;
        break;
    case Cue::Heavy:
        Sample = "Steel";
        Kick = 5;
        break;
    case Cue::Hurt:
        Sample = "Breath";
        Kick = 7;
        break;
    case Cue::Parry:
        Label = TEXT("Parry   /   Counter now");
        Sample = "Ring";
        Kick = 4;
        break;
    case Cue::Wind:
        Sample = "Cloth";
        break;
    case Cue::Aim:
        Label = TEXT("Matchlock aiming");
        break;
    case Cue::Hold:
        Label = TEXT("Shot withheld");
        break;
    case Cue::Shot:
        Sample = "Shot";
        break;
    case Cue::Warning:
        Label = TEXT("Arrows inbound");
        break;
    case Cue::Arrows:
        Sample = "Volley";
        break;
    case Cue::Storm:
        Sample = "Cloth";
        break;
    case Cue::Rout:
        Sample = "Retreat";
        Label = TEXT("Standard down");
        break;
    case Cue::Phase:
        Sample = "Horn";
        Label = Run.game.phase == 2 ? TEXT("Reinforcements") : TEXT("Delayed third cut");
        break;
    case Cue::Escape:
        Label = TEXT("Runner through");
        break;
    case Cue::Yield:
        Sample = "Birds";
        break;
    case Cue::Defeat:
        NoticeTime = 0;
        break;
    }
    if (!Sample.IsNone())
        Sound(Sample, Event.p, .64f);
    if (Label)
    {
        Notice = Label;
        NoticeTime = 1.05f;
    }
}

void APassPawn::Present(float Dt)
{
    using namespace FirstLight;
    auto &G = Run.game;
    auto &H = G.hero;
    bool Reveal = G.stage == Stage::Reveal, Won = G.stage == Stage::Victory;
    double Intro = Reveal ? 1. - G.elapsed / 480. : 0;
    int Clip = H.guard ? 6 : H.storm ? 15 : H.velocity.length() > .23 ? 1 : 0;
    double Progress = H.guard ? .52 : Clip ? FMath::Frac(H.stride) : FMath::Frac(G.clock / 60.);
    if (H.action != Action::Rest)
    {
        const int Clips[] = {0, H.combo == 1 ? 2 : H.combo == 2 ? 3 : 4, 5, 4, 7, 16, 15};
        Clip = Clips[int(H.action)];
        Progress = double(H.age) / H.duration;
    }
    Hero.Pose(H.p, H.yaw, Clip, Progress, Facing);
    int Index = 0, Flag = 0, Gun = 0;
    for (auto &U : G.units)
    {
        if (U.escaped || (U.hp <= 0 && U.down > 90 && !U.boss()))
            continue;
        Skin(Index, U.boss() ? 2 : U.role == Role::Scout || U.role == Role::Runner ? 1 : 0);
        auto &Model = Models[Index++];
        int Motion = U.velocity.length() > .17 ? 1 : 0;
        double T = FMath::Frac(Motion ? U.stride : G.clock / 60. + U.stride);
        if (U.hp <= 0)
        {
            Motion = 13;
            T = FMath::Min(1., U.down / 46. + EndTime);
        }
        else if (U.stun || U.fear)
        {
            Motion = U.stun ? 10 : 14;
            T = FMath::Clamp(1. - (U.stun + U.fear) / 60., .12, .91);
        }
        else if (U.wind)
        {
            Motion = U.gun() ? 17 : U.wind > 12 ? 8 : 9;
            T = U.gun()       ? 1. - double(U.wind) / U.duration
                : U.wind > 12 ? 1. - double(U.wind - 12) / (U.duration - 12)
                              : 1. - U.wind / 12.;
        }
        else if (U.intent == Intent::Screen)
        {
            Motion = 6;
            T = .54;
        }
        Model.Pose(U.p, U.yaw, Motion, T, Facing);
        if (U.role == Role::Standard && Flag < Standards.Num())
        {
            auto *Pole = Standards[Flag++];
            Pole->SetActorHiddenInGame(false);
            Pole->SetActorLocationAndRotation(WorldPoint(U.p + Point{0, .45}),
                                              FRotator(0, 0, U.hp > 0 ? 0 : FMath::Min(90., U.down * 2.)));
        }
        if (U.gun() && U.hp > 0 && Gun < Matchlocks.Num())
        {
            auto *Weapon = Matchlocks[Gun++];
            Weapon->SetActorHiddenInGame(false);
            Weapon->SetActorLocationAndRotation(WorldPoint(U.p + direction(U.yaw) * .37, 128),
                                                FRotator(U.wind ? 0 : -37, FMath::RadiansToDegrees(U.yaw), 0));
        }
    }
    for (; Flag < Standards.Num(); ++Flag)
        Standards[Flag]->SetActorHiddenInGame(true);
    for (; Gun < Matchlocks.Num(); ++Gun)
        Matchlocks[Gun]->SetActorHiddenInGame(true);
    if (WhiteFlag)
    {
        WhiteFlag->SetActorHiddenInGame(!Won || G.mode != Mode::Story);
        WhiteFlag->SetActorLocation(WorldPoint({165, 1.6}, FMath::Min(0., EndTime * 170 - 155)));
    }
    bool Duel = G.stage == Stage::Duel || (Won && G.mode == Mode::Story);
    int Extras = Duel ? 80 : G.stage == Stage::Defeat ? 6 : G.mode == Mode::Story ? G.stats.allies : 0;
    for (int I = 0; I < Extras && Index < Models.Num(); ++I)
    {
        double Side = I % 2 ? 1 : -1;
        Point Pos = {double(I / 2) - 3, Side * (7.4 + Intro * 3)};
        if (Duel)
            Pos = {156. + (I / 4) * .9, Side * (5.8 + I % 4 * .48)};
        if (G.stage == Stage::Defeat)
            Pos = H.p + direction(I * Pi / 3) * FMath::Max(1.1, 3. - EndTime * 2);
        Skin(Index, 1);
        int Pose = Won ? 13 : Reveal ? 1 : G.stage == Stage::Defeat ? 6 : (G.clock / 45 + I) % 9 == 0 ? 16 : 0;
        Models[Index++].Pose(Pos, (H.p - Pos).angle(), Pose,
                             Won ? FMath::Min(1., EndTime) : FMath::Frac((G.frame + I * 9) / 60.), Facing,
                             Intro * 230);
    }
    for (; Index < Models.Num(); ++Index)
        Models[Index].Actor->SetActorHiddenInGame(true);
    Kick = FMath::Max(0.f, Kick - Dt * 45);
    const FRotator Look(-Pitch + Intro * 10, Yaw + Intro * 165, 0);
    const FVector Anchor = WorldPoint(H.p, 145 + (bSteady ? 0 : Kick * FMath::Sin(G.frame * 2.)));
    const FVector Pivot = Anchor + Look.RotateVector(FVector(0, 52 * (1 - Intro), 0));
    const double Arm = 360 - Intro * 172;
    FHitResult Hit;
    double Goal = Arm;
    if (GetWorld()->SweepSingleByChannel(Hit, Anchor, Pivot - Look.Vector() * Arm, FQuat::Identity, ECC_Camera,
                                         FCollisionShape::MakeSphere(16),
                                         FCollisionQueryParams(SCENE_QUERY_STAT(PassCamera), false, this)))
        Goal = FMath::Max(45., double(Hit.Distance) - 18.);
    Distance = Goal < Distance ? Goal : FMath::FInterpTo(Distance, Goal, double(Dt), 6.);
    SetActorLocationAndRotation(Pivot - Look.Vector() * Distance, Look);
}

FString APassPawn::Readout() const
{
    using namespace FirstLight;
    if (!bReady)
        return TEXT("Build FirstLight with the current editor script");
    auto &G = Run.game;
    if (bPaused)
        return TEXT("Paused    P  Resume     F4  Camera motion     F5  Text size");
    if (G.stage == Stage::Reveal)
        return TEXT("Inspired by the Battle of Umberkhind, 1661. Some events are dramatised.");
    if (G.stage == Stage::Defeat)
        return TEXT("Regroup and strike again    /    Enter");
    if (G.stage == Stage::Victory)
        return G.mode == Mode::Story ? TEXT("The column yields    /    Enter to replay")
                                     : TEXT("Pass held    /    Enter to replay");
    if (G.stage == Stage::Standards)
        return FString::Printf(TEXT("Break the standards    %d / 3"), G.flags);
    if (G.stage == Stage::Duel)
        return FString::Printf(TEXT("Captain    %d / 500     Phase %d"), G.units[0].hp, G.phase);
    if (G.mode == Mode::Score)
        return FString::Printf(TEXT("Hold the pass    %ds    Best %d"), 90 - G.elapsed / 60, Best);
    if (G.mode == Mode::Drill)
    {
        if (G.flags)
            return FString::Printf(TEXT("Column routed    %ds"), 30 - G.elapsed / 60);
        if (G.elapsed < 300 && G.alive(0) && G.units[0].role == Role::Shield && !G.units[0].broken)
            return FString::Printf(TEXT("Break the standard    %ds    Q  Shove shield"), 30 - G.elapsed / 60);
        return FString::Printf(TEXT("Break the standard    %ds"), 30 - G.elapsed / 60);
    }
    return FString::Printf(TEXT("Defend the cairn    %ds    %d / 25 escaped"), 60 - G.elapsed / 60,
                           G.stats.escapes);
}

void APassHUD::DrawHUD()
{
    using namespace FirstLight;
    Super::DrawHUD();
    auto *P = PlayerOwner ? Cast<APassPawn>(PlayerOwner->GetPawn()) : nullptr;
    if (!P || !Canvas)
        return;
    const auto &G = P->Run.game;
    const auto &H = G.hero;
    float Size = P->bLarge ? 1.65f : 1.16f;
    FLinearColor Gold(1, .73f, .32f);
    DrawRect(FLinearColor(0, 0, 0, .62f), 18, 16, FMath::Min(float(Canvas->SizeX - 36), 600 * Size), 76 * Size);
    DrawText(P->Readout(), Gold, 32, 27, nullptr, Size);
    DrawText(TEXT("1  Drill      2  Campaign      3  Hold the pass      P  Pause"), FLinearColor::White, 32,
             27 + 24 * Size, nullptr, Size);
    if (!P->bReady || G.stage == Stage::Reveal)
        return;
    auto &S = G.stats;
    DrawText(FString::Printf(TEXT("Health %d    Resolve %d    Volley %d    Score %d    x%d"), H.hp, H.resolve,
                             H.charges, S.score, FMath::Min(6, 1 + S.chain / 5)),
             Gold, 32, Canvas->SizeY - 54, nullptr, Size);
    if (G.finished())
    {
        int Gap = 0;
        for (int Rank : {30000, 50000, 80000, 115000})
            if (S.score < Rank)
            {
                Gap = Rank - S.score;
                break;
            }
        DrawText(
            FString::Printf(TEXT("%ds    Best chain %d    Parries %d    Hits taken %d    Allies %d    Next rank +%d"),
                            G.clock / 60, S.longest, S.parries, S.hits, S.allies, Gap),
            Gold, 32, 135, nullptr, Size);
        return;
    }
    if (P->NoticeTime > 0)
        DrawText(P->Notice, Gold, 32, 128, nullptr, Size);
    for (int I = 0; I < int(G.units.size()); ++I)
    {
        const auto &U = G.units[I];
        if (!G.alive(I))
            continue;
        FVector2D Screen;
        bool Visible = PlayerOwner->ProjectWorldLocationToScreen(WorldPoint(U.p, 212), Screen, true);
        if (U.wind || I == H.focus || U.boss())
        {
            const TCHAR *Tag = U.wind     ? (U.gun() ? TEXT("Aim") : TEXT("!"))
                               : U.role == Role::Captain ? TEXT("Captain")
                               : U.boss() ? TEXT("Standard")
                                          : TEXT("+");
            if (Visible && Screen.X > 0 && Screen.X < Canvas->SizeX && Screen.Y > 0 && Screen.Y < Canvas->SizeY)
                DrawText(Tag, Gold, Screen.X, Screen.Y, nullptr, Size);
            else if (U.wind)
                DrawText(TEXT("Off screen"), Gold, Canvas->SizeX * .48f, Canvas->SizeY - 92, nullptr, Size);
        }
        if (P->bDebug && Visible && (U.p - H.p).length() < 12)
        {
            const TCHAR *Intents[] = {TEXT("Watch"),  TEXT("Search"),  TEXT("Close"),    TEXT("Flank"),
                                      TEXT("Screen"), TEXT("Aim"),     TEXT("Relocate"), TEXT("Escape"),
                                      TEXT("Recoil"), TEXT("Recover"), TEXT("Yield")};
            const TCHAR *Senses[] = {TEXT("None"), TEXT("Sight"), TEXT("Sound"), TEXT("Call")};
            DrawText(FString::Printf(TEXT("%s / %s / %s / %d"), Intents[int(U.intent)], Senses[int(U.sense)],
                                     UTF8_TO_TCHAR(U.reason), U.morale),
                     FLinearColor::White, Screen.X, Screen.Y - 20);
        }
    }
    if (P->bDebug)
        DrawText(FString::Printf(TEXT("tick %d   melee %d/4   guns %d/1"), G.clock, G.melee, G.guns), Gold, 32,
                 168);
}
