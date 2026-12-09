export type ThemePreference = "light" | "dark";

export const themePreferenceEvent = "faultplane:theme-change";

export function saveThemePreference(theme: ThemePreference) {
  window.localStorage.setItem("fp-theme", theme);
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new CustomEvent(themePreferenceEvent, { detail: theme }));
}
