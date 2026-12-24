export type ThemeId = "natal" | "ano-novo" | "none";

export interface FestiveThemeOption {
  id: ThemeId;
  label: string;
  description: string;
  emoji: string;
}

/**
 * Available festive variations. The site itself is always dark; "none" is the
 * neutral dark default. To create a new theme, add an option here and the
 * matching styles in `theme.css` using `html[data-theme="<id>"]`.
 */
export const FESTIVE_THEMES: FestiveThemeOption[] = [
  {
    id: "none",
    label: "Escuro",
    description: "Visual escuro padrão, sem efeitos festivos",
    emoji: "🌙",
  },
  {
    id: "natal",
    label: "Natal",
    description: "Neve, luzes e brilho natalino",
    emoji: "🎄",
  },
  {
    id: "ano-novo",
    label: "Ano Novo",
    description: "Fogos, estrelas e dourado",
    emoji: "🎆",
  },
];

/** Theme applied when the user has not chosen a festive variation yet. */
export const DEFAULT_THEME_ID: ThemeId = "none";

export const THEME_STORAGE_KEY = "caico:festive-theme";

export function isThemeId(value: unknown): value is ThemeId {
  return FESTIVE_THEMES.some((theme) => theme.id === value);
}

export function getThemeOption(id: ThemeId): FestiveThemeOption {
  return FESTIVE_THEMES.find((theme) => theme.id === id) ?? FESTIVE_THEMES[0];
}

/** Year that will be celebrated at midnight (December points to next year). */
export function getNewYear(date = new Date()): number {
  return date.getMonth() === 11 ? date.getFullYear() + 1 : date.getFullYear();
}
