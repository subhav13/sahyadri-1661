#pragma once

#include "CoreMinimal.h"
#include "PassPilot.h"
#include "PassFoley.h"

class APassPawn;

// One standalone Development game per process. Capture deliberately slows the
// engine for readback. Benchmark times the same inputs without any readbacks.
struct FPassRun
{
#if !UE_BUILD_SHIPPING
    static TSharedPtr<FPassRun> Start(APassPawn &Pawn);
    ~FPassRun();
    void Tick(APassPawn &Pawn, float Dt);
    void Record(const Pass::SoundEvent &Event);

  private:
    void OnFrame(int32 Width, int32 Height, const TArray<FColor> &Pixels);
    void Abort(const TCHAR *Reason);
    Pass::Pilot Pilot;
    TUniquePtr<FArchive> Stream;
    FDelegateHandle Handle;
    FString Rows;
    FString Audio;
    int32 Warmup = 120, Frames = 0, Pending = 0;
    double LastTime = 0.;
    bool bCapture = false, bFinished = false;
#endif
};
