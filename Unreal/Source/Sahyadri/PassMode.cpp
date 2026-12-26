#include "PassMode.h"
#include "Animation/AnimSequence.h"
#include "Animation/AnimSingleNodeInstance.h"
#include "Animation/SkeletalMeshActor.h"
#include "Camera/CameraComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/Canvas.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Modules/ModuleManager.h"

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
}

void FPassFighter::Pose(int32 Clip, float Phase, float Facing) const
{
    Model->SetActorLocationAndRotation(Place, FRotator(0, Yaw + Facing, 0));
    auto* Mesh = Model->GetSkeletalMeshComponent();
    if (auto* Track = Mesh->GetSingleNodeInstance())
        Track->SetPosition((Clip * 24.f + 23.f * FMath::Clamp(Phase,0.f,1.f)) * Track->GetLength() / 431.f, false);
}

void APassPawn::BeginPlay()
{
    Super::BeginPlay();
    for (TActorIterator<ASkeletalMeshActor> It(GetWorld()); It; ++It)
    {
        if (It->Tags.Num() < 2 || !(It->ActorHasTag("Officer") || It->ActorHasTag("Guard") || It->ActorHasTag("Scout") || It->ActorHasTag("Captain"))) continue;
        auto* Take = LoadObject<UAnimSequence>(nullptr, *It->Tags[1].ToString());
        if (!Take) continue;
        auto* Mesh = It->GetSkeletalMeshComponent();
        Mesh->PlayAnimation(Take, false);
        Mesh->SetPlayRate(0.f);
        FPassFighter Unit;
        Unit.Model = *It;
        Unit.Place = It->GetActorLocation();
        if (It->ActorHasTag("Officer"))
        {
            Hero = Unit;
            Hero.HP = 100;
            FVector Right = Mesh->GetSocketLocation(TEXT("Thigh_R")) - Mesh->GetSocketLocation(TEXT("Thigh_L"));
            if (Right.Size2D() > 1) Facing = 90 - Right.Rotation().Yaw + It->GetActorRotation().Yaw;
        }
        else
        {
            Unit.bScout = It->ActorHasTag("Scout");
            Unit.bCaptain = It->ActorHasTag("Captain");
            Unit.HP = Unit.bCaptain ? 6 : 2;
            Unit.Flank = Unit.Place.Y < 0 ? -1.f : 1.f;
            Unit.Stride = FMath::Frac(Foes.Num() * .618f);
            Unit.Recover = Unit.Stride;
            Foes.Add(Unit);
        }
    }
    bReady = Hero.Model && !Foes.IsEmpty();
}

static void Confine(FVector& P)
{
    P.X = FMath::Clamp(P.X, -440., 4200.);
    P.Y = FMath::Clamp(P.Y, -435., 435.);
}

