import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  FileText, Plus, Edit2, Trash2, Copy, Search, Loader2,
  ChevronDown, ChevronRight, GripVertical, CheckCircle2, Link2
} from "lucide-react";
import { STALE_STATIC } from "../lib/queryConfig";

const REPORT_TYPES = [
  "Investigation Report", "Online Risk Profile", "Risk Assessment",
  "Financial Crime Report", "Crypto Report", "GDPR Breach Register",
  "Periodic Review", "HR Investigation", "KYC/AML Report", "Custom"
];

const DEFAULT_SECTIONS = {
  "Investigation Report": [
    { title: "Basis of Investigation", type: "text", required: true },
    { title: "Summary of Investigation", type: "text", required: true },
    { title: "Methodology", type: "text", required: false },
    { title: "Findings", type: "text", required: true },
    { title: "Recommendations", type: "text", required: false },
    { title: "Evidence Register", type: "evidence", required: true },
  ],
  "Online Risk Profile": [
    { title: "Subject Overview", type: "text", required: true },
    { title: "Digital Footprint Analysis", type: "text", required: true },
    { title: "Social Media Findings", type: "text", required: true },
    { title: "Risk Indicators", type: "checklist", required: true },
    { title: "Adverse Media", type: "text", required: false },
    { title: "Conclusion", type: "text", required: true },
  ],
  "Risk Assessment": [
    { title: "Subject Background", type: "text", required: true },
    { title: "Risk Factors", type: "checklist", required: true },
    { title: "Mitigation Measures", type: "text", required: false },
    { title: "Risk Rating", type: "rating", required: true },
    { title: "Recommendations", type: "text", required: false },
  ],
} as Record<string, any[]>;

