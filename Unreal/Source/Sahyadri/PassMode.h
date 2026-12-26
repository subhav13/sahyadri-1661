#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/Pawn.h"
#include "Rules/Battle.h"
#include "PassMode.generated.h"

class ASkeletalMeshActor;
class UCameraComponent;
class UAnimSequence;
class USoundAttenuation;
class USoundWave;

struct FPassModel
{
    ASkeletalMeshActor *Actor = nullptr;
    UAnimSequence *Take = nullptr;
    int32 Skin = -1;
    void Pose(FirstLight::Point Point, double Yaw, int32 Clip, double Progress, float Offset, double Height = 0);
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
    FirstLight::Session Run;
    bool bReady = false, bDebug = false, bPaused = false, bLarge = false, bSteady = false;
    int32 Best = 0;
    float NoticeTime = 0;
    FString Notice;

  private:
    UPROPERTY() TObjectPtr<UCameraComponent> Eye;
    UPROPERTY() TArray<TObjectPtr<UAnimSequence>> Takes;
    UPROPERTY() TMap<FName, TObjectPtr<USoundWave>> Sounds;
    UPROPERTY() TObjectPtr<USoundAttenuation> CueAttenuation;
    FPassModel Hero;
    TArray<FPassModel> Models;
    TArray<ASkeletalMeshActor *> Sources;
    TArray<AActor *> Standards;
    TArray<AActor *> Matchlocks;
    AActor *WhiteFlag = nullptr;
    FirstLight::Input Pending;
    double Accumulator = 0, Yaw = 0, Pitch = 12, Distance = 360, EndTime = 0;
    float Kick = 0, Facing = -90;
    bool bRelease = true;
    void ResetInput();
    void Present(float Dt);
    void Sound(FName Name, FirstLight::Point Point, float Gain);
    void Feedback(const FirstLight::Event &Event);
    void Skin(int32 Index, int32 Style);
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
