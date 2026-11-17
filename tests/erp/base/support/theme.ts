import { applyThemePresetToRoot, mainSequenceSpaceTheme, quartzLightTheme } from "@dev-mainsequence/command-center-sdk/theme";
export function applyBaseTestTheme(mode: string) {
  applyThemePresetToRoot(document.documentElement, { theme: mode === "light" ? quartzLightTheme : mainSequenceSpaceTheme });
}
