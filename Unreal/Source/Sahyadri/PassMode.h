#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/Pawn.h"
#include "PassMode.generated.h"

class ASkeletalMeshActor;
class UCameraComponent;

struct FPassFighter
{
    ASkeletalMeshActor* Model = nullptr; // Level owns the placed actors.
    FVector Place = FVector::ZeroVector;
    float Yaw = 0, Telegraph = 0, Recover = 0, Stride = 0, Fall = 0;
    float Stun = 0, Flank = 1;
    bool bScout = false, bCaptain = false;
    int32 HP = 2;
    void Pose(int32 Clip, float Phase, float Facing) const;
};

UCLASS()
class SAHYADRI_API APassPawn : public APawn
{
    GENERATED_BODY()
public:
    APassPawn();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    FString Readout() const;
private:
    UPROPERTY() TObjectPtr<UCameraComponent> Eye;
    FPassFighter Hero;
    TArray<FPassFighter> Foes;
    float Time = 0, Yaw = 0, Elevation = 12, Facing = -90;
    float Recovery = 0, Duration = 0, Invulnerable = 0, Shake = 0, Power = 100;
    float GuardTime = 0, NextCommit = 0, ParryNotice = 0;
    bool bImpact = false, bReady = false;
    int32 Action = 0, Score = 0, Chain = 0;
    FVector Dash = FVector::ZeroVector;
};

UCLASS()
class SAHYADRI_API APassHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};

UCLASS()
class SAHYADRI_API APassMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    APassMode();
};
