import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { GraduationCap, Plus, Loader2, ChevronDown, ChevronRight, ExternalLink } from "lucide-react";

const CURRICULUM: { week: number; title: string; topics: { name: string; link?: string }[] }[] = [
  { week: 1, title: "IIC Orientation & Overview", topics: [{ name: "IIC Team Overview & Structure" }, { name: "IIC Tools & Systems Introduction" }, { name: "Workplace Safety & Security Policies" }, { name: "Metamate Introduction" }] },
  { week: 2, title: "Monitoring Fundamentals", topics: [{ name: "Monitoring Searches Tool" }, { name: "Global Monitor Overview" }, { name: "Escalation Procedures" }, { name: "Platform Policies Overview" }] },
  { week: 3, title: "Case Management", topics: [{ name: "IIC Case Management System" }, { name: "Case Creation & Assignment" }, { name: "Case Documentation Standards" }, { name: "DDRS Introduction" }] },
  { week: 4, title: "Investigation Techniques", topics: [{ name: "Open Source Research (OSINT)" }, { name: "Online Risk Profile Tool" }, { name: "ERA (Entity Risk Assessment)" }, { name: "TRA (Threat Risk Assessment)" }] },
  { week: 5, title: "Reporting", topics: [{ name: "Investigation Report Builder" }, { name: "Report Writing Standards" }, { name: "Reports Dashboard" }, { name: "Google Docs Export Workflow" }] },
  { week: 6, title: "Intelligence Products", topics: [{ name: "SureView Platform" }, { name: "PT/BOLO Processes" }, { name: "Intelligence Cycle Overview" }, { name: "Source Evaluation" }] },
  { week: 7, title: "GSII & IIC Products", topics: [{ name: "GSII Overview" }, { name: "IIC Product Suite" }, { name: "Cross-functional Workflows" }, { name: "Stakeholder Engagement" }] },
  { week: 8, title: "Advanced Monitoring", topics: [{ name: "Advanced Search Operators" }, { name: "Multi-platform Monitoring" }, { name: "Trend Analysis" }, { name: "Monitoring Scorecard" }] },
  { week: 9, title: "Quality & Compliance", topics: [{ name: "QC Standards & Processes" }, { name: "Compliance Requirements" }, { name: "Data Handling Policies" }, { name: "Audit Procedures" }] },
  { week: 10, title: "Training & Development", topics: [{ name: "T&D Task Dashboard" }, { name: "SOP BOT Usage" }, { name: "Knowledge Management" }, { name: "Training Documentation" }] },
  { week: 11, title: "Practical Application", topics: [{ name: "Supervised Case Work" }, { name: "Mentorship Sessions" }, { name: "Peer Review Process" }, { name: "Feedback & Improvement" }] },
  { week: 12, title: "Advanced Topics", topics: [{ name: "Complex Investigation Methods" }, { name: "Cross-team Collaboration" }, { name: "Escalation to Law Enforcement" }, { name: "Legal & Privacy Considerations" }] },
  { week: 13, title: "Graduation & Sign-off", topics: [{ name: "Final Assessment" }, { name: "Competency Sign-off" }, { name: "Ongoing Learning Plan" }, { name: "Team Integration Complete" }] },
];