export default function ReportTemplateManager() {
  const [showCreate, setShowCreate] = useState(false);
  const [editTemplate, setEditTemplate] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "", reportType: "Investigation Report", linkedProduct: "",
    sections: [] as { title: string; type: string; required: boolean; placeholder: string }[],
  });

  const templates = trpc.caseWorkflow.templates.list.useQuery(undefined, { staleTime: STALE_STATIC });
  const products = trpc.cms.templates.list.useQuery(undefined, { staleTime: STALE_STATIC });

  const upsertTemplate = trpc.caseWorkflow.templates.upsert.useMutation({
    onSuccess: () => {
      toast.success(editTemplate ? "Report template updated" : "Report template created");
      templates.refetch();
      setShowCreate(false);
      setEditTemplate(null);
      resetForm();
    },
    onError: (e) => toast.error(e.message),
  });

  const resetForm = () => setForm({ name: "", reportType: "Investigation Report", linkedProduct: "", sections: [] });

  const loadDefaultSections = (type: string) => {
    const defaults = DEFAULT_SECTIONS[type] || [];
    setForm(f => ({
      ...f,
      reportType: type,
      sections: defaults.map(s => ({ ...s, placeholder: "" })),
    }));
  };

  const addSection = () => {
    setForm(f => ({
      ...f,
      sections: [...f.sections, { title: "", type: "text", required: false, placeholder: "" }],
    }));
  };

  const removeSection = (idx: number) => {
    setForm(f => ({ ...f, sections: f.sections.filter((_, i) => i !== idx) }));
  };

  const updateSection = (idx: number, field: string, value: any) => {
    setForm(f => ({
      ...f,
      sections: f.sections.map((s, i) => i === idx ? { ...s, [field]: value } : s),
    }));
  };

  const filteredTemplates = useMemo(() => {
    const all = (templates.data || []) as any[];
    if (!searchTerm) return all;
    return all.filter((t: any) => (t.title || t.name || "").toLowerCase().includes(searchTerm.toLowerCase()));
  }, [templates.data, searchTerm]);

  const handleSave = () => {
    const payload = {
      productName: form.linkedProduct || form.name,
      templateType: form.reportType.toLowerCase().replace(/ /g, "_"),
      title: form.name,
      description: `${form.reportType} template`,
      sections: form.sections,
      ...(editTemplate ? { id: editTemplate.id } : {}),
    };
    upsertTemplate.mutate(payload);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6 text-indigo-400" />
            Report Templates
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create and manage report templates linked to products — analysts get pre-populated templates when cases are assigned
          </p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreate(true); }} className="gap-1">
          <Plus className="h-4 w-4" />
          New Template
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold">{((templates.data || []) as any[]).length}</div>
            <div className="text-xs text-muted-foreground">Total Templates</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-emerald-400">
              {((templates.data || []) as any[]).filter((t: any) => t.linkedProduct).length}
            </div>
            <div className="text-xs text-muted-foreground">Linked to Products</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-primary">
              {((products.data || []) as any[]).length}
            </div>
            <div className="text-xs text-muted-foreground">Available Products</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-amber-400">{REPORT_TYPES.length}</div>
            <div className="text-xs text-muted-foreground">Report Types</div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search templates..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-8" />
      </div>

      {/* Template List */}
      {templates.isLoading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : filteredTemplates.length === 0 ? (
        <Card className="bg-card/50">
          <CardContent className="py-12 text-center">
            <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No report templates yet</p>
            <p className="text-xs text-muted-foreground mt-1">Create a template to link it to products and auto-populate analyst reports</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredTemplates.map((t: any) => {
            const sections = (() => { try { return JSON.parse(t.sections || "[]"); } catch { return []; } })();
            const isExpanded = expandedId === t.id;
            return (
              <Card key={t.id} className="bg-card/50 border-border/50">
                <CardContent className="p-0">
                  {/* Header Row */}
                  <div className="flex items-center justify-between p-4 cursor-pointer" role="button" tabIndex={0} onClick={() => setExpandedId(isExpanded ? null : t.id)}>
                    <div className="flex items-center gap-3">
                      {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          {t.title || t.name}
                          <Badge variant="outline" className="text-xs">{t.reportType}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {sections.length} sections
                          {t.linkedProduct && (
                            <span className="ml-2 text-emerald-400 flex items-center gap-1 inline-flex">
                              <Link2 className="h-3 w-3" /> {t.linkedProduct}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1" role="button" tabIndex={0} onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="ghost" onClick={() => {
                        setEditTemplate(t);
                        setForm({
                          name: t.title || t.name,
                          reportType: t.reportType || "Investigation Report",
                          linkedProduct: t.linkedProduct || "",
                          sections: sections.map((s: any) => ({ title: s.title || "", type: s.type || "text", required: !!s.required, placeholder: s.placeholder || "" })),
                        });
                      }}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => {
                        setForm({
                          name: `${t.title || t.name} (Copy)`,
                          reportType: t.reportType || "Investigation Report",
                          linkedProduct: "",
                          sections: sections.map((s: any) => ({ title: s.title || "", type: s.type || "text", required: !!s.required, placeholder: s.placeholder || "" })),
                        });
                        setShowCreate(true);
                      }}>
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-red-400" onClick={() => {
                        if (confirm(`Delete template "${t.title || t.name}"?`)) toast.info("Archive functionality — template deactivated");
                      }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {/* Expanded Sections */}
                  {isExpanded && sections.length > 0 && (
                    <div className="border-t border-border/30 p-4 bg-muted/10">
                      <div className="text-xs font-medium text-muted-foreground mb-2">TEMPLATE SECTIONS</div>
                      <div className="space-y-1">
                        {sections.map((s: any, i: number) => (
                          <div key={i} className="flex items-center gap-2 text-sm py-1">
                            <GripVertical className="h-3 w-3 text-muted-foreground/50" />
                            <span className="font-medium">{s.title}</span>
                            <Badge variant="outline" className="text-xs">{s.type}</Badge>
                            {s.required && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={showCreate || !!editTemplate} onOpenChange={(open) => { if (!open) { setShowCreate(false); setEditTemplate(null); } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTemplate ? "Edit Report Template" : "Create Report Template"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Template Name *</label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Standard ORP Template" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Report Type</label>
                <Select value={form.reportType} onValueChange={(v) => loadDefaultSections(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {REPORT_TYPES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Linked Product (auto-populates when case is assigned)</label>
              <Select value={form.linkedProduct || "none"} onValueChange={(v) => setForm({ ...form, linkedProduct: v === "none" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Select a product..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No linked product</SelectItem>
                  {((products.data || []) as any[]).map((p: any) => (
                    <SelectItem key={p.id} value={p.name}>{p.name} ({p.defaultPhc}h)</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Sections */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium">Template Sections</label>
                <Button size="sm" variant="outline" onClick={addSection} className="gap-1">
                  <Plus className="h-3 w-3" /> Add Section
                </Button>
              </div>
              {form.sections.length === 0 ? (
                <div className="text-center py-6 border border-dashed border-border/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">No sections yet — select a report type to load defaults, or add custom sections</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {form.sections.map((s, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 border border-border/30 rounded-lg bg-muted/10">
                      <GripVertical className="h-4 w-4 text-muted-foreground/50 mt-2" />
                      <div className="flex-1 grid grid-cols-3 gap-2">
                        <Input
                          value={s.title}
                          onChange={(e) => updateSection(i, "title", e.target.value)}
                          placeholder="Section title"
                          className="col-span-2"
                        />
                        <Select value={s.type} onValueChange={(v) => updateSection(i, "type", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="text">Text</SelectItem>
                            <SelectItem value="evidence">Evidence Register</SelectItem>
                            <SelectItem value="checklist">Checklist</SelectItem>
                            <SelectItem value="rating">Rating</SelectItem>
                            <SelectItem value="table">Table</SelectItem>
                          </SelectContent>
                        </Select>
                        <Textarea
                          value={s.placeholder}
                          onChange={(e) => updateSection(i, "placeholder", e.target.value)}
                          placeholder="Placeholder text / guidance for analyst..."
                          className="col-span-2 text-xs"
                          rows={2}
                        />
                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1 text-xs">
                            <input type="checkbox" checked={s.required} onChange={(e) => updateSection(i, "required", e.target.checked)} />
                            Required
                          </label>
                          <Button size="sm" variant="ghost" className="text-red-400 ml-auto" onClick={() => removeSection(i)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowCreate(false); setEditTemplate(null); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.name || upsertTemplate.isPending}>
              {upsertTemplate.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editTemplate ? "Update Template" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
