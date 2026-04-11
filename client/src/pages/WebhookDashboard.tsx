import { trpc } from "@/lib/trpc";
import { useState, useRef, useEffect, useMemo } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Webhook,
  CheckCircle2,
  XCircle,
  Clock,
  Activity,
  Zap,
  RefreshCw,
  TrendingUp,
  BarChart3,
} from "lucide-react";
import Chart from "chart.js/auto";

Chart.register();

const EVENT_TYPE_LABELS: Record<string, string> = {
  sla_breach: "SLA Breach",
  dpia_approval: "DPIA Approval",
  dpia_rejection: "DPIA Rejection",
  integrity_tamper: "Integrity Tamper",
  escalation: "Escalation",
  archival: "Archival",
  test: "Test",
};

export default function WebhookDashboard() {
  const [days, setDays] = useState(30);
  const { data, isLoading, refetch } = trpc.aiTimeline.getWebhookDashboardStats.useQuery({ days });

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <div className="border-b border-slate-800 bg-slate-900/50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/compliance-audit-log">
              <button className="text-slate-400 hover:text-white transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </button>
            </Link>
            <Activity className="w-6 h-6 text-emerald-400" />
            <div>
              <h1 className="text-xl font-semibold">Webhook Delivery Dashboard</h1>
              <p className="text-sm text-slate-400">Monitor delivery performance, success rates, and latency across all compliance webhooks</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm text-slate-300"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={60}>Last 60 days</option>
              <option value={90}>Last 90 days</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800">
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6 space-y-6">
        {isLoading ? (
          <div className="space-y-6">
            {/* Skeleton KPI cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="bg-slate-800/50 rounded-xl p-4 animate-pulse">
                  <div className="h-4 bg-slate-700 rounded w-20 mb-3" />
                  <div className="h-8 bg-slate-700 rounded w-16" />
                </div>
              ))}
            </div>
            {/* Skeleton charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[...Array(2)].map((_, i) => (
                <div key={i} className="bg-slate-800/50 rounded-xl p-6 animate-pulse">
                  <div className="h-4 bg-slate-700 rounded w-32 mb-4" />
                  <div className="h-48 bg-slate-700/50 rounded" />
                </div>
              ))}
            </div>
          </div>
        ) : !data || (data.summary.total === 0 && data.webhooks.length === 0) ? (
          <div className="text-center py-20">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-800 mb-4">
              <Webhook className="w-8 h-8 text-slate-500" />
            </div>
            <h3 className="text-lg font-semibold text-slate-300 mb-2">No Webhook Activity Yet</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
              Configure webhook subscriptions in the Compliance Audit Log to start receiving delivery data here.
              Once webhooks fire, you'll see delivery stats, success rates, and latency charts.
            </p>
            <Link href="/compliance-audit-log">
              <Button variant="outline" className="border-slate-700 text-slate-300 hover:text-white">
                <Webhook className="w-4 h-4 mr-2" /> Go to Webhook Settings
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <KpiCard
                icon={<Zap className="w-5 h-5" />}
                label="Total Deliveries"
                value={data.summary.total.toLocaleString()}
                color="text-blue-400"
                bgColor="bg-blue-500/10"
              />
              <KpiCard
                icon={<CheckCircle2 className="w-5 h-5" />}
                label="Delivered"
                value={data.summary.delivered.toLocaleString()}
                color="text-emerald-400"
                bgColor="bg-emerald-500/10"
              />
              <KpiCard
                icon={<XCircle className="w-5 h-5" />}
                label="Failed"
                value={data.summary.failed.toLocaleString()}
                color="text-red-400"
                bgColor="bg-red-500/10"
              />
              <KpiCard
                icon={<TrendingUp className="w-5 h-5" />}
                label="Success Rate"
                value={`${data.summary.successRate}%`}
                color={data.summary.successRate >= 90 ? "text-emerald-400" : data.summary.successRate >= 70 ? "text-amber-400" : "text-red-400"}
                bgColor={data.summary.successRate >= 90 ? "bg-emerald-500/10" : data.summary.successRate >= 70 ? "bg-amber-500/10" : "bg-red-500/10"}
              />
              <KpiCard
                icon={<Clock className="w-5 h-5" />}
                label="Avg Latency"
                value={data.summary.avgLatencySeconds != null ? `${data.summary.avgLatencySeconds}s` : "—"}
                color="text-violet-400"
                bgColor="bg-violet-500/10"
              />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-5">
                <h3 className="text-sm font-medium text-slate-300 mb-4 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-400" />
                  Deliveries Over Time
                </h3>
                <div style={{ height: 260 }}>
                  <DeliveriesChart buckets={data.dailyBuckets} />
                </div>
              </div>
              <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-5">
                <h3 className="text-sm font-medium text-slate-300 mb-4 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  By Event Type
                </h3>
                <div style={{ height: 260 }}>
                  <EventTypeChart data={data.byEventType} />
                </div>
              </div>
            </div>

            {/* Per-Webhook Table */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800">
                <h3 className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <Webhook className="w-4 h-4 text-indigo-400" />
                  Per-Webhook Breakdown
                </h3>
              </div>
              {data.perWebhook.length === 0 ? (
                <div className="text-center py-10">
                  <Webhook className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-slate-500 text-sm">No webhooks configured yet</p>
                  <p className="text-slate-600 text-xs mt-1">Add webhooks in the Compliance Audit Log</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-slate-500 text-xs uppercase tracking-wider">
                        <th className="px-5 py-3">Webhook</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Total</th>
                        <th className="px-5 py-3 text-right">Success</th>
                        <th className="px-5 py-3 text-right">Failed</th>
                        <th className="px-5 py-3 text-right">Rate</th>
                        <th className="px-5 py-3 text-right">Avg Latency</th>
                        <th className="px-5 py-3">Last Delivery</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {data.perWebhook.map((wh: any) => (
                        <tr key={wh.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="px-5 py-3">
                            <div className="font-medium text-white">{wh.name}</div>
                            <div className="text-xs text-slate-500 truncate max-w-[200px]">{wh.url}</div>
                          </td>
                          <td className="px-5 py-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                              wh.enabled ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
                            }`}>
                              {wh.enabled ? "Active" : "Disabled"}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right text-slate-300">{wh.totalDeliveries}</td>
                          <td className="px-5 py-3 text-right text-emerald-400">{wh.successCount}</td>
                          <td className="px-5 py-3 text-right text-red-400">{wh.failCount}</td>
                          <td className="px-5 py-3 text-right">
                            <span className={wh.successRate >= 90 ? "text-emerald-400" : wh.successRate >= 70 ? "text-amber-400" : "text-red-400"}>
                              {wh.successRate}%
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right text-slate-400">
                            {wh.avgResponseTime != null ? `${wh.avgResponseTime}s` : "—"}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              {wh.lastStatus === "delivered" && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                              {wh.lastStatus === "failed" && <XCircle className="w-3.5 h-3.5 text-red-400" />}
                              <span className="text-xs text-slate-500">
                                {wh.lastDeliveryAt ? new Date(wh.lastDeliveryAt).toLocaleString() : "Never"}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, color, bgColor }: { icon: React.ReactNode; label: string; value: string; color: string; bgColor: string }) {
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className={`${bgColor} ${color} p-1.5 rounded`}>{icon}</div>
        <span className="text-xs text-slate-500 uppercase tracking-wider">{label}</span>
      </div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

function DeliveriesChart({ buckets }: { buckets: Array<{ day: string; delivered: number; failed: number }> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !buckets.length) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels: buckets.map((b) => b.day.slice(5)), // MM-DD
        datasets: [
          {
            label: "Delivered",
            data: buckets.map((b) => b.delivered),
            backgroundColor: "rgba(16, 185, 129, 0.7)",
            borderRadius: 3,
          },
          {
            label: "Failed",
            data: buckets.map((b) => b.failed),
            backgroundColor: "rgba(239, 68, 68, 0.7)",
            borderRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { color: "#94a3b8", boxWidth: 12, font: { size: 11 } } },
        },
        scales: {
          x: {
            stacked: true,
            ticks: { color: "#64748b", font: { size: 10 } },
            grid: { color: "rgba(51, 65, 85, 0.3)" },
          },
          y: {
            stacked: true,
            ticks: { color: "#64748b", font: { size: 10 } },
            grid: { color: "rgba(51, 65, 85, 0.3)" },
          },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [buckets]);

  return <canvas ref={canvasRef} />;
}

function EventTypeChart({ data: eventData }: { data: Array<{ eventType: string; total: number; delivered: number; failed: number }> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !eventData.length) return;
    if (chartRef.current) chartRef.current.destroy();

    const colors = [
      "rgba(239, 68, 68, 0.8)",
      "rgba(59, 130, 246, 0.8)",
      "rgba(245, 158, 11, 0.8)",
      "rgba(16, 185, 129, 0.8)",
      "rgba(139, 92, 246, 0.8)",
      "rgba(236, 72, 153, 0.8)",
      "rgba(107, 114, 128, 0.8)",
    ];

    chartRef.current = new Chart(canvasRef.current, {
      type: "doughnut",
      data: {
        labels: eventData.map((e) => EVENT_TYPE_LABELS[e.eventType] || e.eventType),
        datasets: [
          {
            data: eventData.map((e) => e.total),
            backgroundColor: colors.slice(0, eventData.length),
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "right",
            labels: { color: "#94a3b8", boxWidth: 12, font: { size: 11 }, padding: 10 },
          },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [eventData]);

  if (!eventData.length) return <div className="flex items-center justify-center h-full text-slate-500 text-sm">No events recorded</div>;
  return <canvas ref={canvasRef} />;
}
