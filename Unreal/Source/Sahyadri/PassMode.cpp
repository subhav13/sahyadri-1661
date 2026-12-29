#include "PassMode.h"
#include "PassRun.h"
#include "Algo/Sort.h"
#include "Animation/AnimSequence.h"
#include "Animation/AnimSingleNodeInstance.h"
#include "Animation/SkeletalMeshActor.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/Canvas.h"
#include "Engine/StaticMeshActor.h"
#include "Components/StaticMeshComponent.h"
#include "CollisionQueryParams.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Modules/ModuleManager.h"
#include "Sound/SoundWave.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Sahyadri, "Sahyadri");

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
    Eye->FieldOfView = 78;
    // Protect white cotton in direct sun and keep the shaded column legible.
    auto &Grade = Eye->PostProcessSettings;
    Grade.bOverride_AutoExposureBias = true;
    Grade.AutoExposureBias = -.36f;
    Grade.bOverride_LocalExposureHighlightContrastScale = true;
    Grade.LocalExposureHighlightContrastScale = .67f;
    Grade.bOverride_LocalExposureShadowContrastScale = true;
    Grade.LocalExposureShadowContrastScale = .78f;
    Grade.bOverride_ColorContrast = true;
    Grade.ColorContrast = FVector4(1.015, 1.025, 1.015, 1.);
    Grade.bOverride_ColorGainShadows = true;
    Grade.ColorGainShadows = FVector4(.90, .98, 1.04, 1.);
    Grade.bOverride_BloomIntensity = true;
    Grade.BloomIntensity = .24f;
    Grade.bOverride_VignetteIntensity = true;
    Grade.VignetteIntensity = .42f;
}

FVector APassPawn::InPass(Pass::Vec Point, double Height) const
{
    FVector Place(Point.x * 100., Point.y * 100., Height);
    if (Terrain)
    {
        const FCollisionQueryParams Params(SCENE_QUERY_STAT(PassSurface), true);
        const FVector Vertical(0, 0, 3000);
        FHitResult Surface;
        if (Terrain->LineTraceComponent(Surface, Place + Vertical, Place - Vertical, Params))
            Place.Z += Surface.ImpactPoint.Z;
        else
            bGroundMiss = true;
    }
    return Place;
}

static void Animate(ASkeletalMeshActor *Actor, FVector Place, float Yaw, Pass::Pose Pose, float Offset)
{
    Actor->SetActorLocationAndRotation(Place, FRotator(0, FMath::RadiansToDegrees(Yaw) + Offset, 0));
    if (auto *Track = Actor->GetSkeletalMeshComponent()->GetSingleNodeInstance())
        Track->SetPosition((Pose.clip * 24.f + 23.f * FMath::Clamp(Pose.phase, 0.f, 1.f)) *
                               Track->GetLength() / 431.f,
                           false);
}

