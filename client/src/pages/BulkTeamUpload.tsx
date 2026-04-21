import { useState, useRef, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useRegions } from "@/hooks/useRegions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Upload, Users, UserPlus, Download, Trash2, Edit2, Search,
  FileSpreadsheet, CheckCircle2, AlertTriangle, Loader2, Globe, DollarSign
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// Regions derived dynamically via useRegions()
const DEFAULT_ROLES = ["Analyst", "Senior Analyst", "Team Lead", "Manager", "Reviewer", "Admin"];

export default function BulkTeamUpload() {
  const { regions: DEFAULT_REGIONS } = useRegions();
  const [tab, setTab] = useState("team");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showCsvDialog, setShowCsvDialog] = useState(false);
  const [editMember, setEditMember] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [regionFilter, setRegionFilter] = useState("all");
  const [csvData, setCsvData] = useState<any[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [form, setForm] = useState({
    name: "", email: "", role: "Analyst", region: "",
    team: "", hourlyRate: "0", startDate: "",
  });

  const members = trpc.caseWorkflow.team.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const addMember = trpc.caseWorkflow.team.add.useMutation({
    onSuccess: () => {
      toast.success("Team member added");
      members.refetch();
      setShowAddDialog(false);
      resetForm();
    },
    onError: (e) => toast.error(e.message),
  });
  const updateMember = trpc.caseWorkflow.team.update.useMutation({
    onSuccess: () => {
      toast.success("Team member updated");
      members.refetch();
      setEditMember(null);
      resetForm();
    },
    onError: (e) => toast.error(e.message),
  });
  const removeMember = trpc.caseWorkflow.team.remove.useMutation({
    onSuccess: () => {
      toast.success("Team member removed");
      members.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const bulkImport = trpc.caseWorkflow.team.bulkImport.useMutation({
    onSuccess: (data) => {
      toast.success(`Imported ${data.imported} team members`);
      members.refetch();
      setShowCsvDialog(false);
      setCsvData([]);
    },
    onError: (e) => toast.error(e.message),
  });

  const resetForm = () => setForm({ name: "", email: "", role: "Analyst", region: "", team: "", hourlyRate: "0", startDate: "" });

  const filteredMembers = useMemo(() => {
    return ((members.data || []) as any[]).filter((m: any) => {
      if (regionFilter !== "all" && m.region !== regionFilter) return false;
      if (searchTerm && !m.name.toLowerCase().includes(searchTerm.toLowerCase()) && !m.email.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [members.data, regionFilter, searchTerm]);

  const regionStats = useMemo(() => {
    const all = (members.data || []) as any[];
    const stats: Record<string, number> = {};
    all.forEach((m: any) => { stats[m.region] = (stats[m.region] || 0) + 1; });
    return stats;
  }, [members.data]);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const lines = text.split("\n").filter(l => l.trim());
      if (lines.length < 2) {
        setCsvErrors(["CSV must have a header row and at least one data row"]);
        return;
      }
      const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
      const requiredHeaders = ["name", "email"];
      const missing = requiredHeaders.filter(h => !headers.includes(h));
      if (missing.length > 0) {
        setCsvErrors([`Missing required columns: ${missing.join(", ")}`]);
        return;
      }

      const rows: any[] = [];
      const errors: string[] = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(",").map(v => v.trim());
        const row: any = {};
        headers.forEach((h, idx) => { row[h] = vals[idx] || ""; });
        if (!row.name || !row.email) {
          errors.push(`Row ${i + 1}: Missing name or email`);
          continue;
        }
        if (!row.email.includes("@")) {
          errors.push(`Row ${i + 1}: Invalid email "${row.email}"`);
          continue;
        }
        rows.push({
          name: row.name,
          email: row.email,
          role: row.role || "Analyst",
          region: row.region || (DEFAULT_REGIONS[0] ?? ""),
          team: row.team || "",
          hourlyRate: parseFloat(row.hourlyrate || row["hourly_rate"] || row["hourly rate"] || "0") || 0,
        });
      }
      setCsvData(rows);
      setCsvErrors(errors);
      setShowCsvDialog(true);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleBulkImport = () => {
    if (csvData.length === 0) return;
    bulkImport.mutate({ members: csvData });
  };

  const handleAddMember = () => {
    addMember.mutate({
      name: form.name,
      email: form.email,
      role: form.role,
      region: form.region,
      team: form.team,
      hourlyRate: parseFloat(form.hourlyRate) || 0,
    });
  };

  const handleUpdateMember = () => {
    if (!editMember) return;
    updateMember.mutate({
      id: editMember.id,
      name: form.name,
      email: form.email,
      role: form.role,
      region: form.region,
      team: form.team,
      hourlyRate: parseFloat(form.hourlyRate) || 0,
    });
  };

  const downloadTemplate = () => {
    const csv = "name,email,role,region,team,hourly_rate\nJohn Smith,john@example.com,Analyst,EMEA,Alpha,45\nJane Doe,jane@example.com,Senior Analyst,AMER,Bravo,55\n";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "team_upload_template.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Team Management
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Manage team members, regions, roles, and hourly rates for scorecard calculations</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={downloadTemplate} className="gap-1">
            <Download className="h-4 w-4" />
            CSV Template
          </Button>
          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-1">
            <Upload className="h-4 w-4" />
            Bulk Upload
          </Button>
          <Button onClick={() => { resetForm(); setShowAddDialog(true); }} className="gap-1">
            <UserPlus className="h-4 w-4" />
            Add Member
          </Button>
        </div>
      </div>

      {/* Region Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold">{((members.data || []) as any[]).length}</div>
            <div className="text-xs text-muted-foreground">Total Members</div>
          </CardContent>
        </Card>
        {DEFAULT_REGIONS.slice(0, 4).map(r => (
          <Card key={r} className="bg-card/50 border-border/50">
            <CardContent className="p-3 text-center">
              <div className="text-2xl font-bold">{regionStats[r] || 0}</div>
              <div className="text-xs text-muted-foreground">{r}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name or email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-8" />
        </div>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger className="w-36">
            <Globe className="h-3.5 w-3.5 mr-1" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Regions</SelectItem>
            {DEFAULT_REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Team Table */}
      {members.isLoading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : filteredMembers.length === 0 ? (
        <Card className="bg-card/50">
          <CardContent className="py-12 text-center">
            <Users className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No team members found</p>
            <p className="text-xs text-muted-foreground mt-1">Add members manually or upload a CSV</p>
          </CardContent>
        </Card>
      ) : (
        <div className="border border-border/50 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-3 font-medium">Name</th>
                <th className="text-left p-3 font-medium">Email</th>
                <th className="text-left p-3 font-medium">Role</th>
                <th className="text-left p-3 font-medium">Region</th>
                <th className="text-left p-3 font-medium">Team</th>
                <th className="text-right p-3 font-medium">Hourly Rate</th>
                <th className="text-right p-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.map((m: any) => (
                <tr key={m.id} className="border-t border-border/30 hover:bg-muted/20">
                  <td className="p-3 font-medium">{m.name}</td>
                  <td className="p-3 text-muted-foreground">{m.email}</td>
                  <td className="p-3"><Badge variant="outline">{m.role}</Badge></td>
                  <td className="p-3"><Badge variant="outline" className="bg-blue-500/10 text-primary border-blue-500/20">{m.region}</Badge></td>
                  <td className="p-3">{m.team || "—"}</td>
                  <td className="p-3 text-right font-mono">${m.hourlyRate || 0}/hr</td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => {
                        setEditMember(m);
                        setForm({ name: m.name, email: m.email, role: m.role, region: m.region, team: m.team || "", hourlyRate: String(m.hourlyRate || 0), startDate: "" });
                      }}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-red-400" onClick={() => {
                        if (confirm(`Remove ${m.name}?`)) removeMember.mutate({ id: m.id });
                      }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Member Dialog */}
      <Dialog open={showAddDialog || !!editMember} onOpenChange={(open) => { if (!open) { setShowAddDialog(false); setEditMember(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editMember ? "Edit Team Member" : "Add Team Member"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Name *</label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Email *</label>
                <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="email@company.com" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Role</label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DEFAULT_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Region</label>
                <Select value={form.region} onValueChange={(v) => setForm({ ...form, region: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DEFAULT_REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Team</label>
                <Input value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value })} placeholder="Alpha, Bravo, etc." />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Hourly Rate ($)</label>
                <Input type="number" value={form.hourlyRate} onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })} placeholder="0" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddDialog(false); setEditMember(null); }}>Cancel</Button>
            <Button onClick={editMember ? handleUpdateMember : handleAddMember} disabled={!form.name || !form.email || addMember.isPending || updateMember.isPending}>
              {(addMember.isPending || updateMember.isPending) && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editMember ? "Update" : "Add Member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CSV Preview Dialog */}
      <Dialog open={showCsvDialog} onOpenChange={setShowCsvDialog}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-400" />
              CSV Import Preview
            </DialogTitle>
          </DialogHeader>
          {csvErrors.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
              <p className="text-sm font-medium text-amber-400 flex items-center gap-1"><AlertTriangle className="h-4 w-4" /> Warnings</p>
              {csvErrors.map((e, i) => <p key={i} className="text-xs text-amber-400/70 mt-1">{e}</p>)}
            </div>
          )}
          {csvData.length > 0 && (
            <>
              <div className="border border-border/50 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left p-2 font-medium">Name</th>
                      <th className="text-left p-2 font-medium">Email</th>
                      <th className="text-left p-2 font-medium">Role</th>
                      <th className="text-left p-2 font-medium">Region</th>
                      <th className="text-left p-2 font-medium">Team</th>
                      <th className="text-right p-2 font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvData.slice(0, 50).map((r, i) => (
                      <tr key={i} className="border-t border-border/30">
                        <td className="p-2">{r.name}</td>
                        <td className="p-2 text-muted-foreground">{r.email}</td>
                        <td className="p-2">{r.role}</td>
                        <td className="p-2">{r.region}</td>
                        <td className="p-2">{r.team}</td>
                        <td className="p-2 text-right font-mono">${r.hourlyRate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {csvData.length > 50 && <p className="text-xs text-muted-foreground">Showing first 50 of {csvData.length} rows</p>}
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCsvDialog(false)}>Cancel</Button>
            <Button onClick={handleBulkImport} disabled={csvData.length === 0 || bulkImport.isPending}>
              {bulkImport.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Import {csvData.length} Members
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
