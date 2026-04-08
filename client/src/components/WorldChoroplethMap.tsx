/**
 * WorldChoroplethMap — SVG-based choropleth world map showing feed coverage per country.
 * Countries are colour-coded by feed density. Click a country to drill down.
 * Uses simplified SVG paths for the 20 tracked countries + a world outline.
 */
import { useMemo } from "react";

interface CountryFeedData {
  code: string;
  name: string;
  feedCount: number;
  region: string;
  flag: string;
}

interface Props {
  countries: CountryFeedData[];
  selectedCountry: string | null;
  onSelectCountry: (code: string | null) => void;
  maxFeeds: number;
}

// Simplified SVG paths for tracked countries (approximate centroids + bounding boxes)
// Using rect-based approach for reliability across all browsers
const COUNTRY_POSITIONS: Record<string, { x: number; y: number; w: number; h: number; label: string }> = {
  Us:            { x: 120, y: 180, w: 80, h: 40, label: "US" },
  Canada:        { x: 130, y: 130, w: 70, h: 35, label: "CA" },
  Mexico:        { x: 110, y: 240, w: 45, h: 30, label: "MX" },
  Brazil:        { x: 240, y: 310, w: 60, h: 55, label: "BR" },
  Uk:            { x: 390, y: 145, w: 20, h: 25, label: "UK" },
  Germany:       { x: 430, y: 155, w: 22, h: 22, label: "DE" },
  France:        { x: 405, y: 170, w: 25, h: 25, label: "FR" },
  Italy:         { x: 435, y: 185, w: 18, h: 28, label: "IT" },
  Spain:         { x: 385, y: 195, w: 30, h: 20, label: "ES" },
  Poland:        { x: 455, y: 150, w: 22, h: 20, label: "PL" },
  Ireland:       { x: 375, y: 145, w: 15, h: 18, label: "IE" },
  Ukraine:       { x: 480, y: 155, w: 30, h: 20, label: "UA" },
  Russia:        { x: 520, y: 110, w: 120, h: 60, label: "RU" },
  "South Africa": { x: 475, y: 370, w: 30, h: 25, label: "ZA" },
  Nigeria:       { x: 430, y: 280, w: 25, h: 22, label: "NG" },
  India:         { x: 590, y: 230, w: 40, h: 45, label: "IN" },
  Japan:         { x: 720, y: 185, w: 18, h: 30, label: "JP" },
  Australia:     { x: 680, y: 360, w: 55, h: 40, label: "AU" },
  Philippines:   { x: 700, y: 260, w: 15, h: 25, label: "PH" },
  Indonesia:     { x: 660, y: 300, w: 50, h: 18, label: "ID" },
};

const REGION_COLORS: Record<string, string> = {
  AMER: "#2ed573",
  EMEA: "#ffa502",
  APAC: "#9c5fff",
  LATAM: "#ff4757",
  GLOBAL: "#64748b",
};

function getHeatColor(count: number, max: number): string {
  if (count === 0) return "rgba(255,71,87,0.25)";
  const ratio = Math.min(count / Math.max(max, 1), 1);
  if (ratio < 0.25) return "rgba(255,165,2,0.4)";
  if (ratio < 0.5) return "rgba(255,165,2,0.6)";
  if (ratio < 0.75) return "rgba(46,213,115,0.5)";
  return "rgba(46,213,115,0.75)";
}

