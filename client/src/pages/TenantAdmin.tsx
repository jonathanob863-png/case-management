import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Building2, Users, BarChart2, CreditCard, Globe, Shield,
  CheckCircle, Clock, AlertTriangle, ChevronRight, Zap,
  Database, Lock, Mail, Settings, Star, TrendingUp, UserCog, RefreshCw
} from "lucide-react";

const PLAN_CONFIG = {
  trial: { label: "Trial", color: "#8b949e", bg: "rgba(139,148,158,0.15)", maxAnalysts: 5, maxRequests: 50 },
  starter: { label: "Starter", color: "#2ed573", bg: "rgba(46,213,115,0.15)", maxAnalysts: 10, maxRequests: 200 },
  professional: { label: "Professional", color: "#1e90ff", bg: "rgba(30,144,255,0.15)", maxAnalysts: 25, maxRequests: 1000 },
  enterprise: { label: "Enterprise", color: "#9c5fff", bg: "rgba(156,95,255,0.15)", maxAnalysts: 999, maxRequests: 9999 },
};

const ROLE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  admin:     { label: "Admin",     color: "#ff4757", bg: "rgba(255,71,87,0.15)" },
  manager:   { label: "Manager",   color: "#9c5fff", bg: "rgba(156,95,255,0.15)" },
  analyst:   { label: "Analyst",   color: "#1e90ff", bg: "rgba(30,144,255,0.15)" },
  user:      { label: "Analyst",   color: "#1e90ff", bg: "rgba(30,144,255,0.15)" },
  requester: { label: "Requester", color: "#ffa502", bg: "rgba(255,165,2,0.15)" },
};

const ROADMAP_ITEMS = [
  { phase: "Phase 1 — MVP SaaS", status: "in_progress", items: [
    { label: "Multi-tenancy schema", done: true },
    { label: "Default tenant created", done: true },
    { label: "Owner account seeded as admin", done: true },
    { label: "User role management (admin/manager/analyst)", done: true },
    { label: "Tenant-scoped data access (all queries)", done: false },
    { label: "Self-service registration (/signup)", done: false },
    { label: "Tenant invite acceptance flow", done: false },
    { label: "Stripe billing integration", done: false },
    { label: "Plan enforcement (seat limits, quotas)", done: false },
  ]},
  { phase: "Phase 2 — Enterprise Features", status: "planned", items: [
    { label: "Custom domain support", done: false },
    { label: "REST API for programmatic access", done: false },
    { label: "Advanced usage dashboard", done: false },
    { label: "Full white-label branding", done: false },
  ]},
  { phase: "Phase 3 — Compliance & Scale", status: "planned", items: [
    { label: "SOC 2 Type II certification", done: false },
    { label: "ISO 27001 certification", done: false },
    { label: "Data residency options (EU/US/APAC)", done: false },
    { label: "Penetration testing", done: false },
    { label: "Help centre & onboarding wizard", done: true },
  ]},
];

const PLAN_COMPARISON = [
  { feature: "Analyst seats", trial: "5", starter: "10", professional: "25", enterprise: "Unlimited" },
  { feature: "Service requests/month", trial: "50", starter: "200", professional: "1,000", enterprise: "Unlimited" },
  { feature: "Case Management", trial: "✓", starter: "✓", professional: "✓", enterprise: "✓" },
  { feature: "RAZOR Intelligence", trial: "✓", starter: "✓", professional: "✓", enterprise: "✓" },
  { feature: "Scorecard & Reporting", trial: "—", starter: "✓", professional: "✓", enterprise: "✓" },
  { feature: "Workspace Integrations", trial: "—", starter: "—", professional: "✓", enterprise: "✓" },
  { feature: "Custom Domain", trial: "—", starter: "—", professional: "—", enterprise: "✓" },
  { feature: "White-label Branding", trial: "—", starter: "—", professional: "—", enterprise: "✓" },
  { feature: "API Access", trial: "—", starter: "—", professional: "—", enterprise: "✓" },
  { feature: "SLA Guarantee", trial: "—", starter: "—", professional: "99.5%", enterprise: "99.9%" },
  { feature: "Dedicated Support", trial: "—", starter: "Email", professional: "Priority Email", enterprise: "Dedicated CSM" },
];

