import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Globe, AlertTriangle, Shield, RefreshCw } from "lucide-react";

// Hardcoded country data for map dots — supplemented by live DB data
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
  "Belarus": { risk: 80, aml: 76, sanctions: true, cases: 14, lat: 53.90, lng: 27.57, region: "Europe" },
  "Cuba": { risk: 70, aml: 67, sanctions: true, cases: 8, lat: 23.13, lng: -82.38, region: "Americas" },
  "Sudan": { risk: 82, aml: 79, sanctions: true, cases: 11, lat: 15.55, lng: 32.53, region: "Africa" },
  "Libya": { risk: 76, aml: 73, sanctions: true, cases: 7, lat: 32.90, lng: 13.18, region: "Africa" },
  "Afghanistan": { risk: 88, aml: 85, sanctions: false, cases: 15, lat: 34.52, lng: 69.18, region: "Asia" },
  "Haiti": { risk: 68, aml: 64, sanctions: false, cases: 6, lat: 18.54, lng: -72.34, region: "Americas" },
};

const FLOWS = [
  { from: "Russia", to: "UAE", amount: 450, type: "sanctions_evasion" },
  { from: "Iran", to: "UAE", amount: 220, type: "sanctions_evasion" },
  { from: "Panama", to: "Cayman Islands", amount: 180, type: "layering" },
  { from: "China", to: "BVI", amount: 320, type: "capital_flight" },
  { from: "Nigeria", to: "UAE", amount: 95, type: "fraud" },
  { from: "Venezuela", to: "Panama", amount: 140, type: "layering" },
  { from: "Belarus", to: "Russia", amount: 85, type: "sanctions_evasion" },
  { from: "Afghanistan", to: "UAE", amount: 60, type: "fraud" },
];

function riskColor(risk: number, alpha = 1) {
  if (risk >= 85) return `rgba(211,47,47,${alpha})`;
  if (risk >= 65) return `rgba(245,124,0,${alpha})`;
  if (risk >= 45) return `rgba(251,192,45,${alpha})`;
  return `rgba(56,142,60,${alpha})`;
}

function riskLabel(risk: number) {
  if (risk >= 85) return "Critical";
  if (risk >= 65) return "High";
  if (risk >= 45) return "Medium";
  return "Low";
}

// Approximate country bounding boxes for choropleth rectangles [minLng, minLat, maxLng, maxLat]
const COUNTRY_BOUNDS: Record<string, [number, number, number, number]> = {
  "Russia": [28, 41, 180, 72],
  "Iran": [44, 25, 63, 40],
  "North Korea": [124, 37, 130, 43],
  "Myanmar": [92, 10, 101, 28],
  "Venezuela": [-73, 1, -60, 12],
  "Syria": [36, 32, 42, 37],
  "Panama": [-83, 7, -77, 10],
  "UAE": [51, 22, 56, 26],
  "Cayman Islands": [-82, 19, -79, 20],
  "BVI": [-65, 18, -64, 19],
  "China": [73, 18, 135, 53],
  "Nigeria": [3, 4, 15, 14],
  "Belarus": [24, 51, 32, 56],
  "Cuba": [-85, 20, -74, 23],
  "Sudan": [22, 10, 38, 22],
  "Libya": [10, 20, 25, 33],
  "Afghanistan": [61, 29, 75, 38],
  "Haiti": [-74, 18, -72, 20],
};

