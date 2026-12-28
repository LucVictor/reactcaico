import type { CSSProperties } from "react";
import { useFestiveTheme } from "./themeContext";
import { getNewYear } from "./themes";

const FIREWORK_BURSTS = [
  { x: 16, y: 24, delay: 0, color: "#facc15", scale: 1 },
  { x: 44, y: 16, delay: 1.1, color: "#38bdf8", scale: 0.85 },
  { x: 72, y: 28, delay: 2.2, color: "#f472b6", scale: 1.1 },
  { x: 88, y: 56, delay: 3, color: "#4ade80", scale: 0.8 },
  { x: 30, y: 58, delay: 1.7, color: "#f97316", scale: 0.75 },
];

const PARTICLES_PER_BURST = 12;

function AnoNovoEffects() {
  return (
    <>
      <div className="fx-aurora" />
      <div className="fx-stars" />

      <div className="fx-fireworks">
        {FIREWORK_BURSTS.map((burst, burstIndex) => (
          <div
            key={burstIndex}
            className="fx-firework"
            style={
              {
                "--fw-x": `${burst.x}%`,
                "--fw-y": `${burst.y}%`,
                "--fw-delay": `${burst.delay}s`,
                "--fw-color": burst.color,
                "--fw-scale": burst.scale,
              } as CSSProperties
            }
          >
            {Array.from({ length: PARTICLES_PER_BURST }).map(
              (_, particleIndex) => (
                <span
                  key={particleIndex}
                  style={
                    {
                      "--particle-angle": `${
                        (360 / PARTICLES_PER_BURST) * particleIndex
                      }deg`,
                    } as CSSProperties
                  }
                />
              ),
            )}
          </div>
        ))}
      </div>

      <div className="fx-greeting">
        <span className="fx-greeting__spark">✦</span>
        Feliz {getNewYear()}!<span className="fx-greeting__spark">✦</span>
      </div>
    </>
  );
}

/** Camada visual global do tema festivo ativo. */
export function ThemeEffects() {
  const { theme } = useFestiveTheme();

  if (theme === "none") return null;

  return (
    <div className={`theme-effects theme-effects--${theme}`} aria-hidden="true">
      <AnoNovoEffects />
    </div>
  );
}
