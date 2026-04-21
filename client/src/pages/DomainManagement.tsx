import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Globe, ShieldCheck, Lock, Rocket, Settings, Plus, RefreshCw,
  Trash2, CheckCircle2, Clock, AlertTriangle, XCircle, Copy,
  ChevronDown, ChevronUp, ExternalLink, HelpCircle, ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

type Domain = {
  id: number;
  domain: string;
  tenantId: number | null;
  status: "pending_verification" | "verified" | "active" | "error" | "suspended";
  verificationToken: string | null;
  verificationMethod: string;
  verifiedAt: number | null;
  sslStatus: "none" | "provisioning" | "active" | "expired" | "error";
  sslExpiresAt: number | null;
  dnsRecords: any;
  lastDnsCheck: number | null;
  createdAt: number;
  updatedAt: number;
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  pending_verification: { label: "Pending Verification", color: "text-amber-600", bg: "bg-amber-50 border-amber-200", icon: Clock },
  verified: { label: "Verified", color: "text-blue-600", bg: "bg-blue-50 border-blue-200", icon: ShieldCheck },
  active: { label: "Active", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200", icon: CheckCircle2 },
  error: { label: "Error", color: "text-red-600", bg: "bg-red-50 border-red-200", icon: XCircle },
  suspended: { label: "Suspended", color: "text-gray-600", bg: "bg-gray-50 border-gray-200", icon: AlertTriangle },
};

const SSL_CONFIG: Record<string, { label: string; color: string }> = {
  none: { label: "Not Configured", color: "text-gray-400" },
  provisioning: { label: "Provisioning...", color: "text-amber-500" },
  active: { label: "Active", color: "text-emerald-500" },
  expired: { label: "Expired", color: "text-red-500" },
  error: { label: "Error", color: "text-red-500" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.error;
  const Icon = cfg.icon;
  return (
    <span className={`status-badge ${cfg.bg} ${cfg.color} border`}>
      <Icon size={12} />
      {cfg.label}
    </span>
  );
}

function SslBadge({ status }: { status: string }) {
  const cfg = SSL_CONFIG[status] || SSL_CONFIG.none;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${cfg.color}`}>
      <Lock size={11} />
      {cfg.label}
    </span>
  );
}

function SetupWizard() {
  const { data: guide } = trpc.domainManagement.getSetupGuide.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const stepIcons: Record<string, any> = {
    globe: Globe,
    "shield-check": ShieldCheck,
    settings: Settings,
    lock: Lock,
    rocket: Rocket,
  };

  if (!guide) return null;

  return (
    <div className="section-gap">
      <h3 className="text-lg font-semibold mb-4">How It Works</h3>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {guide.steps.map((step: any, i: number) => {
          const Icon = stepIcons[step.icon] || Globe;
          return (
            <div key={i} className="relative card-surface p-4 text-center">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <Icon size={18} className="text-primary" />
              </div>
              <div className="text-xs font-bold text-primary mb-1">Step {step.number}</div>
              <div className="text-sm font-semibold mb-1">{step.title}</div>
              <p className="text-xs text-muted-foreground leading-relaxed">{step.description}</p>
              {i < guide.steps.length - 1 && (
                <ArrowRight size={14} className="absolute -right-3 top-1/2 -translate-y-1/2 text-muted-foreground hidden md:block" />
              )}
            </div>
          );
        })}
      </div>

      {/* FAQs */}
      <div className="mt-6">
        <h4 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
          <HelpCircle size={14} /> Frequently Asked Questions
        </h4>
        <div className="space-y-1">
          {guide.faqs.map((faq: any, i: number) => (
            <div key={i} className="card-surface overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center justify-between p-3 text-left text-sm font-medium hover:bg-accent/50"
              >
                {faq.q}
                {openFaq === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              {openFaq === i && (
                <div className="px-3 pb-3 text-sm text-muted-foreground">{faq.a}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DnsRecordsPanel({ records, domain }: { records: any; domain: string }) {
  if (!records) return <p className="text-xs text-muted-foreground">No DNS records available. Click "Refresh DNS" to fetch.</p>;

  const sections = [
    { title: "A Records", data: records.a, cols: ["Name", "Value", "TTL"] },
    { title: "CNAME Records", data: records.cname, cols: ["Name", "Value", "TTL"] },
    { title: "MX Records", data: records.mx, cols: ["Name", "Value", "Priority", "TTL"] },
    { title: "TXT Records", data: records.txt, cols: ["Name", "Value", "TTL"] },
    { title: "NS Records", data: records.ns, cols: ["Name", "Value", "TTL"] },
  ];

  return (
    <div className="space-y-3">
      {sections.map((sec) => (
        <div key={sec.title}>
          <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{sec.title}</h5>
          {sec.data && sec.data.length > 0 ? (
            <table className="data-table w-full text-xs">
              <thead>
                <tr>{sec.cols.map((c) => <th key={c} className="text-left">{c}</th>)}</tr>
              </thead>
              <tbody>
                {sec.data.map((r: any, i: number) => (
                  <tr key={i}>
                    <td className="font-mono">{r.name}</td>
                    <td className="font-mono break-all max-w-[300px]">{r.value}</td>
                    {r.priority !== undefined && <td>{r.priority}</td>}
                    <td>{r.ttl}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-muted-foreground italic">No {sec.title.toLowerCase()} found</p>
          )}
        </div>
      ))}
    </div>
  );
}

function DomainCard({ domain, onRefresh }: { domain: Domain; onRefresh: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [showDns, setShowDns] = useState(false);
  const utils = trpc.useUtils();

  const verifyMutation = trpc.domainManagement.verifyDomain.useMutation({
    onSuccess: () => {
      toast.success("Domain verified — SSL certificate is being provisioned.");
      utils.domainManagement.list.invalidate();
    },
    onError: (e) => toast.error(`Verification failed: ${e.message}`),
  });

  const activateMutation = trpc.domainManagement.activateDomain.useMutation({
    onSuccess: () => {
      toast.success("Domain activated — your custom domain is now live.");
      utils.domainManagement.list.invalidate();
    },
  });

  const refreshDnsMutation = trpc.domainManagement.refreshDns.useMutation({
    onSuccess: () => {
      toast.success("DNS records refreshed");
      utils.domainManagement.list.invalidate();
    },
  });

  const removeMutation = trpc.domainManagement.removeDomain.useMutation({
    onSuccess: () => {
      toast.success("Domain removed");
      utils.domainManagement.list.invalidate();
    },
  });

  const fmt = (ts: number | null) => ts ? new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

  return (
    <div className="card-elevated p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Globe size={18} className="text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm">{domain.domain}</span>
              <a href={`https://${domain.domain}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary">
                <ExternalLink size={12} />
              </a>
            </div>
            <div className="flex items-center gap-3 mt-0.5">
              <StatusBadge status={domain.status} />
              <SslBadge status={domain.sslStatus} />
            </div>
          </div>
        </div>
        <button onClick={() => setExpanded(!expanded)} className="text-muted-foreground hover:text-foreground">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {/* Summary row */}
      <div className="flex items-center gap-6 text-xs text-muted-foreground">
        <span>Added: {fmt(domain.createdAt)}</span>
        {domain.verifiedAt && <span>Verified: {fmt(domain.verifiedAt)}</span>}
        {domain.sslExpiresAt && <span>SSL Expires: {fmt(domain.sslExpiresAt)}</span>}
        {domain.lastDnsCheck && <span>Last DNS Check: {fmt(domain.lastDnsCheck)}</span>}
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-border space-y-4">
          {/* Verification instructions (if pending) */}
          {domain.status === "pending_verification" && domain.verificationToken && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-amber-800 mb-2">Verify Domain Ownership</h4>
              <p className="text-xs text-amber-700 mb-3">Add the following TXT record to your DNS provider:</p>
              <div className="bg-white rounded border border-amber-300 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs text-muted-foreground">Record Type:</span>
                    <span className="ml-2 text-xs font-mono font-semibold">TXT</span>
                  </div>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Name:</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono">_manus-verify.{domain.domain}</code>
                    <button
                      onClick={() => { navigator.clipboard.writeText(`_manus-verify.${domain.domain}`); toast.success("Copied!"); }}
                      className="text-muted-foreground hover:text-primary"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Value:</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono break-all">{domain.verificationToken}</code>
                    <button
                      onClick={() => { navigator.clipboard.writeText(domain.verificationToken!); toast.success("Copied!"); }}
                      className="text-muted-foreground hover:text-primary"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                className="mt-3"
                onClick={() => verifyMutation.mutate({ id: domain.id })}
                disabled={verifyMutation.isPending}
              >
                {verifyMutation.isPending ? <RefreshCw size={14} className="animate-spin mr-1" /> : <ShieldCheck size={14} className="mr-1" />}
                Verify Domain
              </Button>
            </div>
          )}

          {/* CNAME instructions (if verified but not active) */}
          {domain.status === "verified" && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-blue-800 mb-2">Configure DNS Routing</h4>
              <p className="text-xs text-blue-700 mb-3">Add a CNAME record to point your domain to our servers:</p>
              <div className="bg-white rounded border border-blue-300 p-3 space-y-2">
                <div>
                  <span className="text-xs text-muted-foreground">Record Type:</span>
                  <span className="ml-2 text-xs font-mono font-semibold">CNAME</span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Name:</span>
                  <code className="ml-2 text-xs bg-gray-100 px-2 py-0.5 rounded font-mono">{domain.domain}</code>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Value:</span>
                  <code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono">cname.manus.space</code>
                  <button
                    onClick={() => { navigator.clipboard.writeText("cname.manus.space"); toast.success("Copied!"); }}
                    className="text-muted-foreground hover:text-primary"
                  >
                    <Copy size={12} />
                  </button>
                </div>
              </div>
              <Button
                size="sm"
                className="mt-3"
                onClick={() => activateMutation.mutate({ id: domain.id })}
                disabled={activateMutation.isPending}
              >
                {activateMutation.isPending ? <RefreshCw size={14} className="animate-spin mr-1" /> : <Rocket size={14} className="mr-1" />}
                Activate Domain
              </Button>
            </div>
          )}

          {/* DNS Records */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <button
                onClick={() => setShowDns(!showDns)}
                className="text-sm font-semibold flex items-center gap-1.5 hover:text-primary"
              >
                DNS Records
                {showDns ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refreshDnsMutation.mutate({ id: domain.id })}
                disabled={refreshDnsMutation.isPending}
              >
                <RefreshCw size={12} className={refreshDnsMutation.isPending ? "animate-spin mr-1" : "mr-1"} />
                Refresh DNS
              </Button>
            </div>
            {showDns && <DnsRecordsPanel records={domain.dnsRecords} domain={domain.domain} />}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={() => {
                if (confirm(`Remove ${domain.domain}? This cannot be undone.`)) {
                  removeMutation.mutate({ id: domain.id });
                }
              }}
              disabled={removeMutation.isPending}
            >
              <Trash2 size={12} className="mr-1" />
              Remove Domain
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DomainManagement() {
  const { user } = useAuth();
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const utils = trpc.useUtils();

  const { data: domains = [], isLoading } = trpc.domainManagement.list.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: user?.role === "admin", });

  const addMutation = trpc.domainManagement.addDomain.useMutation({
    onSuccess: (data) => {
      toast.success(`Domain added — add the TXT record to verify ${data.domain}`);
      setNewDomain("");
      setShowAddForm(false);
      utils.domainManagement.list.invalidate();
    },
    onError: (e) => toast.error(`Failed to add domain: ${e.message}`),
  });

  if (user?.role !== "admin") {
    return (
      <div className="p-8 text-center">
        <Lock size={48} className="mx-auto text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">Admin Access Required</h2>
        <p className="text-muted-foreground">Domain management is restricted to administrators.</p>
      </div>
    );
  }

  const activeDomains = domains.filter((d: Domain) => d.status === "active");
  const pendingDomains = domains.filter((d: Domain) => d.status === "pending_verification" || d.status === "verified");

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Globe size={24} className="text-primary" />
            Domain Management
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure custom domains for your platform. Connect your own domain for a branded experience.
          </p>
        </div>
        <Button onClick={() => setShowAddForm(!showAddForm)}>
          <Plus size={14} className="mr-1" />
          Add Domain
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="kpi-card kpi-ok p-4">
          <div className="text-2xl font-bold">{activeDomains.length}</div>
          <div className="text-xs text-muted-foreground">Active Domains</div>
        </div>
        <div className="kpi-card kpi-warn p-4">
          <div className="text-2xl font-bold">{pendingDomains.length}</div>
          <div className="text-xs text-muted-foreground">Pending Setup</div>
        </div>
        <div className="kpi-card p-4">
          <div className="text-2xl font-bold">{domains.length}</div>
          <div className="text-xs text-muted-foreground">Total Domains</div>
        </div>
      </div>

      {/* Add Domain Form */}
      {showAddForm && (
        <div className="card-elevated p-4 mb-6">
          <h3 className="text-sm font-semibold mb-3">Add a Custom Domain</h3>
          <div className="flex gap-2">
            <Input
              placeholder="e.g., portal.yourcompany.com"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              className="flex-1"
              onKeyDown={(e) => {
                if (e.key === "Enter" && newDomain.trim()) {
                  addMutation.mutate({ domain: newDomain.trim() });
                }
              }}
            />
            <Button
              onClick={() => addMutation.mutate({ domain: newDomain.trim() })}
              disabled={!newDomain.trim() || addMutation.isPending}
            >
              {addMutation.isPending ? <RefreshCw size={14} className="animate-spin mr-1" /> : null}
              Add Domain
            </Button>
            <Button variant="outline" onClick={() => { setShowAddForm(false); setNewDomain(""); }}>
              Cancel
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Enter a domain or subdomain you own. You'll need to add DNS records to verify ownership.
          </p>
        </div>
      )}

      {/* Domain List */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading domains...</div>
      ) : domains.length === 0 ? (
        <div className="text-center py-12 card-surface">
          <Globe size={48} className="mx-auto text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Custom Domains</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Add a custom domain to give your platform a branded URL.
          </p>
          <Button onClick={() => setShowAddForm(true)}>
            <Plus size={14} className="mr-1" />
            Add Your First Domain
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {domains.map((d: Domain) => (
            <DomainCard key={d.id} domain={d} onRefresh={() => utils.domainManagement.list.invalidate()} />
          ))}
        </div>
      )}

      {/* Setup Guide */}
      <SetupWizard />
    </div>
  );
}
