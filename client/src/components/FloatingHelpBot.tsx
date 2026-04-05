/**
 * FloatingHelpBot — persistent AI chat bubble on every page
 *
 * Features:
 * 1. AI-powered Q&A (SOPs, platform navigation, compliance concepts)
 * 2. Bug report / feedback submission
 * 3. Suggested prompts for quick access
 */
import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  MessageCircleQuestion, X, Send, Loader2, Bug, Lightbulb,
  HelpCircle, ChevronLeft, Sparkles, Bot
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Streamdown } from "streamdown";
import { useLocation } from "wouter";

type Message = { role: "user" | "assistant"; content: string };
type FeedbackType = "bug" | "feature" | "question" | "feedback";
type View = "chat" | "feedback";

const SUGGESTED_PROMPTS = [
  "How do I create a new case?",
  "What is MCA/RCSA?",
  "How do I escalate a RAZOR entry?",
  "Where can I find the KYC/AML hub?",
  "How does data retention work?",
  "Show me the SOP for investigations",
];

export function FloatingHelpBot() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("chat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [location] = useLocation();

  // Feedback form state
  const [fbType, setFbType] = useState<FeedbackType>("bug");
  const [fbTitle, setFbTitle] = useState("");
  const [fbDesc, setFbDesc] = useState("");
  const [fbSeverity, setFbSeverity] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [fbSubmitted, setFbSubmitted] = useState(false);

  const askMutation = trpc.platformAssistant.ask.useMutation();
  const feedbackMutation = trpc.platformAssistant.submitFeedback.useMutation();

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Focus input when opened
  useEffect(() => {
    if (open && view === "chat" && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, view]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;
    const userMsg: Message = { role: "user", content: text.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const result = await askMutation.mutateAsync({
        question: text.trim(),
        conversationHistory: messages.slice(-6),
      });
      setMessages(prev => [...prev, { role: "assistant" as const, content: String(result.answer) }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Sorry, I couldn't process that. Please try again or contact your admin." }]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, messages, askMutation]);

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

  const feedbackTypeConfig: Record<FeedbackType, { icon: React.ReactNode; label: string; color: string }> = {
    bug: { icon: <Bug className="w-4 h-4" />, label: "Bug Report", color: "bg-red-500/10 text-red-400 border-red-500/20" },
    feature: { icon: <Lightbulb className="w-4 h-4" />, label: "Feature Request", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
    question: { icon: <HelpCircle className="w-4 h-4" />, label: "Question", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
    feedback: { icon: <MessageCircleQuestion className="w-4 h-4" />, label: "Feedback", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  };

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
        <div className="fixed bottom-6 right-6 z-50 w-[400px] h-[560px] bg-slate-900 border border-slate-700/50 rounded-2xl shadow-2xl shadow-black/40 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 border-b border-slate-700/50">
            <div className="flex items-center gap-2">
              {view === "feedback" && (
                <button onClick={() => setView("chat")} className="text-slate-400 hover:text-white transition-colors">
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <Bot className="w-5 h-5 text-blue-400" />
              <span className="font-semibold text-white text-sm">
                {view === "chat" ? "Team Operations Portal Assistant" : "Submit Report"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {view === "chat" && (
                <button
                  onClick={() => setView("feedback")}
                  className="text-slate-400 hover:text-amber-400 transition-colors p-1.5 rounded-lg hover:bg-slate-800"
                  title="Report a bug or submit feedback"
                >
                  <Bug className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {view === "chat" ? (
            <>
              {/* Messages */}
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

                {messages.map((msg, i) => (
                  <div key={i} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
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
          ) : (
            /* Feedback form */
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {fbSubmitted ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center mb-3">
                    <span className="text-2xl">✓</span>
                  </div>
                  <p className="text-sm font-medium text-emerald-400">Submitted successfully</p>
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
