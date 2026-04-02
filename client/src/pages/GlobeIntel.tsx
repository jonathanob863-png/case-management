import { useState, useEffect, useRef } from "react";
import { Globe, AlertTriangle, TrendingUp, DollarSign, Shield, Eye, Filter } from "lucide-react";

// High-risk country data with financial crime scores
const COUNTRY_DATA: Record<string, { risk: number; aml: number; sanctions: boolean; cases: number; lat: number; lng: number; region: string }> = {
  "Russia": { risk: 92, aml: 88, sanctions: true, cases: 47, lat: 55.75, lng: 37.62, region: "Europe" },
  "Iran": { risk: 95, aml: 94, sanctions: true, cases: 31, lat: 35.69, lng: 51.39, region: "Middle East" },
  "North Korea": { risk: 98, aml: 97, sanctions: true, cases: 12, lat: 39.02, lng: 125.75, region: "Asia" },
  "Myanmar": { risk: 85, aml: 82, sanctions: false, cases: 18, lat: 16.87, lng: 96.18, region: "Asia" },
  "Venezuela": { risk: 78, aml: 75, sanctions: true, cases: 22, lat: 10.49, lng: -66.88, region: "Americas" },
  "Syria": { risk: 90, aml: 87, sanctions: true, cases: 9, lat: 33.51, lng: 36.29, region: "Middle East" },
  "Panama": { risk: 62, aml: 68, sanctions: false, cases: 35, lat: 8.99, lng: -79.52, region: "Americas" },
  "UAE": { risk: 55, aml: 58, sanctions: false, cases: 28, lat: 25.20, lng: 55.27, region: "Middle East" },
  "Cayman Islands": { risk: 60, aml: 65, sanctions: false, cases: 41, lat: 19.31, lng: -81.25, region: "Americas" },
  "BVI": { risk: 58, aml: 62, sanctions: false, cases: 38, lat: 18.42, lng: -64.64, region: "Americas" },
  "China": { risk: 65, aml: 60, sanctions: false, cases: 52, lat: 39.91, lng: 116.39, region: "Asia" },
  "Nigeria": { risk: 72, aml: 70, sanctions: false, cases: 29, lat: 6.45, lng: 3.39, region: "Africa" },
};

// Transaction flow arcs (source -> destination, amount in millions)
const FLOWS = [
  { from: "Russia", to: "UAE", amount: 450, type: "sanctions_evasion" },
  { from: "Iran", to: "UAE", amount: 220, type: "sanctions_evasion" },
  { from: "Panama", to: "Cayman Islands", amount: 180, type: "layering" },
  { from: "China", to: "BVI", amount: 320, type: "capital_flight" },
  { from: "Nigeria", to: "UAE", amount: 95, type: "fraud" },
  { from: "Venezuela", to: "Panama", amount: 140, type: "layering" },
];

function riskColor(risk: number) {
  if (risk >= 85) return "#d32f2f";
  if (risk >= 65) return "#f57c00";
  if (risk >= 45) return "#fbc02d";
  return "#388e3c";
}

function riskLabel(risk: number) {
  if (risk >= 85) return "Critical";
  if (risk >= 65) return "High";
  if (risk >= 45) return "Medium";
  return "Low";
}

