"use client";

import { useState, useEffect } from "react";
import {
  X,
  MessageSquare,
  PhoneCall,
  Mail,
  Sparkles,
  Send,
  Clock,
  CheckCircle2,
  Play,
  Square,
  ExternalLink,
} from "lucide-react";

export interface OmnichannelTarget {
  entityType: "lead" | "deal" | "contact";
  entityId: string;
  name: string;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  topic?: string | null;
  value?: number | null;
}

interface OmnichannelModalProps {
  target: OmnichannelTarget | null;
  initialTab?: "whatsapp" | "call" | "email";
  isBatteries?: boolean;
  onClose: () => void;
  onLogged?: (message: string) => void;
}

const BATTERY_WA_TEMPLATES = [
  {
    label: "Dealer Margin & Price List",
    build: (t: OmnichannelTarget) =>
      `Hi ${t.name} 👋, thank you for your enquiry with Goodwin Batteries for ${t.company || "your dealership"}. Sharing our latest dealer price list, warranty slab (48-60 months), and credit onboarding terms. Let me know a good time for a quick call today! 🔋`,
  },
  {
    label: "Quotation / Sample Follow-Up",
    build: (t: OmnichannelTarget) =>
      `Hi ${t.name}, following up on the quotation we shared for ${t.topic || "Goodwin Batteries supply"}${t.value ? ` (₹${Number(t.value).toLocaleString("en-IN")})` : ""}. Please let us know if you'd like to confirm dispatch quantities or schedule a field visit.`,
  },
  {
    label: "PDC / Payment Reminder",
    build: (t: OmnichannelTarget) =>
      `Dear ${t.name}, gentle reminder from Goodwin Batteries Accounts regarding pending invoice settlement for ${t.company || "your account"}. Please share NEFT/RTGS UTR or PDC cheque details for smooth next dispatch.`,
  },
  {
    label: "Warranty Replacement Ready",
    build: (t: OmnichannelTarget) =>
      `Hi ${t.name}, good news! Your Goodwin Batteries warranty inspection is complete and the replacement unit is approved for dispatch. Please confirm delivery preference.`,
  },
];

const AGENCY_WA_TEMPLATES = [
  {
    label: "Proposal & Retainer Follow-Up",
    build: (t: OmnichannelTarget) =>
      `Hi ${t.name} 👋, following up on our ${t.topic || "Growth Marketing"} proposal for ${t.company || "your brand"}. Happy to walk through the 90-day ROI roadmap & deliverables on a quick 10-min call today! 🚀`,
  },
  {
    label: "Campaign Performance Check-In",
    build: (t: OmnichannelTarget) =>
      `Hi ${t.name}, our pod has updated the latest Meta / Google / E-commerce campaign metrics for ${t.company || "your brand"}. Let's connect briefly to review ROAS & next week's creative push.`,
  },
  {
    label: "Creative Approval Reminder",
    build: (t: OmnichannelTarget) =>
      `Hi ${t.name}, new creatives & reels are live in your Goodwin Grow AI Client Portal awaiting your green light so we can lock the publishing calendar! ✨`,
  },
  {
    label: "Meeting Confirmation",
    build: (t: OmnichannelTarget) =>
      `Hi ${t.name}, confirming our strategy call for ${t.company || "your account"}. Looking forward to speaking with you!`,
  },
];

const CALL_OUTCOMES = [
  "Connected — Interested / Moving Forward",
  "Connected — Requested Quotation / Proposal",
  "Connected — Callback Scheduled",
  "Connected — Price / Terms Negotiation",
  "No Answer / Voicemail",
  "Busy / Line Engaged",
  "Not Interested / Disqualified",
];

