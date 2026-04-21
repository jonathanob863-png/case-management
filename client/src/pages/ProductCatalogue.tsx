import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Package, Plus, Edit3, Trash2, Search, Filter, Clock,
  ArrowUpDown, ChevronDown, ChevronUp, BarChart2, Layers, Users, Globe, Copy
} from "lucide-react";
import { STALE_STATIC } from "../lib/queryConfig";

const CATEGORY_COLORS: Record<string, string> = {
  Monitoring: "bg-blue-500/20 text-primary border-blue-500/30",
  DDRS: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  Investigations: "bg-red-500/20 text-red-400 border-red-500/30",
  ORP: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  Admin: "bg-muted/20 text-muted-foreground border-border/30",
  Training: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  Legal: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  Events: "bg-pink-500/20 text-pink-400 border-pink-500/30",
  Reviews: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  Compliance: "bg-teal-500/20 text-teal-400 border-teal-500/30",
  FinCrime: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  Crypto: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  Risk: "bg-rose-500/20 text-rose-400 border-rose-500/30",
};

export default function ProductCatalogue() {
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [showDialog, setShowDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [sortField, setSortField] = useState<"name" | "defaultPhc" | "category">("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  const [filterTeam, setFilterTeam] = useState("all");

  const [form, setForm] = useState({
    name: "", category: "", description: "", defaultPhc: 0, reviewPhc: 0,
    slaNormalPri: "", slaHiPri: "", teamName: "",
  });

  const { data: products = [], isLoading, refetch } = trpc.cms.templates.list.useQuery(undefined, { staleTime: STALE_STATIC });

  const createMut = trpc.cms.templates.create.useMutation({
    onSuccess: () => { toast.success("Product added"); setShowDialog(false); resetForm(); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });
  const updateMut = trpc.cms.templates.update.useMutation({
    onSuccess: () => { toast.success("Product updated"); setShowDialog(false); setEditingProduct(null); resetForm(); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });

  const resetForm = () => setForm({ name: "", category: "", description: "", defaultPhc: 0, reviewPhc: 0, slaNormalPri: "", slaHiPri: "", teamName: "" });

  const openEdit = (p: any) => {
    setForm({
      name: p.name, category: p.category || "", description: p.description || "",
      defaultPhc: p.defaultPhc || 0, reviewPhc: p.reviewPhc || 0,
      slaNormalPri: p.slaNormalPri || "", slaHiPri: p.slaHiPri || "",
      teamName: p.teamName || "",
    });
    setEditingProduct(p);
    setShowDialog(true);
  };

  const handleSubmit = () => {
    if (!form.name.trim()) { toast.error("Product name required"); return; }
    if (editingProduct) {
      updateMut.mutate({ id: editingProduct.id, ...form });
    } else {
      createMut.mutate({ name: form.name, category: form.category, description: form.description, defaultPhc: form.defaultPhc, reviewPhc: form.reviewPhc, slaNormalPri: form.slaNormalPri, slaHiPri: form.slaHiPri });
    }
  };

  // Derived data
  const categories = useMemo(() => {
    const cats = new Set<string>();
    (products as any[]).forEach((p: any) => { if (p.category) cats.add(p.category); });
    return Array.from(cats).sort();
  }, [products]);

  const teams = useMemo(() => {
    const t = new Set<string>();
    (products as any[]).forEach((p: any) => { if (p.teamName) t.add(p.teamName); });
    return Array.from(t).sort();
  }, [products]);

  const duplicateForTeam = (p: any) => {
    const teamName = prompt("Enter team name to duplicate this product for:");
    if (!teamName) return;
    createMut.mutate({
      name: `${p.name}`,
      category: p.category || "",
      description: `Inherited from global catalogue. ${p.description || ""}`,
      defaultPhc: p.defaultPhc || 0,
      reviewPhc: p.reviewPhc || 0,
      slaNormalPri: p.slaNormalPri || "",
      slaHiPri: p.slaHiPri || "",
    });
  };

  const filtered = useMemo(() => {
    let list = [...(products as any[])];
    if (search) {
      const s = search.toLowerCase();
      list = list.filter((p: any) => p.name.toLowerCase().includes(s) || (p.category || "").toLowerCase().includes(s));
    }
    if (filterCategory !== "all") {
      list = list.filter((p: any) => p.category === filterCategory);
    }
    if (filterTeam !== "all") {
      if (filterTeam === "global") {
        list = list.filter((p: any) => !p.teamName);
      } else {
        list = list.filter((p: any) => p.teamName === filterTeam || !p.teamName);
      }
    }
    list.sort((a: any, b: any) => {
      const aVal = a[sortField] || "";
      const bVal = b[sortField] || "";
      const cmp = typeof aVal === "number" ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [products, search, filterCategory, sortField, sortDir]);

  const stats = useMemo(() => {
    const byCategory: Record<string, { count: number; totalHours: number }> = {};
    (products as any[]).forEach((p: any) => {
      const cat = p.category || "Uncategorised";
      if (!byCategory[cat]) byCategory[cat] = { count: 0, totalHours: 0 };
      byCategory[cat].count++;
      byCategory[cat].totalHours += (p.defaultPhc || 0) + (p.reviewPhc || 0);
    });
    return byCategory;
  }, [products]);

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("asc"); }
  };

  const SortIcon = ({ field }: { field: typeof sortField }) => (
    sortField === field ? (sortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-40" />
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="bg-background/80 border-b border-border/50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Package className="w-6 h-6 text-emerald-400" />
              Product Catalogue
            </h1>
            <p className="text-sm text-muted-foreground mt-1">{(products as any[]).length} products across {categories.length} categories — default hours and SLA targets</p>
          </div>
          <Button onClick={() => { resetForm(); setEditingProduct(null); setShowDialog(true); }} className="bg-emerald-600 hover:bg-emerald-700 gap-1.5">
            <Plus className="w-4 h-4" /> Add Product
          </Button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mt-4 flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products..."
              className="pl-9 bg-card/50 border-border text-foreground h-9" />
          </div>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="w-44 h-9 bg-card/50 border-border text-foreground">
              <Filter className="w-3 h-3 mr-1" /><SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterTeam} onValueChange={setFilterTeam}>
            <SelectTrigger className="w-44 h-9 bg-card/50 border-border text-foreground">
              <Users className="w-3 h-3 mr-1" /><SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Teams</SelectItem>
              <SelectItem value="global">Global (Default)</SelectItem>
              {teams.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex gap-1 bg-card/50 rounded-lg p-0.5 border border-border">
            <button onClick={() => setViewMode("table")} className={`px-2.5 py-1 rounded text-xs ${viewMode === "table" ? "bg-muted text-foreground" : "text-muted-foreground"}`}>Table</button>
            <button onClick={() => setViewMode("cards")} className={`px-2.5 py-1 rounded text-xs ${viewMode === "cards" ? "bg-muted text-foreground" : "text-muted-foreground"}`}>Cards</button>
          </div>
        </div>
      </div>

      <div className="p-6">
        {/* Stats bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-6">
          {Object.entries(stats).sort(([, a], [, b]) => b.count - a.count).slice(0, 7).map(([cat, s]) => (
            <div key={cat} className="bg-card/30 border border-border/30 rounded-lg p-3 text-center">
              <Badge variant="outline" className={`text-xs mb-1 ${CATEGORY_COLORS[cat] || "border-border text-muted-foreground"}`}>{cat}</Badge>
              <div className="text-lg font-bold text-foreground">{s.count}</div>
              <div className="text-xs text-muted-foreground">{s.totalHours.toFixed(1)} hrs total</div>
            </div>
          ))}
        </div>

        {isLoading ? (
          <div className="text-center py-20 text-muted-foreground">Loading products...</div>
        ) : viewMode === "table" ? (
          /* Table View */
          <div className="bg-card/20 border border-border/30 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-card/50 text-muted-foreground text-xs uppercase tracking-wider">
                  <th className="px-4 py-3 text-left cursor-pointer select-none" onClick={() => toggleSort("name")}>
                    <span className="flex items-center gap-1">Product <SortIcon field="name" /></span>
                  </th>
                  <th className="px-4 py-3 text-left cursor-pointer select-none" onClick={() => toggleSort("category")}>
                    <span className="flex items-center gap-1">Category <SortIcon field="category" /></span>
                  </th>
                  <th className="px-4 py-3 text-center cursor-pointer select-none" onClick={() => toggleSort("defaultPhc")}>
                    <span className="flex items-center gap-1 justify-center">PHC (hrs) <SortIcon field="defaultPhc" /></span>
                  </th>
                  <th className="px-4 py-3 text-center">Review (hrs)</th>
                  <th className="px-4 py-3 text-center">Total (hrs)</th>
                  <th className="px-4 py-3 text-center">SLA Normal</th>
                  <th className="px-4 py-3 text-center">SLA High</th>
                  <th className="px-4 py-3 text-center">Team</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p: any, i: number) => (
                  <tr key={p.id} className={`border-t border-border/20 hover:bg-card/20 ${i % 2 === 0 ? "" : "bg-card/10"}`}>
                    <td className="px-4 py-2.5 font-medium text-foreground">{p.name}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline" className={`text-xs ${CATEGORY_COLORS[p.category] || "border-border text-muted-foreground"}`}>{p.category || "—"}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-center text-foreground">{p.defaultPhc || 0}</td>
                    <td className="px-4 py-2.5 text-center text-foreground">{p.reviewPhc || 0}</td>
                    <td className="px-4 py-2.5 text-center font-medium text-foreground">{((p.defaultPhc || 0) + (p.reviewPhc || 0)).toFixed(1)}</td>
                    <td className="px-4 py-2.5 text-center text-muted-foreground text-xs">{p.slaNormalPri || "—"}</td>
                    <td className="px-4 py-2.5 text-center text-muted-foreground text-xs">{p.slaHiPri || "—"}</td>
                    <td className="px-4 py-2.5">
                      {p.teamName ? (
                        <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-primary border-blue-500/30">
                          <Users className="w-2.5 h-2.5 mr-0.5" />{p.teamName}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] bg-zinc-500/10 text-muted-foreground border-zinc-500/30">
                          <Globe className="w-2.5 h-2.5 mr-0.5" />Global
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-0.5">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground" onClick={() => openEdit(p)} title="Edit">
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-primary" onClick={() => duplicateForTeam(p)} title="Duplicate for team">
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <div className="text-center py-10 text-muted-foreground">No products match your filters</div>}
          </div>
        ) : (
          /* Cards View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.map((p: any) => (
              <div key={p.id} className="bg-card/30 border border-border/30 rounded-lg p-4 hover:border-border/50 transition-colors">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-medium text-foreground text-sm leading-tight flex-1">{p.name}</h3>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground ml-2" onClick={() => openEdit(p)}>
                    <Edit3 className="w-3 h-3" />
                  </Button>
                </div>
                <Badge variant="outline" className={`text-xs mb-3 ${CATEGORY_COLORS[p.category] || "border-border text-muted-foreground"}`}>{p.category || "—"}</Badge>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-xs text-muted-foreground">PHC</div>
                    <div className="text-sm font-semibold text-foreground">{p.defaultPhc || 0}h</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Review</div>
                    <div className="text-sm font-semibold text-foreground">{p.reviewPhc || 0}h</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Total</div>
                    <div className="text-sm font-semibold text-emerald-400">{((p.defaultPhc || 0) + (p.reviewPhc || 0)).toFixed(1)}h</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={v => { if (!v) { setShowDialog(false); setEditingProduct(null); resetForm(); } }}>
        <DialogContent className="bg-background border-border text-foreground max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Edit Product" : "Add New Product"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Product Name *</label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Online Risk Profile (Complex)" className="bg-card border-border text-foreground" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Category</label>
                <Input value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                  placeholder="e.g. Investigations" className="bg-card border-border text-foreground" list="cat-list" />
                <datalist id="cat-list">
                  {categories.map(c => <option key={c} value={c} />)}
                </datalist>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Description</label>
                <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Optional description" className="bg-card border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Default PHC (hours)</label>
                <Input type="number" step="0.1" value={form.defaultPhc} onChange={e => setForm(f => ({ ...f, defaultPhc: parseFloat(e.target.value) || 0 }))}
                  className="bg-card border-border text-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Review Hours</label>
                <Input type="number" step="0.1" value={form.reviewPhc} onChange={e => setForm(f => ({ ...f, reviewPhc: parseFloat(e.target.value) || 0 }))}
                  className="bg-card border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">SLA (Normal Priority)</label>
                <Input value={form.slaNormalPri} onChange={e => setForm(f => ({ ...f, slaNormalPri: e.target.value }))}
                  placeholder="e.g. 5 business days" className="bg-card border-border text-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">SLA (High Priority)</label>
                <Input value={form.slaHiPri} onChange={e => setForm(f => ({ ...f, slaHiPri: e.target.value }))}
                  placeholder="e.g. 2 business days" className="bg-card border-border text-foreground" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Team (leave blank for Global)</label>
              <Input value={form.teamName} onChange={e => setForm(f => ({ ...f, teamName: e.target.value }))}
                placeholder="e.g. EMEA Investigations" className="bg-card border-border text-foreground"
                list="team-list" />
              <datalist id="team-list">
                {teams.map(t => <option key={t} value={t} />)}
              </datalist>
              <p className="text-[10px] text-muted-foreground mt-1">Global products are inherited by all teams. Team-specific products override or extend the global catalogue.</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => { setShowDialog(false); setEditingProduct(null); resetForm(); }}
                className="border-border text-foreground">Cancel</Button>
              <Button onClick={handleSubmit} className="bg-emerald-600 hover:bg-emerald-700"
                disabled={createMut.isPending || updateMut.isPending}>
                {editingProduct ? "Save Changes" : "Add Product"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
