using UnrealBuildTool;
public class SahyadriEditorTarget : TargetRules
{
    public SahyadriEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("Sahyadri");
    }
}
