import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { BookOpen, Search, Plus, ExternalLink, Trash2, Bot, Loader2 } from "lucide-react";
import { Streamdown } from "streamdown";

const CATEGORIES = ["Monitoring","Investigation","Onboarding","Case Management","Reporting","Tools","Compliance","General"];

export default function SopBot() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ title: "", category: "", content: "", tags: "", driveUrl: "", version: "", owner: "" });

  const { data: sops, refetch } = trpc.sop.list.useQuery({ search: search || undefined, category: category === "all" ? undefined : category });
  const createMut = trpc.sop.create.useMutation({ onSuccess: () => { refetch(); setAddOpen(false); setForm({ title: "", category: "", content: "", tags: "", driveUrl: "", version: "", owner: "" }); toast.success("SOP added"); } });
  const deleteMut = trpc.sop.delete.useMutation({ onSuccess: () => { refetch(); toast.success("SOP removed"); } });
  const askMut = trpc.sop.askAI.useMutation({ onSuccess: (data) => setAiAnswer(String(data.answer)) });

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
            <p className="text-xs text-muted-foreground">Search and query IIC standard operating procedures</p>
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
          <Input placeholder="Ask a question about IIC procedures..." value={aiQuestion} onChange={e => setAiQuestion(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAsk()} className="flex-1" />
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

      {!sops ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : sops.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No SOPs found. Add your first SOP to get started.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {sops.map(sop => (
            <div key={sop.id} className="rounded-xl p-4 flex items-start justify-between gap-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="font-semibold text-sm text-foreground">{sop.title}</span>
                  {sop.category && <Badge variant="outline" className="text-xs">{sop.category}</Badge>}
                  {sop.version && <Badge variant="secondary" className="text-xs">{sop.version}</Badge>}
                </div>
                {sop.content && <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{sop.content}</p>}
                {sop.tags && (
                  <div className="flex gap-1 flex-wrap">
                    {sop.tags.split(",").map(t => t.trim()).filter(Boolean).map(tag => (
                      <span key={tag} className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(30,144,255,0.1)", color: "#1e90ff" }}>{tag}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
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
    </div>
  );
}