void APassPawn::BeginPlay()
{
    Super::BeginPlay();
    for (TActorIterator<AStaticMeshActor> It(GetWorld()); It; ++It)
    {
        if (It->ActorHasTag(TEXT("PassFloor")))
        {
            Terrain = It->GetStaticMeshComponent();
            break;
        }
    }
    for (TActorIterator<ASkeletalMeshActor> It(GetWorld()); It; ++It)
    {
        if (It->Tags.Num() < 2 || !(It->ActorHasTag("Officer") || It->ActorHasTag("Guard") ||
                                    It->ActorHasTag("Scout") || It->ActorHasTag("Captain")))
            continue;
        auto *Take = LoadObject<UAnimSequence>(nullptr, *It->Tags[1].ToString());
        if (!Take)
            continue;
        auto *Mesh = It->GetSkeletalMeshComponent();
        Mesh->PlayAnimation(Take, false);
        Mesh->SetPlayRate(0.f);
        if (It->ActorHasTag("Officer"))
        {
            Hero = *It;
            const FVector Right =
                Mesh->GetSocketLocation(TEXT("Thigh_R")) - Mesh->GetSocketLocation(TEXT("Thigh_L"));
            if (Right.Size2D() > 1)
                FacingOffset = 90 - Right.Rotation().Yaw + It->GetActorRotation().Yaw;
        }
        else if (Foes.Num() < Pass::Fight::Capacity)
            Foes.Add(*It);
    }
    // Stable front-to-back order independent of how the map was loaded.
    Algo::Sort(Foes, [](const TObjectPtr<ASkeletalMeshActor> &A, const TObjectPtr<ASkeletalMeshActor> &B) {
        const FVector L = A->GetActorLocation(), R = B->GetActorLocation();
        return L.X == R.X ? L.Y < R.Y : L.X < R.X;
    });
    for (auto &Foe : Foes)
    {
        const FVector Start = Foe->GetActorLocation();
        const Pass::Role Role = Foe->ActorHasTag("Captain") ? Pass::Role::Captain
                                : Foe->ActorHasTag("Scout") ? Pass::Role::Scout
                                                            : Pass::Role::Guard;
        const int32 Squad = Foe->Tags.Num() > 2
                                ? FCString::Atoi(*Foe->Tags[2].ToString())
                                : FMath::Clamp(FMath::RoundToInt((Start.X - 755.) / 855.), 0, 3);
        Fight.add({float(Start.X * .01), float(Start.Y * .01)}, Role, Squad);
    }
    if (Ready())
        Present(0.f);
    // In Pass::Sound order. Always load these in evidence runs, including
    // offscreen mode where the audio device is deliberately disabled.
    for (const TCHAR *Name : {TEXT("Tread"), TEXT("Swing"), TEXT("Ward"), TEXT("Steel"), TEXT("Ravine")})
    {
        const FString Path = FString::Printf(TEXT("/Game/Pass/Audio/%s/%s.%s"), Name, Name, Name);
        Voices.Add(LoadObject<USoundWave>(nullptr, *Path));
    }
#if !UE_BUILD_SHIPPING
    Run = FPassRun::Start(*this);
#endif
    if (!Run && Voices[int32(Pass::Sound::Ravine)])
        Breeze = UGameplayStatics::SpawnSound2D(this, Voices[int32(Pass::Sound::Ravine)], .501187f);
}

void APassPawn::EndPlay(const EEndPlayReason::Type Reason)
{
    Run.Reset();
    if (IsValid(Breeze))
        Breeze->Stop();
    Super::EndPlay(Reason);
}

void APassPawn::PlayEvent(const Pass::SoundEvent &Event)
{
#if !UE_BUILD_SHIPPING
    if (Run)
    {
        Run->Record(Event);
        return;
    }
#endif
    if (auto *Wave = Voices[int32(Event.sound)].Get())
        UGameplayStatics::PlaySound2D(this, Wave, FMath::Pow(10.f, .05f * Event.db), Event.pitch);
}

void APassPawn::Advance(const Pass::Input &Intent)
{
    const int32 Before = Fight.freeze;
    Foley.advance(Fight, Intent, [this](const Pass::SoundEvent &Event) { PlayEvent(Event); });
    Orbit.advance(Fight, AimYaw);
    if (Fight.freeze > Before)
        Kick = Fight.freeze * 1.3f;
}

