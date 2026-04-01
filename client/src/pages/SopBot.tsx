import SopDownloadButton from "@/components/SopDownloadButton";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { BookOpen, Search, Plus, ExternalLink, Trash2, Bot, Loader2, Pencil, Copy, Tag } from "lucide-react";
import { Streamdown } from "streamdown";

const CATEGORIES = ["Monitoring","Investigation","Onboarding","Case Management","Reporting","Tools","Compliance","General"];

export default function SopBot() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editSop, setEditSop] = useState<{id:number,title:string,category:string,content:string,tags:string,driveUrl:string,version:string,owner:string}|null>(null);
  const [tagFilter, setTagFilter] = useState("");
  const [form, setForm] = useState({ title: "", category: "", content: "", tags: "", driveUrl: "", version: "", owner: "" });

  const { data: sops, refetch } = trpc.sop.list.useQuery({ search: search || undefined, category: category === "all" ? undefined : category });
  const createMut = trpc.sop.create.useMutation({ onSuccess: () => { refetch(); setAddOpen(false); setForm({ title: "", category: "", content: "", tags: "", driveUrl: "", version: "", owner: "" }); toast.success("SOP added"); } });
  const deleteMut = trpc.sop.delete.useMutation({ onSuccess: () => { refetch(); toast.success("SOP removed"); } });
  const updateMut = trpc.sop.update.useMutation({ onSuccess: () => { refetch(); setEditOpen(false); setEditSop(null); toast.success("SOP updated"); } });
  const askMut = trpc.sop.askAI.useMutation({ onSuccess: (data) => setAiAnswer(String(data.answer)) });
  const resolveQueryMut = trpc.sop.aiResolveQuery.useMutation();
  const gapMut = trpc.sop.aiAnalyseGaps.useMutation();
  const [resolveQuery, setResolveQuery] = useState("");
  const [resolveResult, setResolveResult] = useState<any>(null);
  const [resolveLoading, setResolveLoading] = useState(false);
  const [gapResult, setGapResult] = useState<any>(null);
  const [gapLoading, setGapLoading] = useState(false);
  const [showAdvancedAI, setShowAdvancedAI] = useState(false);
  const handleResolve = async () => {
    setResolveLoading(true);
    try {
      const res = await resolveQueryMut.mutateAsync({ question: resolveQuery });
      setResolveResult(res);
      toast.success("Multi-step resolution complete");
    } catch { toast.error("Resolution failed"); }
    finally { setResolveLoading(false); }
  };
  const handleGapAnalysis = async () => {
    setGapLoading(true);
    try {
      const res = await gapMut.mutateAsync();
      setGapResult(res);
      toast.success("Gap analysis complete");
    } catch { toast.error("Gap analysis failed"); }
    finally { setGapLoading(false); }
  };

  const filteredSops = tagFilter ? sops?.filter(s=>s.tags?.split(",").map(t=>t.trim()).includes(tagFilter)) : sops;
  const allTags: string[] = Array.from(new Set((sops??[]).flatMap(s=>s.tags?s.tags.split(",").map(t=>t.trim()).filter(Boolean):[])));

  const handleAsk = () => {
    if (!aiQuestion.trim()) return;
    const context = sops?.slice(0, 5).map(s => `${s.title}: ${s.content ?? ""}`).join("\n\n") ?? "";
    askMut.mutate({ question: aiQuestion, context });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)" }}>
            <BookOpen className="w-5 h-5" style={{ color: "#1e90ff" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">SOP BOT</h1>
            <SopDownloadButton sopKey="sop-bot" label="Working Instructions" variant="compact" />
            <p className="text-xs text-muted-foreground">Search and query standard operating procedures</p>
          </div>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)", border: "none" }}>
              <Plus className="w-4 h-4 mr-1" /> Add SOP
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Add SOP</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <Textarea placeholder="Content / description" rows={4} value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} />
              <Input placeholder="Tags (comma separated)" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
              <Input placeholder="Google Drive URL" value={form.driveUrl} onChange={e => setForm(f => ({ ...f, driveUrl: e.target.value }))} />
              <div className="flex gap-2">
                <Input placeholder="Version (e.g. v1.2)" value={form.version} onChange={e => setForm(f => ({ ...f, version: e.target.value }))} />
                <Input placeholder="Owner" value={form.owner} onChange={e => setForm(f => ({ ...f, owner: e.target.value }))} />
              </div>
              <Button className="w-full" disabled={!form.title || createMut.isPending} onClick={() => createMut.mutate(form)}>
                {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save SOP"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-xl p-4 space-y-3" style={{ background: "rgba(156,95,255,0.08)", border: "1px solid rgba(156,95,255,0.2)" }}>
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4" style={{ color: "#9c5fff" }} />
          <span className="text-sm font-semibold" style={{ color: "#9c5fff" }}>Ask SOP BOT</span>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Ask a question about team procedures..." value={aiQuestion} onChange={e => setAiQuestion(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAsk()} className="flex-1" />
          <Button onClick={handleAsk} disabled={askMut.isPending || !aiQuestion.trim()} style={{ background: "rgba(156,95,255,0.2)", border: "1px solid rgba(156,95,255,0.3)", color: "#9c5fff" }}>
            {askMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
          </Button>
        </div>
        {aiAnswer && (
          <div className="rounded-lg p-3 text-sm" style={{ background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <Streamdown>{aiAnswer}</Streamdown>
          </div>
        )}
      </div>
      {/* Advanced AI Panel */}
      <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(30,144,255,0.2)" }}>
        <button
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold"
          style={{ background: "rgba(30,144,255,0.08)", color: "#1e90ff" }}
          onClick={() => setShowAdvancedAI(a => !a)}
        >
          <span>Advanced AI — Multi-Step Resolver & Gap Analyser</span>
          <span style={{ fontSize: 12, color: "#8b949e" }}>{showAdvancedAI ? "Hide" : "Show"}</span>
        </button>
        {showAdvancedAI && (
          <div className="p-4 space-y-4" style={{ background: "rgba(0,0,0,0.15)" }}>
            <div>
              <div className="text-xs font-semibold text-blue-400 mb-2">Multi-Step SOP Resolver</div>
              <p className="text-xs text-muted-foreground mb-3">Describe a complex operational scenario and the AI will search your SOP library, cross-reference procedures, and produce a step-by-step resolution plan.</p>
              <div className="flex gap-2">
                <input
                  value={resolveQuery}
                  onChange={e => setResolveQuery(e.target.value)}
                  placeholder="e.g. Suspicious login from foreign IP on executive account during off-hours"
                  style={{ flex: 1, background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "#e6edf3", fontSize: 13 }}
                />
                <button
                  onClick={handleResolve}
                  disabled={resolveLoading}
                  style={{ background: "rgba(30,144,255,0.2)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 8, padding: "8px 16px", color: "#1e90ff", fontWeight: 600, fontSize: 13, cursor: resolveLoading ? "not-allowed" : "pointer", opacity: resolveLoading ? 0.6 : 1 }}
                >
                  {resolveLoading ? "Resolving..." : "Resolve"}
                </button>
              </div>
              {resolveResult && (
                <div className="mt-3 rounded-lg p-3 text-sm space-y-2" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(30,144,255,0.15)" }}>
                  {resolveResult.referencedSops?.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-blue-400 mb-1">SOPs Referenced ({resolveResult.referencedSops.length}):</div>
                      <div className="flex flex-wrap gap-1">
                        {resolveResult.referencedSops.map((s: {id:number,title:string,category:string|null}, i: number) => (
                          <span key={i} className="text-xs px-2 py-0.5 rounded" style={{ background: "rgba(30,144,255,0.15)", color: "#58a6ff" }} title={s.category ?? ""}>{s.title}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {resolveResult.searchTerms?.length > 0 && (
                    <div className="text-xs" style={{color:"#8b949e"}}>Search terms used: {(resolveResult.searchTerms as string[]).join(", ")}</div>
                  )}
                  <div>
                    <div className="text-xs font-semibold text-blue-400 mb-1">Resolution Plan:</div>
                    <div className="text-xs text-muted-foreground whitespace-pre-wrap">{resolveResult.answer}</div>
                  </div>
                </div>
              )}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 16 }}>
              <div className="text-xs font-semibold text-purple-400 mb-2">SOP Library Gap Analyser</div>
              <p className="text-xs text-muted-foreground mb-3">Scan your entire SOP library to identify coverage gaps, outdated procedures, and recommended new SOPs.</p>
              <button
                onClick={handleGapAnalysis}
                disabled={gapLoading}
                style={{ background: "rgba(88,28,135,0.3)", border: "1px solid rgba(88,28,135,0.5)", borderRadius: 8, padding: "8px 16px", color: "#c084fc", fontWeight: 600, fontSize: 13, cursor: gapLoading ? "not-allowed" : "pointer", opacity: gapLoading ? 0.6 : 1 }}
              >
                {gapLoading ? "Analysing..." : "Analyse Gaps"}
              </button>
              {gapResult && (
                <div className="mt-3 rounded-lg p-3 text-sm" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(88,28,135,0.15)" }}>
                  <div className="text-xs text-muted-foreground mb-2">Analysed {gapResult.sopCount} SOPs</div>
                  <div className="text-xs text-muted-foreground whitespace-pre-wrap">{gapResult.analysis}</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search SOPs..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {allTags.length>0 && (
        <div className="flex gap-1.5 flex-wrap items-center">
          <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0"/>
          {tagFilter && <button onClick={()=>setTagFilter("")} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground hover:text-foreground">✕ Clear</button>}
          {allTags.map(tag=>(
            <button key={tag} onClick={()=>setTagFilter(tagFilter===tag?"":tag)} className="text-xs px-2 py-0.5 rounded-full transition-colors" style={{background:tagFilter===tag?"rgba(30,144,255,0.25)":"rgba(30,144,255,0.08)",color:"#1e90ff",border:`1px solid ${tagFilter===tag?"rgba(30,144,255,0.5)":"transparent"}`}}>{tag}</button>
          ))}
        </div>
      )}

      {!sops ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : sops.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No SOPs found. Add your first SOP to get started.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {(filteredSops??[]).map(sop => (
            <div key={sop.id} className="rounded-xl p-4 flex items-start justify-between gap-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="font-semibold text-sm text-foreground">{sop.title}</span>
                  {sop.category && <Badge variant="outline" className="text-xs">{sop.category}</Badge>}
                  {sop.version && <Badge variant="secondary" className="text-xs">{sop.version}</Badge>}
                  {sop.owner && <span className="text-xs text-muted-foreground">{sop.owner}</span>}
                  {sop.updatedAt && <span className="text-xs text-muted-foreground">Updated {new Date(sop.updatedAt).toLocaleDateString()}</span>}
                </div>
                {sop.content && <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{sop.content}</p>}
                {sop.tags && (
                  <div className="flex gap-1 flex-wrap">
                    {sop.tags.split(",").map(t => t.trim()).filter(Boolean).map(tag => (
                      <button key={tag} onClick={()=>setTagFilter(tf=>tf===tag?"":tag)} className="text-xs px-2 py-0.5 rounded-full transition-colors" style={{ background: tagFilter===tag?"rgba(30,144,255,0.25)":"rgba(30,144,255,0.1)", color: "#1e90ff" }}>{tag}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Copy content" onClick={()=>{navigator.clipboard.writeText(sop.content??sop.title);toast.success("Copied");}}>
                  <Copy className="w-3.5 h-3.5" />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Edit SOP" onClick={()=>{setEditSop({id:sop.id,title:sop.title,category:sop.category??"",content:sop.content??"",tags:sop.tags??"",driveUrl:sop.driveUrl??"",version:sop.version??"",owner:sop.owner??""});setEditOpen(true);}}>
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                {sop.driveUrl && (
                  <a href={sop.driveUrl} target="_blank" rel="noreferrer">
                    <Button size="icon" variant="ghost" className="h-8 w-8"><ExternalLink className="w-3.5 h-3.5" /></Button>
                  </a>
                )}
                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteMut.mutate({ id: sop.id })}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {/* Edit SOP Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit SOP</DialogTitle></DialogHeader>
          {editSop && (
            <div className="space-y-3">
              <Input placeholder="Title *" value={editSop.title} onChange={e=>setEditSop(s=>s?{...s,title:e.target.value}:s)}/>
              <Select value={editSop.category} onValueChange={v=>setEditSop(s=>s?{...s,category:v}:s)}>
                <SelectTrigger><SelectValue placeholder="Category"/></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <Textarea placeholder="Content" rows={5} value={editSop.content} onChange={e=>setEditSop(s=>s?{...s,content:e.target.value}:s)}/>
              <Input placeholder="Tags (comma separated)" value={editSop.tags} onChange={e=>setEditSop(s=>s?{...s,tags:e.target.value}:s)}/>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Version" value={editSop.version} onChange={e=>setEditSop(s=>s?{...s,version:e.target.value}:s)}/>
                <Input placeholder="Owner" value={editSop.owner} onChange={e=>setEditSop(s=>s?{...s,owner:e.target.value}:s)}/>
              </div>
              <Input placeholder="Google Drive URL" value={editSop.driveUrl} onChange={e=>setEditSop(s=>s?{...s,driveUrl:e.target.value}:s)}/>
              <Button className="w-full" disabled={!editSop.title||updateMut.isPending} onClick={()=>updateMut.mutate({id:editSop.id,title:editSop.title,category:editSop.category||undefined,content:editSop.content||undefined,tags:editSop.tags||undefined,driveUrl:editSop.driveUrl||undefined,version:editSop.version||undefined,owner:editSop.owner||undefined})}>
                {updateMut.isPending?<Loader2 className="w-4 h-4 animate-spin"/>:"Save Changes"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
