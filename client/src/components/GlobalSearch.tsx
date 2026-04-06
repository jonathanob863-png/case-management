import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Search, X, FileText, FolderOpen, BookOpen, Shield, AlertTriangle,
  Users, Briefcase, Eye, Globe, ClipboardList
} from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";

const TYPE_CONFIG: Record<string, { icon: typeof Search; color: string; label: string }> = {
  case: { icon: FolderOpen, color: "text-blue-400", label: "Case" },
  razor: { icon: AlertTriangle, color: "text-amber-400", label: "RAZOR" },
  sop: { icon: BookOpen, color: "text-green-400", label: "SOP" },
  ir_report: { icon: FileText, color: "text-purple-400", label: "IR Report" },
  ddrs_report: { icon: Briefcase, color: "text-cyan-400", label: "Due Diligence" },  // typeLabel from backend includes sub-type
  orp: { icon: Eye, color: "text-orange-400", label: "ORP" },
  service_request: { icon: ClipboardList, color: "text-teal-400", label: "Request" },
  entity: { icon: Globe, color: "text-indigo-400", label: "Entity" },
  watchlist: { icon: Shield, color: "text-red-400", label: "Watchlist" },
  hr_investigation: { icon: Users, color: "text-pink-400", label: "HR Investigation" },
};

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [, navigate] = useLocation();
  const debouncedQuery = useDebounce(query, 300);

  const { data, isLoading } = trpc.globalSearch.search.useQuery(
    { query: debouncedQuery },
    { enabled: debouncedQuery.length >= 2 }
  );

  // Keyboard shortcut: Ctrl+K or Cmd+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery("");
    }
  }, [open]);

  const results = data?.results ?? [];
  const totalResults = results.length;
  const hasResults = totalResults > 0;

  // Group results by type for display
  const grouped = results.reduce<Record<string, typeof results>>((acc, r) => {
    const key = r.type;
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {});

  const handleNavigate = useCallback((path: string) => {
    navigate(path);
    setOpen(false);
  }, [navigate]);

  return (
    <>
      {/* Search trigger button */}
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-foreground/50 hover:bg-white/10 hover:text-foreground/80 transition-colors"
        style={{ minWidth: 160 }}
      >
        <Search size={14} />
        <span className="hidden sm:inline">Search portal...</span>
        <span className="sm:hidden">Search</span>
        <kbd className="ml-auto text-xs bg-white/10 px-1.5 py-0.5 rounded font-mono hidden sm:inline">⌘K</kbd>
      </button>

      {/* Modal overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-20 px-0 sm:px-4"
          style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div
            className="w-full max-w-2xl mx-3 sm:mx-0 rounded-xl shadow-2xl overflow-hidden"
            style={{ background: "#1a1d23", border: "1px solid rgba(255,255,255,0.1)" }}
          >
            {/* Search input */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
              <Search size={18} className="text-foreground/40 shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cases, SOPs, reports, entities, requests..."
                className="flex-1 bg-transparent text-foreground placeholder-white/30 outline-none text-base"
              />
              {query && (
                <button onClick={() => setQuery("")} className="text-foreground/40 hover:text-foreground/70">
                  <X size={16} />
                </button>
              )}
              <kbd
                className="text-xs text-foreground/30 bg-white/5 px-1.5 py-0.5 rounded font-mono cursor-pointer hover:bg-white/10"
                onClick={() => setOpen(false)}
              >
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-96 overflow-y-auto">
              {isLoading && (
                <div className="px-4 py-6 text-center text-foreground/40 text-sm">Searching across all sources...</div>
              )}

              {!isLoading && debouncedQuery.length >= 2 && !hasResults && (
                <div className="px-4 py-6 text-center text-foreground/40 text-sm">
                  No results found for "{debouncedQuery}"
                </div>
              )}

              {!isLoading && debouncedQuery.length < 2 && (
                <div className="px-4 py-6 text-center text-foreground/30 text-sm">
                  Type at least 2 characters to search across cases, SOPs, reports, entities, and more
                </div>
              )}

              {/* Grouped results */}
              {Object.entries(grouped).map(([type, items]) => {
                const config = TYPE_CONFIG[type] ?? { icon: FileText, color: "text-foreground/50", label: type };
                const Icon = config.icon;
                return (
                  <div key={type}>
                    <div className="px-4 py-2 text-xs font-semibold text-foreground/40 uppercase tracking-wider border-b border-white/5">
                      {config.label}{items.length !== 1 ? "s" : ""} ({items.length})
                    </div>
                    {items.map((item) => (
                      <button
                        key={`${type}-${item.id}`}
                        onClick={() => handleNavigate(item.path)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 text-left transition-colors"
                      >
                        <Icon size={16} className={`${config.color} shrink-0`} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-foreground truncate">{item.title}</div>
                          <div className="text-xs text-foreground/40 truncate">
                            {item.typeLabel && item.typeLabel !== config.label && <span className="text-cyan-400/70 mr-1">[{item.typeLabel}]</span>}
                            {item.subtitle}
                          </div>
                        </div>
                        {item.status && (
                          <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
                            item.status === "high" || item.status === "critical" ? "bg-red-500/20 text-red-400" :
                            item.status === "active" || item.status === "open" ? "bg-blue-500/20 text-blue-400" :
                            item.status === "completed" || item.status === "closed" ? "bg-green-500/20 text-green-400" :
                            "bg-white/10 text-foreground/50"
                          }`}>
                            {item.status}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 border-t border-white/5 flex items-center gap-4 text-xs text-foreground/30">
              <span>↑↓ navigate</span>
              <span>↵ open</span>
              <span>ESC close</span>
              {hasResults && <span className="ml-auto">{totalResults} result{totalResults !== 1 ? "s" : ""}</span>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
