import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, Plus, Trash2, Settings, FileText, Clock, Shield, AlertTriangle } from "lucide-react";
import { Link } from "wouter";

export default function CmsAdmin() {
  const utils = trpc.useUtils();
  const [activeTab, setActiveTab] = useState<"templates" | "audit">("templates");
  const [addTemplateOpen, setAddTemplateOpen] = useState(false);
  const [tplForm, setTplForm] = useState({
    name: "", category: "", defaultPhc: "", defaultAhc: "",
    description: "", region: "all" as "all" | "EMEA" | "APAC" | "AMER",
  });

  const { data: templates = [], isLoading: tplLoading } = trpc.cms.templates.list.useQuery();
  const { data: auditLog = [], isLoading: auditLoading } = trpc.cms.admin.auditLog.useQuery({ limit: 100 });

  const createTplMut = trpc.cms.templates.create.useMutation({
    onSuccess: () => {
      toast.success("Template created");
      setAddTemplateOpen(false);
      setTplForm({ name: "", category: "", defaultPhc: "", defaultAhc: "", description: "", region: "all" });
      utils.cms.templates.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteTplMut = trpc.cms.templates.update.useMutation({
    onSuccess: () => { toast.success("Template deactivated"); utils.cms.templates.list.invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  const slaAlertMut = trpc.cms.admin.checkSlaAlerts.useMutation({
    onSuccess: (data) => {
      if (data.notified) {
        toast.success(`SLA alert sent: ${data.overdue} overdue, ${data.critical} critical, ${data.warning} warning`);
      } else {
        toast.info("No SLA breaches detected — all cases are on track.");
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const categories: string[] = Array.from(new Set(templates.map(t => t.category).filter(Boolean))) as string[];

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href="/cms">
            <Button variant="outline" size="sm" className="border-border text-muted-foreground hover:text-foreground bg-transparent h-8 w-8 p-0">
              <ArrowLeft size={14} />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground">CMS Admin</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Templates, configuration, and audit logs</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="border-yellow-700 text-yellow-400 hover:bg-yellow-900/20 bg-transparent"
            disabled={slaAlertMut.isPending}
            onClick={() => slaAlertMut.mutate()}
          >
            <AlertTriangle size={14} className="mr-1.5" />
            {slaAlertMut.isPending ? "Checking..." : "Check SLA Alerts"}
          </Button>
          {activeTab === "templates" && (
            <Button size="sm" onClick={() => setAddTemplateOpen(true)} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
              <Plus size={14} className="mr-1.5" /> New Template
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 border-b border-border">
        {([
          { id: "templates", label: "Case Templates", icon: <FileText size={13} /> },
          { id: "audit", label: "Audit Log", icon: <Clock size={13} /> },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-[#1e90ff] text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Templates Tab */}
      {activeTab === "templates" && (
        <>
          {tplLoading && <div className="text-center py-8 text-muted-foreground">Loading templates...</div>}
          {!tplLoading && templates.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <FileText size={32} className="mx-auto mb-3 opacity-40" />
              <p>No templates yet. Create one to get started.</p>
            </div>
          )}
          {/* Group by category */}
          {Array.from(new Set<string>(["", ...categories])).map((cat: string) => {
            const group = templates.filter(t => (cat === "" ? !t.category : t.category === cat));
            if (group.length === 0) return null;
            return (
              <div key={cat || "uncategorized"} className="mb-5">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {cat || "Uncategorized"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {group.map(t => (
                    <div key={t.id} className="bg-card border border-border rounded-lg p-4 flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-foreground text-sm">{t.name}</span>

                          {t.isActive === false && (
                            <Badge variant="outline" className="text-xs h-4 px-1.5 text-muted-foreground">Inactive</Badge>
                          )}
                        </div>
                        {t.description && <p className="text-xs text-muted-foreground mb-1.5 line-clamp-2">{t.description}</p>}
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          {t.defaultPhc != null && <span>PHC: {t.defaultPhc}h</span>}
                          {t.reviewPhc != null && <span>Review PHC: {t.reviewPhc}h</span>}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => { if (confirm(`Deactivate template "${t.name}"?`)) deleteTplMut.mutate({ id: t.id, isActive: false }); }}
                        className="h-7 w-7 p-0 border-border text-muted-foreground hover:text-red-400 hover:border-red-900/50 bg-transparent ml-2 flex-shrink-0"
                      >
                        <Trash2 size={12} />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* Audit Log Tab */}
      {activeTab === "audit" && (
        <>
          {auditLoading && <div className="text-center py-8 text-muted-foreground">Loading audit log...</div>}
          {!auditLoading && auditLog.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Clock size={32} className="mx-auto mb-3 opacity-40" />
              <p>No audit log entries yet.</p>
            </div>
          )}
          <div className="space-y-1.5">
            {auditLog.map(entry => (
              <div key={entry.id} className="bg-card border border-border rounded-lg px-4 py-2.5 flex items-center gap-3">
                <div className="w-2 h-2 rounded-full flex-shrink-0 bg-primary" />
                <span className="text-xs text-muted-foreground w-36 flex-shrink-0">{new Date(entry.createdAt).toLocaleString()}</span>
                <span className="text-xs font-medium text-foreground w-24 flex-shrink-0">{entry.action}</span>
                <span className="text-xs text-muted-foreground flex-1 truncate">{entry.detail}</span>
                <span className="text-xs text-muted-foreground w-32 truncate text-right">{entry.userEmail ?? entry.userName ?? "system"}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add Template Dialog */}
      <Dialog open={addTemplateOpen} onOpenChange={setAddTemplateOpen}>
        <DialogContent className="bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>New Case Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Template Name *</Label>
                <Input value={tplForm.name} onChange={e => setTplForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Due Diligence" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Category</Label>
                <Input value={tplForm.category} onChange={e => setTplForm(f => ({ ...f, category: e.target.value }))} placeholder="e.g. Investigations" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Default PHC (hrs)</Label>
                <Input type="number" value={tplForm.defaultPhc} onChange={e => setTplForm(f => ({ ...f, defaultPhc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Review PHC (hrs)</Label>
                <Input type="number" value={tplForm.defaultAhc} onChange={e => setTplForm(f => ({ ...f, defaultAhc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>

            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Description</Label>
              <Textarea value={tplForm.description} onChange={e => setTplForm(f => ({ ...f, description: e.target.value }))} placeholder="Template description..." rows={2} className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAddTemplateOpen(false)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
              <Button onClick={() => {
                if (!tplForm.name.trim()) return toast.error("Name required");
                createTplMut.mutate({
                  name: tplForm.name,
                  category: tplForm.category || undefined,
                  defaultPhc: tplForm.defaultPhc ? parseFloat(tplForm.defaultPhc) : undefined,
                  reviewPhc: tplForm.defaultAhc ? parseFloat(tplForm.defaultAhc) : undefined,
                  description: tplForm.description || undefined,

                });
              }} disabled={createTplMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                {createTplMut.isPending ? "Creating..." : "Create Template"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
