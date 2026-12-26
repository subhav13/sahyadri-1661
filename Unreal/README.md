# First Light · Unreal Engine 5.5

The project contains the drill, story, and 90-second Hold the Pass mode. Unreal and the portable preview use the same C++ simulation at 60 Hz. The Unreal source targets Windows, Visual Studio 2022 with Game development with C++, a Windows SDK, and a DX12 Shader Model 6 GPU. See the [QA log](../docs/FIRST-LIGHT.md) for the checks run on Linux.

## Build, import and play

Work from a clean checkout so an existing level builder run cannot supply cached versions of the character imports. Use a short checkout path. In PowerShell from the repository root, adjust the UE install path and build the editor target.

```powershell
$ue = "C:\Program Files\Epic Games\UE_5.5"
$project = (Resolve-Path "Unreal\Sahyadri.uproject").Path
& "$ue\Engine\Build\BatchFiles\Build.bat" SahyadriEditor Win64 Development "-Project=$project" -WaitMutex
if ($LASTEXITCODE -ne 0) { throw "SahyadriEditor build failed" }
& "$ue\Engine\Binaries\Win64\UnrealEditor.exe" $project
```

The editor opens Entry. Use **Tools → Execute Python Script**, choose **Unreal/Content/Python/build_pass.py**, and wait for **FirstLight saved** in the Output Log. Keep the legacy FBX importer enabled via the supplied configuration. The script opens **/Game/Pass/FirstLight**. Wait for shaders and assets to finish building, press **Play**, and click the viewport. Inspect the Output Log for import errors and check that the project is running **First Light** and shows the drill HUD.

If the script is interrupted, preserve the existing map and rename it before rebuilding. The builder reuses imports by folder. For revised FBXs and material slots, use a separate checkout with a fresh generated Content directory. Keep the actor tags and asset paths when editing the generated level.

| Input | Action |
|---|---|
| 1 / 2 / 3 | Drill / Campaign / Hold the Pass |
| WASD, mouse | Move and aim |
| LMB or J | Strike chain |
| RMB or K | Hold guard, or raise it just before contact to parry |
| Q / F / Space | Shield shove / sweep / dodge |
| E / R | Volley / Patta Storm |
| T or middle mouse | Focus |
| Enter | Skip opening, restart, or retry a campaign checkpoint after defeat |
| P or Esc | Pause |
| F3 / F4 / F5 | Tactical overlay / reduced camera motion / large text |
| F8 (Development) | Rotate mesh facing offset by 90° for import diagnosis |

## Package and capture

After the editor build and import pass, exit the editor and run in the same PowerShell session.

```powershell
$archive = Join-Path (Get-Location) "output\Win64"
& "$ue\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun "-project=$project" -noP4 -platform=Win64 -clientconfig=Development -build -cook -stage -pak -archive "-archivedirectory=$archive" -map=/Game/Pass/FirstLight -unattended
if ($LASTEXITCODE -ne 0) { throw "Win64 packaging failed" }
```

Launch the staged executable with `-trace=default,cpu,gpu,frame,bookmark -tracefile=FirstLight.utrace`. Re-run the drill and campaign from the shipped map, check all 18 clips for facing and contact, and verify the tagged actors, prop alignment, opening and end sequences, audio, and checkpoint retry. Record one unbroken drill, repeat the shots in the [review checklist](../docs/REVIEW.md), and inspect game thread, animation, render thread and GPU timings in Unreal Insights at 30, 60, 100 and 140 active soldiers. Record GPU, driver, resolution, and scalability settings alongside the trace.
