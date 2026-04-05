import React from "react";

interface TcBadgeProps {
  /** Width & height in pixels */
  size?: number;
  /** Override the gradient start colour */
  colorStart?: string;
  /** Override the gradient end colour */
  colorEnd?: string;
  /** Extra className on the wrapper */
  className?: string;
  /** Variant: "gradient" (default), "solid", "outline" */
  variant?: "gradient" | "solid" | "outline";
}

/**
 * TriveraCore "TC" monogram badge.
 * Renders an inline SVG — no external assets required.
 */
export function TcBadge({
  size = 32,
  colorStart = "#059669",
  colorEnd = "#0d9488",
  className = "",
  variant = "gradient",
}: TcBadgeProps) {
  const id = React.useId();
  const gradId = `tc-grad-${id}`;

  if (variant === "outline") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="TriveraCore badge"
      >
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="8"
          stroke={colorStart}
          strokeWidth="2"
          fill="none"
        />
        <text
          x="20"
          y="26.5"
          textAnchor="middle"
          fontFamily="'Sora', 'Inter', system-ui, sans-serif"
          fontWeight="800"
          fontSize="18"
          letterSpacing="1"
          fill={colorStart}
        >
          TC
        </text>
      </svg>
    );
  }

  if (variant === "solid") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="TriveraCore badge"
      >
        <rect width="40" height="40" rx="9" fill={colorStart} />
        <text
          x="20"
          y="26.5"
          textAnchor="middle"
          fontFamily="'Sora', 'Inter', system-ui, sans-serif"
          fontWeight="800"
          fontSize="18"
          letterSpacing="1"
          fill="white"
        >
          TC
        </text>
      </svg>
    );
  }

  // Default: gradient
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="TriveraCore badge"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={colorStart} />
          <stop offset="100%" stopColor={colorEnd} />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="9" fill={`url(#${gradId})`} />
      <text
        x="20"
        y="26.5"
        textAnchor="middle"
        fontFamily="'Sora', 'Inter', system-ui, sans-serif"
        fontWeight="800"
        fontSize="18"
        letterSpacing="1"
        fill="white"
      >
        TC
      </text>
    </svg>
  );
}

export default TcBadge;
