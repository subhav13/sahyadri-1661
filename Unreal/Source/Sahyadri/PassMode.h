#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/Pawn.h"
#include "PassFight.h"
#include "PassFoley.h"
#include "PassView.h"
#include "PassMode.generated.h"

class ASkeletalMeshActor;
class UAudioComponent;
class USoundWave;
class UCameraComponent;
class UStaticMeshComponent;
struct FPassRun;

UCLASS()
class SAHYADRI_API APassPawn : public APawn
{
    GENERATED_BODY()
  public:
    APassPawn();
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    virtual void Tick(float DeltaSeconds) override;
    const Pass::Fight &GetFight() const { return Fight; }
    bool Ready() const { return Hero && !Foes.IsEmpty(); }
    bool Paused() const { return bPaused; }
    FVector ThreatMarker(int32 Index) const;
    float LookYaw() const { return AimYaw; }

  private:
    UPROPERTY() TObjectPtr<UCameraComponent> Eye;
    UPROPERTY() TArray<TObjectPtr<USoundWave>> Voices;
    UPROPERTY() TObjectPtr<UAudioComponent> Breeze;
    Pass::Foley Foley;
    Pass::View Orbit;
    void PlayEvent(const Pass::SoundEvent &Event);
    UPROPERTY() TObjectPtr<ASkeletalMeshActor> Hero;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Terrain;
    mutable bool bGroundMiss = false;
    FVector InPass(Pass::Vec Point, double Height = 1) const;
    UPROPERTY() TArray<TObjectPtr<ASkeletalMeshActor>> Foes;
    friend struct FPassRun;
    TSharedPtr<FPassRun> Run;
    Pass::Fight Fight;
    Pass::Command Queued = Pass::Command::None;
    float AimYaw = 0, Elevation = 11, FacingOffset = -90;
    float Accumulator = 0, Kick = 0;
    bool bPaused = false;
    void Advance(const Pass::Input &Intent);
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
