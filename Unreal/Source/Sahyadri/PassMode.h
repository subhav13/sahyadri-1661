#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/Pawn.h"
#include "PassFight.h"
#include "PassMode.generated.h"

class ASkeletalMeshActor;
class UCameraComponent;

UCLASS()
class SAHYADRI_API APassPawn : public APawn
{
    GENERATED_BODY()
  public:
    APassPawn();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    const Pass::Fight &GetFight() const { return Fight; }
    bool Ready() const { return Hero && !Foes.IsEmpty(); }
    bool Paused() const { return bPaused; }
    float LookYaw() const { return AimYaw; }

  private:
    UPROPERTY() TObjectPtr<UCameraComponent> Eye;
    UPROPERTY() TObjectPtr<ASkeletalMeshActor> Hero;
    UPROPERTY() TArray<TObjectPtr<ASkeletalMeshActor>> Foes;
    Pass::Fight Fight;
    Pass::Command Queued = Pass::Command::None;
    float AimYaw = 0, Elevation = 11, FacingOffset = -90;
    float Accumulator = 0, Kick = 0;
    bool bPaused = false;
    void Present(float Dt);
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
