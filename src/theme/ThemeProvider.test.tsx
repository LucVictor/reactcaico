import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FLOWBITE_THEME_MODE_KEY } from "./darkMode";
import { ThemeProvider } from "./ThemeProvider";
import { useFestiveTheme } from "./themeContext";
import { DEFAULT_THEME_ID, FESTIVE_THEMES, THEME_STORAGE_KEY } from "./themes";

function ThemeProbe() {
  const { theme, isFestive } = useFestiveTheme();
  return <span>{`${theme}:${isFestive}`}</span>;
}

function resetDocumentTheme() {
  const root = document.documentElement;
  root.classList.remove("dark");
  root.removeAttribute("data-theme");
  root.style.removeProperty("color-scheme");
  document.title = "Estoque Caicó";
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    resetDocumentTheme();
  });

  afterEach(() => {
    resetDocumentTheme();
    localStorage.clear();
  });

  it("defaults to the neutral dark theme and enforces dark mode", async () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByText("none:false")).toBeInTheDocument();
    expect(DEFAULT_THEME_ID).toBe("none");

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("none");
    });
    expect(document.documentElement).toHaveClass("dark");
    expect(
      document.documentElement.style.getPropertyValue("color-scheme"),
    ).toBe("dark");
    expect(localStorage.getItem(FLOWBITE_THEME_MODE_KEY)).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("none");
  });

  it("keeps dark mode even when a legacy light preference is stored", async () => {
    localStorage.setItem(FLOWBITE_THEME_MODE_KEY, "light");

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(localStorage.getItem(FLOWBITE_THEME_MODE_KEY)).toBe("dark");
    });
    expect(document.documentElement).toHaveClass("dark");
    expect(
      document.documentElement.style.getPropertyValue("color-scheme"),
    ).toBe("dark");
  });

  it("restores a stored festive theme while keeping dark mode", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "ano-novo");

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByText("ano-novo:true")).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("ano-novo");
    });
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem(FLOWBITE_THEME_MODE_KEY)).toBe("dark");
  });

  it("falls back to the default dark theme for an invalid stored value", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "white");

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByText("none:false")).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("none");
    });
    expect(document.documentElement).toHaveClass("dark");
  });

  it("falls back to the default dark theme for the removed Christmas theme", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "natal");

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByText("none:false")).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("none");
    });
    expect(document.documentElement).toHaveClass("dark");
  });

  it("offers only dark-compatible themes and labels the default as Escuro", () => {
    expect(FESTIVE_THEMES.map((theme) => theme.id)).toEqual([
      "none",
      "ano-novo",
    ]);
    expect(FESTIVE_THEMES.find((theme) => theme.id === "none")?.label).toBe(
      "Escuro",
    );
  });
});
