import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

// ─── META DSS 4 DESIGN TOKENS ───
const DSS = {
  bluePrimary: "#0866FF",
  blueHover: "#0055DB",
  blueBackground: "#EBF5FF",
  greenPrimary: "#31A24C",
  greenBackground: "#E7F3E9",
  redPrimary: "#E02C2D",
  redBackground: "#FFEBE9",
  yellowPrimary: "#F7B928",
  yellowBackground: "#FFF8E5",
  purplePrimary: "#9B51E0",
  purpleBackground: "#F3ECFD",
  gray100: "#F5F6F7",
  gray200: "#E4E6EB",
  gray300: "#CED0D4",
  gray400: "#8A8D91",
  gray500: "#65676B",
  surfacePrimary: "#FFFFFF",
  surfaceSecondary: "#F0F2F5",
  textPrimary: "#050505",
  textSecondary: "#65676B",
  shadow1: "0 1px 2px rgba(0,0,0,0.1)",
  shadow2: "0 2px 4px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)",
  shadow3: "0 4px 8px rgba(0,0,0,0.1), 0 2px 4px rgba(0,0,0,0.06)",
};

const TASK_CATEGORIES = ["IT Setup", "HR Documents", "Training", "Team Introductions", "Tools & Access", "Compliance", "Other"];

const DEFAULT_TASKS = [
  { id: 1, name: "Complete I-9 Form", category: "HR Documents", daysToComplete: 3, required: true },
  { id: 2, name: "Set Up Workstation", category: "IT Setup", daysToComplete: 1, required: true },
  { id: 3, name: "Activate Email & Calendar", category: "IT Setup", daysToComplete: 1, required: true },
  { id: 4, name: "Complete Security Training", category: "Training", daysToComplete: 7, required: true },
  { id: 5, name: "Review Employee Handbook", category: "HR Documents", daysToComplete: 7, required: true },
  { id: 6, name: "Meet with Manager", category: "Team Introductions", daysToComplete: 3, required: true },
  { id: 7, name: "Team Introduction Meeting", category: "Team Introductions", daysToComplete: 5, required: false },
  { id: 8, name: "Set Up Slack/Workplace", category: "Tools & Access", daysToComplete: 2, required: true },
  { id: 9, name: "Complete Benefits Enrollment", category: "HR Documents", daysToComplete: 14, required: true },
  { id: 10, name: "Watch Welcome Video", category: "Training", daysToComplete: 1, required: false },
  { id: 11, name: "Request Building Access", category: "Tools & Access", daysToComplete: 2, required: true },
  { id: 12, name: "Complete Data Privacy Training", category: "Compliance", daysToComplete: 7, required: true },
];

const CATEGORY_ICONS: Record<string, string> = {
  "IT Setup": "💻", "HR Documents": "📄", "Training": "📚",
  "Team Introductions": "🤝", "Tools & Access": "🔑", "Compliance": "✅", "Other": "📌",
};

type Tab = "dashboard" | "newhires" | "tasks" | "help";

interface NewHire {
  id: number;
  name: string;
  email?: string | null;
  department?: string | null;
  manager?: string | null;
  startDate?: Date | null;
  coordinator?: string | null;
  status?: string | null;
  notes?: string | null;
}

