"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  X,
  Bot,
  AlertTriangle,
  CheckCircle2,
  Zap,
  Send,
  ArrowRight,
  TrendingUp,
  Flame,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

interface AiCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  workspaceName?: string;
}

export function AiCopilotDrawer({ open, onClose, workspaceName }: AiCopilotDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [brief, setBrief] = useState<any | null>(null);
  const [executingAction, setExecutingAction] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: "assistant" | "user"; text: string }>>([]);

  useEffect(() => {
    if (open) {
      loadCopilotBrief();
    }
  }, [open]);

  async function loadCopilotBrief() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/copilot");
      const data = await res.json();
      if (data.success) {
        setBrief(data.data);
      }
    } catch (err) {
      console.error("Failed to load AI Co-Pilot", err);
    } finally {
      setLoading(false);
    }
  }

  async function executeAgentAction(actionId: string) {
    setExecutingAction(actionId);
    setActionToast(null);
    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: actionId }),
      });
      const data = await res.json();
      if (data.success) {
        setActionToast(data.message || "Autonomous AI action completed!");
        await loadCopilotBrief();
      } else {
        setActionToast(data.error || "Action could not be executed");
      }
    } catch {
      setActionToast("Network error executing AI action");
    } finally {
      setExecutingAction(null);
    }
  }

  async function handleAsk(promptOverride?: string) {
    const q = (promptOverride ?? chatInput).trim();
    if (!q || asking) return;
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!promptOverride) setChatInput("");
    setAsking(true);
    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ASK", prompt: q }),
      });
      const data = await res.json();
      if (data.success && data.data?.reply) {
        setMessages((prev) => [...prev, { role: "assistant", text: data.data.reply }]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", text: data.error || "Unable to analyze right now." }]);
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: "Connection error reaching AI Co-Pilot." }]);
    } finally {
      setAsking(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end">
      <div className="bg-white w-full max-w-xl h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-400 flex items-center justify-center shadow-lg">
              <Bot className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black tracking-tight">Comp AI Sales Co-Pilot</h2>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-extrabold uppercase">
                  Agentic
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Autonomous CRM intelligence for {brief?.tenantName || workspaceName || "your workspace"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={loadCopilotBrief}
              title="Refresh Intelligence"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/60">
          {actionToast && (
            <div className="p-3 rounded-xl bg-emerald-900 text-emerald-100 text-xs font-bold flex items-center justify-between gap-2 shadow-sm">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {actionToast}
              </span>
              <button onClick={() => setActionToast(null)} className="text-emerald-300 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Pipeline Health & Live Forecast Card */}
          {brief && (
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> CRM Health
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">{brief.healthScore}/100</div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className={`h-1.5 rounded-full ${
                      brief.healthScore >= 80
                        ? "bg-emerald-500"
                        : brief.healthScore >= 55
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${brief.healthScore}%` }}
                  />
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-600" /> Weighted Forecast
                </div>
                <div className="text-lg font-black text-emerald-700 mt-1 truncate">
                  ₹{Math.round(brief.metrics.weightedForecast || 0).toLocaleString("en-IN")}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{brief.metrics.openDeals} open deals</div>
              </div>

              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-rose-500" /> Hot Leads
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">{brief.metrics.hotLeads}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">of {brief.metrics.openLeads} open leads</div>
              </div>
            </div>
          )}

          {/* Autonomous Risk Radar & 1-Click Agent Actions */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>AI Risk Radar & Autonomous Actions</span>
            </div>

            {loading && !brief ? (
              <div className="p-6 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
                Scanning leads, deals, SLAs, and receivables...
              </div>
            ) : (
              (brief?.risks || []).map((risk: any) => (
                <div
                  key={risk.id}
                  className={`p-3.5 rounded-2xl border space-y-2 ${
                    risk.severity === "HIGH"
                      ? "bg-rose-50/70 border-rose-200"
                      : risk.severity === "MEDIUM"
                      ? "bg-amber-50/70 border-amber-200"
                      : "bg-emerald-50/70 border-emerald-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {risk.severity === "INFO" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 ${
                            risk.severity === "HIGH" ? "text-rose-600" : "text-amber-600"
                          }`}
                        />
                      )}
                      <span className="text-xs font-bold text-slate-900">{risk.title}</span>
                    </div>
                    <Link
                      href={risk.href}
                      onClick={onClose}
                      className="text-[11px] font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-0.5 shrink-0"
                    >
                      Open <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{risk.description}</p>
                  {risk.actionId && (
                    <button
                      onClick={() => executeAgentAction(risk.actionId)}
                      disabled={executingAction === risk.actionId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3 text-emerald-400" />
                      <span>
                        {executingAction === risk.actionId ? "Executing..." : risk.actionLabel}
                      </span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Interactive AI Chat & Quick Prompts */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Ask Your Live CRM Database</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "Show my hottest leads",
                "Pipeline revenue forecast",
                "Check overdue SLA risks",
                "Team workload breakdown",
              ].map((q) => (
                <button
                  key={q}
                  onClick={() => handleAsk(q)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 text-[11px] font-semibold transition cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            {messages.length > 0 && (
              <div className="space-y-2.5 max-h-60 overflow-y-auto pt-2 border-t border-slate-100">
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-xl text-xs whitespace-pre-line leading-relaxed ${
                      m.role === "user"
                        ? "bg-slate-900 text-white ml-8"
                        : "bg-emerald-50/70 border border-emerald-100 text-slate-800 mr-4"
                    }`}
                  >
                    {m.text}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Prompt Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            placeholder="Ask AI about hot leads, deal forecast, team workload..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          <button
            type="submit"
            disabled={asking || !chatInput.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{asking ? "..." : "Ask"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
