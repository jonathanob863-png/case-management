import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, User, Briefcase, Clock, TrendingUp, Calendar, CheckCircle2, AlertCircle, ExternalLink, Timer } from "lucide-react";
import { Link } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

const STATUS_COLORS: Record<string, string> = {
  new: "#8b949e", in_progress: "#1e90ff", in_review: "#ffa502",
  on_hold: "#ff4757", completed: "#2ed573",
};
const STATUS_LABELS: Record<string, string> = {
  new: "New", in_progress: "In Progress", in_review: "In Review",
  on_hold: "On Hold", completed: "Completed",
};

export default function CmsAnalystPortal() {
  const { user } = useAuth();
  const [targetEmail, setTargetEmail] = useState<string>("");

  const { data: teamList = [] } = trpc.cms.team.list.useQuery({});

  // If the logged-in user is not in the team roster (e.g. admin/manager),
  // auto-select the first team member so the page is never blank.
  const resolvedEmail = targetEmail || (
    teamList.some(m => m.email === user?.email)
      ? (user?.email ?? "")
      : (teamList[0]?.email ?? "")
  );

  const { data: portal, isLoading } = trpc.cms.team.myPortal.useQuery({
    targetEmail: resolvedEmail || undefined,
  }, { staleTime: STALE_STANDARD, enabled: !!resolvedEmail || teamList.length > 0 });

  const effectiveEmail = resolvedEmail;

  if (isLoading || (teamList.length > 0 && !portal)) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-muted-foreground">Loading portal...</div>
      </div>
    );
  }

  if (teamList.length === 0) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-2">No team members in the roster yet.</p>
          <p className="text-xs text-muted-foreground">Add analysts via Case Management → Team Roster.</p>
        </div>
      </div>
    );
  }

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
            <h1 className="text-2xl font-bold text-foreground">Analyst Portal</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Personal performance dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={targetEmail || resolvedEmail || "__self__"} onValueChange={v => setTargetEmail(v === "__self__" ? "" : v)}>
            <SelectTrigger className="w-52 bg-card border-border text-foreground h-9">
              <SelectValue placeholder="View analyst..." />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              {teamList.some(m => m.email === user?.email) && (
                <SelectItem value="__self__">My Portal ({user?.email})</SelectItem>
              )}
              {teamList.map(m => (
                <SelectItem key={m.email} value={m.email}>{m.name} — {m.region}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Not found */}
      {portal && "error" in portal && (
        <div className="bg-card border border-border rounded-lg p-8 text-center">
          <User size={32} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground">{portal.error}</p>
          <p className="text-xs text-muted-foreground mt-1">Add this analyst to the team roster first.</p>
          <Link href="/cms/team">
            <Button className="mt-4 bg-primary hover:bg-[#1a7fd4] text-foreground">Go to Team Roster</Button>
          </Link>
        </div>
      )}

      {portal && !("error" in portal) && (
        <>
          {/* Analyst header card */}
          <div className="bg-card border border-border rounded-lg p-5 mb-5 flex items-center gap-5">
            <div className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold bg-[#1e90ff22] text-primary">
              {portal.member.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-foreground">{portal.member.name}</h2>
                <Badge className="capitalize" style={{ background: "#1e90ff22", color: "var(--primary)", borderColor: "#1e90ff44" }}>{portal.member.region}</Badge>
                <Badge variant="outline" className="capitalize">{portal.member.role}</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">{portal.member.email}</p>
              {portal.member.smeProducts && (
                <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                  <span className="text-xs text-muted-foreground">SME:</span>
                  {portal.member.smeProducts.split(",").map(p => (
                    <Badge key={p} variant="outline" className="text-xs h-4 px-1.5 border-border text-muted-foreground">{p.trim()}</Badge>
                  ))}
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">PTO Remaining</div>
              <div className="text-2xl font-bold" style={{ color: portal.totals.ptoRemaining < 5 ? "#ff4757" : "#2ed573" }}>
                {portal.totals.ptoRemaining}d
              </div>
              <div className="text-xs text-muted-foreground">of {portal.member.ptoAllowance}d</div>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mb-5">
            {[
              { label: "Lead Cases", value: portal.totals.leadCases, icon: <Briefcase size={16} />, color: "var(--primary)" },
              { label: "Support Cases", value: portal.totals.supportCases, icon: <User size={16} />, color: "#9c5fff" },
              { label: "Review Cases", value: portal.totals.reviewCases, icon: <CheckCircle2 size={16} />, color: "#ffa502" },
              { label: "Total PHC", value: `${portal.totals.totalPhc}h`, icon: <Clock size={16} />, color: "#2ed573" },
              { label: "Efficiency", value: `${portal.totals.efficiency}%`, icon: <TrendingUp size={16} />, color: portal.totals.efficiency >= 100 ? "#ff4757" : portal.totals.efficiency >= 80 ? "#ffa502" : "#2ed573" },
            ].map(kpi => (
              <div key={kpi.label} className="bg-card border border-border rounded-lg p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg" style={{ background: `${kpi.color}22`, color: kpi.color }}>{kpi.icon}</div>
                <div>
                  <div className="text-xl font-bold text-foreground">{kpi.value}</div>
                  <div className="text-xs text-muted-foreground">{kpi.label}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Current Week */}
            <div className="bg-card border border-border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Calendar size={14} className="text-primary" /> This Week's Cases
              </h3>
              {portal.currentWeek.length === 0 && <p className="text-xs text-muted-foreground italic">No cases updated this week.</p>}
              <div className="space-y-2">
                {portal.currentWeek.map(c => {
                  const due = (c as any).dueDate ? new Date((c as any).dueDate) : null;
                  const daysLeft = due ? Math.ceil((due.getTime() - Date.now()) / 86400000) : null;
                  return (
                    <Link key={c.id} href={`/cms?case=${c.id}`}>
                      <div className="flex items-center gap-2 p-1.5 -mx-1.5 rounded-md hover:bg-muted/50 cursor-pointer transition-colors group">
                        <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: STATUS_COLORS[c.status ?? "new"] }} />
                        <span className="text-xs font-mono text-muted-foreground w-24 flex-shrink-0">{c.caseRef}</span>
                        <span className="text-xs text-foreground flex-1 truncate">{c.title}</span>
                        {daysLeft !== null && daysLeft <= 3 && (
                          <span className="text-[10px] flex-shrink-0 flex items-center gap-0.5" style={{ color: daysLeft <= 1 ? '#ff4757' : '#ffa502' }}>
                            <Timer size={9} />
                            {daysLeft <= 0 ? `${Math.abs(daysLeft)}d over` : `${daysLeft}d`}
                          </span>
                        )}
                        <Badge className="text-xs h-4 px-1 flex-shrink-0" style={{ background: `${STATUS_COLORS[c.status ?? "new"]}22`, color: STATUS_COLORS[c.status ?? "new"], borderColor: `${STATUS_COLORS[c.status ?? "new"]}44` }}>
                          {STATUS_LABELS[c.status ?? "new"]}
                        </Badge>
                        <ExternalLink size={10} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Upcoming / Due Soon */}
            <div className="bg-card border border-border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <AlertCircle size={14} className="text-[#ffa502]" /> Upcoming Deadlines
              </h3>
              {portal.upcoming.length === 0 && <p className="text-xs text-muted-foreground italic">No upcoming deadlines.</p>}
              <div className="space-y-2">
                {portal.upcoming.map(c => {
                  const due = c.dueDate ? new Date(c.dueDate) : null;
                  const daysLeft = due ? Math.ceil((due.getTime() - Date.now()) / 86400000) : null;
                  return (
                    <Link key={c.id} href={`/cms?case=${c.id}`}>
                      <div className="flex items-center gap-2 p-1.5 -mx-1.5 rounded-md hover:bg-muted/50 cursor-pointer transition-colors group">
                        <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: daysLeft !== null && daysLeft <= 2 ? "#ff4757" : "#ffa502" }} />
                        <span className="text-xs font-mono text-muted-foreground w-24 flex-shrink-0">{c.caseRef}</span>
                        <span className="text-xs text-foreground flex-1 truncate">{c.title}</span>
                        {daysLeft !== null && (
                          <span className="text-xs flex-shrink-0" style={{ color: daysLeft <= 2 ? "#ff4757" : daysLeft <= 5 ? "#ffa502" : "#8b949e" }}>
                            {daysLeft === 0 ? "Today" : daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d`}
                          </span>
                        )}
                        <ExternalLink size={10} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Recently Completed */}
            <div className="bg-card border border-border rounded-lg p-4 col-span-2">
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <CheckCircle2 size={14} className="text-[#2ed573]" /> Recently Completed
              </h3>
              {portal.completed.length === 0 && <p className="text-xs text-muted-foreground italic">No completed cases yet.</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {portal.completed.slice(0, 10).map(c => (
                  <Link key={c.id} href={`/cms?case=${c.id}`}>
                    <div className="flex items-center gap-2 p-1.5 -mx-1.5 rounded-md hover:bg-muted/50 cursor-pointer transition-colors group">
                      <CheckCircle2 size={12} className="text-[#2ed573] flex-shrink-0" />
                      <span className="text-xs font-mono text-muted-foreground w-24 flex-shrink-0">{c.caseRef}</span>
                      <span className="text-xs text-foreground truncate">{c.title}</span>
                      <span className="text-xs text-muted-foreground flex-shrink-0">{c.phc ?? 0}h</span>
                      <ExternalLink size={10} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
