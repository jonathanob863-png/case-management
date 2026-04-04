/**
 * SaaS Tenant Admin Panel
 * Admin-only: manage tenants, send invites, track billing, configure AI autonomy
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Building2, Plus, Users, DollarSign, Shield, ChevronRight,
  Copy, CheckCircle2, Clock, XCircle, AlertTriangle, Settings,
  Send, RefreshCw, BarChart2, Zap, Globe, Mail
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const PLAN_COLORS: Record<string, string> = {
  starter: "bg-gray-700 text-gray-300",
  professional: "bg-blue-900/50 text-blue-300 border-blue-700",
  enterprise: "bg-purple-900/50 text-purple-300 border-purple-700",
};

const STATUS_COLORS: Record<string, string> = {
  trial: "bg-yellow-900/40 text-yellow-300 border-yellow-700",
  active: "bg-green-900/40 text-green-300 border-green-700",
  suspended: "bg-red-900/40 text-red-300 border-red-700",
  cancelled: "bg-gray-800 text-gray-500",
};

const REPORT_PRICES: Record<string, number> = {
  orp: 450,
  ir: 650,
  ddrs: 550,
  ra: 500,
  fincrime: 900,
  crypto: 750,
  monitoring_individual: 350,
  other: 300,
};

type View = "list" | "create" | "detail";

export default function SaasTenantAdmin() {
  const [view, setView] = useState<View>("list");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const { data: stats } = trpc.saas.getStats.useQuery();
  const { data: tenants, refetch: refetchList, isLoading: tenantsLoading, error: tenantsError } = trpc.saas.listTenants.useQuery();
  const { data: tenant, refetch: refetchDetail } = trpc.saas.getTenant.useQuery(
    { id: selectedId! },
    { enabled: !!selectedId }
  );

  const createTenant = trpc.saas.createTenant.useMutation({
    onSuccess: () => { toast.success("Tenant created"); refetchList(); setView("list"); },
    onError: (e) => toast.error(e.message),
  });
  const updateTenant = trpc.saas.updateTenant.useMutation({
    onSuccess: () => { toast.success("Updated"); refetchDetail(); },
    onError: (e) => toast.error(e.message),
  });
  const createInvite = trpc.saas.createInvite.useMutation({
    onSuccess: (data) => {
      const url = `${window.location.origin}/onboard?token=${data.token}`;
      navigator.clipboard.writeText(url);
      setCopiedToken(data.token);
      toast.success("Invite link copied to clipboard");
      refetchDetail();
    },
    onError: (e) => toast.error(e.message),
  });
  const updateBilling = trpc.saas.updateBillingStatus.useMutation({
    onSuccess: () => { toast.success("Billing updated"); refetchDetail(); },
  });
  const addBilling = trpc.saas.addBillingRecord.useMutation({
    onSuccess: () => { toast.success("Billing record added"); refetchDetail(); },
    onError: (e) => toast.error(e.message),
  });

  // ── Create form state ──────────────────────────────────────────────────────
  const [form, setForm] = useState({
    name: "", industry: "", region: "", planTier: "starter" as any,
    seatCount: 5, billingEmail: "", notes: "",
  });

  // ── Invite form state ──────────────────────────────────────────────────────
  const [inviteForm, setInviteForm] = useState({ email: "", role: "analyst" as any, expiryDays: 7 });

  // ── Billing form state ─────────────────────────────────────────────────────
  const [billingForm, setBillingForm] = useState({ reportType: "orp", notes: "" });

  function copyInviteUrl(token: string) {
    const url = `${window.location.origin}/onboard?token=${token}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(token);
    toast.success("Link copied");
  }

  const _pageLoading = tenantsLoading;
  const _pageError = tenantsError;;


  return (

    <PageLoadingState isLoading={_pageLoading} error={_pageError}>
    <div style={{ minHeight: "100vh", background: "oklch(0.095 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "36px 32px 64px" }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {view !== "list" && (
              <button onClick={() => { setView("list"); setSelectedId(null); }}
                style={{ background: "none", border: "none", color: "oklch(0.620 0.230 250)", cursor: "pointer", fontSize: 13, display: "flex", alignItems: "center", gap: 4 }}>
                ← Back
              </button>
            )}
            <div style={{ width: 36, height: 36, borderRadius: 9, background: "oklch(0.620 0.230 250 / 15%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Building2 style={{ width: 18, height: 18, color: "oklch(0.720 0.180 250)" }} />
            </div>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>
                {view === "list" ? "Tenant Admin" : view === "create" ? "New Tenant" : tenant?.name ?? "Tenant Detail"}
              </h1>
              <p style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", margin: 0 }}>
                {view === "list" ? "Manage client workspaces, billing, and AI autonomy" : ""}
              </p>
            </div>
          </div>
          {view === "list" && (
            <Button onClick={() => setView("create")} size="sm" className="gap-2">
              <Plus size={14} /> New Tenant
            </Button>
          )}
        </div>

        {/* ── Stats bar ──────────────────────────────────────────────────── */}
        {view === "list" && stats && (
          <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
            {[
              { label: "Total Tenants", value: stats.totalTenants, icon: Building2 },
              { label: "Active", value: stats.activeTenants, icon: CheckCircle2 },
              { label: "On Trial", value: stats.trialTenants, icon: Clock },
              { label: "Total Seats", value: stats.totalSeats, icon: Users },
              { label: "Pending Revenue", value: `£${Number(stats.pendingRevenue || 0).toLocaleString()}`, icon: DollarSign },
              { label: "Paid Revenue", value: `£${Number(stats.paidRevenue || 0).toLocaleString()}`, icon: BarChart2 },
            ].map(s => (
              <div key={s.label} style={{
                background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)",
                borderRadius: 8, padding: "12px 16px", flex: "1 1 130px", minWidth: 110,
              }}>
                <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 6 }}>{s.label}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: "oklch(0.720 0.180 250)" }}>{String(s.value)}</div>
              </div>
            ))}
          </div>
        )}

        {/* ── Tenant list ────────────────────────────────────────────────── */}
        {view === "list" && (
          <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, overflow: "hidden" }}>
            {!tenants?.length ? (
              <div style={{ padding: 48, textAlign: "center", color: "oklch(0.540 0.012 250)" }}>
                <Building2 size={32} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                <p style={{ fontSize: 14 }}>No tenants yet. Create your first client workspace.</p>
              </div>
            ) : tenants.map((t: any, i: number) => (
              <div key={t.id}
                onClick={() => { setSelectedId(t.id); setView("detail"); }}
                style={{
                  display: "flex", alignItems: "center", gap: 16, padding: "14px 20px",
                  borderBottom: i < tenants.length - 1 ? "1px solid oklch(1 0 0 / 6%)" : "none",
                  cursor: "pointer", transition: "background 0.12s",
                }}
                onMouseEnter={e => (e.currentTarget.style.background = "oklch(0.150 0.012 250)")}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
              >
                <div style={{ width: 36, height: 36, borderRadius: 8, background: "oklch(0.620 0.230 250 / 12%)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Building2 size={16} style={{ color: "oklch(0.720 0.180 250)" }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.920 0.004 250)" }}>{t.name}</div>
                  <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>{t.industry || "—"} · {t.region || "—"} · {t.userCount ?? 0} users</div>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4, border: "1px solid", ...(STATUS_COLORS[t.status] ? {} : {}) }} className={STATUS_COLORS[t.status]}>
                    {t.status}
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4 }} className={PLAN_COLORS[t.planTier]}>
                    {t.planTier}
                  </span>
                  {Number(t.pendingBilling) > 0 && (
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4, background: "oklch(0.720 0.190 65 / 15%)", color: "oklch(0.800 0.160 65)" }}>
                      £{Number(t.pendingBilling).toLocaleString()} due
                    </span>
                  )}
                </div>
                <ChevronRight size={14} style={{ color: "oklch(0.540 0.012 250)", flexShrink: 0 }} />
              </div>
            ))}
          </div>
        )}

        {/* ── Create form ────────────────────────────────────────────────── */}
        {view === "create" && (
          <div style={{ maxWidth: 560 }}>
            <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
              {[
                { label: "Organisation Name *", key: "name", type: "text", placeholder: "Acme Security Ltd" },
                { label: "Industry", key: "industry", type: "text", placeholder: "Financial Services" },
                { label: "Primary Region", key: "region", type: "text", placeholder: "EMEA" },
                { label: "Billing Email", key: "billingEmail", type: "email", placeholder: "billing@acme.com" },
              ].map(f => (
                <div key={f.key}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "oklch(0.620 0.012 250)", display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>{f.label}</label>
                  <input
                    type={f.type}
                    placeholder={f.placeholder}
                    value={(form as any)[f.key]}
                    onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                    style={{ width: "100%", boxSizing: "border-box", background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "9px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}
                  />
                </div>
              ))}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "oklch(0.620 0.012 250)", display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>Plan Tier</label>
                  <select value={form.planTier} onChange={e => setForm(p => ({ ...p, planTier: e.target.value as any }))}
                    style={{ width: "100%", background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "9px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}>
                    <option value="starter">Starter</option>
                    <option value="professional">Professional</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "oklch(0.620 0.012 250)", display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>Seat Count</label>
                  <input type="number" min={1} value={form.seatCount}
                    onChange={e => setForm(p => ({ ...p, seatCount: Number(e.target.value) }))}
                    style={{ width: "100%", boxSizing: "border-box", background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "9px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}
                  />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: "oklch(0.620 0.012 250)", display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>Notes</label>
                <textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
                  rows={3} placeholder="Contract details, special requirements..."
                  style={{ width: "100%", boxSizing: "border-box", background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "9px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none", resize: "vertical" }}
                />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", paddingTop: 8 }}>
                <Button variant="outline" onClick={() => setView("list")}>Cancel</Button>
                <Button onClick={() => createTenant.mutate(form)} disabled={!form.name || createTenant.isPending}>
                  {createTenant.isPending ? "Creating..." : "Create Tenant"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Tenant detail ──────────────────────────────────────────────── */}
        {view === "detail" && tenant && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>

            {/* Left: Info + Status */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Info card */}
              <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.620 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 14 }}>Tenant Info</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {[
                    { label: "Ref", value: tenant.tenantRef },
                    { label: "Slug", value: tenant.slug },
                    { label: "Industry", value: tenant.industry || "—" },
                    { label: "Region", value: tenant.region || "—" },
                    { label: "Seats", value: tenant.seatCount },
                    { label: "Trial Ends", value: tenant.trialEndsAt ? new Date(tenant.trialEndsAt).toLocaleDateString() : "—" },
                  ].map(f => (
                    <div key={f.label}>
                      <div style={{ fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 2 }}>{f.label}</div>
                      <div style={{ fontSize: 12, color: "oklch(0.820 0.008 250)", fontFamily: f.label === "Ref" || f.label === "Slug" ? "monospace" : "inherit" }}>{String(f.value)}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 14, flexWrap: "wrap" }}>
                  {(["active", "suspended", "cancelled"] as const).map(s => (
                    <button key={s} onClick={() => updateTenant.mutate({ id: tenant.id, status: s })}
                      style={{
                        fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 5, border: "1px solid",
                        cursor: "pointer", fontFamily: "inherit",
                        background: tenant.status === s ? "oklch(0.620 0.230 250)" : "transparent",
                        color: tenant.status === s ? "white" : "oklch(0.620 0.012 250)",
                        borderColor: tenant.status === s ? "oklch(0.620 0.230 250)" : "oklch(1 0 0 / 12%)",
                      }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Users */}
              <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.620 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 }}>
                  Users ({tenant.users?.length ?? 0})
                </div>
                {!tenant.users?.length ? (
                  <p style={{ fontSize: 12, color: "oklch(0.540 0.012 250)" }}>No users yet — send an invite below.</p>
                ) : tenant.users.map((u: any) => (
                  <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: "1px solid oklch(1 0 0 / 5%)" }}>
                    <div style={{ width: 28, height: 28, borderRadius: "50%", background: "oklch(0.620 0.230 250 / 15%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "oklch(0.720 0.180 250)", flexShrink: 0 }}>
                      {(u.userName || u.userEmail || "?")[0].toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.880 0.006 250)" }}>{u.userName || u.userEmail}</div>
                      <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>{u.role}</div>
                    </div>
                    <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: u.status === "active" ? "oklch(0.680 0.180 145 / 15%)" : "oklch(0.580 0.240 27 / 15%)", color: u.status === "active" ? "oklch(0.760 0.150 145)" : "oklch(0.700 0.200 27)" }}>
                      {u.status}
                    </span>
                  </div>
                ))}
              </div>

              {/* Send invite */}
              <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.620 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 }}>Send Invite</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <input type="email" placeholder="user@client.com (optional)"
                    value={inviteForm.email}
                    onChange={e => setInviteForm(p => ({ ...p, email: e.target.value }))}
                    style={{ background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "8px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}
                  />
                  <div style={{ display: "flex", gap: 8 }}>
                    <select value={inviteForm.role} onChange={e => setInviteForm(p => ({ ...p, role: e.target.value as any }))}
                      style={{ flex: 1, background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "8px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}>
                      <option value="owner">Owner</option>
                      <option value="admin">Admin</option>
                      <option value="analyst">Analyst</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <select value={inviteForm.expiryDays} onChange={e => setInviteForm(p => ({ ...p, expiryDays: Number(e.target.value) }))}
                      style={{ flex: 1, background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "8px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}>
                      <option value={3}>3 days</option>
                      <option value={7}>7 days</option>
                      <option value={14}>14 days</option>
                      <option value={30}>30 days</option>
                    </select>
                  </div>
                  <Button onClick={() => createInvite.mutate({ tenantId: tenant.id, ...inviteForm })}
                    disabled={createInvite.isPending} className="gap-2 w-full">
                    <Send size={13} /> Generate Invite Link
                  </Button>
                </div>
                {/* Recent invites */}
                {tenant.invites?.slice(0, 3).map((inv: any) => (
                  <div key={inv.id} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, padding: "6px 10px", background: "oklch(0.095 0.010 250)", borderRadius: 6 }}>
                    <Mail size={11} style={{ color: "oklch(0.540 0.012 250)", flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 11, color: "oklch(0.820 0.008 250)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {inv.email || "Open invite"} · {inv.role}
                      </div>
                      <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)" }}>
                        {inv.status} · expires {new Date(inv.expiresAt).toLocaleDateString()}
                      </div>
                    </div>
                    {inv.status === "pending" && (
                      <button onClick={() => copyInviteUrl(inv.inviteToken)}
                        style={{ background: "none", border: "none", cursor: "pointer", color: copiedToken === inv.inviteToken ? "oklch(0.680 0.180 145)" : "oklch(0.620 0.230 250)", display: "flex", alignItems: "center", gap: 3, fontSize: 10 }}>
                        {copiedToken === inv.inviteToken ? <CheckCircle2 size={11} /> : <Copy size={11} />}
                        Copy
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Billing + AI Config */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Add billing record */}
              <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.620 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 }}>Log Report Charge</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <select value={billingForm.reportType} onChange={e => setBillingForm(p => ({ ...p, reportType: e.target.value }))}
                    style={{ background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "8px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}>
                    {Object.entries(REPORT_PRICES).map(([k, v]) => (
                      <option key={k} value={k}>{k.toUpperCase()} — £{v}</option>
                    ))}
                  </select>
                  <input placeholder="Notes (optional)" value={billingForm.notes}
                    onChange={e => setBillingForm(p => ({ ...p, notes: e.target.value }))}
                    style={{ background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 7, padding: "8px 12px", color: "oklch(0.920 0.004 250)", fontSize: 13, fontFamily: "inherit", outline: "none" }}
                  />
                  <Button onClick={() => addBilling.mutate({ tenantId: tenant.id, reportType: billingForm.reportType, amount: REPORT_PRICES[billingForm.reportType] ?? 300, notes: billingForm.notes })}
                    disabled={addBilling.isPending} variant="outline" className="gap-2">
                    <Plus size={13} /> Add £{REPORT_PRICES[billingForm.reportType] ?? 300} Charge
                  </Button>
                </div>
              </div>

              {/* Billing records */}
              <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.620 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 }}>
                  Billing Records ({tenant.billing?.length ?? 0})
                </div>
                {!tenant.billing?.length ? (
                  <p style={{ fontSize: 12, color: "oklch(0.540 0.012 250)" }}>No charges logged yet.</p>
                ) : (
                  <div style={{ maxHeight: 280, overflowY: "auto" }}>
                    {tenant.billing.map((b: any) => (
                      <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: "1px solid oklch(1 0 0 / 5%)" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.880 0.006 250)" }}>{b.reportType.toUpperCase()}</div>
                          <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>{new Date(b.createdAt).toLocaleDateString()} · {b.notes || "—"}</div>
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.720 0.180 250)" }}>£{Number(b.amount).toLocaleString()}</div>
                        <select value={b.status}
                          onChange={e => updateBilling.mutate({ id: b.id, status: e.target.value as any })}
                          style={{ fontSize: 10, background: "oklch(0.095 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 5, padding: "3px 6px", color: "oklch(0.820 0.008 250)", fontFamily: "inherit", cursor: "pointer" }}>
                          <option value="pending">Pending</option>
                          <option value="invoiced">Invoiced</option>
                          <option value="paid">Paid</option>
                          <option value="waived">Waived</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* AI Autonomy config */}
              {tenant.aiConfig && (
                <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 20 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14 }}>
                    <Zap size={13} style={{ color: "oklch(0.720 0.180 250)" }} />
                    <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.620 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em" }}>AI Analyst Autonomy</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {[
                      { key: "aiAnalystsEnabled", label: "AI Analysts Enabled" },
                      { key: "l1AutoCloseFp", label: "L1 Auto-Close False Positives" },
                      { key: "l2AutoExecuteSoar", label: "L2 Auto-Execute SOAR Actions" },
                      { key: "humanApprovalForCritical", label: "Human Approval for Critical" },
                    ].map(f => (
                      <div key={f.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: 12, color: "oklch(0.820 0.008 250)" }}>{f.label}</span>
                        <button
                          onClick={() => {
                            const current = Boolean(tenant.aiConfig[f.key]);
                            trpc.saas.updateAiConfig.useMutation;
                          }}
                          style={{
                            width: 36, height: 20, borderRadius: 10, border: "none", cursor: "pointer",
                            background: tenant.aiConfig[f.key] ? "oklch(0.620 0.230 250)" : "oklch(0.250 0.012 250)",
                            position: "relative", transition: "background 0.2s",
                          }}
                        >
                          <div style={{
                            width: 14, height: 14, borderRadius: "50%", background: "white",
                            position: "absolute", top: 3, transition: "left 0.2s",
                            left: tenant.aiConfig[f.key] ? 19 : 3,
                          }} />
                        </button>
                      </div>
                    ))}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 12, color: "oklch(0.820 0.008 250)" }}>FP Confidence Threshold</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.720 0.180 250)" }}>{tenant.aiConfig.fpConfidenceThreshold}%</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 12, color: "oklch(0.820 0.008 250)" }}>L1 Max Severity</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.800 0.160 65)", textTransform: "uppercase" }}>{tenant.aiConfig.l1MaxSeverity}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
    </PageLoadingState>
  );
}
