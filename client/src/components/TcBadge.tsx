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
 * Geometric hexagonal shield with interlocking T/C letterforms.
 * Uses Playfair Display for a distinctive, editorial feel.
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
  const glowId = `tc-glow-${id}`;

  // Hexagonal shield path (slightly rounded, asymmetric for character)
  const shieldPath = "M20 1 L36 8 L38 24 L28 37 L12 37 L2 24 L4 8 Z";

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
        <path
          d={shieldPath}
          stroke={colorStart}
          strokeWidth="1.5"
          fill="none"
          strokeLinejoin="round"
        />
        {/* T crossbar */}
        <rect x="11" y="12" width="18" height="2.5" rx="0.5" fill={colorStart} />
        {/* T stem */}
        <rect x="18.5" y="14.5" width="3" height="10" rx="0.5" fill={colorStart} />
        {/* C arc */}
        <path
          d="M28 22 C28 17, 24 14.5, 20 14.5"
          stroke={colorStart}
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
          opacity="0"
        />
        {/* Stylised C as underline sweep */}
        <path
          d="M28 28 C24 32, 14 32, 12 26"
          stroke={colorStart}
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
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
        <path d={shieldPath} fill={colorStart} strokeLinejoin="round" />
        {/* T crossbar */}
        <rect x="11" y="12" width="18" height="2.5" rx="0.5" fill="white" />
        {/* T stem */}
        <rect x="18.5" y="14.5" width="3" height="10" rx="0.5" fill="white" />
        {/* Stylised C sweep */}
        <path
          d="M28 28 C24 32, 14 32, 12 26"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }

  // Default: gradient with glow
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
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1" />
        </filter>
      </defs>

      {/* Subtle glow behind shield */}
      <path d={shieldPath} fill={`url(#${gradId})`} opacity="0.15" filter={`url(#${glowId})`} />

      {/* Main shield */}
      <path d={shieldPath} fill={`url(#${gradId})`} strokeLinejoin="round" />

      {/* T crossbar */}
      <rect x="11" y="12" width="18" height="2.5" rx="0.5" fill="white" fillOpacity="0.95" />
      {/* T stem */}
      <rect x="18.5" y="14.5" width="3" height="10" rx="0.5" fill="white" fillOpacity="0.95" />
      {/* Stylised C sweep — curves under the T */}
      <path
        d="M28 28 C24 32, 14 32, 12 26"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.95"
      />
      {/* Small accent dot — top right of shield */}
      <circle cx="32" cy="11" r="1.5" fill="white" fillOpacity="0.6" />
    </svg>
  );
}

export default TcBadge;