function UserManagementSection({ currentUserId, callerRole }: { currentUserId: number; callerRole: string }) {
  const { data: userList = [], refetch, isLoading } = trpc.admin.listUsers.useQuery();
  const updateRole = trpc.admin.updateUserRole.useMutation({
    onSuccess: () => {
      toast.success("Role updated successfully");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const canGrantAdmin = callerRole === "admin";

  return (
    <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-gray-300 flex items-center gap-2">
          <UserCog size={14} className="text-blue-400" />
          User Management
          <Badge className="text-[10px] px-1.5 py-0 bg-green-900/30 text-green-400 border-0 ml-1">Live</Badge>
        </h2>
        <button
          onClick={() => refetch()}
          className="text-gray-600 hover:text-gray-400 transition-colors"
          title="Refresh"
        >
          <RefreshCw size={13} />
        </button>
      </div>

      {isLoading ? (
        <div className="text-xs text-gray-600 py-4 text-center">Loading users…</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#21262d]">
                <th className="text-left text-gray-500 font-medium pb-2 pr-4">Name</th>
                <th className="text-left text-gray-500 font-medium pb-2 pr-4">Email</th>
                <th className="text-left text-gray-500 font-medium pb-2 pr-4">Current Role</th>
                <th className="text-left text-gray-500 font-medium pb-2 pr-4">Last Sign-in</th>
                <th className="text-left text-gray-500 font-medium pb-2">Change Role</th>
              </tr>
            </thead>
            <tbody>
              {userList.map((u) => {
                const rc = ROLE_CONFIG[u.role ?? "user"] ?? ROLE_CONFIG.user;
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="border-b border-[#21262d] last:border-0">
                    <td className="py-2.5 pr-4 text-gray-300 font-medium">
                      {u.name ?? "—"}
                      {isSelf && <span className="ml-1.5 text-[9px] text-gray-600">(you)</span>}
                    </td>
                    <td className="py-2.5 pr-4 text-gray-500 font-mono">{u.email ?? "—"}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: rc.bg, color: rc.color }}
                      >
                        {rc.label}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-gray-600">
                      {u.lastSignedIn ? new Date(u.lastSignedIn).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-2.5">
                      {isSelf ? (
                        <span className="text-[10px] text-gray-700 italic">Cannot change own role</span>
                      ) : (
                        <select
                          value={u.role ?? "user"}
                          onChange={(e) =>
                            updateRole.mutate({ userId: u.id, role: e.target.value as any })
                          }
                          disabled={updateRole.isPending}
                          className="h-7 rounded-md bg-[#161b22] border border-[#30363d] text-gray-300 text-xs px-2 cursor-pointer"
                        >
                          <option value="user">Analyst (default)</option>
                          <option value="analyst">Analyst</option>
                          <option value="requester">Requester</option>
                          <option value="manager">Manager</option>
                          {canGrantAdmin && <option value="admin">Admin</option>}
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
              {userList.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-gray-600 italic">No users found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-gray-700 mt-3">
        Role hierarchy: <span className="text-red-400">Admin</span> → full access including Tenant Admin ·{" "}
        <span className="text-purple-400">Manager</span> → scorecard, reports, hours, compliance ·{" "}
        <span className="text-blue-400">Analyst</span> → core workflow tools only ·{" "}
        <span className="text-yellow-500">Requester</span> → service requests only
      </p>
    </div>
  );
}

export default function TenantAdmin() {
  const { user } = useAuth();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"analyst" | "manager" | "requester">("analyst");

  const tenant = {
    name: "CLARIX Default",
    slug: "default",
    plan: "enterprise" as keyof typeof PLAN_CONFIG,
    status: "active",
    maxAnalysts: 999,
    maxRequestsPerMonth: 9999,
    contactEmail: (user as any)?.email ?? "admin@yourdomain.com",
    createdAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
  };

  const planConfig = PLAN_CONFIG[tenant.plan];
  const userRole = (user as any)?.role;

  if (userRole !== "admin" && userRole !== "manager") {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Lock className="mx-auto mb-3 text-gray-600" size={40} />
          <p className="text-gray-400">Admin access required</p>
        </div>
      </div>
    );
  }

  const completedPhase1 = ROADMAP_ITEMS[0].items.filter(i => i.done).length;
  const totalPhase1 = ROADMAP_ITEMS[0].items.length;

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Building2 size={20} className="text-blue-400" />
            Tenant Administration
          </h1>
          <p className="text-sm text-gray-400 mt-0.5">SaaS platform management — users, billing, and roadmap</p>
        </div>
        <Badge
          className="text-xs px-3 py-1 self-start sm:self-auto"
          style={{ background: planConfig.bg, color: planConfig.color, border: `1px solid ${planConfig.color}40` }}
        >
          <Star size={10} className="mr-1" />
          {planConfig.label} Plan
        </Badge>
      </div>

      {/* Current Tenant Overview */}
      <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-5">
        <h2 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
          <Building2 size={14} className="text-blue-400" />
          Current Tenant
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-gray-500 mb-1">Organisation</p>
            <p className="text-sm font-medium text-white">{tenant.name}</p>
            <p className="text-xs text-gray-600 mt-0.5">slug: {tenant.slug}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1">Plan</p>
            <p className="text-sm font-medium" style={{ color: planConfig.color }}>{planConfig.label}</p>
            <p className="text-xs text-gray-600 mt-0.5">
              {tenant.maxAnalysts === 999 ? "Unlimited" : tenant.maxAnalysts} analysts · {tenant.maxRequestsPerMonth === 9999 ? "Unlimited" : tenant.maxRequestsPerMonth} req/mo
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1">Status</p>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-green-400" />
              <p className="text-sm font-medium text-green-400">Active</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1">Contact</p>
            <p className="text-sm text-gray-300 truncate">{tenant.contactEmail}</p>
            <p className="text-xs text-gray-600 mt-0.5">Since {new Date(tenant.createdAt).toLocaleDateString()}</p>
          </div>
        </div>
      </div>

      {/* Live User Management */}
      <UserManagementSection currentUserId={(user as any)?.id ?? -1} callerRole={userRole} />

      {/* SaaS Readiness Progress */}
      <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-5">
        <h2 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
          <TrendingUp size={14} className="text-purple-400" />
          SaaS Productisation Progress
        </h2>
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400">Phase 1 MVP — {completedPhase1}/{totalPhase1} complete</span>
            <span className="text-xs font-medium text-blue-400">{Math.round((completedPhase1 / totalPhase1) * 100)}%</span>
          </div>
          <div className="h-2 bg-[#21262d] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${(completedPhase1 / totalPhase1) * 100}%`,
                background: "linear-gradient(90deg, #1e90ff, #9c5fff)"
              }}
            />
          </div>
        </div>
        <div className="space-y-4">
          {ROADMAP_ITEMS.map((phase) => (
            <div key={phase.phase}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-semibold text-gray-300">{phase.phase}</span>
                <Badge
                  className="text-[10px] px-1.5 py-0"
                  style={{
                    background: phase.status === "in_progress" ? "rgba(30,144,255,0.15)" : "rgba(139,148,158,0.1)",
                    color: phase.status === "in_progress" ? "#1e90ff" : "#8b949e",
                    border: "none"
                  }}
                >
                  {phase.status === "in_progress" ? "In Progress" : "Planned"}
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {phase.items.map((item) => (
                  <div key={item.label} className="flex items-center gap-2">
                    {item.done ? (
                      <CheckCircle size={12} className="text-green-400 shrink-0" />
                    ) : (
                      <Clock size={12} className="text-gray-600 shrink-0" />
                    )}
                    <span className={`text-xs ${item.done ? "text-gray-300" : "text-gray-600"}`}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Invite Team Member */}
      <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-5">
        <h2 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
          <Mail size={14} className="text-green-400" />
          Invite Team Member
          <Badge className="text-[10px] px-1.5 py-0 bg-yellow-900/30 text-yellow-400 border-0 ml-1">Coming in Phase 1</Badge>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Label className="text-xs text-gray-500 mb-1 block">Email Address</Label>
            <Input
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="bg-[#161b22] border-[#30363d] text-gray-300 text-sm h-9"
              disabled
            />
          </div>
          <div>
            <Label className="text-xs text-gray-500 mb-1 block">Role</Label>
            <select
              value={inviteRole}
              onChange={e => setInviteRole(e.target.value as any)}
              className="w-full h-9 rounded-md bg-[#161b22] border border-[#30363d] text-gray-300 text-sm px-2"
              disabled
            >
              <option value="requester">Requester</option>
              <option value="analyst">Analyst</option>
              <option value="manager">Manager</option>
            </select>
          </div>
        </div>
        <Button
          className="mt-3 h-8 text-xs"
          disabled
          onClick={() => toast.info("Invite system coming in Phase 1 of SaaS productisation")}
          style={{ background: "rgba(30,144,255,0.2)", color: "#1e90ff", border: "1px solid rgba(30,144,255,0.3)" }}
        >
          <Mail size={12} className="mr-1.5" />
          Send Invite (Phase 1)
        </Button>
        <p className="text-xs text-gray-600 mt-2">Invite acceptance flow and email notifications will be built in Phase 1 of the SaaS roadmap.</p>
      </div>

      {/* Plan Comparison */}
      <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-5">
        <h2 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
          <CreditCard size={14} className="text-yellow-400" />
          Plan Comparison
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#30363d]">
                <th className="text-left text-gray-500 font-medium pb-2 pr-4">Feature</th>
                {Object.entries(PLAN_CONFIG).map(([key, config]) => (
                  <th key={key} className="text-center pb-2 px-3 min-w-[80px]">
                    <span style={{ color: config.color }} className="font-semibold">{config.label}</span>
                    {key === tenant.plan && (
                      <span className="ml-1 text-[9px] text-gray-500">(current)</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PLAN_COMPARISON.map((row) => (
                <tr key={row.feature} className="border-b border-[#21262d]">
                  <td className="py-2 pr-4 text-gray-400">{row.feature}</td>
                  {["trial", "starter", "professional", "enterprise"].map((plan) => (
                    <td key={plan} className="py-2 px-3 text-center">
                      <span className={
                        row[plan as keyof typeof row] === "✓" ? "text-green-400" :
                        row[plan as keyof typeof row] === "—" ? "text-gray-700" :
                        "text-gray-300"
                      }>
                        {row[plan as keyof typeof row]}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            className="h-8 text-xs"
            disabled
            style={{ background: "rgba(156,95,255,0.2)", color: "#9c5fff", border: "1px solid rgba(156,95,255,0.3)" }}
          >
            <Zap size={12} className="mr-1.5" />
            Upgrade Plan (Stripe — Phase 1)
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs border-[#30363d] text-gray-400"
            onClick={() => toast.info("Billing portal will be available in Phase 1 of SaaS productisation")}
          >
            <CreditCard size={12} className="mr-1.5" />
            Billing Portal
          </Button>
        </div>
      </div>

      {/* Architecture Summary */}
      <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-5">
        <h2 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
          <Database size={14} className="text-cyan-400" />
          Multi-Tenancy Architecture
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3 rounded-lg bg-[#161b22] border border-[#30363d]">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle size={14} className="text-green-400" />
              <span className="text-xs font-semibold text-gray-300">Schema Ready</span>
            </div>
            <p className="text-xs text-gray-500">
              <code className="text-cyan-400">tenants</code> and <code className="text-cyan-400">tenant_invites</code> tables created.
              <code className="text-cyan-400">users.tenantId</code> foreign key added.
              Default tenant seeded with all existing users.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-[#161b22] border border-[#30363d]">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={14} className="text-yellow-400" />
              <span className="text-xs font-semibold text-gray-300">Query Isolation Pending</span>
            </div>
            <p className="text-xs text-gray-500">
              All tRPC procedures need <code className="text-yellow-400">tenantId</code> filtering added.
              This is the critical step to prevent cross-tenant data access.
              Requires a full codebase audit.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-[#161b22] border border-[#30363d]">
            <div className="flex items-center gap-2 mb-2">
              <Shield size={14} className="text-purple-400" />
              <span className="text-xs font-semibold text-gray-300">Billing Hooks Ready</span>
            </div>
            <p className="text-xs text-gray-500">
              <code className="text-purple-400">stripeCustomerId</code> and <code className="text-purple-400">stripeSubscriptionId</code> fields on tenants table.
              Use Stripe integration to scaffold billing.
            </p>
          </div>
        </div>
        <div className="mt-3 p-3 rounded-lg bg-yellow-950/20 border border-yellow-900/40">
          <div className="flex items-start gap-2">
            <AlertTriangle size={14} className="text-yellow-400 shrink-0 mt-0.5" />
            <p className="text-xs text-yellow-300">
              <strong>Important:</strong> The current deployment is single-tenant. All data is shared under the "default" tenant.
              Before onboarding a second client, tenant-scoped query isolation must be implemented across all tRPC procedures
              to prevent data leakage between organisations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