export function OmnichannelModal({
  target,
  initialTab = "whatsapp",
  isBatteries = false,
  onClose,
  onLogged,
}: OmnichannelModalProps) {
  const [tab, setTab] = useState<"whatsapp" | "call" | "email">(initialTab);
  const [waMessage, setWaMessage] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  // Krayin VoIP Call Disposition Logger state
  const [callOutcome, setCallOutcome] = useState(CALL_OUTCOMES[0]);
  const [callNotes, setCallNotes] = useState("");
  const [callSeconds, setCallSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [scheduleFollowUp, setScheduleFollowUp] = useState(true);
  const [followUpDate, setFollowUpDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );

  const [draftingAi, setDraftingAi] = useState(false);
  const [saving, setSaving] = useState(false);

  const templates = isBatteries ? BATTERY_WA_TEMPLATES : AGENCY_WA_TEMPLATES;

  useEffect(() => {
    if (target) {
      setTab(initialTab);
      setWaMessage(templates[0].build(target));
      setEmailSubject(
        `${target.topic || (isBatteries ? "Goodwin Batteries Supply" : "Growth Partnership")} — ${target.company || target.name}`
      );
      setEmailBody(templates[0].build(target));
      setCallNotes("");
      setCallSeconds(0);
      setTimerRunning(false);
    }
  }, [target, initialTab, isBatteries]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  if (!target) return null;

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  function getWhatsAppLink(message: string) {
    const digits = (target?.phone || "").replace(/\D/g, "");
    if (digits.length < 10) return null;
    const intl = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
  }

  async function handleGenerateAiDraft(channel: "WHATSAPP" | "EMAIL") {
    if (!target) return;
    setDraftingAi(true);
    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DRAFT_MESSAGE",
          context: {
            name: target.name,
            company: target.company,
            topic: target.topic,
            value: target.value,
            channel,
          },
        }),
      });
      const data = await res.json();
      if (data.success && data.data?.draft) {
        if (channel === "WHATSAPP") {
          setWaMessage(data.data.draft);
        } else {
          const lines = data.data.draft.split("\n");
          if (lines[0]?.toLowerCase().startsWith("subject:")) {
            setEmailSubject(lines[0].replace(/^subject:\s*/i, "").trim());
            setEmailBody(lines.slice(1).join("\n").trim());
          } else {
            setEmailBody(data.data.draft);
          }
        }
      }
    } finally {
      setDraftingAi(false);
    }
  }

  async function logActivity(type: string, title: string, description: string) {
    if (!target) return;
    const payload: Record<string, any> = {
      type,
      title,
      description,
    };
    if (target.entityType === "lead") payload.leadId = target.entityId;
    if (target.entityType === "deal") payload.dealId = target.entityId;
    if (target.entityType === "contact") payload.contactId = target.entityId;

    await fetch("/api/activities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  async function handleSendWhatsApp() {
    setSaving(true);
    try {
      await logActivity("WHATSAPP", `WhatsApp Sent to ${target!.name}`, waMessage);
      const url = getWhatsAppLink(waMessage);
      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      onLogged?.("WhatsApp message opened & logged to CRM timeline");
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleLogCall(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setTimerRunning(false);
    try {
      const durText = callSeconds > 0 ? ` (${formatDuration(callSeconds)})` : "";
      await logActivity(
        "CALL",
        `Call: ${callOutcome}${durText}`,
        callNotes.trim() || `Outbound call logged with ${target!.name} (${target!.phone || "No phone"})`
      );

      if (scheduleFollowUp && followUpDate) {
        const taskPayload: Record<string, any> = {
          title: `Follow-up after call: ${target!.name} (${target!.company || "Prospect"})`,
          description: `Previous call outcome: ${callOutcome}. ${callNotes}`,
          dueDate: new Date(followUpDate).toISOString(),
          priority: "HIGH",
        };
        if (target!.entityType === "lead") taskPayload.leadId = target!.entityId;
        if (target!.entityType === "deal") taskPayload.dealId = target!.entityId;
        if (target!.entityType === "contact") taskPayload.contactId = target!.entityId;

        await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(taskPayload),
        });
      }

      onLogged?.("Call disposition logged" + (scheduleFollowUp ? " & follow-up task scheduled" : ""));
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleSendEmail() {
    setSaving(true);
    try {
      await logActivity("EMAIL", `Email: ${emailSubject}`, emailBody);
      if (target!.email) {
        window.location.href = `mailto:${target!.email}?subject=${encodeURIComponent(
          emailSubject
        )}&body=${encodeURIComponent(emailBody)}`;
      }
      onLogged?.("Email opened & logged to CRM timeline");
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
              Omnichannel Communication Hub
            </div>
            <h3 className="text-base font-black text-slate-900 mt-0.5">
              {target.name} {target.company ? `• ${target.company}` : ""}
            </h3>
            <p className="text-[11px] text-slate-500">
              {target.phone || "No phone"} • {target.email || "No email"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Channel Switcher Tabs */}
        <div className="px-5 pt-4 flex items-center gap-2">
          <button
            onClick={() => setTab("whatsapp")}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
              tab === "whatsapp"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          <button
            onClick={() => setTab("call")}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
              tab === "call"
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>VoIP / Call Log</span>
          </button>
          <button
            onClick={() => setTab("email")}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
              tab === "email"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-5">
          {tab === "whatsapp" && (
            <div className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-slate-600">Frappe-Style Quick Templates</span>
                  <button
                    type="button"
                    onClick={() => handleGenerateAiDraft("WHATSAPP")}
                    disabled={draftingAi}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-extrabold cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{draftingAi ? "Drafting..." : "AI Draft"}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setWaMessage(tpl.build(target))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 text-[11px] font-semibold transition cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Message Preview</label>
                <textarea
                  rows={5}
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  disabled={saving || !waMessage.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{saving ? "Logging..." : "Send WhatsApp & Log Activity"}</span>
                </button>
              </div>
            </div>
          )}

          {tab === "call" && (
            <form onSubmit={handleLogCall} className="space-y-3.5">
              {/* Click-to-Dial + Live Call Timer */}
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-blue-800">Krayin VoIP Call Timer</div>
                  <div className="text-xl font-mono font-black text-blue-950 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <span>{formatDuration(callSeconds)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {target.phone && (
                    <a
                      href={`tel:${target.phone}`}
                      onClick={() => setTimerRunning(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                    >
                      <PhoneCall className="w-3.5 h-3.5" /> Dial Now
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setTimerRunning((v) => !v)}
                    className={`p-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      timerRunning
                        ? "bg-rose-100 border-rose-300 text-rose-700"
                        : "bg-white border-blue-200 text-blue-700"
                    }`}
                    title={timerRunning ? "Stop Timer" : "Start Timer"}
                  >
                    {timerRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Call Disposition / Outcome *</label>
                <select
                  value={callOutcome}
                  onChange={(e) => setCallOutcome(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                >
                  {CALL_OUTCOMES.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Call Summary & Next Steps</label>
                <textarea
                  rows={3}
                  placeholder="Key takeaways, objections, quantity discussed, or committed timeline..."
                  value={callNotes}
                  onChange={(e) => setCallNotes(e.target.value)}
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scheduleFollowUp}
                    onChange={(e) => setScheduleFollowUp(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Auto-schedule follow-up task</span>
                </label>
                {scheduleFollowUp && (
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg font-medium"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saving ? "Saving..." : "Log Call Activity"}</span>
                </button>
              </div>
            </form>
          )}

          {tab === "email" && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">
                  To: {target.email || "No email on record"}
                </span>
                <button
                  type="button"
                  onClick={() => handleGenerateAiDraft("EMAIL")}
                  disabled={draftingAi}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-extrabold cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{draftingAi ? "Drafting..." : "AI Draft Email"}</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Body</label>
                <textarea
                  rows={5}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSendEmail}
                  disabled={saving || !emailSubject.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{saving ? "Logging..." : "Open Email & Log Activity"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
