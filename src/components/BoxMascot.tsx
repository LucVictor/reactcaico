import { useId } from "react";

/** Humanized cardboard box mascot used by the assistant widget and chat. */
export function BoxMascot() {
  const gradientId = `box-assistant-front-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      viewBox="0 0 160 150"
      className="box-assistant__svg"
      focusable="false"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e0aa68" />
          <stop offset="100%" stopColor="#bd7f43" />
        </linearGradient>
      </defs>

      <ellipse cx="80" cy="133" rx="46" ry="8" fill="rgba(0, 0, 0, 0.35)" />

      <g className="box-assistant__character">
        <path
          className="box-assistant__flap"
          d="M38 48 L15 28 L45 17 L57 41 Z"
          fill="#e8b878"
          stroke="#6b3f1d"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          className="box-assistant__flap"
          d="M122 48 L145 28 L115 17 L103 41 Z"
          fill="#e8b878"
          stroke="#6b3f1d"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        <path
          d="M57 41 L103 41 L122 48 L38 48 Z"
          fill="#9a5f2e"
          stroke="#6b3f1d"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        <rect
          x="38"
          y="48"
          width="84"
          height="78"
          rx="8"
          fill={`url(#${gradientId})`}
          stroke="#6b3f1d"
          strokeWidth="3"
        />

        <rect
          x="72"
          y="48"
          width="16"
          height="34"
          fill="#f4d7a1"
          opacity="0.72"
        />

        <rect
          x="86"
          y="97"
          width="26"
          height="18"
          rx="3"
          fill="#f8fafc"
          opacity="0.92"
        />
        <path
          d="M90 103 H108 M90 108 H103"
          stroke="#475569"
          strokeWidth="2"
          strokeLinecap="round"
        />

        <g className="box-assistant__eyes">
          <ellipse cx="62" cy="76" rx="11" ry="13" fill="#ffffff" />
          <ellipse cx="98" cy="76" rx="11" ry="13" fill="#ffffff" />
          <circle cx="64" cy="78" r="5" fill="#1f2937" />
          <circle cx="96" cy="78" r="5" fill="#1f2937" />
          <circle cx="66" cy="76" r="1.8" fill="#ffffff" />
          <circle cx="98" cy="76" r="1.8" fill="#ffffff" />
        </g>

        <path
          d="M68 96 Q80 106 92 96"
          fill="none"
          stroke="#6b3f1d"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <ellipse cx="48" cy="92" rx="7" ry="4" fill="#f59e0b" opacity="0.38" />
        <ellipse cx="112" cy="92" rx="7" ry="4" fill="#f59e0b" opacity="0.38" />

        <g className="box-assistant__arm box-assistant__arm--left">
          <path
            d="M38 84 Q22 82 18 68"
            fill="none"
            stroke="#6b3f1d"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle
            cx="17"
            cy="65"
            r="6"
            fill="#d29a57"
            stroke="#6b3f1d"
            strokeWidth="3"
          />
        </g>
        <g className="box-assistant__arm box-assistant__arm--right">
          <path
            d="M122 84 Q138 86 142 100"
            fill="none"
            stroke="#6b3f1d"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle
            cx="143"
            cy="103"
            r="6"
            fill="#d29a57"
            stroke="#6b3f1d"
            strokeWidth="3"
          />
        </g>
      </g>
    </svg>
  );
}
