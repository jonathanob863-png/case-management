import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Mail, Phone, Building2, Clock, CheckCircle2, MessageSquare,
  Filter, RefreshCw, Trash2, ChevronDown, ChevronUp, Search,
  Inbox, UserCheck, XCircle, BarChart2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { STALE_STANDARD } from "../lib/queryConfig";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  new: { label: "New", color: "#f59e0b", bg: "rgba(245,158,11,0.1)", icon: Inbox },
  contacted: { label: "Contacted", color: "#3b82f6", bg: "rgba(59,130,246,0.1)", icon: UserCheck },
  closed: { label: "Closed", color: "#10b981", bg: "rgba(16,185,129,0.1)", icon: CheckCircle2 },
};

export default function InquiryManagement() {
  const [statusFilter, setStatusFilter] = useState<"all" | "new" | "contacted" | "closed">("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [notesInput, setNotesInput] = useState<Record<number, string>>({});

  const { data: inquiries, isLoading, refetch } = trpc.inquiries.list.useQuery({ status: statusFilter, limit: 100 });
  const { data: stats } = trpc.inquiries.stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const updateStatus = trpc.inquiries.updateStatus.useMutation({
    onSuccess: () => { refetch(); toast.success("Status updated"); },
    onError: (e) => toast.error("Failed to update", { description: e.message }),
  });
  const deleteInquiry = trpc.inquiries.delete.useMutation({
    onSuccess: () => { refetch(); toast.success("Inquiry deleted"); },
    onError: (e) => toast.error("Failed to delete", { description: e.message }),
  });

  const filtered = (inquiries as any[] || []).filter((inq: any) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      inq.name?.toLowerCase().includes(term) ||
      inq.email?.toLowerCase().includes(term) ||
      inq.company?.toLowerCase().includes(term) ||
      inq.refNumber?.toLowerCase().includes(term)
    );
  });

  const formatDate = (d: any) => {
    if (!d) return "—";
    return new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Inquiry Management</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage contact form submissions and demo requests</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-xl p-4 bg-card border border-border">
            <div className="flex items-center gap-2 mb-2">
              <BarChart2 className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-medium">Total</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.total}</p>
          </div>
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
            const Icon = cfg.icon;
            return (
              <div key={key} className="rounded-xl p-4 bg-card border border-border cursor-pointer hover:border-primary/30 transition-colors"
                onClick={() => setStatusFilter(key as any)}>
                <div className="flex items-center gap-2 mb-2">
                  <Icon className="w-4 h-4" style={{ color: cfg.color }} />
                  <span className="text-xs text-muted-foreground font-medium">{cfg.label}</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{(stats as any)[key] || 0}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name, email, company, or reference..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary/30"
          />
        </div>
        <div className="flex gap-2">
          {(["all", "new", "contacted", "closed"] as const).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === s ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "all" ? "All" : STATUS_CONFIG[s].label}
            </button>
          ))}
        </div>
      </div>

      {/* Inquiry List */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground text-sm">Loading inquiries...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Inbox className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
          <h3 className="text-lg font-semibold text-foreground mb-1">No inquiries found</h3>
          <p className="text-sm text-muted-foreground">
            {searchTerm ? "Try adjusting your search terms" : "New contact form submissions will appear here"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((inq: any) => {
            const isExpanded = expandedId === inq.id;
            const statusCfg = STATUS_CONFIG[inq.status] || STATUS_CONFIG.new;
            const StatusIcon = statusCfg.icon;
            return (
              <div key={inq.id} className="rounded-xl bg-card border border-border overflow-hidden">
                {/* Summary row */}
                <div
                  className="flex items-center gap-4 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : inq.id)}
                >
                  <div className="flex items-center justify-center w-9 h-9 rounded-lg shrink-0"
                    style={{ background: statusCfg.bg }}>
                    <StatusIcon className="w-4 h-4" style={{ color: statusCfg.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-semibold text-foreground truncate">{inq.name}</span>
                      {inq.refNumber && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{inq.refNumber}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{inq.email}</span>
                      {inq.company && <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{inq.company}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />{formatDate(inq.createdAt)}
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                      style={{ background: statusCfg.bg, color: statusCfg.color }}>
                      {statusCfg.label}
                    </span>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                  </div>
                </div>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-0 border-t border-border">
                    <div className="grid sm:grid-cols-2 gap-4 mt-4">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Contact Details</p>
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2 text-foreground">
                            <Mail className="w-3.5 h-3.5 text-muted-foreground" /> {inq.email}
                          </div>
                          {inq.phone && (
                            <div className="flex items-center gap-2 text-foreground">
                              <Phone className="w-3.5 h-3.5 text-muted-foreground" /> {inq.phone}
                            </div>
                          )}
                          {inq.company && (
                            <div className="flex items-center gap-2 text-foreground">
                              <Building2 className="w-3.5 h-3.5 text-muted-foreground" /> {inq.company}
                            </div>
                          )}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Message</p>
                        <p className="text-sm text-foreground leading-relaxed bg-muted/30 rounded-lg p-3">{inq.message}</p>
                      </div>
                    </div>

                    {/* Notes */}
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Internal Notes</p>
                      {inq.notes && (
                        <p className="text-sm text-foreground bg-muted/20 rounded-lg p-3 mb-2">{inq.notes}</p>
                      )}
                      <textarea
                        placeholder="Add internal notes..."
                        value={notesInput[inq.id] || ""}
                        onChange={(e) => setNotesInput(prev => ({ ...prev, [inq.id]: e.target.value }))}
                        rows={2}
                        className="w-full px-3 py-2 rounded-lg bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground outline-none resize-none focus:ring-1 focus:ring-primary/30"
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border">
                      {inq.status !== "contacted" && (
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                          onClick={() => updateStatus.mutate({ id: inq.id, status: "contacted", notes: notesInput[inq.id] || undefined })}>
                          <UserCheck className="w-3.5 h-3.5" /> Mark Contacted
                        </Button>
                      )}
                      {inq.status !== "closed" && (
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                          onClick={() => updateStatus.mutate({ id: inq.id, status: "closed", notes: notesInput[inq.id] || undefined })}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Close
                        </Button>
                      )}
                      {inq.status === "closed" && (
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                          onClick={() => updateStatus.mutate({ id: inq.id, status: "new" })}>
                          <RefreshCw className="w-3.5 h-3.5" /> Reopen
                        </Button>
                      )}
                      <div className="flex-1" />
                      <Button size="sm" variant="ghost" className="gap-1.5 text-xs text-destructive hover:text-destructive"
                        onClick={() => { if (confirm("Delete this inquiry?")) deleteInquiry.mutate({ id: inq.id }); }}>
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
