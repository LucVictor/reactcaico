import type { ThemeId } from "./themes";

export const FLOWBITE_THEME_MODE_KEY = "flowbite-theme-mode";
export const FORCED_COLOR_SCHEME = "dark";

/**
 * Keep the document permanently dark, including native browser controls, and
 * normalize Flowbite's legacy theme mode so no light preference can override it.
 */
export function applyDarkMode(theme: ThemeId) {
  const root = document.documentElement;

  root.classList.add("dark");
  root.style.setProperty("color-scheme", FORCED_COLOR_SCHEME);
  root.dataset.theme = theme;

  try {
    window.localStorage.setItem(FLOWBITE_THEME_MODE_KEY, FORCED_COLOR_SCHEME);
  } catch {
    // localStorage unavailable (private mode, for example): dark mode is already applied.
  }
}
