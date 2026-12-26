#include "PassRun.h"

#if !UE_BUILD_SHIPPING
#include "PassMode.h"
#include "Animation/SkeletalMeshActor.h"
#include "Animation/AnimSingleNodeInstance.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "DynamicRHI.h"
#include "Engine/GameViewportClient.h"
#include "HAL/FileManager.h"
#include "Misc/App.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "RHI.h"
#include "Sound/SoundWave.h"
#include "RHIGlobals.h"
#include "Serialization/Archive.h"
#include "UnrealClient.h"
#if WITH_EDITOR
#include "AssetCompilingManager.h"
#endif

TSharedPtr<FPassRun> FPassRun::Start(APassPawn &Pawn)
{
    const bool bRecord = FParse::Param(FCommandLine::Get(), TEXT("PassCapture"));
    const bool bProfile = FParse::Param(FCommandLine::Get(), TEXT("PassBenchmark"));
    if (!bRecord && !bProfile)
        return nullptr;
    TSharedPtr<FPassRun> Run = MakeShared<FPassRun>();
    Run->bCapture = bRecord;
    if (bProfile == bRecord || !Pawn.Ready() || Pawn.Fight.size != 112)
    {
        Run->Abort(TEXT("Expected one mode, one officer and 112 active opponents"));
        return Run;
    }
    auto HasTake = [](ASkeletalMeshActor *Actor) {
        auto *Mesh = Actor->GetSkeletalMeshComponent();
        auto *Track = Mesh->GetSingleNodeInstance();
        return Mesh->GetSkeletalMeshAsset() && Track && Track->GetLength() > 17.f;
    };
    if (!HasTake(Pawn.Hero) || Pawn.Foes.ContainsByPredicate([&](const auto &Actor) { return !HasTake(Actor); }))
    {
        Run->Abort(TEXT("Missing skeletal mesh or incomplete animation take"));
        return Run;
    }
    if (Pawn.Voices.Num() != 5 || Pawn.Voices.ContainsByPredicate([](const auto &Voice) { return !Voice; }))
    {
        Run->Abort(TEXT("Missing sound waves, rebuild FirstLight"));
        return Run;
    }
    if (!Pawn.Terrain || Pawn.bGroundMiss)
    {
        Run->Abort(TEXT("Missing floor or failed initial ground contact"));
        return Run;
    }
    if (!GDynamicRHI || !IsRHIDeviceNVIDIA() || GRHIGlobals.GpuInfo.AdapterName.IsEmpty())
    {
        Run->Abort(TEXT("Evidence run requires a named NVIDIA hardware adapter"));
        return Run;
    }
    UE_LOG(LogTemp, Display, TEXT("PASS_DEVICE rhi=%s gpu=%s"), GDynamicRHI->GetName(),
           *GRHIGlobals.GpuInfo.AdapterName);
    if (bRecord)
    {
        Run->Audio = TEXT("step,sound,db,pitch\n");
        const FString Path = FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("Pass.bgra"));
        Run->Stream.Reset(IFileManager::Get().CreateFileWriter(*Path, FILEWRITE_NoReplaceExisting));
        if (!Run->Stream)
        {
            Run->Abort(TEXT("Cannot create a new frame stream in Saved"));
            return Run;
        }
        Run->Handle = UGameViewportClient::OnScreenshotCaptured().AddSP(Run.ToSharedRef(), &FPassRun::OnFrame);
        FApp::SetFixedDeltaTime(1. / 30.);
        FApp::SetUseFixedTimeStep(true);
    }
    Run->Rows = TEXT("frame,wall_ms,steps,tick,hp,parries,yielded,x,y,yaw,pitch_deg,eye_x_cm,eye_y_cm,eye_z_cm\n");
    return Run;
}

void FPassRun::Record(const Pass::SoundEvent &Event)
{
    if (bCapture)
        Audio += FString::Printf(TEXT("%d,%d,%.6f,%.6f\n"), Event.step, int32(Event.sound), Event.db, Event.pitch);
}

FPassRun::~FPassRun()
{
    if (Handle.IsValid())
        UGameViewportClient::OnScreenshotCaptured().Remove(Handle);
}