void APassPawn::Tick(float Dt)
{
    Super::Tick(Dt);
    auto* PC = Cast<APlayerController>(GetController());
    if (!PC || !bReady) return;
    if (PC->WasInputKeyJustPressed(EKeys::R))
    {
        UGameplayStatics::OpenLevel(this,FName(TEXT("/Game/Pass/FirstLight")));
        return;
    }
    if (Time >= 90 || Hero.HP <= 0 || Score == Foes.Num()) return;
    Dt = FMath::Min(Dt,.075f);
    Time += Dt;
    float X,Y;
    PC->GetInputMouseDelta(X,Y);
    Yaw += X * .16f;
    Elevation = FMath::Clamp(Elevation - Y * .14f,-5.f,32.f);
    if (PC->WasInputKeyJustPressed(EKeys::T)) Facing += 90;
    const FVector Forward = FRotator(0,Yaw,0).Vector();
    const FVector Right(-Forward.Y, Forward.X, 0);
    auto Down = [PC](FKey K){return PC->IsInputKeyDown(K) ? 1.f : 0.f;};
    FVector Move = ((Down(EKeys::W)-Down(EKeys::S))*Forward + (Down(EKeys::D)-Down(EKeys::A))*Right).GetSafeNormal();
    Invulnerable -= Dt;
    Recovery -= Dt;
    Shake = FMath::Max(0.f,Shake - Dt*54);
    const bool Block = Down(EKeys::RightMouseButton) && Power > 2 && Recovery <= 0;
    GuardTime = Block ? GuardTime + Dt : 0;
    ParryNotice -= Dt;
    NextCommit -= Dt;
    if (Recovery <= 0)
    {
        Action = 0;
        if (Down(EKeys::SpaceBar) && Power >= 24)
        {
            Action = 7; Duration = .43f; Power -= 24; Dash = Move.IsNearlyZero() ? Right : Move; Invulnerable = .38f;
        }
        else if (Down(EKeys::Q) && Power >= 32) { Action = 4; Duration = .78f; Power -= 32; }
        else if (Down(EKeys::LeftMouseButton) && !Block) { Action = 2 + (Chain++ % 2); Duration = .47f; }
        if (Action) { Recovery = Duration; bImpact = false; }
    }
    if (!Block && Action != 7 && Action != 4) Power = FMath::Min(100.f, Power+Dt*19);
    Hero.Place += (Action == 7 ? Dash*615 : Move*(Action || Block ? 145 : 347))*Dt;
    Confine(Hero.Place);
    Hero.Stride = FMath::Frac(Hero.Stride + Dt*1.68f);
    Hero.Yaw = Yaw;
    const float Progress = Action ? 1-Recovery/Duration : 0;
    Hero.Pose(Action ? Action : Block ? 6 : Move.IsNearlyZero() ? 0 : 1,
        Action ? Progress : Block ? .52f : Hero.Stride, Facing);

    // Commit once at blade contact. Wind-up telegraphs can be interrupted.
    const bool Hit = !bImpact && Action>=2 && Action<=4 && Progress >= .40f;
    bImpact |= Hit;
    int32 Commitments = 0;
    for (const auto& F : Foes) if (F.Telegraph>0) ++Commitments;
    for (auto& F : Foes)
    {
        if (F.HP <= 0)
        {
            if (F.Fall < 1)
            {
                F.Fall += Dt*1.6f;
                F.Pose(11,F.Fall,Facing);
                if (F.Fall>=1) F.Model->SetActorHiddenInGame(true);
            }
            continue;
        }
        FVector Gap = Hero.Place - F.Place;
        double Dist = Gap.Size2D();
        FVector Dir = Gap.GetSafeNormal2D();
        float Front = FVector::DotProduct(-Dir,Forward);
        if (F.Telegraph <= 0) F.Yaw = Dir.Rotation().Yaw;
        if (Hit && Dist < (Action==4 ? 282 : 235) && (Action==4 || Front > .18f))
        {
            const bool Riposte = F.Stun > 0;
            F.HP -= Riposte ? 4 : Action==4 ? 2 : 1;
            F.Stun = 0;
            if (F.HP<=0) ++Score;
            F.Telegraph = 0; F.Recover = .66f; Shake = 4;
            F.Place -= Dir * (Riposte ? 106 : 49);
            Confine(F.Place);
            F.Pose(14,.18f,Facing);
            continue;
        }
        F.Recover -= Dt;
        if (F.Stun > 0)
        {
            F.Stun -= Dt;
            F.Pose(14,.38f,Facing);
            continue;
        }
        if (F.Telegraph>0)
        {
            F.Telegraph -= Dt;
            F.Pose(F.Telegraph>.21f ? 8 : 9,F.Telegraph>.21f ? (.85f-F.Telegraph)/.64f : 1-F.Telegraph/.21f,Facing);
            if (F.Telegraph<=0)
            {
                F.Recover = 1.25f;
                if (Dist<202 && Invulnerable<=0 && FVector::DotProduct(Dir,FRotator(0,F.Yaw,0).Vector())>.45f)
                {
                    if (Block && Front > .342f)
                    {
                        if (GuardTime <= .18f)
                        {
                            F.Stun = ParryNotice = .94f;
                            Shake = 5;
                            Power = FMath::Min(100.f, Power + 12);
                        }
                        else Power = FMath::Max(0.f, Power - (F.bCaptain ? 32 : 16));
                    }
                    else { Hero.HP -= F.bCaptain ? 15 : 9; Shake = 9; Invulnerable = .47f; }
                }
            }
            continue;
        }
        // Direction locks as the weapon rises. Only the front arc can start a cut.
        if (Dist < 171 && Front > .18f && F.Recover <= 0 && Commitments < 3 && NextCommit <= 0)
        {
            F.Telegraph = .85f;
            NextCommit = .31f;
            ++Commitments;
            F.Pose(8,0,Facing);
            continue;
        }
        const FVector Tangent(-Dir.Y,Dir.X,0);
        const bool Flanking = F.bScout && Block && Front > .72f && Dist < 460;
        const bool Wait = Commitments >= 3 || F.Recover > .49f;
        const double Radius = Wait ? 244. : Flanking ? 196. : 137.;
        FVector Step = Dir * FMath::Clamp((Dist - Radius) * 3., -149., F.bScout ? 242. : 157.);
        if (Flanking || (Wait && Dist < 285))
            Step += Tangent * F.Flank * (Flanking ? 168 : 55);
        // Out-of-view enemies try to regain the player's front.
        if (Front <= .18f && Dist < 340)
            Step += Forward * 148 + Right * (FVector::DotProduct(-Dir,Right) < 0 ? -91 : 91);
        for (const auto& Other : Foes)
        {
            if (&F == &Other || Other.HP <= 0) continue;
            FVector Delta = F.Place-Other.Place;
            if (Delta.SizeSquared2D()<6400) Step += Delta.GetSafeNormal2D()*(80-Delta.Size2D())*5;
        }
        F.Place += Step.GetClampedToMaxSize(F.bScout ? 249 : 197)*Dt;
        Confine(F.Place);
        F.Stride = FMath::Frac(F.Stride + Dt*1.25f);
        F.Pose(Step.SizeSquared2D()>500 ? 1 : 0,F.Stride,Facing);
    }
    FVector Target = Hero.Place + FVector(0,0,130+Shake*FMath::Sin(Time*116)) + Right*57;
    FRotator Look(-Elevation,Yaw,0);
    SetActorLocationAndRotation(Target-Look.Vector()*373,Look);
}

