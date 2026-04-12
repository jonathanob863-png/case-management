/**
 * FloatingHelpBot — persistent AI chat bubble on every page
 *
 * Features:
 * 1. AI-powered Q&A (SOPs, platform navigation, compliance concepts)
 * 2. Bug report / feedback submission with severity + type
 * 3. Navigation suggestions — find the right page for your task
 * 4. Suggested prompts for quick access
 * 5. Only visible to authenticated users
 */
import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  MessageCircleQuestion, X, Send, Loader2, Bug, Lightbulb,
  HelpCircle, ChevronLeft, Sparkles, Bot, Navigation, Compass,
  ExternalLink, RotateCcw
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Streamdown } from "streamdown";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestedPages?: { label: string; path: string }[];
};
type FeedbackType = "bug" | "feature" | "question" | "feedback";
type View = "chat" | "feedback" | "navigate";

const SUGGESTED_PROMPTS = [
  "How do I create a new case?",
  "What is MCA/RCSA?",
  "How do I escalate a RAZOR entry?",
  "Where can I find the KYC/AML hub?",
  "How does data retention work?",
  "Show me the SOP for investigations",
];

export function FloatingHelpBot() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [navInput, setNavInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const navInputRef = useRef<HTMLInputElement>(null);
  const [location, navigate] = useLocation();

  // Feedback form state
  const [fbType, setFbType] = useState<FeedbackType>("bug");
  const [fbTitle, setFbTitle] = useState("");
  const [fbDesc, setFbDesc] = useState("");
  const [fbSeverity, setFbSeverity] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [fbSubmitted, setFbSubmitted] = useState(false);

  // Navigation state
  const [navResults, setNavResults] = useState<{ label: string; path: string }[]>([]);
  const [navExplanation, setNavExplanation] = useState("");
  const [navLoading, setNavLoading] = useState(false);

  const askMutation = trpc.platformAssistant.ask.useMutation();
  const feedbackMutation = trpc.platformAssistant.submitFeedback.useMutation();
  const navMutation = trpc.platformAssistant.suggestNavigation.useMutation();

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Focus input when opened or view changes
  useEffect(() => {
    if (open && view === "chat" && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
    if (open && view === "navigate" && navInputRef.current) {
      setTimeout(() => navInputRef.current?.focus(), 100);
    }
  }, [open, view]);

  const addMessage = useCallback((msg: Omit<ChatMessage, "id">) => {
    setMessages(prev => [...prev, { ...msg, id: crypto.randomUUID() }]);
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;
    addMessage({ role: "user", content: text.trim() });
    setInput("");
    setIsLoading(true);

    try {
      const conversationHistory = messages
        .filter(m => m.role !== "user" || !m.suggestedPages)
        .slice(-6)
        .map(m => ({ role: m.role as "user" | "assistant", content: m.content }));
      const result = await askMutation.mutateAsync({
        question: text.trim(),
        conversationHistory,
      });
      addMessage({ role: "assistant", content: String(result.answer) });
    } catch {
      addMessage({ role: "assistant", content: "Sorry, I couldn't process that. Please try again or contact your admin." });
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, messages, askMutation, addMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const submitFeedback = async () => {
    if (!fbTitle.trim() || !fbDesc.trim()) return;
    try {
      await feedbackMutation.mutateAsync({
        type: fbType,
        title: fbTitle.trim(),
        description: fbDesc.trim(),
        page: location,
        severity: fbSeverity,
      });
      setFbSubmitted(true);
      setTimeout(() => {
        setFbSubmitted(false);
        setFbTitle("");
        setFbDesc("");
        setView("chat");
      }, 2000);
    } catch {
      // Error handled by tRPC
    }
  };

  const handleNavigateSearch = async () => {
    const q = navInput.trim();
    if (!q || navLoading) return;
    setNavLoading(true);
    setNavResults([]);
    setNavExplanation("");
    try {
      const res = await navMutation.mutateAsync({ query: q });
      setNavResults(res.suggestions);
      setNavExplanation(res.explanation);
    } catch {
      setNavExplanation("Sorry, navigation search failed. Try again.");
    } finally {
      setNavLoading(false);
    }
  };

  const handleNavKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleNavigateSearch();
    }
  };

  const goToPage = (path: string) => {
    navigate(path);
    setOpen(false);
  };

  const feedbackTypeConfig: Record<FeedbackType, { icon: React.ReactNode; label: string; color: string }> = {
    bug: { icon: <Bug className="w-4 h-4" />, label: "Bug Report", color: "bg-red-500/10 text-red-400 border-red-500/20" },
    feature: { icon: <Lightbulb className="w-4 h-4" />, label: "Feature Request", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
    question: { icon: <HelpCircle className="w-4 h-4" />, label: "Question", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
    feedback: { icon: <MessageCircleQuestion className="w-4 h-4" />, label: "Feedback", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  };

  // Only show for authenticated users
  if (!user) return null;

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-105 transition-all duration-200 flex items-center justify-center group"
          aria-label="Open help assistant"
        >
          <Bot className="w-6 h-6 group-hover:scale-110 transition-transform" />
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full animate-pulse" />
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[400px] max-w-[calc(100vw-2rem)] h-[560px] max-h-[calc(100vh-3rem)] bg-slate-900 border border-slate-700/50 rounded-2xl shadow-2xl shadow-black/40 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 border-b border-slate-700/50">
            <div className="flex items-center gap-2">
              {view !== "chat" && (
                <button onClick={() => setView("chat")} className="text-slate-400 hover:text-white transition-colors">
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <Bot className="w-5 h-5 text-blue-400" />
              <span className="font-semibold text-white text-sm">
                {view === "chat" ? "TriveraCore Assistant" : view === "feedback" ? "Submit Report" : "Find a Page"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {view === "chat" && (
                <>
                  <button
                    onClick={() => setView("navigate")}
                    className="text-slate-400 hover:text-blue-400 transition-colors p-1.5 rounded-lg hover:bg-slate-800"
                    title="Find a page"
                  >
                    <Compass className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setView("feedback")}
                    className="text-slate-400 hover:text-amber-400 transition-colors p-1.5 rounded-lg hover:bg-slate-800"
                    title="Report a bug or submit feedback"
                  >
                    <Bug className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setMessages([])}
                    className="text-slate-400 hover:text-slate-200 transition-colors p-1.5 rounded-lg hover:bg-slate-800"
                    title="Clear conversation"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ─── Chat view ─── */}
          {view === "chat" && (
            <>
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                {messages.length === 0 && !isLoading && (
                  <div className="flex flex-col items-center justify-center h-full text-center px-4">
                    <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center mb-3">
                      <Sparkles className="w-6 h-6 text-blue-400" />
                    </div>
                    <p className="text-sm text-slate-300 font-medium mb-1">How can I help?</p>
                    <p className="text-xs text-slate-500 mb-4">
                      Ask about SOPs, platform navigation, compliance, or report a bug
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {SUGGESTED_PROMPTS.slice(0, 4).map((prompt) => (
                        <button
                          key={prompt}
                          onClick={() => sendMessage(prompt)}
                          className="text-xs px-3 py-1.5 rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors border border-slate-700/50"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg) => (
                  <div key={msg.id} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm",
                      msg.role === "user"
                        ? "bg-blue-600 text-white rounded-br-md"
                        : "bg-slate-800 text-slate-200 rounded-bl-md border border-slate-700/50"
                    )}>
                      {msg.role === "assistant" ? (
                        <div className="prose prose-sm prose-invert max-w-none [&_p]:my-1 [&_ul]:my-1 [&_li]:my-0.5">
                          <Streamdown>{msg.content}</Streamdown>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                      {/* Inline navigation suggestions from AI response */}
                      {msg.suggestedPages && msg.suggestedPages.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {msg.suggestedPages.map(p => (
                            <button
                              key={p.path}
                              onClick={() => goToPage(p.path)}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 transition-colors flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              {p.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-slate-800 rounded-2xl rounded-bl-md px-4 py-3 border border-slate-700/50">
                      <div className="flex items-center gap-2 text-slate-400 text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Thinking...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Input */}
              <div className="px-3 py-3 border-t border-slate-700/50 bg-slate-900/80">
                <div className="flex items-end gap-2">
                  <Textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about SOPs, navigation, compliance..."
                    className="min-h-[40px] max-h-[100px] resize-none bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-500 rounded-xl text-sm focus-visible:ring-blue-500/50"
                    rows={1}
                  />
                  <Button
                    onClick={() => sendMessage(input)}
                    disabled={!input.trim() || isLoading}
                    size="icon"
                    className="h-10 w-10 rounded-xl bg-blue-600 hover:bg-blue-500 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* ─── Navigate view ─── */}
          {view === "navigate" && (
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              <p className="text-xs text-slate-400">Describe what you're looking for and I'll suggest the right page.</p>
              <div className="flex items-center gap-2">
                <Input
                  ref={navInputRef}
                  value={navInput}
                  onChange={(e) => setNavInput(e.target.value)}
                  onKeyDown={handleNavKeyDown}
                  placeholder="e.g. KYC checks, case management, OSINT..."
                  className="bg-slate-800 border-slate-700 text-slate-200 text-sm placeholder:text-slate-500"
                />
                <Button
                  onClick={handleNavigateSearch}
                  disabled={!navInput.trim() || navLoading}
                  size="icon"
                  className="h-9 w-9 rounded-lg bg-blue-600 hover:bg-blue-500 shrink-0"
                >
                  {navLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
                </Button>
              </div>

              {navExplanation && (
                <p className="text-xs text-slate-300">{navExplanation}</p>
              )}

              {navResults.length > 0 && (
                <div className="space-y-2">
                  {navResults.map((page) => (
                    <button
                      key={page.path}
                      onClick={() => goToPage(page.path)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700/50 hover:border-blue-500/30 hover:bg-slate-750 transition-all text-left group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                        <Compass className="w-4 h-4 text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-200 font-medium truncate group-hover:text-blue-300 transition-colors">{page.label}</p>
                        <p className="text-xs text-slate-500">{page.path}</p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 transition-colors shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {/* Quick links */}
              <div className="pt-2 border-t border-slate-700/30">
                <p className="text-[10px] text-slate-500 mb-2 uppercase tracking-wider">Quick Links</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Dashboard", path: "/hub" },
                    { label: "Cases", path: "/cms" },
                    { label: "RAZOR", path: "/razor" },
                    { label: "SOPs", path: "/sop-bot" },
                    { label: "Reports", path: "/reports" },
                    { label: "Admin", path: "/admin" },
                  ].map(link => (
                    <button
                      key={link.path}
                      onClick={() => goToPage(link.path)}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800 text-slate-400 hover:text-blue-300 hover:bg-slate-700 transition-colors border border-slate-700/50"
                    >
                      {link.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── Feedback view ─── */}
          {view === "feedback" && (
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {fbSubmitted ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center mb-3">
                    <span className="text-2xl text-emerald-400">✓</span>
                  </div>
                  <p className="text-sm text-slate-200 font-medium">Submitted successfully</p>
                  <p className="text-xs text-slate-500 mt-1">Your admin team has been notified</p>
                </div>
              ) : (
                <>
                  {/* Type selector */}
                  <div>
                    <label className="text-xs text-slate-400 mb-2 block">Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.entries(feedbackTypeConfig) as [FeedbackType, typeof feedbackTypeConfig[FeedbackType]][]).map(([type, config]) => (
                        <button
                          key={type}
                          onClick={() => setFbType(type)}
                          className={cn(
                            "flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all",
                            fbType === type ? config.color + " border-current" : "bg-slate-800 text-slate-400 border-slate-700 hover:border-slate-600"
                          )}
                        >
                          {config.icon}
                          {config.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Severity (for bugs) */}
                  {fbType === "bug" && (
                    <div>
                      <label className="text-xs text-slate-400 mb-2 block">Severity</label>
                      <div className="flex gap-2">
                        {(["low", "medium", "high", "critical"] as const).map((s) => (
                          <button
                            key={s}
                            onClick={() => setFbSeverity(s)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-xs font-medium border transition-all capitalize",
                              fbSeverity === s
                                ? s === "critical" ? "bg-red-500/10 text-red-400 border-red-500/30"
                                : s === "high" ? "bg-orange-500/10 text-orange-400 border-orange-500/30"
                                : s === "medium" ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                                : "bg-slate-700/50 text-slate-300 border-slate-600"
                                : "bg-slate-800 text-slate-500 border-slate-700 hover:border-slate-600"
                            )}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Title */}
                  <div>
                    <label className="text-xs text-slate-400 mb-1.5 block">Title</label>
                    <Input
                      value={fbTitle}
                      onChange={(e) => setFbTitle(e.target.value)}
                      placeholder={fbType === "bug" ? "Brief description of the issue" : "What's your suggestion?"}
                      className="bg-slate-800 border-slate-700 text-slate-200 text-sm"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <label className="text-xs text-slate-400 mb-1.5 block">Details</label>
                    <Textarea
                      value={fbDesc}
                      onChange={(e) => setFbDesc(e.target.value)}
                      placeholder={fbType === "bug" ? "Steps to reproduce, expected vs actual behaviour..." : "Describe in detail..."}
                      className="bg-slate-800 border-slate-700 text-slate-200 text-sm min-h-[100px]"
                      rows={4}
                    />
                  </div>

                  {/* Current page */}
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>Page:</span>
                    <Badge variant="outline" className="text-xs border-slate-700 text-slate-400">{location}</Badge>
                  </div>

                  {/* Submit */}
                  <Button
                    onClick={submitFeedback}
                    disabled={!fbTitle.trim() || !fbDesc.trim() || feedbackMutation.isPending}
                    className="w-full bg-blue-600 hover:bg-blue-500"
                  >
                    {feedbackMutation.isPending ? (
                      <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Submitting...</>
                    ) : (
                      "Submit"
                    )}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
