using UnrealBuildTool;
public class SahyadriTarget : TargetRules
{
    public SahyadriTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("Sahyadri");
    }
}