FString APassPawn::Readout() const
{
    if (!bReady) return TEXT("Open FirstLight after running Content/Python/build_pass.py");
    const TCHAR* State = Hero.HP<=0 ? TEXT("REGROUP AND STRIKE AGAIN") : Time>=90 || Score==Foes.Num() ? TEXT("PASS HELD") : ParryNotice > 0 ? TEXT("PARRY   /   COUNTER NOW") : TEXT("HOLD THE PASS");
    return FString::Printf(TEXT("%s    %02ds    /    Health %d    Guard %d    /    Defeated %d"),State,FMath::Max(0,FMath::CeilToInt(90-Time)),FMath::Max(0,Hero.HP),int32(Power),Score);
}

void APassHUD::DrawHUD()
{
    Super::DrawHUD();
    if (Canvas && PlayerOwner)
        if (auto* P = Cast<APassPawn>(PlayerOwner->GetPawn()))
        {
            DrawRect(FLinearColor(0,0,0,.47f),20,18,525,36);
            DrawText(P->Readout(),FLinearColor(1,.79f,.46f),32,28,nullptr,1.1f);
            DrawText(TEXT("WASD   Move      LMB   Cut      RMB   Block      Q   Sweep      Space   Dodge      R   Restart"),FLinearColor::White,32,Canvas->SizeY-42);
        }
}
