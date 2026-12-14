import React, { useState } from "react";
import { Loader2, MessageSquare, Send, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  rewrite?: string | null;
  missing?: string[];
  isDemo?: boolean;
}

const QUICK_PROMPTS = [
  "What categories can I report?",
  "How do I report an issue?",
  "Check status of CIV-2026-1001",
  "Rewrite: big hole in road near school",
];

export function CivicAIChatWidget() {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content:
        "Hello! I am CivicAI Assistant. Ask me about complaint categories, how to report, rewriting/translating descriptions (EN/HI/MR), or checking a complaint ID.",
      isDemo: true,
    },
  ]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);
    try {
      const res = await api.aiChat({
        message: trimmed,
        language: locale,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply,
          rewrite: res.suggested_rewrite,
          missing: res.missing_information,
          isDemo: res.is_demo_output,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? `Sorry, I could not process that: ${err.message}`
              : "Assistant temporarily unavailable.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-civic-navy px-4 py-3 text-xs font-semibold text-white shadow-elevated hover:bg-civic-navy-light transition-colors"
          aria-label="Open CivicAI Assistant"
        >
          <MessageSquare className="h-4 w-4 text-emerald-300" />
          <span>AI Assistant</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[92vw] sm:w-96 rounded-2xl border border-civic-border bg-white shadow-elevated flex flex-col max-h-[75vh] overflow-hidden">
          <div className="flex items-center justify-between bg-civic-navy px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-300" />
              <div>
                <div className="text-xs font-semibold">CivicAI Assistant</div>
                <div className="text-[10px] text-slate-300">
                  Categories • Rewrite • Translate • Status
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close AI Assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-civic-surface">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-civic-navy text-white"
                      : "bg-white border border-civic-border text-slate-800"
                  }`}
                >
                  <p>{m.content}</p>
                  {m.rewrite && (
                    <div className="mt-2 rounded-lg bg-civic-blue-soft p-2 text-[11px] text-civic-navy border border-blue-200">
                      <span className="font-semibold block mb-0.5">Suggested Rewrite:</span>
                      {m.rewrite}
                    </div>
                  )}
                  {m.missing && m.missing.length > 0 && (
                    <div className="mt-2 text-[11px] text-amber-800">
                      <span className="font-semibold">Missing details:</span>{" "}
                      {m.missing.join(", ")}
                    </div>
                  )}
                  {m.isDemo && m.role === "assistant" && (
                    <div className="mt-1 text-[10px] text-slate-400">
                      Demo Assistant Mode
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 bg-white px-3 py-2 flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendMessage(qp)}
                className="shrink-0 rounded-full border border-civic-border bg-civic-surface px-2.5 py-1 text-[10px] font-medium text-civic-navy hover:bg-slate-100"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-civic-border bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything or paste draft..."
              className="flex-1 rounded-lg border border-civic-border px-3 py-1.5 text-xs focus:border-civic-navy focus:outline-none"
            />
            <Button type="submit" size="sm" disabled={loading || !input.trim()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