void APassPawn::Tick(float Dt)
{
    Super::Tick(Dt);
    auto *PC = Cast<APlayerController>(GetController());
    if (!PC || !Ready())
        return;
#if !UE_BUILD_SHIPPING
    if (Run)
    {
        Run->Tick(*this, Dt);
        return;
    }
#endif
    auto Pressed = [PC](FKey K) { return PC->WasInputKeyJustPressed(K); };
    auto Held = [PC](FKey K) { return PC->IsInputKeyDown(K); };
    if (Pressed(EKeys::Enter))
    {
        UGameplayStatics::OpenLevel(this, FName(TEXT("/Game/Pass/FirstLight")));
        return;
    }
    if (Pressed(EKeys::P))
    {
        bPaused = !bPaused;
        if (IsValid(Breeze))
            Breeze->SetPaused(bPaused);
        Queued = Pass::Command::None;
        Accumulator = 0;
    }
    if (bPaused)
        return;
    if (Fight.ended())
    {
        Accumulator += FMath::Min(Dt, .15f);
        while (Accumulator >= Pass::Fight::Step)
        {
            Fight.step({});
            Accumulator -= Pass::Fight::Step;
        }
        Present(Dt);
        return;
    }

    float X = 0, Y = 0;
    PC->GetInputMouseDelta(X, Y);
    if (Pressed(EKeys::C))
        Orbit.assist = !Orbit.assist;
    if (Pressed(EKeys::T))
        Fight.toggleFocus(AimYaw);
    if (Fight.focus >= 0)
    {
        const auto Gap = Fight.soldiers[Fight.focus].pos - Fight.hero;
        AimYaw += FMath::Clamp(Pass::deltaAngle(Gap.angle(), AimYaw), -Dt * 6.f, Dt * 6.f);
    }
    else
        AimYaw += X * .0028f;
    Elevation = FMath::Clamp(Elevation - Y * .14f, -5.f, 30.f);
    if (Pressed(EKeys::SpaceBar))
        Queued = Pass::Command::Roll;
    else if (Pressed(EKeys::Q))
        Queued = Pass::Command::Shove;
    else if (Pressed(EKeys::F))
        Queued = Pass::Command::Sweep;
    else if (Pressed(EKeys::LeftMouseButton) || Pressed(EKeys::J))
        Queued = Pass::Command::Strike;
    const auto Forward = Pass::facing(AimYaw);
    Pass::Input Intent;
    Intent.yaw = AimYaw;
    Intent.move = Forward * float(Held(EKeys::W) - Held(EKeys::S)) +
                  Forward.right() * float(Held(EKeys::D) - Held(EKeys::A));
    Intent.guard = Held(EKeys::RightMouseButton) || Held(EKeys::K);
    Accumulator += FMath::Min(Dt, .15f);
    while (Accumulator >= Pass::Fight::Step)
    {
        Intent.pressed = Queued;
        if (Queued == Pass::Command::None && !Intent.guard &&
            (Held(EKeys::LeftMouseButton) || Held(EKeys::J)))
            Intent.pressed = Pass::Command::Strike;
        Advance(Intent);
        Queued = Pass::Command::None;
        Accumulator -= Pass::Fight::Step;
    }
    Present(Dt);
}

void APassPawn::Present(float Dt)
{
    Animate(Hero, InPass(Fight.hero), Fight.yaw, Fight.heroPose(), FacingOffset);
    for (int32 I = 0; I < Fight.size; ++I)
    {
        const auto &S = Fight.soldiers[I];
        Animate(Foes[I], InPass(S.pos), S.yaw, Fight.pose(I), FacingOffset);
    }
    Kick = FMath::Max(0.f, Kick - 50 * Dt);
    const auto Right = Pass::facing(AimYaw).right();
    const float Shoulder = Fight.focus >= 0 ? .36f : .56f;
    FVector Pivot = InPass(Fight.hero + Right * Shoulder, 137 + Kick);
    const FRotator Look(-Orbit.pitch(Elevation), FMath::RadiansToDegrees(AimYaw), 0);
    const FVector Back = -Look.Vector();
    const double Arm = 100. * Pass::View::arm(float(Pivot.Y * .01), float(Back.Y), Fight.focus >= 0);
    Eye->FieldOfView = FMath::FInterpTo(Eye->FieldOfView, Fight.focus >= 0 ? 65.f : 74.f, Dt, 6.f);
    SetActorLocationAndRotation(Pivot + Back * (Arm - Kick), Look);
}

FVector APassPawn::ThreatMarker(int32 Index) const
{
    return Foes[Index]->GetActorLocation() + FVector(0, 0, 212);
}

void APassHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas || !PlayerOwner)
        return;
    auto *Pawn = Cast<APassPawn>(PlayerOwner->GetPawn());
    if (!Pawn)
        return;
    const auto &G = Pawn->GetFight();
    const float W = Canvas->SizeX, H = Canvas->SizeY, Scale = FMath::Clamp(W / 1440.f, .72f, 1.85f);
    const FLinearColor Gold(1, .65f, .24f), Ivory(1, .91f, .73f), Ink(.009f, .008f, .006f, .72f);
    auto Center = [&](const FString &Text, float Y, FLinearColor Color, float Size) {
        float Width, Height;
        GetTextSize(Text, Width, Height, nullptr, Size * Scale);
        // A narrow backing follows the measured label and keeps warning
        // text readable even when the camera swings across a sunlit rock.
        const float Pad = 12.f * Scale;
        DrawRect(Ink, (W - Width) * .5f - Pad, Y - .43f * Pad, Width + 2.f * Pad, Height + .86f * Pad);
        DrawText(Text, FLinearColor::Black, (W - Width) * .5f + 1, Y + 1, nullptr, Size * Scale);
        DrawText(Text, Color, (W - Width) * .5f, Y, nullptr, Size * Scale);
    };
    if (!Pawn->Ready())
    {
        Center(TEXT("Build FirstLight using Content/Python/build_pass.py"), H * .45f, Ivory, 1.25f);
        return;
    }
    if (Pawn->Paused() || G.ended())
    {
        DrawRect(Ink, 0, 0, W, H);
        Center(Pawn->Paused() ? TEXT("PAUSED")
               : G.hp <= 0    ? TEXT("Regroup and strike again")
                              : TEXT("THE PASS IS HELD"),
               H * .41f, Ivory, 2.2f);
        Center(FString::Printf(TEXT("%d surrendered     /     %d parries"), G.yielded, G.parries), H * .51f,
               Gold, 1.14f);
        Center(Pawn->Paused() ? TEXT("P    Resume") : TEXT("ENTER    Fight again"), H * .63f, Ivory, 1.f);
        return;
    }
    Center(FString::Printf(TEXT("HOLD THE PASS      %02d     /     %d surrendered"),
                           (Pass::Fight::Limit - G.tick + 59) / 60, G.yielded),
           H * .045f, Ivory, 1.31f);
    const float X = W * .044f, Y = H * .898f;
    DrawRect(Ink, X - 2, Y - 2, 202 * Scale + 4, 17 * Scale + 4);
    DrawRect(FLinearColor(.75f, .145f, .052f), X, Y, 2.02f * Scale * G.hp, 9 * Scale);
    DrawRect(Gold, X, Y + 12 * Scale, 2.02f * Scale * G.stamina, 5 * Scale);
    const int32 Threat = G.danger();
    if (Threat >= 0)
    {
        const auto &S = G.soldiers[Threat];
        const float Offset = Pass::deltaAngle((S.pos - G.hero).angle(), Pawn->LookYaw());
        const float Pos = W * (.5f + .4f * FMath::Clamp(Offset / 1.4f, -1.f, 1.f));
        const FLinearColor Warning = S.timer <= 11 ? Ivory : Gold;
        DrawRect(Ink, Pos - 32 * Scale, .73f * H, 64 * Scale, 5 * Scale);
        DrawRect(Warning, Pos - 32 * Scale, .73f * H, 64 * Scale * S.timer / S.duration, 5 * Scale);
        // Anchor the closing diamond to the soldier winding up, while the
        // bar below still communicates the bearing of an offscreen attack.
        const FVector Head = Project(Pawn->ThreatMarker(Threat));
        const float Radius = Scale * (6.f + 8.f * S.timer / S.duration);
        if (Head.Z > 0 && Head.X > Radius && Head.X < W - Radius &&
            Head.Y > H * .11f && Head.Y < H * .85f && FMath::Abs(Offset) < 1.38f)
        {
            const float HX = Head.X, HY = Head.Y;
            for (float Side : {-1.f, 1.f})
                for (float End : {-1.f, 1.f})
                {
                    DrawLine(HX, HY + Radius * End, HX + Radius * Side, HY, Ink, 4.f * Scale);
                    DrawLine(HX, HY + Radius * End, HX + Radius * Side, HY, Warning, 1.7f * Scale);
                }
        }
        if (S.timer <= 11 && G.cue != Pass::Cue::Parry)
            Center(TEXT("PARRY"), .76f * H, Ivory, 1.25f);
    }
    const TCHAR *Message = nullptr;
    switch (G.cue)
    {
        case Pass::Cue::Shield:
            Message = TEXT("Q    Shove through the shield");
            break;
        case Pass::Cue::Open:
            Message = TEXT("Guard open");
            break;
        case Pass::Cue::Parry:
            Message = TEXT("PARRY     /     Strike to counter");
            break;
        case Pass::Cue::Counter:
            Message = TEXT("COUNTER");
            break;
        case Pass::Cue::Break:
            Message = TEXT("Captain yields     /     Section stands down");
            break;
        default:
            break;
    }
    if (Message)
        Center(Message, .82f * H, Gold, 1.27f);
    if (G.tick < 300)
        Center(TEXT("WASD  Move     LMB  Strike     RMB  Guard     Q  Shove     F  Sweep     Space  Dodge    "
                    " T  Focus     C  Camera assist     P  Pause"),
               H * .955f, Ivory, .97f);
}