export default function GlobeIntel() {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState<"risk" | "aml" | "cases" | "flows">("risk");
  const [showSanctionsOnly, setShowSanctionsOnly] = useState(false);
  const [showChoropleth, setShowChoropleth] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Live country risk data from DB
  const { data: dbCountries, isLoading: dbLoading } = trpc.countryRisk.list.useQuery({}, {
    refetchInterval: 60000,
  });

  // Merge DB data with hardcoded data
  const mergedData = { ...COUNTRY_DATA };
  if (dbCountries) {
    dbCountries.forEach((row: any) => {
      const name = row.country_name;
      const riskScore = row.risk_score ?? row.overall_risk_score ?? 50;
      if (mergedData[name]) {
        mergedData[name] = { ...mergedData[name], risk: riskScore, aml: row.aml_score ?? mergedData[name].aml };
      } else if (COUNTRY_BOUNDS[name]) {
        mergedData[name] = {
          risk: riskScore, aml: row.aml_score ?? 50, sanctions: row.sanctions_listed ?? false,
          cases: row.active_cases ?? 0, lat: (COUNTRY_BOUNDS[name][1] + COUNTRY_BOUNDS[name][3]) / 2,
          lng: (COUNTRY_BOUNDS[name][0] + COUNTRY_BOUNDS[name][2]) / 2, region: row.region ?? "Unknown",
        };
      }
    });
  }

  const countries = Object.entries(mergedData)
    .filter(([, d]) => !showSanctionsOnly || d.sanctions)
    .sort(([, a], [, b]) => b.risk - a.risk);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let lat = -80; lat <= 80; lat += 20) {
      const y = H / 2 - (lat / 90) * (H / 2);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (let lng = -180; lng <= 180; lng += 30) {
      const x = (lng + 180) / 360 * W;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }

    const project = (lat: number, lng: number) => ({
      x: ((lng + 180) / 360) * W,
      y: H / 2 - (lat / 90) * (H / 2),
    });

    // ── Choropleth overlay ──
    if (showChoropleth && activeLayer !== "flows") {
      Object.entries(mergedData).forEach(([name, data]) => {
        if (showSanctionsOnly && !data.sanctions) return;
        const bounds = COUNTRY_BOUNDS[name];
        if (!bounds) return;
        const value = activeLayer === "risk" ? data.risk : activeLayer === "aml" ? data.aml : data.cases;
        const alpha = activeLayer === "cases" ? Math.min(0.45, data.cases / 80) : Math.min(0.45, value / 100);
        const fillColor = activeLayer === "cases"
          ? `rgba(114,144,250,${alpha})`
          : riskColor(value, alpha);

        const p1 = project(bounds[3], bounds[0]); // top-left
        const p2 = project(bounds[1], bounds[2]); // bottom-right
        const rectW = Math.max(4, p2.x - p1.x);
        const rectH = Math.max(4, p2.y - p1.y);

        ctx.fillStyle = fillColor;
        ctx.fillRect(p1.x, p1.y, rectW, rectH);

        // Border
        ctx.strokeStyle = activeLayer === "cases" ? "rgba(114,144,250,0.4)" : riskColor(value, 0.5);
        ctx.lineWidth = 0.5;
        ctx.strokeRect(p1.x, p1.y, rectW, rectH);
      });
    }

    // ── Flow arcs ──
    if (activeLayer === "flows") {
      FLOWS.forEach(flow => {
        const from = mergedData[flow.from];
        const to = mergedData[flow.to];
        if (!from || !to) return;
        const p1 = project(from.lat, from.lng);
        const p2 = project(to.lat, to.lng);
        const mx = (p1.x + p2.x) / 2;
        const my = Math.min(p1.y, p2.y) - 70;
        const flowColor = flow.type === "sanctions_evasion" ? "#d32f2f" : flow.type === "layering" ? "#f57c00" : "#9c27b0";
        ctx.strokeStyle = flowColor;
        ctx.lineWidth = Math.max(1, flow.amount / 120);
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(mx, my, p2.x, p2.y);
        ctx.stroke();
        // Arrowhead
        const angle = Math.atan2(p2.y - my, p2.x - mx);
        ctx.fillStyle = flowColor;
        ctx.beginPath();
        ctx.moveTo(p2.x, p2.y);
        ctx.lineTo(p2.x - 8 * Math.cos(angle - 0.3), p2.y - 8 * Math.sin(angle - 0.3));
        ctx.lineTo(p2.x - 8 * Math.cos(angle + 0.3), p2.y - 8 * Math.sin(angle + 0.3));
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      });
    }

    // ── Country dots ──
    Object.entries(mergedData).forEach(([name, data]) => {
      if (showSanctionsOnly && !data.sanctions) return;
      const { x, y } = project(data.lat, data.lng);
      const value = activeLayer === "risk" ? data.risk : activeLayer === "aml" ? data.aml : data.cases;
      const color = activeLayer === "cases" ? "#7290fa" : riskColor(data.risk).replace(/,[\d.]+\)/, ",1)");
      const size = activeLayer === "cases" ? Math.max(5, data.cases / 8) : Math.max(5, value / 10);

      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fillStyle = color.replace(/,1\)/, ",0.25)");
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = data.sanctions ? 2.5 : 1.5;
      ctx.stroke();

      if (name === selectedCountry) {
        ctx.beginPath();
        ctx.arc(x, y, size + 7, 0, Math.PI * 2);
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 2]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "bold 8px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(name.length > 9 ? name.slice(0, 8) + "…" : name, x, y + size + 11);
    });
  }, [activeLayer, showSanctionsOnly, selectedCountry, showChoropleth, mergedData]);

  const selected = selectedCountry ? mergedData[selectedCountry] : null;
  const dbSelected = dbCountries?.find((r: any) => r.country_name === selectedCountry);

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.090 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ background: "oklch(0.115 0.010 250)", borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "14px 24px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <Globe size={20} color="oklch(0.720 0.180 250)" />
        <div>
          <div style={{ fontSize: 17, fontWeight: 800, color: "oklch(0.920 0.004 250)" }}>Geo-Intelligence Globe</div>
          <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>
            Financial crime hotspots · Choropleth risk heatmap · Transaction flow arcs
            {dbLoading && <span style={{ marginLeft: 8, color: "oklch(0.720 0.180 250)" }}>Loading live data…</span>}
            {dbCountries && <span style={{ marginLeft: 8, color: "oklch(0.680 0.180 145)" }}>✓ {dbCountries.length} countries from DB</span>}
          </div>
        </div>
        <div style={{ flex: 1 }} />
        {/* Layer controls */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(["risk", "aml", "cases", "flows"] as const).map(layer => (
            <button key={layer} onClick={() => setActiveLayer(layer)} style={{
              fontSize: 10, fontWeight: 600, padding: "5px 12px", borderRadius: 5, cursor: "pointer",
              background: activeLayer === layer ? "oklch(0.720 0.180 250)" : "oklch(0.160 0.010 250)",
              color: activeLayer === layer ? "white" : "oklch(0.540 0.012 250)",
              border: `1px solid ${activeLayer === layer ? "oklch(0.720 0.180 250)" : "oklch(1 0 0 / 10%)"}`,
            }}>
              {layer === "risk" ? "Risk Score" : layer === "aml" ? "AML Score" : layer === "cases" ? "Active Cases" : "Flow Arcs"}
            </button>
          ))}
        </div>
        {/* Choropleth toggle */}
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: showChoropleth ? "oklch(0.720 0.180 250)" : "oklch(0.540 0.012 250)", cursor: "pointer", background: showChoropleth ? "oklch(0.720 0.180 250 / 10%)" : "oklch(0.160 0.010 250)", border: `1px solid ${showChoropleth ? "oklch(0.720 0.180 250 / 30%)" : "oklch(1 0 0 / 10%)"}`, borderRadius: 5, padding: "5px 10px" }}>
          <input type="checkbox" checked={showChoropleth} onChange={e => setShowChoropleth(e.target.checked)} style={{ accentColor: "#7290fa" }} />
          Choropleth
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: "oklch(0.720 0.004 250)", cursor: "pointer" }}>
          <input type="checkbox" checked={showSanctionsOnly} onChange={e => setShowSanctionsOnly(e.target.checked)} style={{ accentColor: "#d32f2f" }} />
          Sanctions only
        </label>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", height: "calc(100vh - 80px)" }}>
        {/* Globe canvas */}
        <div style={{ position: "relative", background: "#0d1117" }}>
          <canvas
            ref={canvasRef}
            width={1000}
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
              let minDist = 35;
              Object.entries(mergedData).forEach(([name, data]) => {
                const x = ((data.lng + 180) / 360) * W;
                const y = H / 2 - (data.lat / 90) * (H / 2);
                const dist = Math.sqrt((cx - x) ** 2 + (cy - y) ** 2);
                if (dist < minDist) { minDist = dist; closest = name; }
              });
              setSelectedCountry(closest);
            }}
          />

          {/* Legend */}
          <div style={{ position: "absolute", bottom: 16, left: 16, background: "rgba(13,17,23,0.92)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "10px 14px" }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", marginBottom: 6, letterSpacing: "0.08em", textTransform: "uppercase" }}>
              {activeLayer === "cases" ? "Case Volume" : "Risk Level"}
            </div>
            {activeLayer === "cases" ? (
              [["High (40+)", "rgba(114,144,250,0.8)"], ["Medium (20-39)", "rgba(114,144,250,0.5)"], ["Low (<20)", "rgba(114,144,250,0.25)"]].map(([label, color]) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: color as string }} />
                  <div style={{ fontSize: 9, color: "oklch(0.720 0.004 250)" }}>{label}</div>
                </div>
              ))
            ) : (
              [["Critical (85+)", "#d32f2f"], ["High (65-84)", "#f57c00"], ["Medium (45-64)", "#fbc02d"], ["Low (<45)", "#388e3c"]].map(([label, color]) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: color as string }} />
                  <div style={{ fontSize: 9, color: "oklch(0.720 0.004 250)" }}>{label}</div>
                </div>
              ))
            )}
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
            <div style={{ marginTop: 8, fontSize: 8, color: "oklch(0.400 0.012 250)" }}>
              {showChoropleth ? "Filled polygons = choropleth overlay" : "Dots only mode"}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div style={{ background: "oklch(0.105 0.010 250)", borderLeft: "1px solid oklch(1 0 0 / 8%)", overflowY: "auto" }}>
          {selected && selectedCountry ? (
            <div style={{ padding: "16px", borderBottom: "1px solid oklch(1 0 0 / 8%)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: "oklch(0.920 0.004 250)" }}>{selectedCountry}</div>
                {dbSelected && <div style={{ fontSize: 8, fontWeight: 700, color: "oklch(0.680 0.180 145)", background: "oklch(0.680 0.180 145 / 15%)", padding: "2px 6px", borderRadius: 3 }}>LIVE DB</div>}
              </div>
              <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>{selected.region}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div style={{ background: "oklch(0.115 0.010 250)", borderRadius: 8, padding: "10px" }}>
                  <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Risk Score</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: riskColor(selected.risk).replace(/,1\)/, ",1)") }}>{selected.risk}</div>
                  <div style={{ fontSize: 9, fontWeight: 700, color: riskColor(selected.risk).replace(/,1\)/, ",1)") }}>{riskLabel(selected.risk)}</div>
                </div>
                <div style={{ background: "oklch(0.115 0.010 250)", borderRadius: 8, padding: "10px" }}>
                  <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>AML Score</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: riskColor(selected.aml).replace(/,1\)/, ",1)") }}>{selected.aml}</div>
                  <div style={{ fontSize: 9, fontWeight: 700, color: riskColor(selected.aml).replace(/,1\)/, ",1)") }}>{riskLabel(selected.aml)}</div>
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
              {/* DB extra fields */}
              {dbSelected && (
                <div style={{ background: "oklch(0.115 0.010 250)", borderRadius: 8, padding: "10px", marginBottom: 12 }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", marginBottom: 6, letterSpacing: "0.08em", textTransform: "uppercase" }}>Live DB Data</div>
                  {dbSelected.risk_rating && <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 3 }}>Rating: <strong>{dbSelected.risk_rating}</strong></div>}
                  {dbSelected.fatf_status && <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 3 }}>FATF: <strong>{dbSelected.fatf_status}</strong></div>}
                  {dbSelected.last_updated && <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)" }}>Updated: {new Date(dbSelected.last_updated).toLocaleDateString()}</div>}
                </div>
              )}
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
                          {flow.type.replace(/_/g, " ").toUpperCase()}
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
            {countries.slice(0, 12).map(([name, data]) => (
              <div
                key={name}
                onClick={() => setSelectedCountry(name)}
                style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 6, marginBottom: 3, cursor: "pointer",
                  background: selectedCountry === name ? "oklch(0.720 0.180 250 / 10%)" : "transparent",
                  border: `1px solid ${selectedCountry === name ? "oklch(0.720 0.180 250 / 30%)" : "transparent"}`,
                }}
              >
                <div style={{ width: 8, height: 8, borderRadius: 2, background: riskColor(data.risk).replace(/,1\)/, ",1)"), flexShrink: 0 }} />
                <div style={{ flex: 1, fontSize: 11, color: "oklch(0.920 0.004 250)", fontWeight: 600 }}>{name}</div>
                <div style={{ fontSize: 10, fontWeight: 700, color: riskColor(data.risk).replace(/,1\)/, ",1)") }}>{data.risk}</div>
                {data.sanctions && <div style={{ fontSize: 8, fontWeight: 700, color: "#d32f2f", background: "#d32f2f22", padding: "2px 5px", borderRadius: 3 }}>SANC</div>}
                <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)" }}>{data.cases}c</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