export default function WorldChoroplethMap({ countries, selectedCountry, onSelectCountry, maxFeeds }: Props) {
  const countryMap = useMemo(() => {
    const m = new Map<string, CountryFeedData>();
    countries.forEach(c => m.set(c.code, c));
    return m;
  }, [countries]);

  return (
    <div style={{ position: "relative", width: "100%", background: "rgba(0,0,0,0.3)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", overflow: "hidden" }}>
      {/* Legend */}
      <div style={{ position: "absolute", top: 12, right: 12, zIndex: 2, display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          { label: "No feeds", color: "rgba(255,71,87,0.25)" },
          { label: "Low (1-5)", color: "rgba(255,165,2,0.4)" },
          { label: "Medium (6-15)", color: "rgba(255,165,2,0.6)" },
          { label: "Good (16-25)", color: "rgba(46,213,115,0.5)" },
          { label: "Strong (25+)", color: "rgba(46,213,115,0.75)" },
        ].map(item => (
          <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: item.color, border: "1px solid rgba(255,255,255,0.1)" }} />
            <span style={{ fontSize: 9, color: "var(--muted-foreground)" }}>{item.label}</span>
          </div>
        ))}
      </div>

      <svg viewBox="0 0 800 450" style={{ width: "100%", height: "auto", display: "block" }}>
        {/* Ocean background */}
        <rect x="0" y="0" width="800" height="450" fill="rgba(15,23,42,0.5)" />

        {/* Grid lines for reference */}
        {[100, 200, 300, 400, 500, 600, 700].map(x => (
          <line key={`vl-${x}`} x1={x} y1={0} x2={x} y2={450} stroke="rgba(255,255,255,0.03)" strokeWidth={0.5} />
        ))}
        {[100, 200, 300, 400].map(y => (
          <line key={`hl-${y}`} x1={0} y1={y} x2={800} y2={y} stroke="rgba(255,255,255,0.03)" strokeWidth={0.5} />
        ))}

        {/* Continent outlines (simplified) */}
        {/* North America */}
        <path d="M60,100 Q100,80 200,100 L220,130 Q230,180 200,220 L160,260 Q130,270 100,260 L80,230 Q50,180 60,100Z"
          fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} />
        {/* South America */}
        <path d="M180,270 Q220,260 260,280 L280,320 Q290,370 270,400 L240,420 Q210,420 200,390 L190,340 Q175,300 180,270Z"
          fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} />
        {/* Europe */}
        <path d="M370,120 Q420,110 480,120 L500,140 Q510,170 500,200 L470,210 Q430,220 390,210 L370,190 Q360,160 370,120Z"
          fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} />
        {/* Africa */}
        <path d="M400,230 Q440,220 480,230 L510,280 Q520,340 500,390 L470,410 Q440,420 420,400 L400,350 Q390,290 400,230Z"
          fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} />
        {/* Asia */}
        <path d="M510,100 Q580,80 680,100 L740,140 Q760,200 740,260 L700,280 Q640,300 580,280 L530,240 Q500,180 510,100Z"
          fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} />
        {/* Australia */}
        <path d="M660,340 Q700,330 740,340 L750,370 Q750,400 730,410 L690,410 Q660,400 655,370Z"
          fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} />

        {/* Country rectangles with heat coloring */}
        {Object.entries(COUNTRY_POSITIONS).map(([code, pos]) => {
          const data = countryMap.get(code);
          const count = data?.feedCount ?? 0;
          const isSelected = selectedCountry === code;
          const fillColor = getHeatColor(count, maxFeeds);
          const regionColor = REGION_COLORS[data?.region ?? "GLOBAL"] ?? "#64748b";

          return (
            <g key={code} style={{ cursor: "pointer" }} onClick={() => onSelectCountry(isSelected ? null : code)}>
              {/* Country shape */}
              <rect
                x={pos.x} y={pos.y} width={pos.w} height={pos.h}
                rx={4} ry={4}
                fill={fillColor}
                stroke={isSelected ? "#fff" : regionColor}
                strokeWidth={isSelected ? 2 : 0.8}
                opacity={isSelected ? 1 : 0.85}
              />
              {/* Country label */}
              <text
                x={pos.x + pos.w / 2} y={pos.y + pos.h / 2 - 2}
                textAnchor="middle" dominantBaseline="middle"
                fill={count > 0 ? "#fff" : "rgba(255,255,255,0.5)"}
                fontSize={pos.w > 40 ? 11 : 9}
                fontWeight={700}
                style={{ pointerEvents: "none", textShadow: "0 1px 2px rgba(0,0,0,0.5)" }}
              >
                {pos.label}
              </text>
              {/* Feed count badge */}
              <text
                x={pos.x + pos.w / 2} y={pos.y + pos.h / 2 + 10}
                textAnchor="middle" dominantBaseline="middle"
                fill={count > 0 ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.3)"}
                fontSize={8}
                style={{ pointerEvents: "none" }}
              >
                {count} {count === 1 ? "feed" : "feeds"}
              </text>
              {/* Selection pulse ring */}
              {isSelected && (
                <rect
                  x={pos.x - 3} y={pos.y - 3} width={pos.w + 6} height={pos.h + 6}
                  rx={6} ry={6}
                  fill="none" stroke="#fff" strokeWidth={1} opacity={0.4}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