export default function Onboarding() {
  const [selectedHire, setSelectedHire] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [expandedWeeks, setExpandedWeeks] = useState<Set<number>>(new Set([1]));
  const [newHire, setNewHire] = useState({ name: "", email: "", startDate: "", manager: "Jonathan" });

  const { data: hires, refetch } = trpc.onboarding.listTrainees.useQuery();
  const { data: progress } = trpc.onboarding.getProgress.useQuery({ traineeId: selectedHire! }, { enabled: !!selectedHire });
  const createMut = trpc.onboarding.createTrainee.useMutation({ onSuccess: () => { refetch(); setAddOpen(false); setNewHire({ name: "", email: "", startDate: "", manager: "Jonathan" }); toast.success("New hire added"); } });
  const updateProgressMut = trpc.onboarding.updateProgress.useMutation({ onSuccess: () => {} });

  const toggleWeek = (week: number) => {
    setExpandedWeeks(prev => {
      const next = new Set(prev);
      next.has(week) ? next.delete(week) : next.add(week);
      return next;
    });
  };

  const completedItems = progress?.filter(p => p.status === "completed").length ?? 0;
  const totalItems = CURRICULUM.reduce((sum, w) => sum + w.topics.length, 0);
  const progressPct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const isCompleted = (week: number, topicIndex: number) => {
    return progress?.some(p => p.week === week && p.day === topicIndex + 1 && p.status === "completed") ?? false;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(46,213,115,0.15)", border: "1px solid rgba(46,213,115,0.3)" }}>
            <GraduationCap className="w-5 h-5" style={{ color: "#2ed573" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">IIC New Hire Onboarding Portal</h1>
            <p className="text-xs text-muted-foreground">13-week IIC curriculum tracker</p>
          </div>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" style={{ background: "linear-gradient(135deg,#2ed573,#1e90ff)", border: "none" }}>
              <Plus className="w-4 h-4 mr-1" /> Add New Hire
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Add New Hire</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Full name *" value={newHire.name} onChange={e => setNewHire(f => ({ ...f, name: e.target.value }))} />
              <Input placeholder="Email address" type="email" value={newHire.email} onChange={e => setNewHire(f => ({ ...f, email: e.target.value }))} />
              <Input placeholder="Start date" type="date" value={newHire.startDate} onChange={e => setNewHire(f => ({ ...f, startDate: e.target.value }))} />
              <Input placeholder="Manager" value={newHire.manager} onChange={e => setNewHire(f => ({ ...f, manager: e.target.value }))} />
              <Button className="w-full" disabled={!newHire.name || createMut.isPending} onClick={() => createMut.mutate({ name: newHire.name, email: newHire.email || undefined, coordinator: newHire.manager || undefined, startDate: newHire.startDate ? new Date(newHire.startDate) : undefined })}>
                {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add New Hire"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">New Hires</h2>
          {!hires ? (
            <div className="flex items-center justify-center h-20"><Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /></div>
          ) : hires.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-xs">No new hires yet.</div>
          ) : (
            hires.map((hire: { id: number; name: string; email?: string | null; startDate?: Date | null; status?: string | null }) => (
              <button key={hire.id} onClick={() => setSelectedHire(hire.id)}
                className="w-full text-left rounded-xl p-3 transition-all"
                style={{ background: selectedHire === hire.id ? "rgba(46,213,115,0.1)" : "rgba(255,255,255,0.04)", border: `1px solid ${selectedHire === hire.id ? "rgba(46,213,115,0.4)" : "rgba(255,255,255,0.08)"}` }}>
                <div className="font-medium text-sm text-foreground">{hire.name}</div>
                {hire.email && <div className="text-xs text-muted-foreground">{hire.email}</div>}
                {hire.startDate && <div className="text-xs text-muted-foreground mt-0.5">Started {new Date(hire.startDate).toLocaleDateString()}</div>}
                <div className="mt-2">
                  <Badge variant="outline" className="text-xs" style={{ color: hire.status === "active" ? "#2ed573" : "#8b949e" }}>
                    {hire.status ?? "active"}
                  </Badge>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="col-span-2 space-y-3">
          {selectedHire ? (
            <>
              <div className="rounded-xl p-4" style={{ background: "rgba(46,213,115,0.06)", border: "1px solid rgba(46,213,115,0.2)" }}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold" style={{ color: "#2ed573" }}>Overall Progress</span>
                  <span className="text-sm font-bold font-mono" style={{ color: "#2ed573" }}>{progressPct}%</span>
                </div>
                <Progress value={progressPct} className="h-2" />
                <p className="text-xs text-muted-foreground mt-1">{completedItems} of {totalItems} topics completed</p>
              </div>

              {CURRICULUM.map(week => {
                const weekCompleted = week.topics.filter((_, i) => isCompleted(week.week, i)).length;
                const isExpanded = expandedWeeks.has(week.week);
                return (
                  <div key={week.week} className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
                    <button className="w-full flex items-center justify-between p-3 text-left" style={{ background: "rgba(255,255,255,0.04)" }} onClick={() => toggleWeek(week.week)}>
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                        <span className="text-xs font-bold font-mono text-muted-foreground">WK {week.week.toString().padStart(2, "0")}</span>
                        <span className="text-sm font-semibold text-foreground">{week.title}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{weekCompleted}/{week.topics.length}</span>
                        {weekCompleted === week.topics.length && <Badge className="text-xs" style={{ background: "rgba(46,213,115,0.2)", color: "#2ed573" }}>Complete</Badge>}
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="p-3 space-y-2" style={{ background: "rgba(0,0,0,0.2)" }}>
                        {week.topics.map((topic, i) => (
                          <div key={i} className="flex items-center gap-3">
                            <Checkbox
                              checked={isCompleted(week.week, i)}
                              onCheckedChange={() => updateProgressMut.mutate({ traineeId: selectedHire!, week: week.week, day: i + 1, taskName: week.topics[i].name, status: isCompleted(week.week, i) ? "not_started" : "completed" })}
                            />
                            <span className={`text-sm flex-1 ${isCompleted(week.week, i) ? "line-through text-muted-foreground" : "text-foreground"}`}>{topic.name}</span>
                            {topic.link && (
                              <a href={topic.link} target="_blank" rel="noreferrer">
                                <ExternalLink className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          ) : (
            <div className="flex items-center justify-center h-64 rounded-xl" style={{ border: "1px dashed rgba(255,255,255,0.1)" }}>
              <div className="text-center text-muted-foreground">
                <GraduationCap className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Select a new hire to view their curriculum progress</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