export default function GlobeIntel() {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState<"risk" | "aml" | "cases" | "flows">("risk");
  const [showSanctionsOnly, setShowSanctionsOnly] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const countries = Object.entries(COUNTRY_DATA)
    .filter(([, d]) => !showSanctionsOnly || d.sanctions)
    .sort(([, a], [, b]) => b.risk - a.risk);

  // Draw a simple 2D world map projection on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    // Clear
    ctx.fillStyle = "oklch(0.105 0.010 250)";
    ctx.fillRect(0, 0, W, H);

    // Draw grid lines (lat/lng)
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let lat = -80; lat <= 80; lat += 20) {
      const y = H / 2 - (lat / 90) * (H / 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let lng = -180; lng <= 180; lng += 30) {
      const x = (lng + 180) / 360 * W;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    // Helper: lat/lng to canvas coords
    const project = (lat: number, lng: number) => ({
      x: ((lng + 180) / 360) * W,
      y: H / 2 - (lat / 90) * (H / 2),
    });

    // Draw flow arcs
    if (activeLayer === "flows") {
      FLOWS.forEach(flow => {
        const from = COUNTRY_DATA[flow.from];
        const to = COUNTRY_DATA[flow.to];
        if (!from || !to) return;
        const p1 = project(from.lat, from.lng);
        const p2 = project(to.lat, to.lng);
        const mx = (p1.x + p2.x) / 2;
        const my = Math.min(p1.y, p2.y) - 60;

        const flowColor = flow.type === "sanctions_evasion" ? "#d32f2f" : flow.type === "layering" ? "#f57c00" : "#9c27b0";
        ctx.strokeStyle = flowColor;
        ctx.lineWidth = Math.max(1, flow.amount / 120);
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(mx, my, p2.x, p2.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
    }

    // Draw country dots
    Object.entries(COUNTRY_DATA).forEach(([name, data]) => {
      if (showSanctionsOnly && !data.sanctions) return;
      const { x, y } = project(data.lat, data.lng);
      const value = activeLayer === "risk" ? data.risk : activeLayer === "aml" ? data.aml : data.cases;
      const color = activeLayer === "cases" ? "oklch(0.720 0.180 250)" : riskColor(data.risk);
      const size = activeLayer === "cases" ? Math.max(6, data.cases / 6) : Math.max(6, value / 8);

      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fillStyle = color + "44";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = data.sanctions ? 2.5 : 1.5;
      ctx.stroke();

      if (name === selectedCountry) {
        ctx.beginPath();
        ctx.arc(x, y, size + 6, 0, Math.PI * 2);
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 8px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(name.slice(0, 8), x, y + size + 10);
    });
  }, [activeLayer, showSanctionsOnly, selectedCountry]);

  const selected = selectedCountry ? COUNTRY_DATA[selectedCountry] : null;

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.090 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ background: "oklch(0.115 0.010 250)", borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "16px 28px", display: "flex", alignItems: "center", gap: 14 }}>
        <Globe size={20} color="oklch(0.720 0.180 250)" />
        <div>
          <div style={{ fontSize: 18, fontWeight: 800, color: "oklch(0.920 0.004 250)" }}>Geo-Intelligence Globe</div>
          <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>Financial crime hotspots, sanctions exposure, and transaction flow mapping</div>
        </div>
        <div style={{ flex: 1 }} />
        {/* Layer controls */}
        <div style={{ display: "flex", gap: 6 }}>
          {(["risk", "aml", "cases", "flows"] as const).map(layer => (
            <button
              key={layer}
              onClick={() => setActiveLayer(layer)}
              style={{
                fontSize: 10, fontWeight: 600, padding: "5px 12px", borderRadius: 5, cursor: "pointer",
                background: activeLayer === layer ? "oklch(0.720 0.180 250)" : "oklch(0.160 0.010 250)",
                color: activeLayer === layer ? "white" : "oklch(0.540 0.012 250)",
                border: `1px solid ${activeLayer === layer ? "oklch(0.720 0.180 250)" : "oklch(1 0 0 / 10%)"}`,
              }}
            >
              {layer === "risk" ? "Risk Score" : layer === "aml" ? "AML Score" : layer === "cases" ? "Active Cases" : "Flow Arcs"}
            </button>
          ))}
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: "oklch(0.720 0.004 250)", cursor: "pointer" }}>
          <input type="checkbox" checked={showSanctionsOnly} onChange={e => setShowSanctionsOnly(e.target.checked)} style={{ accentColor: "#d32f2f" }} />
          Sanctions only
        </label>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", height: "calc(100vh - 80px)" }}>
        {/* Globe canvas */}
        <div style={{ position: "relative", background: "oklch(0.095 0.010 250)" }}>
          <canvas
            ref={canvasRef}
            width={900}
            height={600}
            style={{ width: "100%", height: "100%", cursor: "crosshair" }}
            onClick={e => {
              const canvas = canvasRef.current;
              if (!canvas) return;
              const rect = canvas.getBoundingClientRect();
              const scaleX = canvas.width / rect.width;
              const scaleY = canvas.height / rect.height;
              const cx = (e.clientX - rect.left) * scaleX;
              const cy = (e.clientY - rect.top) * scaleY;
              const W = canvas.width;
              const H = canvas.height;
              let closest: string | null = null;
              let minDist = 30;
              Object.entries(COUNTRY_DATA).forEach(([name, data]) => {
                const x = ((data.lng + 180) / 360) * W;
                const y = H / 2 - (data.lat / 90) * (H / 2);
                const dist = Math.sqrt((cx - x) ** 2 + (cy - y) ** 2);
                if (dist < minDist) { minDist = dist; closest = name; }
              });
              setSelectedCountry(closest);
            }}
          />

          {/* Legend */}
          <div style={{ position: "absolute", bottom: 16, left: 16, background: "oklch(0.115 0.010 250 / 90%)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8, padding: "10px 14px" }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", marginBottom: 6, letterSpacing: "0.08em", textTransform: "uppercase" }}>Risk Level</div>
            {[["Critical (85+)", "#d32f2f"], ["High (65-84)", "#f57c00"], ["Medium (45-64)", "#fbc02d"], ["Low (<45)", "#388e3c"]].map(([label, color]) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: color as string, border: `2px solid ${color}` }} />
                <div style={{ fontSize: 9, color: "oklch(0.720 0.004 250)" }}>{label}</div>
              </div>
            ))}
            {activeLayer === "flows" && (
              <>
                <div style={{ marginTop: 8, fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", marginBottom: 4, letterSpacing: "0.08em", textTransform: "uppercase" }}>Flow Type</div>
                {[["Sanctions Evasion", "#d32f2f"], ["Layering", "#f57c00"], ["Capital Flight", "#9c27b0"]].map(([label, color]) => (
                  <div key={label} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <div style={{ width: 20, height: 2, background: color as string }} />
                    <div style={{ fontSize: 9, color: "oklch(0.720 0.004 250)" }}>{label}</div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div style={{ background: "oklch(0.105 0.010 250)", borderLeft: "1px solid oklch(1 0 0 / 8%)", overflowY: "auto" }}>
          {/* Selected country detail */}
          {selected && selectedCountry ? (
            <div style={{ padding: "16px", borderBottom: "1px solid oklch(1 0 0 / 8%)" }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "oklch(0.920 0.004 250)", marginBottom: 4 }}>{selectedCountry}</div>
              <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>{selected.region}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div style={{ background: "oklch(0.115 0.010 250)", borderRadius: 8, padding: "10px" }}>
                  <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Risk Score</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: riskColor(selected.risk) }}>{selected.risk}</div>
                  <div style={{ fontSize: 9, fontWeight: 700, color: riskColor(selected.risk) }}>{riskLabel(selected.risk)}</div>
                </div>
                <div style={{ background: "oklch(0.115 0.010 250)", borderRadius: 8, padding: "10px" }}>
                  <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>AML Score</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: riskColor(selected.aml) }}>{selected.aml}</div>
                  <div style={{ fontSize: 9, fontWeight: 700, color: riskColor(selected.aml) }}>{riskLabel(selected.aml)}</div>
                </div>
                <div style={{ background: "oklch(0.115 0.010 250)", borderRadius: 8, padding: "10px" }}>
                  <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Active Cases</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "oklch(0.720 0.180 250)" }}>{selected.cases}</div>
                </div>
                <div style={{ background: "oklch(0.115 0.010 250)", borderRadius: 8, padding: "10px" }}>
                  <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Sanctions</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: selected.sanctions ? "#d32f2f" : "#388e3c" }}>
                    {selected.sanctions ? "YES" : "NO"}
                  </div>
                </div>
              </div>
              {/* Connected flows */}
              {FLOWS.filter(f => f.from === selectedCountry || f.to === selectedCountry).length > 0 && (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.004 250)", marginBottom: 6 }}>Transaction Flows</div>
                  {FLOWS.filter(f => f.from === selectedCountry || f.to === selectedCountry).map((flow, idx) => (
                    <div key={idx} style={{ background: "oklch(0.115 0.010 250)", borderRadius: 6, padding: "8px 10px", marginBottom: 6 }}>
                      <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 2 }}>
                        {flow.from === selectedCountry ? `→ ${flow.to}` : `← ${flow.from}`}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.720 0.180 250)" }}>${flow.amount}M</div>
                        <div style={{ fontSize: 8, fontWeight: 700, color: flow.type === "sanctions_evasion" ? "#d32f2f" : "#f57c00" }}>
                          {flow.type.replace("_", " ").toUpperCase()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: "20px 16px", borderBottom: "1px solid oklch(1 0 0 / 8%)", textAlign: "center", color: "oklch(0.540 0.012 250)", fontSize: 11 }}>
              Click a country node on the map to view details
            </div>
          )}

          {/* Country risk table */}
          <div style={{ padding: "16px" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
              Top Risk Countries
            </div>
            {countries.slice(0, 10).map(([name, data]) => (
              <div
                key={name}
                onClick={() => setSelectedCountry(name)}
                style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 6, marginBottom: 4, cursor: "pointer",
                  background: selectedCountry === name ? "oklch(0.720 0.180 250 / 10%)" : "transparent",
                  border: `1px solid ${selectedCountry === name ? "oklch(0.720 0.180 250 / 30%)" : "transparent"}`,
                }}
                onMouseEnter={e => { if (selectedCountry !== name) (e.currentTarget as HTMLElement).style.background = "oklch(0.115 0.010 250)"; }}
                onMouseLeave={e => { if (selectedCountry !== name) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: riskColor(data.risk), flexShrink: 0 }} />
                <div style={{ flex: 1, fontSize: 11, color: "oklch(0.920 0.004 250)", fontWeight: 600 }}>{name}</div>
                <div style={{ fontSize: 10, fontWeight: 700, color: riskColor(data.risk) }}>{data.risk}</div>
                {data.sanctions && <div style={{ fontSize: 8, fontWeight: 700, color: "#d32f2f", background: "#d32f2f22", padding: "2px 5px", borderRadius: 3 }}>SANC</div>}
                <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)" }}>{data.cases} cases</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