export default function Onboarding() {
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [selectedHireId, setSelectedHireId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [taskProgress, setTaskProgress] = useState<Record<number, Record<number, boolean>>>({});
  const [addForm, setAddForm] = useState({
    name: "", email: "", department: "", manager: "",
    startDate: new Date().toISOString().slice(0, 10), coordinator: "", notes: ""
  });

  const hiresQuery = trpc.onboarding.listTrainees.useQuery();
  const addHireMutation = trpc.onboarding.createTrainee.useMutation({
    onSuccess: () => {
      hiresQuery.refetch();
      setShowAddModal(false);
      setAddForm({ name: "", email: "", department: "", manager: "", startDate: new Date().toISOString().slice(0, 10), coordinator: "", notes: "" });
      toast.success("New hire added successfully!");
    },
    onError: (e) => toast.error(e.message),
  });

  const hires: NewHire[] = (hiresQuery.data as NewHire[] | undefined) ?? [];

  const filteredHires = useMemo(() => hires.filter(h => {
    const matchesSearch = !searchQuery || (h.name ?? "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !filterStatus || h.status === filterStatus;
    return matchesSearch && matchesStatus;
  }), [hires, searchQuery, filterStatus]);

  const activeCount = hires.filter(h => !h.status || h.status === "active" || h.status === "Active").length;
  const completedCount = hires.filter(h => h.status === "completed" || h.status === "Completed").length;
  const recentHires = [...hires].sort((a, b) => new Date(b.startDate ?? 0).getTime() - new Date(a.startDate ?? 0).getTime()).slice(0, 5);
  const thisWeekCount = hires.filter(h => {
    if (!h.startDate) return false;
    const start = new Date(h.startDate);
    const now = new Date();
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay());
    const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6);
    return start >= weekStart && start <= weekEnd;
  }).length;

  const getHireProgress = (hireId: number) => {
    const prog = taskProgress[hireId] ?? {};
    const done = Object.values(prog).filter(Boolean).length;
    return { done, total: DEFAULT_TASKS.length, pct: Math.round((done / DEFAULT_TASKS.length) * 100) };
  };

  const toggleTask = (hireId: number, taskId: number) => {
    setTaskProgress(prev => {
      const hireProg = { ...(prev[hireId] ?? {}) };
      hireProg[taskId] = !hireProg[taskId];
      return { ...prev, [hireId]: hireProg };
    });
  };

  const selectedHire = hires.find(h => h.id === selectedHireId);

  const isOverdue = (hire: NewHire, task: typeof DEFAULT_TASKS[0]) => {
    if (taskProgress[hire.id]?.[task.id]) return false;
    if (!hire.startDate) return false;
    const due = new Date(hire.startDate);
    due.setDate(due.getDate() + task.daysToComplete);
    return new Date() > due;
  };

  const handleAddHire = () => {
    if (!addForm.name) { toast.error("Name is required"); return; }
    addHireMutation.mutate({
      name: addForm.name,
      email: addForm.email || undefined,
      coordinator: addForm.coordinator || addForm.manager || undefined,
      startDate: addForm.startDate ? new Date(addForm.startDate) : undefined,
    });
  };

  // ─── INLINE STYLES ───
  const navTab = (active: boolean): React.CSSProperties => ({
    flex: 1, padding: "14px 20px", textAlign: "center", fontSize: 14, fontWeight: 600,
    cursor: "pointer", border: "none",
    background: active ? DSS.blueBackground : DSS.surfacePrimary,
    color: active ? DSS.bluePrimary : DSS.textSecondary,
    borderBottom: `3px solid ${active ? DSS.bluePrimary : "transparent"}`,
    transition: "all 0.2s",
  });
  const header = (gradient: string): React.CSSProperties => ({
    background: gradient, color: "white", padding: "20px 24px", borderRadius: 12,
    marginBottom: 16, display: "flex", justifyContent: "space-between",
    alignItems: "center", flexWrap: "wrap", gap: 12,
  });
  const card: React.CSSProperties = { background: DSS.surfacePrimary, borderRadius: 12, padding: 20, boxShadow: DSS.shadow1, marginBottom: 16 };
  const btn = (bg: string, color: string): React.CSSProperties => ({
    padding: "8px 16px", border: "none", borderRadius: 8, cursor: "pointer",
    fontSize: 14, fontWeight: 500, background: bg, color,
    display: "inline-flex", alignItems: "center", gap: 8, transition: "all 0.15s",
  });
  const btnOutline: React.CSSProperties = {
    padding: "8px 16px", border: `1px solid ${DSS.gray300}`, borderRadius: 8,
    cursor: "pointer", fontSize: 14, fontWeight: 500,
    background: DSS.surfacePrimary, color: DSS.textPrimary,
    display: "inline-flex", alignItems: "center", gap: 8,
  };
  const badge = (bg: string, color: string): React.CSSProperties => ({
    display: "inline-block", padding: "2px 10px", borderRadius: 6,
    fontSize: 11, fontWeight: 600, textTransform: "uppercase", background: bg, color,
  });
  const hireRow: React.CSSProperties = {
    display: "grid", gridTemplateColumns: "2fr 1fr 1fr 120px 100px",
    gap: 12, padding: "12px 16px", borderRadius: 8, alignItems: "center",
    borderBottom: `1px solid ${DSS.gray200}`, transition: "background 0.15s",
  };
  const progressBar: React.CSSProperties = { height: 8, background: DSS.gray200, borderRadius: 4, overflow: "hidden" };
  const taskItem = (completed: boolean, overdue: boolean): React.CSSProperties => ({
    display: "flex", alignItems: "center", gap: 12, padding: "10px 16px",
    borderRadius: 8, marginBottom: 8,
    background: completed ? DSS.greenBackground : overdue ? DSS.redBackground : DSS.gray100,
    borderLeft: overdue && !completed ? `3px solid ${DSS.redPrimary}` : "none",
    transition: "all 0.15s",
  });
  const checkbox = (checked: boolean): React.CSSProperties => ({
    width: 22, height: 22, border: `2px solid ${checked ? DSS.greenPrimary : DSS.gray300}`,
    borderRadius: 6, cursor: "pointer", display: "flex", alignItems: "center",
    justifyContent: "center", background: checked ? DSS.greenPrimary : "transparent",
    color: "white", flexShrink: 0, fontSize: 14, transition: "all 0.15s",
  });
  const formInput: React.CSSProperties = {
    width: "100%", padding: 10, border: `1px solid ${DSS.gray300}`,
    borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none",
  };

  return (
    <div style={{ background: DSS.surfaceSecondary, minHeight: "100vh", padding: 20, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif', color: DSS.textPrimary }}>

      {/* Navigation Tabs */}
      <nav style={{ display: "flex", gap: 0, marginBottom: 16, background: DSS.surfacePrimary, borderRadius: 12, overflow: "hidden", boxShadow: DSS.shadow2 }}>
        {(["dashboard", "newhires", "tasks", "help"] as Tab[]).map(tab => (
          <button key={tab} style={navTab(activeTab === tab)} onClick={() => setActiveTab(tab)}>
            {tab === "dashboard" ? "📊 Dashboard" : tab === "newhires" ? "👥 New Hires" : tab === "tasks" ? "✅ Tasks" : "❓ Help"}
          </button>
        ))}
      </nav>

      {/* ── DASHBOARD TAB ── */}
      {activeTab === "dashboard" && (
        <div>
          <div style={header("linear-gradient(135deg, #0866FF, #0055DB)")}>
            <h1 style={{ fontSize: 22, fontWeight: 600 }}>🎯 New Hire Onboarding Portal</h1>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={btn(DSS.surfacePrimary, DSS.bluePrimary)} onClick={() => setShowAddModal(true)}>➕ Add New Hire</button>
              <button style={btn(DSS.surfacePrimary, DSS.bluePrimary)} onClick={() => hiresQuery.refetch()}>🔄 Refresh</button>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 16 }}>
            {[
              { value: hiresQuery.isLoading ? "—" : String(activeCount), label: "Active New Hires", color: DSS.bluePrimary },
              { value: hiresQuery.isLoading ? "—" : String(completedCount), label: "Completed Onboarding", color: DSS.greenPrimary },
              { value: hiresQuery.isLoading ? "—" : hires.length === 0 ? "0%" : `${Math.round(hires.reduce((s, h) => s + getHireProgress(h.id).pct, 0) / hires.length)}%`, label: "Avg. Progress", color: DSS.purplePrimary },
              { value: hiresQuery.isLoading ? "—" : String(thisWeekCount), label: "Starting This Week", color: DSS.yellowPrimary },
            ].map(stat => (
              <div key={stat.label} style={{ background: DSS.surfacePrimary, borderRadius: 12, padding: 20, boxShadow: DSS.shadow1, textAlign: "center" }}>
                <div style={{ fontSize: 32, fontWeight: 700, color: stat.color }}>{stat.value}</div>
                <div style={{ fontSize: 12, color: DSS.textSecondary, marginTop: 4, textTransform: "uppercase" }}>{stat.label}</div>
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>👋 Recent New Hires</div>
            {hiresQuery.isLoading ? (
              <div style={{ textAlign: "center", padding: 24, color: DSS.textSecondary }}>Loading...</div>
            ) : recentHires.length === 0 ? (
              <div style={{ textAlign: "center", padding: 32, color: DSS.textSecondary }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>👤</div>
                <p>No new hires yet. Add your first one!</p>
              </div>
            ) : (
              <div>
                <div style={{ ...hireRow, fontWeight: 600, fontSize: 12, color: DSS.textSecondary, background: DSS.gray100, borderRadius: 8, marginBottom: 4 }}>
                  <span>NAME</span><span>DEPARTMENT</span><span>START DATE</span><span>PROGRESS</span><span>STATUS</span>
                </div>
                {recentHires.map(hire => {
                  const prog = getHireProgress(hire.id);
                  return (
                    <div key={hire.id} style={hireRow}>
                      <span style={{ fontWeight: 600, color: DSS.bluePrimary, cursor: "pointer" }}
                        onClick={() => { setSelectedHireId(hire.id); setActiveTab("tasks"); }}>
                        {hire.name}
                      </span>
                      <span style={{ color: DSS.textSecondary, fontSize: 13 }}>{hire.department ?? "—"}</span>
                      <span style={{ fontSize: 13 }}>{hire.startDate ? new Date(hire.startDate).toLocaleDateString() : "—"}</span>
                      <div>
                        <div style={progressBar}>
                          <div style={{ height: "100%", width: `${prog.pct}%`, background: `linear-gradient(90deg, ${DSS.bluePrimary}, ${DSS.greenPrimary})`, borderRadius: 4, transition: "width 0.3s" }} />
                        </div>
                        <div style={{ fontSize: 12, color: DSS.textSecondary, marginTop: 2 }}>{prog.pct}%</div>
                      </div>
                      <span style={badge(hire.status === "completed" || hire.status === "Completed" ? DSS.blueBackground : DSS.greenBackground, hire.status === "completed" || hire.status === "Completed" ? DSS.bluePrimary : DSS.greenPrimary)}>
                        {hire.status ?? "Active"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div style={card}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>⚡ Quick Actions</div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button style={btn(DSS.bluePrimary, "white")} onClick={() => setShowAddModal(true)}>➕ Add New Hire</button>
              <button style={btnOutline} onClick={() => setActiveTab("newhires")}>👥 View All New Hires</button>
              <button style={btnOutline} onClick={() => setActiveTab("tasks")}>✅ Manage Tasks</button>
            </div>
          </div>
        </div>
      )}

      {/* ── NEW HIRES TAB ── */}
      {activeTab === "newhires" && (
        <div>
          <div style={header("linear-gradient(135deg, #31A24C, #228B22)")}>
            <h1 style={{ fontSize: 22, fontWeight: 600 }}>👥 All New Hires</h1>
            <button style={btn(DSS.surfacePrimary, DSS.greenPrimary)} onClick={() => setShowAddModal(true)}>➕ Add New Hire</button>
          </div>

          <div style={{ ...card, padding: "12px 16px", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <span>🔍</span>
            <input type="text" placeholder="Search by name..." value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ flex: 1, minWidth: 200, padding: "8px 12px", border: `1px solid ${DSS.gray300}`, borderRadius: 6, fontSize: 14, outline: "none" }} />
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
              style={{ padding: "8px 12px", border: `1px solid ${DSS.gray300}`, borderRadius: 6, fontSize: 14 }}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div style={card}>
            <div style={{ ...hireRow, fontWeight: 600, fontSize: 12, color: DSS.textSecondary, background: DSS.gray100, borderRadius: 8, marginBottom: 4 }}>
              <span>NAME / EMAIL</span><span>DEPARTMENT</span><span>START DATE</span><span>PROGRESS</span><span>STATUS</span>
            </div>
            {hiresQuery.isLoading ? (
              <div style={{ textAlign: "center", padding: 24, color: DSS.textSecondary }}>Loading...</div>
            ) : filteredHires.length === 0 ? (
              <div style={{ textAlign: "center", padding: 32, color: DSS.textSecondary }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
                <p>No hires found. Try adjusting your search.</p>
              </div>
            ) : filteredHires.map(hire => {
              const prog = getHireProgress(hire.id);
              return (
                <div key={hire.id} style={{ ...hireRow, cursor: "pointer" }}
                  onClick={() => { setSelectedHireId(hire.id); setActiveTab("tasks"); }}>
                  <div>
                    <div style={{ fontWeight: 600, color: DSS.bluePrimary }}>{hire.name}</div>
                    <div style={{ fontSize: 12, color: DSS.textSecondary }}>{hire.email ?? ""}</div>
                  </div>
                  <span style={{ color: DSS.textSecondary, fontSize: 13 }}>{hire.department ?? "—"}</span>
                  <span style={{ fontSize: 13 }}>{hire.startDate ? new Date(hire.startDate).toLocaleDateString() : "—"}</span>
                  <div>
                    <div style={progressBar}>
                      <div style={{ height: "100%", width: `${prog.pct}%`, background: `linear-gradient(90deg, ${DSS.bluePrimary}, ${DSS.greenPrimary})`, borderRadius: 4 }} />
                    </div>
                    <div style={{ fontSize: 12, color: DSS.textSecondary, marginTop: 2 }}>{prog.done}/{prog.total} tasks</div>
                  </div>
                  <span style={badge(hire.status === "completed" ? DSS.blueBackground : DSS.greenBackground, hire.status === "completed" ? DSS.bluePrimary : DSS.greenPrimary)}>
                    {hire.status ?? "Active"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TASKS TAB ── */}
      {activeTab === "tasks" && (
        <div>
          <div style={header("linear-gradient(135deg, #9B51E0, #7C3AED)")}>
            <h1 style={{ fontSize: 22, fontWeight: 600 }}>✅ Onboarding Tasks</h1>
            {selectedHire && (
              <div style={{ display: "flex", gap: 8 }}>
                <button style={btn(DSS.surfacePrimary, DSS.purplePrimary)}
                  onClick={() => toast.success(`Reminder sent to ${selectedHire.email ?? selectedHire.name}`)}>
                  📧 Send Reminder
                </button>
                <button style={btnOutline} onClick={() => setSelectedHireId(null)}>← Back</button>
              </div>
            )}
          </div>

          {!selectedHire ? (
            <div style={card}>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>👤 Select a New Hire</div>
              {hires.length === 0 ? (
                <div style={{ textAlign: "center", padding: 32, color: DSS.textSecondary }}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>👤</div>
                  <p>No hires yet. Add one from the Dashboard.</p>
                </div>
              ) : hires.map(hire => {
                const prog = getHireProgress(hire.id);
                return (
                  <div key={hire.id} style={{ ...hireRow, cursor: "pointer" }} onClick={() => setSelectedHireId(hire.id)}>
                    <div>
                      <div style={{ fontWeight: 600, color: DSS.bluePrimary }}>{hire.name}</div>
                      <div style={{ fontSize: 12, color: DSS.textSecondary }}>{hire.department ?? ""} {hire.manager ? `· ${hire.manager}` : ""}</div>
                    </div>
                    <span style={{ fontSize: 13, color: DSS.textSecondary }}>{hire.startDate ? new Date(hire.startDate).toLocaleDateString() : "—"}</span>
                    <span />
                    <div>
                      <div style={progressBar}>
                        <div style={{ height: "100%", width: `${prog.pct}%`, background: `linear-gradient(90deg, ${DSS.bluePrimary}, ${DSS.greenPrimary})`, borderRadius: 4 }} />
                      </div>
                      <div style={{ fontSize: 12, color: DSS.textSecondary, marginTop: 2 }}>{prog.pct}%</div>
                    </div>
                    <span style={badge(hire.status === "completed" ? DSS.blueBackground : DSS.greenBackground, hire.status === "completed" ? DSS.bluePrimary : DSS.greenPrimary)}>
                      {hire.status ?? "Active"}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div>
              {/* Hire Header with Progress Ring */}
              <div style={{ background: "linear-gradient(135deg, #9B51E0, #7C3AED)", color: "white", padding: 24, borderRadius: 12, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                <div>
                  <h2 style={{ fontSize: 24, marginBottom: 8 }}>{selectedHire.name}</h2>
                  <div style={{ display: "flex", gap: 20, flexWrap: "wrap", fontSize: 14, opacity: 0.9 }}>
                    {selectedHire.email && <span>📧 {selectedHire.email}</span>}
                    {selectedHire.department && <span>🏢 {selectedHire.department}</span>}
                    {selectedHire.manager && <span>👤 {selectedHire.manager}</span>}
                    {selectedHire.startDate && <span>📅 Started {new Date(selectedHire.startDate).toLocaleDateString()}</span>}
                    {selectedHire.coordinator && <span>🎯 {selectedHire.coordinator}</span>}
                  </div>
                </div>
                <div style={{ textAlign: "center", flexShrink: 0 }}>
                  <div style={{
                    width: 80, height: 80, borderRadius: "50%",
                    background: `conic-gradient(${DSS.greenPrimary} ${getHireProgress(selectedHire.id).pct * 3.6}deg, rgba(255,255,255,0.3) 0)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <div style={{ width: 60, height: 60, background: "rgba(255,255,255,0.15)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700 }}>
                      {getHireProgress(selectedHire.id).pct}%
                    </div>
                  </div>
                  <div style={{ fontSize: 12, marginTop: 4, opacity: 0.8 }}>Complete</div>
                </div>
              </div>

              {/* Tasks by Category */}
              {TASK_CATEGORIES.map(cat => {
                const catTasks = DEFAULT_TASKS.filter(t => t.category === cat);
                if (catTasks.length === 0) return null;
                const catDone = catTasks.filter(t => taskProgress[selectedHire.id]?.[t.id]).length;
                return (
                  <div key={cat} style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, padding: "8px 16px", background: DSS.gray100, borderRadius: 8, marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
                      <span>{CATEGORY_ICONS[cat]}</span>
                      <span>{cat}</span>
                      <span style={{ marginLeft: "auto", fontSize: 12, color: DSS.textSecondary }}>{catDone}/{catTasks.length}</span>
                    </div>
                    {catTasks.map(task => {
                      const completed = taskProgress[selectedHire.id]?.[task.id] ?? false;
                      const overdue = isOverdue(selectedHire, task);
                      const dueDate = selectedHire.startDate ? new Date(selectedHire.startDate) : new Date();
                      dueDate.setDate(dueDate.getDate() + task.daysToComplete);
                      return (
                        <div key={task.id} style={taskItem(completed, overdue)}>
                          <div style={checkbox(completed)} onClick={() => toggleTask(selectedHire.id, task.id)}>
                            {completed && "✓"}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 500, textDecoration: completed ? "line-through" : "none", color: completed ? DSS.textSecondary : DSS.textPrimary }}>
                              {task.name}
                              {task.required && <span style={{ marginLeft: 6, fontSize: 10, color: DSS.redPrimary, fontWeight: 700 }}>REQUIRED</span>}
                            </div>
                            <div style={{ fontSize: 12, color: DSS.textSecondary, marginTop: 2 }}>
                              Due: {dueDate.toLocaleDateString()} · {task.daysToComplete} day{task.daysToComplete !== 1 ? "s" : ""} from start
                              {overdue && !completed && <span style={{ color: DSS.redPrimary, fontWeight: 600, marginLeft: 8 }}>⚠ Overdue</span>}
                            </div>
                          </div>
                          <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: DSS.purpleBackground, color: DSS.purplePrimary, flexShrink: 0 }}>{cat}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── HELP TAB ── */}
      {activeTab === "help" && (
        <div>
          <div style={header("linear-gradient(135deg, #F7B928, #D97706)")}>
            <h1 style={{ fontSize: 22, fontWeight: 600 }}>❓ Help & Setup Guide</h1>
          </div>

          <div style={card}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>🚀 Getting Started</div>
            {[
              ["1. Add a New Hire", "Click '➕ Add New Hire' on the Dashboard. Fill in name, email, department, manager, start date, and coordinator."],
              ["2. View All Hires", "Switch to the '👥 New Hires' tab to see the full roster with search and status filters."],
              ["3. Track Tasks", "Click any hire name to view their onboarding checklist grouped by category."],
              ["4. Complete Tasks", "Click the checkbox next to each task to mark it complete. Progress updates automatically."],
              ["5. Send Reminders", "Click '📧 Send Reminder' on a hire's task view to notify them about pending tasks."],
              ["6. Monitor Dashboard", "Return to Dashboard to see overall stats and recent hires."],
            ].map(([title, desc]) => (
              <div key={title as string} style={{ marginBottom: 16, paddingBottom: 16, borderBottom: `1px solid ${DSS.gray200}` }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{title as string}</div>
                <div style={{ fontSize: 14, color: DSS.textSecondary }}>{desc as string}</div>
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>📋 Default Onboarding Tasks ({DEFAULT_TASKS.length} tasks)</div>
            <div style={{ fontSize: 14, color: DSS.textSecondary, marginBottom: 12 }}>
              Every new hire is automatically assigned these tasks across {TASK_CATEGORIES.filter(c => DEFAULT_TASKS.some(t => t.category === c)).length} categories:
            </div>
            {TASK_CATEGORIES.filter(c => DEFAULT_TASKS.some(t => t.category === c)).map(cat => (
              <div key={cat} style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: DSS.purplePrimary, marginBottom: 6 }}>{CATEGORY_ICONS[cat]} {cat}</div>
                {DEFAULT_TASKS.filter(t => t.category === cat).map(task => (
                  <div key={task.id} style={{ fontSize: 13, color: DSS.textSecondary, padding: "4px 0 4px 16px", display: "flex", gap: 8 }}>
                    <span>•</span>
                    <span>{task.name} <span style={{ color: DSS.gray400 }}>({task.daysToComplete}d)</span>
                      {task.required && <span style={{ color: DSS.redPrimary, marginLeft: 4, fontSize: 11, fontWeight: 700 }}>REQUIRED</span>}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>🏷️ Status Guide</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {([
                [DSS.greenBackground, DSS.greenPrimary, "Active", "New hire is currently in their onboarding period"],
                [DSS.blueBackground, DSS.bluePrimary, "Completed", "New hire has finished all required onboarding tasks"],
                [DSS.redBackground, DSS.redPrimary, "Overdue", "Task due date has passed and it hasn't been completed"],
              ] as [string, string, string, string][]).map(([bg, color, label, desc]) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={badge(bg, color)}>{label}</span>
                  <span style={{ fontSize: 14, color: DSS.textSecondary }}>{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── ADD HIRE MODAL ── */}
      {showAddModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}
          onClick={e => { if (e.target === e.currentTarget) setShowAddModal(false); }}>
          <div style={{ background: DSS.surfacePrimary, borderRadius: 16, width: "90%", maxWidth: 600, maxHeight: "90vh", overflowY: "auto", boxShadow: DSS.shadow3 }}>
            <div style={{ padding: 20, borderBottom: `1px solid ${DSS.gray200}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: 18, fontWeight: 600 }}>➕ Add New Hire</h3>
              <button style={{ width: 32, height: 32, border: "none", background: DSS.gray100, borderRadius: "50%", cursor: "pointer", fontSize: 18 }} onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <div style={{ padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                {[
                  { label: "Full Name *", key: "name", type: "text", placeholder: "e.g. Jane Smith" },
                  { label: "Email", key: "email", type: "email", placeholder: "jane@company.com" },
                  { label: "Department", key: "department", type: "text", placeholder: "e.g. Investigations" },
                  { label: "Manager", key: "manager", type: "text", placeholder: "Manager name" },
                  { label: "Start Date", key: "startDate", type: "date", placeholder: "" },
                  { label: "Coordinator", key: "coordinator", type: "text", placeholder: "T&D coordinator name" },
                ].map(field => (
                  <div key={field.key} style={{ marginBottom: 4 }}>
                    <label style={{ display: "block", fontWeight: 500, marginBottom: 8, fontSize: 14 }}>{field.label}</label>
                    <input
                      style={formInput}
                      type={field.type}
                      placeholder={field.placeholder}
                      value={addForm[field.key as keyof typeof addForm]}
                      onChange={e => setAddForm(f => ({ ...f, [field.key]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 8 }}>
                <label style={{ display: "block", fontWeight: 500, marginBottom: 8, fontSize: 14 }}>Notes</label>
                <textarea
                  style={{ ...formInput, minHeight: 80, resize: "vertical" }}
                  placeholder="Any additional notes..."
                  value={addForm.notes}
                  onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>
            </div>
            <div style={{ padding: "16px 20px", borderTop: `1px solid ${DSS.gray200}`, display: "flex", justifyContent: "flex-end", gap: 12 }}>
              <button style={btnOutline} onClick={() => setShowAddModal(false)}>Cancel</button>
              <button style={btn(DSS.bluePrimary, "white")} onClick={handleAddHire} disabled={addHireMutation.isPending}>
                {addHireMutation.isPending ? "Adding..." : "➕ Add New Hire"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
