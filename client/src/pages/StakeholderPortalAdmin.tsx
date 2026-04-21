import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Share2, Plus, Copy, ExternalLink, Trash2, CheckCircle, Clock } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { STALE_STABLE } from "../lib/queryConfig";

export default function StakeholderPortalAdmin() {
  
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", recipientName: "", recipientOrg: "", recipientEmail: "",
    exposeRazor: false, exposeCountryRisk: false, exposePeriodicReviews: false,
    razorMinSeverity: "HIGH" as any, allowedCountries: "", expiresAt: "", notes: "",
  });

  const { data: portals = [], isLoading, refetch } = trpc.stakeholderPortal.listPortals.useQuery(undefined, { staleTime: STALE_STABLE });

  const createMutation = trpc.stakeholderPortal.createPortal.useMutation({
    onSuccess: (data) => {
      setCreatedToken(data.token);
      refetch();
    },
    onError: (e) => toast.error(`Failed to create portal: ${e.message}`),
  });

  const revokeMutation = trpc.stakeholderPortal.revokePortal.useMutation({
    onSuccess: () => { toast.success("Portal revoked"); refetch(); },
  });

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/stakeholder/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-teal-500/20 rounded-lg border border-teal-500/30">
            <Share2 size={20} className="text-teal-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Stakeholder Portals</h1>
            <p className="text-sm text-muted-foreground">Create token-based read-only views for external stakeholders</p>
          </div>
        </div>
        <Button size="sm" className="bg-teal-600 hover:bg-teal-700" onClick={() => setShowCreateDialog(true)}>
          <Plus size={14} className="mr-1" /> Create Portal
        </Button>
      </div>

      {/* Portals list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-teal-400" /></div>
      ) : (
        <div className="space-y-3">
          {(portals as any[]).length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Share2 size={40} className="mx-auto mb-3 opacity-30" />
              <p>No stakeholder portals yet. Create one to share intelligence with external parties.</p>
            </div>
          ) : (portals as any[]).map((p: any) => {
            const expired = p.expires_at && new Date(p.expires_at) < new Date();
            return (
              <div key={p.id} className="bg-card/30 border border-border/50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-foreground">{p.name}</span>
                      {!p.is_active && <Badge className="text-xs bg-red-500/20 text-red-400 border-red-500/30">Revoked</Badge>}
                      {expired && <Badge className="text-xs bg-amber-500/20 text-amber-400 border-amber-500/30">Expired</Badge>}
                      {p.is_active && !expired && <Badge className="text-xs bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Active</Badge>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {p.recipient_name && <span>{p.recipient_name}</span>}
                      {p.recipient_org && <span>· {p.recipient_org}</span>}
                      {p.recipient_email && <span>· {p.recipient_email}</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                      {p.expose_razor && <span className="text-amber-400">RAZOR</span>}
                      {p.expose_country_risk && <span className="text-primary">Country Risk</span>}
                      {p.expose_periodic_reviews && <span className="text-indigo-400">Reviews</span>}
                      {p.access_count > 0 && <span className="flex items-center gap-1"><CheckCircle size={10} /> {p.access_count} accesses</span>}
                      {p.last_accessed_at && <span className="flex items-center gap-1"><Clock size={10} /> Last: {new Date(p.last_accessed_at).toLocaleDateString()}</span>}
                      {p.expires_at && <span>Expires: {new Date(p.expires_at).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <Button size="sm" variant="outline" className="border-border text-foreground h-7 text-xs"
                      onClick={() => copyLink(p.token)}>
                      <Copy size={11} className="mr-1" /> Copy Link
                    </Button>
                    <Button size="sm" variant="outline" className="border-border text-foreground h-7 text-xs"
                      onClick={() => window.open(`/stakeholder/${p.token}`, "_blank")}>
                      <ExternalLink size={11} className="mr-1" /> Preview
                    </Button>
                    {p.is_active && (
                      <Button size="sm" variant="outline" className="border-red-500/30 text-red-400 hover:bg-red-500/10 h-7 text-xs"
                        onClick={() => { if (confirm("Revoke this portal?")) revokeMutation.mutate({ id: p.id }); }}>
                        <Trash2 size={11} className="mr-1" /> Revoke
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreateDialog && !createdToken} onOpenChange={v => { if (!v) { setShowCreateDialog(false); setCreatedToken(null); } }}>
        <DialogContent className="bg-background border-border text-foreground max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create Stakeholder Portal</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <Input placeholder="Portal Name *" value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              className="bg-card border-border text-foreground" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Input placeholder="Recipient Name" value={form.recipientName}
                onChange={e => setForm(p => ({ ...p, recipientName: e.target.value }))}
                className="bg-card border-border text-foreground" />
              <Input placeholder="Organisation" value={form.recipientOrg}
                onChange={e => setForm(p => ({ ...p, recipientOrg: e.target.value }))}
                className="bg-card border-border text-foreground" />
            </div>
            <Input placeholder="Email" value={form.recipientEmail}
              onChange={e => setForm(p => ({ ...p, recipientEmail: e.target.value }))}
              className="bg-card border-border text-foreground" />

            <div className="border border-border rounded-lg p-3 space-y-3">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">Content to Expose</div>
              <div className="flex items-center justify-between">
                <Label className="text-sm text-foreground">RAZOR Intelligence Feed</Label>
                <Switch checked={form.exposeRazor} onCheckedChange={v => setForm(p => ({ ...p, exposeRazor: v }))} />
              </div>
              {form.exposeRazor && (
                <div className="ml-4">
                  <Label className="text-xs text-muted-foreground">Minimum Severity</Label>
                  <Select value={form.razorMinSeverity} onValueChange={v => setForm(p => ({ ...p, razorMinSeverity: v as any }))}>
                    <SelectTrigger className="mt-1 h-7 text-xs bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="flex items-center justify-between">
                <Label className="text-sm text-foreground">Country Risk Register</Label>
                <Switch checked={form.exposeCountryRisk} onCheckedChange={v => setForm(p => ({ ...p, exposeCountryRisk: v }))} />
              </div>
              {form.exposeCountryRisk && (
                <Input placeholder="Allowed countries (comma-separated, blank = all)" value={form.allowedCountries}
                  onChange={e => setForm(p => ({ ...p, allowedCountries: e.target.value }))}
                  className="ml-4 bg-card border-border text-foreground text-xs h-7" />
              )}
              <div className="flex items-center justify-between">
                <Label className="text-sm text-foreground">Published Reviews</Label>
                <Switch checked={form.exposePeriodicReviews} onCheckedChange={v => setForm(p => ({ ...p, exposePeriodicReviews: v }))} />
              </div>
            </div>

            <Input type="date" placeholder="Expiry Date (optional)" value={form.expiresAt}
              onChange={e => setForm(p => ({ ...p, expiresAt: e.target.value }))}
              className="bg-card border-border text-foreground" />

            <Button className="w-full bg-teal-600 hover:bg-teal-700"
              onClick={() => createMutation.mutate(form)}
              disabled={!form.name || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Create Portal & Generate Link
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Success Dialog with token */}
      <Dialog open={!!createdToken} onOpenChange={() => { setCreatedToken(null); setShowCreateDialog(false); }}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><CheckCircle size={16} className="text-emerald-400" /> Portal Created</DialogTitle></DialogHeader>
          <div className="mt-3 space-y-3">
            <p className="text-sm text-foreground">Share this link with the stakeholder. It provides read-only access to the configured content.</p>
            <div className="bg-card rounded-lg p-3 font-mono text-xs text-teal-300 break-all">
              {window.location.origin}/stakeholder/{createdToken}
            </div>
            <div className="flex gap-2">
              <Button className="flex-1 bg-teal-600 hover:bg-teal-700"
                onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/stakeholder/${createdToken}`); toast.success("Copied!"); }}>
                <Copy size={14} className="mr-1" /> Copy Link
              </Button>
              <Button variant="outline" className="border-border text-foreground"
                onClick={() => window.open(`/stakeholder/${createdToken}`, "_blank")}>
                <ExternalLink size={14} className="mr-1" /> Preview
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">⚠️ This token will not be shown again. Save it now.</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