void FPassRun::Abort(const TCHAR *Reason)
{
    bFinished = true;
    UE_LOG(LogTemp, Error, TEXT("PASS_FAILED %s"), Reason);
    FPlatformMisc::RequestExit(false);
}

void FPassRun::OnFrame(int32 Width, int32 Height, const TArray<FColor> &Pixels)
{
    if (!Pending || bFinished)
        return;
    if (Width != 1920 || Height != 1080 || Pixels.Num() != Width * Height)
        return Abort(TEXT("Unexpected viewport dimensions"));
    static_assert(PLATFORM_LITTLE_ENDIAN && sizeof(FColor) == 4, "Requires BGRA8");
    Stream->Serialize(const_cast<FColor *>(Pixels.GetData()), int64(Pixels.Num()) * sizeof(FColor));
    if (Stream->IsError())
        return Abort(TEXT("Frame write failed"));
    Pending = 0;
}

void FPassRun::Tick(APassPawn &Pawn, float Dt)
{
    constexpr int32 Steps = 30 * 60;
    if (bFinished)
        return;
    if (Pawn.bGroundMiss)
        return Abort(TEXT("Ground sample outside the pass"));
    if (Pending)
    {
        if (++Pending > 5)
            Abort(TEXT("Viewport did not return the requested frame"));
        return;
    }
    if (Warmup > 0)
    {
#if WITH_EDITOR
        if (Warmup == 120)
            FAssetCompilingManager::Get().FinishAllCompilation();
#endif
        --Warmup;
        Pawn.Present(Dt);
        LastTime = FPlatformTime::Seconds();
        return;
    }
    const auto &G = Pawn.Fight;
    if (Pilot.steps == Steps)
    {
        if (Stream && !Stream->Close())
            return Abort(TEXT("Could not flush frame stream"));
        const auto File = FPaths::Combine(FPaths::ProjectSavedDir(), bCapture ? TEXT("capture.csv") : TEXT("benchmark.csv"));
        if (!FFileHelper::SaveStringToFile(Rows, *File, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM))
            return Abort(TEXT("Trace write failed"));
        if (bCapture)
        {
            const auto Path = FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("foley.csv"));
            if (Pawn.Foley.step != Pilot.steps ||
                !FFileHelper::SaveStringToFile(Audio, *Path, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM))
                return Abort(TEXT("Foley clock mismatch or write failed"));
        }
        bFinished = true;
        UE_LOG(LogTemp, Display, TEXT("PASS_COMPLETE frames=%d steps=%d tick=%d hp=%d parries=%d yielded=%d"),
               Frames, Pilot.steps, G.tick, G.hp, G.parries, G.yielded);
        FPlatformMisc::RequestExit(false);
        return;
    }

    const double Now = FPlatformTime::Seconds();
    const double Ms = (Now - LastTime) * 1000.;
    LastTime = Now;
    Pawn.Accumulator += FMath::Min(.15f, Dt);
    while (Pawn.Accumulator >= Pass::Fight::Step && Pilot.steps < Steps)
    {
        if (G.ended())
            return Abort(TEXT("Encounter ended before the end of the run"));
        const auto Input = Pilot.sample(G);
        Pawn.AimYaw = Input.yaw;
        Pawn.Advance(Input);
        Pawn.Accumulator -= Pass::Fight::Step;
    }
    Pawn.Present(Dt);
    ++Frames;
    const FVector Eye = Pawn.GetActorLocation();
    Rows += FString::Printf(TEXT("%d,%.4f,%d,%d,%d,%d,%d,%.4f,%.4f,%.5f,%.4f,%.3f,%.3f,%.3f\n"),
                            Frames, Ms, Pilot.steps, G.tick, G.hp, G.parries, G.yielded, G.hero.x, G.hero.y,
                            Pawn.AimYaw, Pawn.GetActorRotation().Pitch, Eye.X, Eye.Y, Eye.Z);
    if (bCapture)
    {
        if (Pilot.steps != Frames * 2)
            return Abort(TEXT("Capture requires 30 fixed frames per second"));
        Pending = 1;
        FScreenshotRequest::RequestScreenshot(false);
    }
}
#endif
