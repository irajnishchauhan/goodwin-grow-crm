"use client";

import { useEffect, useState, useMemo } from "react";
import {
  TrendingUp,
  Plus,
  Search,
  CheckCircle2,
  Phone,
  Mail,
  Building2,
  X,
  ArrowRight,
  Download,
  Upload,
  Filter,
  FileSpreadsheet,
  Edit2,
  Trash2,
  User,
  Save,
  AlertTriangle,
  Clock,
  Activity as ActivityIcon,
  Calendar,
  ChevronRight,
  MessageSquare,
  Sparkles,
  CheckSquare,
  Square,
  Kanban,
  List,
  Flame,
  RotateCcw,
  Shuffle,
  Send,
  PhoneCall,
  Users2,
  Target,
  Award,
  ArrowUpDown,
  BatteryCharging,
  ExternalLink,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { mapCsvToLeadRows } from "@/lib/csv";
import { OmnichannelModal, type OmnichannelTarget } from "@/components/crm/OmnichannelModal";

const BATTERY_REQUIREMENTS = [
  "Dealer Network Stocking & Distribution",
  "Lithium E-Rickshaw & 3W Fleet Supply",
  "Tall Tubular Inverter & Solar Distribution",
  "Automotive Silver-Alloy Starter Batteries",
  "Commercial Fleet Battery Bulk Contract",
  "Solar ESS & Industrial UPS Battery Bank",
  "Two-Wheeler VRLA Wholesale Dealership",
  "OEM / Institutional Tender Supply",
];

const AGENCY_SERVICES = [
  "Full Stack Growth Marketing Retainer",
  "Performance Ads & Meta Funnels",
  "Google Ads & High-Intent Search",
  "E-Commerce Ads (Amazon / Flipkart / Blinkit)",
  "Social Media Content & Reels Retainer",
  "SEO & Google Business Profile Optimization",
  "High-Converting Landing Page & WhatsApp Bot",
  "Brand Identity & Creative Production Pod",
];

const BATTERY_LOST_REASONS = [
  "Competitor pricing / higher dealer margin offered",
  "Credit limit / payment terms mismatch",
  "Territory exclusivity unavailable",
  "Delayed procurement / seasonal slowdown",
  "Unresponsive after quotation & sample dispatch",
  "Minimum order quantity (MOQ) not met",
];

const AGENCY_LOST_REASONS = [
  "Competitor chosen (pricing)",
  "Competitor chosen (features/offer)",
  "Budget constraints / price objection",
  "Postponed / paused marketing expansion",
  "Decided to build in-house",
  "Unresponsive / ghosted after proposal",
  "Mismatch in agency service scope",
];

const LEAD_SOURCES = [
  "Website Inbound",
  "WhatsApp Business",
  "Meta Ads",
  "Google Ads",
  "Dealer Referral",
  "Field Sales Visit",
  "Trade Show / Expo",
  "IndiaMART / B2B Portal",
  "Cold Call",
  "CSV Import",
];

const LEAD_STAGES = [
  { id: "NEW", label: "New", color: "bg-blue-100 text-blue-800 border-blue-200", dot: "bg-blue-500", barBg: "bg-blue-50/70" },
  { id: "CONTACTED", label: "Contacted", color: "bg-indigo-100 text-indigo-800 border-indigo-200", dot: "bg-indigo-500", barBg: "bg-indigo-50/70" },
  { id: "QUALIFIED", label: "Qualified", color: "bg-emerald-100 text-emerald-800 border-emerald-200", dot: "bg-emerald-500", barBg: "bg-emerald-50/70" },
  { id: "PROPOSAL", label: "Proposal", color: "bg-amber-100 text-amber-800 border-amber-200", dot: "bg-amber-500", barBg: "bg-amber-50/70" },
  { id: "CONVERTED", label: "Converted", color: "bg-teal-100 text-teal-800 border-teal-200", dot: "bg-teal-500", barBg: "bg-teal-50/70" },
  { id: "LOST", label: "Lost", color: "bg-rose-100 text-rose-800 border-rose-200", dot: "bg-rose-500", barBg: "bg-rose-50/70" },
];

type SmartView =
  | "ALL"
  | "MY_LEADS"
  | "HOT"
  | "OVERDUE"
  | "UNASSIGNED"
  | "NEW_UNTOUCHED"
  | "CONVERTED"
  | "LOST";

function getScoreBadge(score: number) {
  if (score >= 75) {
    return { label: "Hot", cls: "bg-rose-100 text-rose-800 border-rose-200", bar: "bg-rose-500" };
  }
  if (score >= 45) {
    return { label: "Warm", cls: "bg-amber-100 text-amber-800 border-amber-200", bar: "bg-amber-500" };
  }
  return { label: "Cold", cls: "bg-sky-100 text-sky-800 border-sky-200", bar: "bg-sky-400" };
}

function getPriorityBadge(priority: string) {
  switch (priority) {
    case "URGENT":
      return "bg-rose-100 text-rose-800 border-rose-200";
    case "HIGH":
      return "bg-orange-100 text-orange-800 border-orange-200";
    case "MEDIUM":
      return "bg-blue-50 text-blue-700 border-blue-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

function formatWhatsAppUrl(phone?: string | null, name?: string) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const intl = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(`Hi ${name || ""}, following up on your enquiry with Goodwin.`);
  return `https://wa.me/${intl}?text=${text}`;
}

export default function LeadsPage() {
  // Active workspace / user session context
  const [activeTenant, setActiveTenant] = useState<{ id: string; name: string; code: string } | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const isBatteries = activeTenant?.code === "goodwin-batteries";
  const isAgency = activeTenant?.code === "goodwin-grow-ai";

  const serviceOptions = isBatteries ? BATTERY_REQUIREMENTS : AGENCY_SERVICES;
  const lostReasonOptions = isBatteries ? BATTERY_LOST_REASONS : AGENCY_LOST_REASONS;

  // Data & Filters
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [smartView, setSmartView] = useState<SmartView>("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [assignedOwnerFilter, setAssignedOwnerFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"recent" | "score" | "value" | "followup">("recent");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Drag-and-drop state for Kanban
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);

  // Create Lead Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState("Website Inbound");
  const [serviceRequired, setServiceRequired] = useState("");
  const [dealValue, setDealValue] = useState<number | string>(150000);
  const [nextFollowUp, setNextFollowUp] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 16));
  const [priority, setPriority] = useState("MEDIUM");
  const [score, setScore] = useState(65);
  const [assignedOwnerId, setAssignedOwnerId] = useState("");
  const [clientId, setClientId] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  // Edit Lead Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<any | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStatus, setEditStatus] = useState("NEW");
  const [editPriority, setEditPriority] = useState("MEDIUM");
  const [editScore, setEditScore] = useState(50);
  const [editSource, setEditSource] = useState("");
  const [editServiceRequired, setEditServiceRequired] = useState("");
  const [editDealValue, setEditDealValue] = useState<number | string>(0);
  const [editNextFollowUp, setEditNextFollowUp] = useState("");
  const [editLostReason, setEditLostReason] = useState("");
  const [editAssignedOwnerId, setEditAssignedOwnerId] = useState("");
  const [editClientId, setEditClientId] = useState("");
  const [editTagsInput, setEditTagsInput] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Lead 360° Slideover State
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [activeLeadDetail, setActiveLeadDetail] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<"overview" | "timeline" | "tasks">("overview");
  // Quick Activity Form inside 360° Drawer
  const [actType, setActType] = useState<"CALL" | "WHATSAPP" | "EMAIL" | "MEETING" | "NOTE">("CALL");
  const [actTitle, setActTitle] = useState("");
  const [actDesc, setActDesc] = useState("");
  const [savingAct, setSavingAct] = useState(false);
  // Quick Task Form inside 360° Drawer
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [taskPriority, setTaskPriority] = useState("HIGH");
  const [savingTask, setSavingTask] = useState(false);

  // Convert Lead Modal (Zoho 3-Record + Batteries Partner Onboarding)
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [convertDealTitle, setConvertDealTitle] = useState("");
  const [convertDealValue, setConvertDealValue] = useState(100000);
  const [convertToPartner, setConvertToPartner] = useState(true);
  const [convertPartnerType, setConvertPartnerType] = useState<"DEALER" | "DISTRIBUTOR" | "RETAILER">("DEALER");
  const [convertCreditLimit, setConvertCreditLimit] = useState(250000);
  const [converting, setConverting] = useState(false);

  // CSV Import Modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRawText, setImportRawText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [importResult, setImportResult] = useState<any | null>(null);

  // Bulk Selection State
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Frappe / Krayin Omnichannel Modal State
  const [omnichannelTarget, setOmnichannelTarget] = useState<OmnichannelTarget | null>(null);
  const [omnichannelTab, setOmnichannelTab] = useState<"whatsapp" | "call" | "email">("whatsapp");

  function openOmnichannel(lead: any, tab: "whatsapp" | "call" | "email") {
    setOmnichannelTab(tab);
    setOmnichannelTarget({
      entityType: "lead",
      entityId: lead.id,
      name: `${lead.firstName} ${lead.lastName}`,
      company: lead.companyName,
      phone: lead.phone,
      email: lead.email,
      topic: lead.serviceRequired,
      value: lead.dealValue ? Number(lead.dealValue) : null,
    });
  }

  function showToast(text: string, type: "success" | "error" = "success") {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  }

  useEffect(() => {
    fetchSession();
    fetchTeam();
    fetchClients();
    fetchLeads();
  }, []);

  async function fetchSession() {
    try {
      const res = await fetch("/api/auth/session");
      const data = await res.json();
      if (data.success && data.data) {
        setActiveTenant(data.data.activeTenant || null);
        setCurrentUserId(data.data.user?.id || null);
      }
    } catch (err) {
      console.error("Failed to fetch session", err);
    }
  }

  async function fetchTeam() {
    try {
      const res = await fetch("/api/team");
      const data = await res.json();
      if (data.success) {
        setTeamMembers(data.data || []);
      }
    } catch (err) {
      console.error("Failed to load team members", err);
    }
  }

  async function fetchClients() {
    try {
      const res = await fetch("/api/agency/clients");
      const data = await res.json();
      if (data.success) setClients(data.data || []);
    } catch {
      // Optional in non-agency workspaces
    }
  }

  async function fetchLeads() {
    try {
      setLoading(true);
      const res = await fetch("/api/leads");
      const data = await res.json();
      if (data.success) {
        setLeads(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function resetAllFilters() {
    setSearch("");
    setSmartView("ALL");
    setStatusFilter("ALL");
    setPriorityFilter("ALL");
    setSourceFilter("ALL");
    setAssignedOwnerFilter("ALL");
  }

  const hasActiveFilters =
    search.trim() !== "" ||
    smartView !== "ALL" ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    sourceFilter !== "ALL" ||
    assignedOwnerFilter !== "ALL";

  const now = new Date();

  // Compute Zoho CRM KPIs & Smart View Counts from all workspace leads
  const kpis = useMemo(() => {
    const total = leads.length;
    const openLeads = leads.filter((l) => !["CONVERTED", "LOST"].includes(l.status));
    const converted = leads.filter((l) => l.status === "CONVERTED").length;
    const lost = leads.filter((l) => l.status === "LOST").length;
    const hot = leads.filter((l) => (Number(l.score) || 0) >= 75 && !["CONVERTED", "LOST"].includes(l.status)).length;
    const overdue = leads.filter(
      (l) => l.nextFollowUp && new Date(l.nextFollowUp) < now && !["CONVERTED", "LOST"].includes(l.status)
    ).length;
    const unassigned = leads.filter((l) => !l.assignedOwnerId && !["CONVERTED", "LOST"].includes(l.status)).length;
    const untouched = leads.filter((l) => l.status === "NEW").length;
    const myLeads = currentUserId ? leads.filter((l) => l.assignedOwnerId === currentUserId).length : 0;
    const openPipelineValue = openLeads.reduce((acc, l) => acc + (Number(l.dealValue) || 0), 0);
    const avgScore =
      total > 0 ? Math.round(leads.reduce((acc, l) => acc + (Number(l.score) || 0), 0) / total) : 0;
    const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0;

    return {
      total,
      openCount: openLeads.length,
      converted,
      lost,
      hot,
      overdue,
      unassigned,
      untouched,
      myLeads,
      openPipelineValue,
      avgScore,
      conversionRate,
    };
  }, [leads, currentUserId]);

  const availableSources = useMemo(() => {
    const set = new Set<string>(LEAD_SOURCES);
    leads.forEach((l) => {
      if (l.source) set.add(l.source);
    });
    return Array.from(set);
  }, [leads]);

  // Filtered & Sorted Leads
  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = leads.filter((l) => {
      // Smart View filter
      if (smartView === "MY_LEADS" && currentUserId && l.assignedOwnerId !== currentUserId) return false;
      if (smartView === "HOT" && !((Number(l.score) || 0) >= 75 && !["CONVERTED", "LOST"].includes(l.status))) return false;
      if (
        smartView === "OVERDUE" &&
        !(l.nextFollowUp && new Date(l.nextFollowUp) < now && !["CONVERTED", "LOST"].includes(l.status))
      )
        return false;
      if (smartView === "UNASSIGNED" && (l.assignedOwnerId || ["CONVERTED", "LOST"].includes(l.status))) return false;
      if (smartView === "NEW_UNTOUCHED" && l.status !== "NEW") return false;
      if (smartView === "CONVERTED" && l.status !== "CONVERTED") return false;
      if (smartView === "LOST" && l.status !== "LOST") return false;

      // Dropdown filters
      if (statusFilter !== "ALL" && l.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && l.priority !== priorityFilter) return false;
      if (sourceFilter !== "ALL" && (l.source || "").toLowerCase() !== sourceFilter.toLowerCase()) return false;
      if (assignedOwnerFilter !== "ALL") {
        if (assignedOwnerFilter === "me") {
          if (currentUserId && l.assignedOwnerId !== currentUserId) return false;
        } else if (assignedOwnerFilter === "UNASSIGNED") {
          if (l.assignedOwnerId) return false;
        } else if (l.assignedOwnerId !== assignedOwnerFilter) {
          return false;
        }
      }

      // Search query
      if (q) {
        const hay = [
          l.firstName,
          l.lastName,
          l.companyName,
          l.email,
          l.phone,
          l.serviceRequired,
          l.source,
          l.assignedOwner?.fullName,
          ...(Array.isArray(l.tags) ? l.tags : []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "score") return (Number(b.score) || 0) - (Number(a.score) || 0);
      if (sortBy === "value") return (Number(b.dealValue) || 0) - (Number(a.dealValue) || 0);
      if (sortBy === "followup") {
        const aTime = a.nextFollowUp ? new Date(a.nextFollowUp).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.nextFollowUp ? new Date(b.nextFollowUp).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [leads, smartView, statusFilter, priorityFilter, sourceFilter, assignedOwnerFilter, search, sortBy, currentUserId]);

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setDuplicateWarning(null);

    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          companyName: companyName || null,
          email: email || null,
          phone: phone || null,
          source,
          serviceRequired: serviceRequired || null,
          dealValue: dealValue ? Number(dealValue) : null,
          nextFollowUp: nextFollowUp ? new Date(nextFollowUp) : null,
          priority,
          score,
          tags,
          assignedOwnerId: assignedOwnerId || null,
          clientId: clientId || null,
        }),
      });

      const data = await res.json();

      if (res.status === 409 || data.isDuplicate) {
        setDuplicateWarning(data.error || "Duplicate lead detected: A lead with this email or phone number already exists.");
        setCreating(false);
        return;
      }

      if (data.success) {
        setCreateModalOpen(false);
        resetCreateForm();
        showToast(`Lead "${firstName} ${lastName}" added to pipeline`);
        fetchLeads();
      } else {
        showToast(data.error || "Failed to create lead", "error");
      }
    } catch {
      showToast("Error creating lead", "error");
    } finally {
      setCreating(false);
    }
  }

  function resetCreateForm() {
    setFirstName("");
    setLastName("");
    setCompanyName("");
    setEmail("");
    setPhone("");
    setSource("Website Inbound");
    setServiceRequired("");
    setDealValue(isBatteries ? 250000 : 150000);
    setNextFollowUp(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    setPriority("MEDIUM");
    setScore(65);
    setAssignedOwnerId("");
    setClientId("");
    setTagsInput("");
    setDuplicateWarning(null);
  }

  async function openLeadDetail(leadId: string) {
    setDetailModalOpen(true);
    setDetailTab("overview");
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/leads/${leadId}`);
      const data = await res.json();
      if (data.success) {
        setActiveLeadDetail(data.data);
      } else {
        showToast(data.error || "Failed to load lead details", "error");
        setDetailModalOpen(false);
      }
    } catch {
      showToast("Error fetching lead history", "error");
      setDetailModalOpen(false);
    } finally {
      setLoadingDetail(false);
    }
  }

  async function refreshActiveLeadDetail(leadId: string) {
    try {
      const res = await fetch(`/api/leads/${leadId}`);
      const data = await res.json();
      if (data.success) {
        setActiveLeadDetail(data.data);
      }
    } catch {
      // ignore
    }
  }

  // Inline Status / Blueprint Stage Transition
  async function handleQuickStageChange(lead: any, nextStatus: string) {
    if (lead.status === nextStatus) return;

    if (nextStatus === "CONVERTED") {
      openConvert(lead);
      return;
    }

    let lostReason: string | undefined;
    if (nextStatus === "LOST") {
      const prompted = window.prompt(
        `Enter Lost Reason for ${lead.firstName} ${lead.lastName} (e.g. "${lostReasonOptions[0]}"):`,
        lostReasonOptions[0]
      );
      if (prompted === null) return;
      lostReason = prompted.trim() || lostReasonOptions[0];
    }

    // Optimistic update
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, status: nextStatus, lostReason: lostReason || l.lostReason } : l))
    );
    if (activeLeadDetail && activeLeadDetail.id === lead.id) {
      setActiveLeadDetail((prev: any) =>
        prev ? { ...prev, status: nextStatus, lostReason: lostReason || prev.lostReason } : prev
      );
    }

    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, lostReason }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Moved ${lead.firstName} ${lead.lastName} → ${nextStatus}`);
        if (activeLeadDetail && activeLeadDetail.id === lead.id) {
          refreshActiveLeadDetail(lead.id);
        }
        fetchLeads();
      } else {
        showToast(data.error || "Failed to update lead stage", "error");
        fetchLeads();
      }
    } catch {
      showToast("Network error updating stage", "error");
      fetchLeads();
    }
  }

  // Log Activity inside Lead 360° Drawer
  async function handleLogLeadActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLeadDetail || !actTitle.trim()) return;
    setSavingAct(true);
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: actType,
          title: actTitle.trim(),
          description: actDesc.trim() || null,
          leadId: activeLeadDetail.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActTitle("");
        setActDesc("");
        showToast(`${actType} logged to lead timeline`);
        await refreshActiveLeadDetail(activeLeadDetail.id);
      } else {
        showToast(data.error || "Failed to log activity", "error");
      }
    } catch {
      showToast("Error logging activity", "error");
    } finally {
      setSavingAct(false);
    }
  }

  // Create Follow-up Task inside Lead 360° Drawer
  async function handleCreateLeadTask(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLeadDetail || !taskTitle.trim()) return;
    setSavingTask(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          dueDate: taskDue ? new Date(taskDue).toISOString() : undefined,
          priority: taskPriority,
          leadId: activeLeadDetail.id,
          assignedToId: activeLeadDetail.assignedOwnerId || currentUserId || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTaskTitle("");
        showToast("Follow-up task scheduled for lead");
        await refreshActiveLeadDetail(activeLeadDetail.id);
      } else {
        showToast(data.error || "Failed to create task", "error");
      }
    } catch {
      showToast("Error creating follow-up task", "error");
    } finally {
      setSavingTask(false);
    }
  }

  function openEdit(lead: any) {
    setEditingLead(lead);
    setEditFirstName(lead.firstName);
    setEditLastName(lead.lastName);
    setEditCompanyName(lead.companyName || "");
    setEditEmail(lead.email || "");
    setEditPhone(lead.phone || "");
    setEditStatus(lead.status);
    setEditPriority(lead.priority);
    setEditScore(lead.score || 50);
    setEditSource(lead.source || "");
    setEditServiceRequired(lead.serviceRequired || "");
    setEditDealValue(lead.dealValue || 0);
    setEditNextFollowUp(
      lead.nextFollowUp ? new Date(lead.nextFollowUp).toISOString().slice(0, 16) : ""
    );
    setEditLostReason(lead.lostReason || "");
    setEditAssignedOwnerId(lead.assignedOwnerId || "");
    setEditClientId(lead.clientId || "");
    setEditTagsInput(Array.isArray(lead.tags) ? lead.tags.join(", ") : "");
    setEditModalOpen(true);
  }

  async function handleUpdateLead(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLead) return;
    setSavingEdit(true);

    try {
      const tags = editTagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch(`/api/leads/${editingLead.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: editFirstName,
          lastName: editLastName,
          companyName: editCompanyName || null,
          email: editEmail || null,
          phone: editPhone || null,
          status: editStatus,
          priority: editPriority,
          score: Number(editScore) || 0,
          tags,
          source: editSource,
          serviceRequired: editServiceRequired || null,
          dealValue: editDealValue ? Number(editDealValue) : null,
          nextFollowUp: editNextFollowUp ? new Date(editNextFollowUp) : null,
          lostReason: editStatus === "LOST" ? editLostReason : null,
          assignedOwnerId: editAssignedOwnerId || null,
          clientId: editClientId || null,
          convertToDeal: editStatus === "CONVERTED" && editingLead.status !== "CONVERTED",
        }),
      });

      const data = await res.json();
      if (data.success) {
        setEditModalOpen(false);
        setEditingLead(null);
        showToast("Lead updated successfully");
        fetchLeads();
      } else {
        showToast(data.error || "Failed to update lead", "error");
      }
    } catch {
      showToast("Error updating lead", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteLead(leadId: string, leadName: string) {
    if (!confirm(`Are you sure you want to permanently delete lead "${leadName}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        if (editingLead && editingLead.id === leadId) {
          setEditModalOpen(false);
          setEditingLead(null);
        }
        if (activeLeadDetail && activeLeadDetail.id === leadId) {
          setDetailModalOpen(false);
          setActiveLeadDetail(null);
        }
        showToast(`Deleted lead "${leadName}"`);
        fetchLeads();
      } else {
        showToast(data.error || "Failed to delete lead (RBAC restriction)", "error");
      }
    } catch {
      showToast("Error deleting lead", "error");
    }
  }

  function openConvert(lead: any) {
    setSelectedLead(lead);
    setConvertDealTitle(
      `${lead.companyName || `${lead.firstName} ${lead.lastName}`} - ${lead.serviceRequired || (isBatteries ? "Battery Supply Deal" : "Growth Deal")}`
    );
    setConvertDealValue(Number(lead.dealValue) || (isBatteries ? 250000 : 100000));
    setConvertToPartner(isBatteries);
    setConvertPartnerType("DEALER");
    setConvertCreditLimit(250000);
    setConvertModalOpen(true);
  }

  async function handleConvert(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLead) return;

    setConverting(true);
    try {
      const res = await fetch(`/api/leads/${selectedLead.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealTitle: convertDealTitle,
          dealValue: Number(convertDealValue) || 0,
          convertToPartner: isBatteries ? convertToPartner : false,
          partnerType: convertPartnerType,
          creditLimit: Number(convertCreditLimit) || 250000,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setConvertModalOpen(false);
        setSelectedLead(null);
        showToast(
          isBatteries && convertToPartner
            ? `Lead converted to Deal, Contact & Active ${convertPartnerType}!`
            : "Lead converted to Account, Contact & Pipeline Deal!"
        );
        if (activeLeadDetail && activeLeadDetail.id === selectedLead.id) {
          refreshActiveLeadDetail(selectedLead.id);
        }
        fetchLeads();
      } else {
        showToast(data.error || "Conversion failed", "error");
      }
    } catch {
      showToast("Error converting lead", "error");
    } finally {
      setConverting(false);
    }
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    if (!importRawText.trim()) return;

    setImporting(true);
    setImportResult(null);
    setImportProgress(null);

    try {
      const rowsToImport = mapCsvToLeadRows(importRawText, {
        defaultService: serviceOptions[0],
      });

      if (rowsToImport.length === 0) {
        showToast("No valid lead rows found in CSV", "error");
        return;
      }

      const CHUNK_SIZE = 200;
      let totalImported = 0;
      let totalSkipped = 0;
      setImportProgress({ done: 0, total: rowsToImport.length });

      for (let i = 0; i < rowsToImport.length; i += CHUNK_SIZE) {
        const chunk = rowsToImport.slice(i, i + CHUNK_SIZE);
        const res = await fetch("/api/leads/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leads: chunk }),
        });

        let data: any = null;
        try {
          data = await res.json();
        } catch {
          data = { success: false, error: `Server returned status ${res.status}` };
        }

        if (!res.ok || !data?.success) {
          if (totalImported > 0) {
            setImportResult({ count: totalImported, importedCount: totalImported, skippedCount: totalSkipped });
            fetchLeads();
          }
          showToast(data?.error || `Import failed at row ${i + 1}`, "error");
          return;
        }

        totalImported += data.data?.importedCount ?? data.data?.count ?? 0;
        totalSkipped += data.data?.skippedCount ?? 0;
        setImportProgress({
          done: Math.min(i + chunk.length, rowsToImport.length),
          total: rowsToImport.length,
        });
      }

      setImportResult({ count: totalImported, importedCount: totalImported, skippedCount: totalSkipped });
      showToast(
        totalSkipped > 0
          ? `Imported ${totalImported} leads (${totalSkipped} duplicates skipped)`
          : `Imported ${totalImported} leads`
      );
      fetchLeads();
    } catch {
      showToast("Error processing import", "error");
    } finally {
      setImporting(false);
      setImportProgress(null);
    }
  }

  function exportCSV(subset?: any[]) {
    const sourceList = subset && subset.length > 0 ? subset : filteredLeads;
    if (sourceList.length === 0) {
      showToast("No leads available to export", "error");
      return;
    }
    const escapeCell = (val: any) => {
      if (val === null || val === undefined) return '""';
      let str = String(val);
      if (/^[=+\-@]/.test(str)) str = `'${str}`;
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = [
      "First Name",
      "Last Name",
      "Company",
      "Email",
      "Phone",
      "Source",
      isBatteries ? "Product Requirement" : "Service Required",
      "Deal Value (INR)",
      "Score",
      "Owner",
      "Status",
      "Priority",
      "Next Follow-Up",
      "Lost Reason",
    ];
    const rows = sourceList.map((l) => [
      escapeCell(l.firstName),
      escapeCell(l.lastName),
      escapeCell(l.companyName || ""),
      escapeCell(l.email || ""),
      escapeCell(l.phone || ""),
      escapeCell(l.source || ""),
      escapeCell(l.serviceRequired || ""),
      escapeCell(l.dealValue || 0),
      escapeCell(l.score || 0),
      escapeCell(l.assignedOwner?.fullName || "Unassigned"),
      escapeCell(l.status),
      escapeCell(l.priority),
      escapeCell(l.nextFollowUp ? new Date(l.nextFollowUp).toISOString() : ""),
      escapeCell(l.lostReason || ""),
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.map(escapeCell).join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${activeTenant?.code || "goodwin"}_leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Bulk Selection & Zoho Mass Macros
  const isAllLeadsSelected =
    filteredLeads.length > 0 && filteredLeads.every((l) => selectedLeadIds.includes(l.id));

  function handleSelectAllLeads() {
    if (isAllLeadsSelected) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(filteredLeads.map((l) => l.id));
    }
  }

  function handleToggleLead(id: string) {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleBulkPatch(payload: Record<string, any>, successMsg: string) {
    if (selectedLeadIds.length === 0) return;
    setBulkProcessing(true);
    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedLeadIds, ...payload }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedLeadIds([]);
        showToast(data.message || successMsg);
        fetchLeads();
      } else {
        showToast(data.error || "Bulk action failed", "error");
      }
    } catch {
      showToast("Error applying bulk action", "error");
    } finally {
      setBulkProcessing(false);
    }
  }

  async function handleBulkDeleteLeads() {
    if (selectedLeadIds.length === 0) return;
    if (!confirm(`Are you sure you want to permanently delete ${selectedLeadIds.length} selected leads?`)) {
      return;
    }
    setBulkProcessing(true);
    try {
      const res = await fetch("/api/leads", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedLeadIds }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedLeadIds([]);
        showToast(`Deleted ${data.deletedCount || selectedLeadIds.length} leads`);
        fetchLeads();
      } else {
        showToast(data.error || "Failed to delete selected leads", "error");
      }
    } catch {
      showToast("Error deleting leads", "error");
    } finally {
      setBulkProcessing(false);
    }
  }

  const smartViewTabs: Array<{ id: SmartView; label: string; count: number; accent?: string }> = [
    { id: "ALL", label: "All Leads", count: kpis.total },
    { id: "MY_LEADS", label: "My Leads", count: kpis.myLeads },
    { id: "HOT", label: "Hot Leads (75+)", count: kpis.hot, accent: "text-rose-600" },
    { id: "OVERDUE", label: "Overdue Follow-ups", count: kpis.overdue, accent: "text-amber-600" },
    { id: "UNASSIGNED", label: "Unassigned", count: kpis.unassigned },
    { id: "NEW_UNTOUCHED", label: "Untouched (New)", count: kpis.untouched },
    { id: "CONVERTED", label: "Converted", count: kpis.converted, accent: "text-emerald-600" },
    { id: "LOST", label: "Lost", count: kpis.lost },
  ];

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2 ${
            toast.type === "error"
              ? "bg-rose-900 text-rose-50 border-rose-700"
              : "bg-slate-900 text-emerald-100 border-emerald-700"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          )}
          <span className="break-words line-clamp-4">{toast.text}</span>
          <button onClick={() => setToast(null)} className="ml-2 shrink-0 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Page Header (100% Tenant-Aware) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isBatteries
                ? "Battery Leads & Dealer Enquiries"
                : isAgency
                ? "Agency Leads & Pipeline"
                : "Leads & Enquiries"}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isBatteries
                  ? "bg-amber-100 text-amber-800 border-amber-200"
                  : "bg-emerald-100 text-emerald-800 border-emerald-200"
              }`}
            >
              {isBatteries ? "Goodwin Power" : activeTenant?.name || "Goodwin CRM"}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isBatteries
              ? "Capture dealer & distributor enquiries, score EV fleet opportunities, log calls/WhatsApp, and auto-onboard channel partners."
              : "Track inbound prospects, Zoho-style lead scoring, Blueprint stages, multi-channel outreach, and deal conversion."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View Mode Toggle: Table / Kanban */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === "kanban"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            onClick={() => {
              const sampleCsv = isBatteries
                ? "First Name,Last Name,Company,Email,Phone,Source,Requirement,Deal Value,Priority,Score\nRajesh,Patel,Patel Auto Electricals,rajesh@patelauto.in,+91 98260 11223,Dealer Referral,Dealer Network Stocking & Distribution,450000,HIGH,85\nVikram,Joshi,Malwa EV Fleet Hub,vikram@malwaev.in,+91 98270 44556,Field Sales Visit,Lithium E-Rickshaw & 3W Fleet Supply,680000,URGENT,92"
                : "First Name,Last Name,Company,Email,Phone,Source,Service Required,Deal Value,Priority,Score\nNikhil,Sharma,Nexus Auto Detailing,nikhil@nexusauto.com,+91 98777 66554,Website Inbound,Performance Ads & Meta Funnels,180000,HIGH,80\nPreeti,Iyer,Iyer Living Furnishings,preeti@iyerliving.com,+91 98888 77665,Meta Ads,Full Stack Growth Marketing Retainer,250000,URGENT,90";
              setImportRawText(sampleCsv);
              setImportResult(null);
              setImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>Import CSV</span>
          </button>

          <button
            onClick={() => exportCSV()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => {
              resetCreateForm();
              setCreateModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBatteries ? "New Battery Enquiry" : "Create New Lead"}</span>
          </button>
        </div>
      </div>

      {/* Zoho CRM KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Total Enquiries / Leads</span>
            <Users2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{kpis.total}</span>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              {kpis.openCount} Open
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {kpis.unassigned} unassigned • {kpis.untouched} untouched
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Open Pipeline Value</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">
              ₹{kpis.openPipelineValue.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Est. potential across {kpis.openCount} active prospects
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Lead Quality & Hot Queue</span>
            <Flame className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{kpis.hot} Hot</span>
            <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
              Avg Score: {kpis.avgScore}/100
            </span>
          </div>
          <div className="mt-2 w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-amber-500 to-rose-500 h-1.5 rounded-full transition-all"
              style={{ width: `${Math.min(100, kpis.avgScore)}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Conversion & SLA Health</span>
            <Award className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-teal-700">{kpis.conversionRate}%</span>
            {kpis.overdue > 0 ? (
              <button
                onClick={() => setSmartView("OVERDUE")}
                className="text-[11px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded-full transition cursor-pointer"
              >
                {kpis.overdue} Overdue SLA
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                All SLAs On Track
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {kpis.converted} converted • {kpis.lost} closed lost
          </div>
        </div>
      </div>

      {/* Zoho CRM Smart Views Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {smartViewTabs.map((tab) => {
          const active = smartView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setSmartView(tab.id);
                if (tab.id === "CONVERTED" || tab.id === "LOST" || tab.id === "NEW_UNTOUCHED") {
                  setStatusFilter("ALL");
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 border cursor-pointer ${
                active
                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  active ? "bg-white/20 text-white" : `bg-slate-100 ${tab.accent || "text-slate-700"}`
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Advanced Filter, Sort & Bulk Action Toolbar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                isBatteries
                  ? "Search dealer, contact, phone, requirement, tag..."
                  : "Search by name, company, email, phone, service, or tag..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
              <Filter className="w-3.5 h-3.5 text-emerald-600" />
            </div>

            <select
              value={assignedOwnerFilter}
              onChange={(e) => setAssignedOwnerFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Owners</option>
              <option value="me">Assigned to Me</option>
              <option value="UNASSIGNED">Unassigned Only</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Stages</option>
              {LEAD_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Sources</option>
              {availableSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="recent">Newest First</option>
                <option value="score">Highest Score</option>
                <option value="value">Highest Value</option>
                <option value="followup">Next Follow-Up</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Zoho Mass Actions Bar */}
        {selectedLeadIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-emerald-50/90 border border-emerald-200 rounded-xl text-xs animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <span className="font-bold text-emerald-950">
                {selectedLeadIds.length} of {filteredLeads.length} leads selected
              </span>
              <button
                onClick={handleSelectAllLeads}
                className="underline text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer ml-1"
              >
                {isAllLeadsSelected ? "Deselect All" : "Select All Visible"}
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                disabled={bulkProcessing}
                onChange={(e) => {
                  if (e.target.value) {
                    handleBulkPatch({ status: e.target.value }, `Updated status to ${e.target.value}`);
                    e.target.value = "";
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
                defaultValue=""
              >
                <option value="" disabled>Change Stage...</option>
                {LEAD_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>Set {st.label}</option>
                ))}
              </select>

              <select
                disabled={bulkProcessing}
                onChange={(e) => {
                  if (e.target.value) {
                    handleBulkPatch({ priority: e.target.value }, `Updated priority to ${e.target.value}`);
                    e.target.value = "";
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
                defaultValue=""
              >
                <option value="" disabled>Set Priority...</option>
                <option value="URGENT">URGENT</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>

              <select
                disabled={bulkProcessing}
                onChange={(e) => {
                  if (e.target.value) {
                    handleBulkPatch({ assignedOwnerId: e.target.value }, "Reassigned selected leads");
                    e.target.value = "";
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
                defaultValue=""
              >
                <option value="" disabled>Assign Owner...</option>
                {teamMembers.map((m) => (
                  <option key={m.userId || m.id} value={m.userId || m.id}>
                    Assign to {m.fullName}
                  </option>
                ))}
              </select>

              <button
                disabled={bulkProcessing}
                onClick={() =>
                  handleBulkPatch({ autoDistribute: true }, "Distributed leads via Round-Robin")
                }
                title="Automatically distribute selected leads equally across active team members"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Round-Robin Distribute</span>
              </button>

              <button
                onClick={() => exportCSV(leads.filter((l) => selectedLeadIds.includes(l.id)))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>

              <button
                onClick={handleBulkDeleteLeads}
                disabled={bulkProcessing}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete ({selectedLeadIds.length})</span>
              </button>

              <button
                onClick={() => setSelectedLeadIds([])}
                className="px-2 py-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content: Kanban Board View OR Enterprise List Table */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-16 text-center text-xs text-slate-400">
          Loading {isBatteries ? "battery enquiries" : "leads pipeline"}...
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-16 px-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            {isBatteries ? <BatteryCharging className="w-6 h-6" /> : <Target className="w-6 h-6" />}
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            {hasActiveFilters ? "No leads match your current filters" : "No leads in this workspace yet"}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {hasActiveFilters
              ? "One or more filters (such as Owner, Stage, Priority, or Smart View) are hiding records. Reset filters to view all workspace leads."
              : isBatteries
              ? 'Click "New Battery Enquiry" or "Import CSV" to register your first dealer, distributor, or EV fleet prospect.'
              : 'Click "Create New Lead" or "Import CSV" to add a prospective client to your pipeline.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            {hasActiveFilters && (
              <button
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Filters ({kpis.total} Total Leads)</span>
              </button>
            )}
            <button
              onClick={() => {
                resetCreateForm();
                setCreateModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBatteries ? "New Battery Enquiry" : "Create New Lead"}</span>
            </button>
          </div>
        </div>
      ) : viewMode === "kanban" ? (
        /* ZOHO CRM KANBAN BOARD VIEW */
        <div className="flex gap-4 overflow-x-auto pb-4 items-start">
          {LEAD_STAGES.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.status === stage.id);
            const stageVal = stageLeads.reduce((acc, l) => acc + (Number(l.dealValue) || 0), 0);
            const isDropTarget = dragOverStage === stage.id;

            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage.id);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStage(null);
                  const droppedId = e.dataTransfer.getData("text/plain") || draggedLeadId;
                  if (droppedId) {
                    const targetLead = leads.find((l) => l.id === droppedId);
                    if (targetLead && targetLead.status !== stage.id) {
                      handleQuickStageChange(targetLead, stage.id);
                    }
                  }
                  setDraggedLeadId(null);
                }}
                className={`w-[290px] shrink-0 rounded-2xl border transition flex flex-col max-h-[72vh] ${
                  isDropTarget
                    ? "bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-400/30"
                    : "bg-slate-50/90 border-slate-200/90"
                }`}
              >
                <div className="p-3 border-b border-slate-200/80 flex items-center justify-between bg-white/80 rounded-t-2xl">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${stage.dot}`} />
                      <span className="text-xs font-bold text-slate-900">{stage.label}</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold">
                        {stageLeads.length}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                      ₹{stageVal.toLocaleString("en-IN")}
                    </div>
                  </div>
                </div>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {stageLeads.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      Drop lead here
                    </div>
                  ) : (
                    stageLeads.map((lead) => {
                      const sc = getScoreBadge(Number(lead.score) || 0);
                      const waUrl = formatWhatsAppUrl(lead.phone, lead.firstName);
                      const isOverdue = Boolean(
                        lead.nextFollowUp &&
                          new Date(lead.nextFollowUp) < now &&
                          !["CONVERTED", "LOST"].includes(lead.status)
                      );

                      return (
                        <div
                          key={lead.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedLeadId(lead.id);
                            e.dataTransfer.setData("text/plain", lead.id);
                          }}
                          onDragEnd={() => {
                            setDraggedLeadId(null);
                            setDragOverStage(null);
                          }}
                          className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs hover:shadow-md hover:border-emerald-300 transition cursor-grab active:cursor-grabbing space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              onClick={() => openLeadDetail(lead.id)}
                              className="text-xs font-bold text-slate-900 hover:text-emerald-700 text-left leading-snug"
                            >
                              {lead.firstName} {lead.lastName}
                            </button>
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${sc.cls}`}
                            >
                              {lead.score || 0} {sc.label}
                            </span>
                          </div>

                          {lead.companyName && (
                            <div className="text-[11px] text-slate-600 font-medium flex items-center gap-1 truncate">
                              <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{lead.companyName}</span>
                            </div>
                          )}

                          <div className="text-[11px] text-slate-500 line-clamp-1">
                            {lead.serviceRequired || (isBatteries ? "Battery Dealership" : "General Enquiry")}
                          </div>

                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                            <span className="text-xs font-extrabold text-emerald-700">
                              ₹{Number(lead.dealValue || 0).toLocaleString("en-IN")}
                            </span>
                            <span className="text-[10px] text-slate-500 truncate max-w-[110px]">
                              {lead.assignedOwner?.fullName || "Unassigned"}
                            </span>
                          </div>

                          {isOverdue && (
                            <div className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>Follow-up overdue</span>
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-1">
                            <div className="flex items-center gap-1">
                              {lead.phone && (
                                <a
                                  href={`tel:${lead.phone}`}
                                  title={`Call ${lead.phone}`}
                                  className="p-1 rounded-md bg-slate-50 hover:bg-blue-50 text-slate-500 hover:text-blue-600 transition"
                                >
                                  <Phone className="w-3 h-3" />
                                </a>
                              )}
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp"
                                  className="p-1 rounded-md bg-slate-50 hover:bg-emerald-50 text-slate-500 hover:text-emerald-600 transition"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                </a>
                              )}
                              {lead.email && (
                                <a
                                  href={`mailto:${lead.email}`}
                                  title={`Email ${lead.email}`}
                                  className="p-1 rounded-md bg-slate-50 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 transition"
                                >
                                  <Mail className="w-3 h-3" />
                                </a>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              {lead.status !== "CONVERTED" && (
                                <button
                                  onClick={() => openConvert(lead)}
                                  className="px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold cursor-pointer"
                                >
                                  Convert
                                </button>
                              )}
                              <button
                                onClick={() => openLeadDetail(lead.id)}
                                className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                              >
                                360°
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ZOHO CRM ENTERPRISE LIST TABLE VIEW */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase text-[10px] tracking-wider">
                  <th className="py-3.5 px-4 w-10">
                    <button
                      onClick={handleSelectAllLeads}
                      title={isAllLeadsSelected ? "Deselect All" : "Select All Leads"}
                      className="flex items-center justify-center text-slate-500 hover:text-emerald-600 cursor-pointer"
                    >
                      {isAllLeadsSelected ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : selectedLeadIds.length > 0 ? (
                        <div className="w-4 h-4 rounded border-2 border-emerald-600 bg-emerald-100 flex items-center justify-center text-[10px] text-emerald-800 font-bold">
                          -
                        </div>
                      ) : (
                        <Square className="w-4 h-4 text-slate-300" />
                      )}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">Lead & Company</th>
                  <th className="py-3.5 px-3">Score & Priority</th>
                  <th className="py-3.5 px-3">{isBatteries ? "Requirement / Product" : "Service Required"}</th>
                  <th className="py-3.5 px-3">{isBatteries ? "Est. Order Value" : "Deal Value"}</th>
                  <th className="py-3.5 px-3">Source</th>
                  <th className="py-3.5 px-3">Owner</th>
                  <th className="py-3.5 px-3">Next Follow-Up</th>
                  <th className="py-3.5 px-3">Stage</th>
                  <th className="py-3.5 px-4 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredLeads.map((lead) => {
                  const isSelected = selectedLeadIds.includes(lead.id);
                  const isFollowUpOverdue = Boolean(
                    lead.nextFollowUp &&
                      new Date(lead.nextFollowUp) < now &&
                      !["CONVERTED", "LOST"].includes(lead.status)
                  );
                  const scoreNum = Number(lead.score) || 0;
                  const scoreBadge = getScoreBadge(scoreNum);
                  const waUrl = formatWhatsAppUrl(lead.phone, lead.firstName);

                  return (
                    <tr
                      key={lead.id}
                      className={`hover:bg-slate-50/70 transition group ${
                        isSelected ? "bg-emerald-50/50" : isFollowUpOverdue ? "bg-amber-50/25" : ""
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggleLead(lead.id)}
                          className="flex items-center justify-center text-slate-400 hover:text-emerald-600 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300" />
                          )}
                        </button>
                      </td>

                      {/* Name & Company */}
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => openLeadDetail(lead.id)}
                          className="font-bold text-slate-900 hover:text-emerald-700 text-left transition flex items-center gap-1 group/btn cursor-pointer"
                        >
                          <span>{lead.firstName} {lead.lastName}</span>
                          <ChevronRight className="w-3 h-3 text-slate-300 group-hover/btn:text-emerald-600 group-hover/btn:translate-x-0.5 transition" />
                        </button>
                        <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mt-0.5 flex-wrap">
                          {lead.companyName && (
                            <span className="font-medium text-slate-700 flex items-center gap-1">
                              <Building2 className="w-3 h-3 text-slate-400" />
                              {lead.companyName}
                            </span>
                          )}
                          {lead.phone && <span className="text-slate-400">• {lead.phone}</span>}
                        </div>
                      </td>

                      {/* Lead Score & Priority */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${scoreBadge.cls}`}>
                            {scoreNum} • {scoreBadge.label}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${getPriorityBadge(lead.priority)}`}>
                            {lead.priority}
                          </span>
                        </div>
                        <div className="w-24 bg-slate-100 rounded-full h-1 mt-1.5 overflow-hidden">
                          <div className={`${scoreBadge.bar} h-1 rounded-full`} style={{ width: `${Math.min(100, scoreNum)}%` }} />
                        </div>
                      </td>

                      {/* Requirement / Service */}
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-800 line-clamp-1 max-w-[190px]">
                          {lead.serviceRequired || (isBatteries ? "Battery Dealership Enquiry" : "General Retainer")}
                        </div>
                        {Array.isArray(lead.tags) && lead.tags.length > 0 && (
                          <div className="flex gap-1 mt-1 flex-wrap">
                            {lead.tags.slice(0, 2).map((t: string) => (
                              <span key={t} className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-semibold">
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* Deal Value */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-extrabold text-slate-900">
                          {lead.dealValue ? `₹${Number(lead.dealValue).toLocaleString("en-IN")}` : "—"}
                        </div>
                      </td>

                      {/* Source */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[10px]">
                          {lead.source || "Inbound"}
                        </span>
                      </td>

                      {/* Owner */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-slate-700 font-medium">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{lead.assignedOwner?.fullName || "Unassigned"}</span>
                        </div>
                      </td>

                      {/* Next Follow-Up */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {lead.nextFollowUp ? (
                          <div className={isFollowUpOverdue ? "text-amber-700 font-bold" : "text-slate-600"}>
                            <div className="flex items-center gap-1 text-[11px]">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>{formatDate(lead.nextFollowUp)}</span>
                            </div>
                            {isFollowUpOverdue && (
                              <span className="inline-block text-[9px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded mt-0.5">
                                Overdue SLA
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Inline Stage Dropdown (Zoho Blueprint Style) */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <select
                          value={lead.status}
                          onChange={(e) => handleQuickStageChange(lead, e.target.value)}
                          className={`px-2 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border cursor-pointer focus:outline-none ${
                            LEAD_STAGES.find((s) => s.id === lead.status)?.color ||
                            "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {LEAD_STAGES.map((st) => (
                            <option key={st.id} value={st.id} className="bg-white text-slate-900">
                              {st.label}
                            </option>
                          ))}
                        </select>
                        {lead.status === "LOST" && lead.lostReason && (
                          <div className="text-[10px] text-rose-700 font-medium max-w-[130px] truncate mt-0.5" title={lead.lostReason}>
                            {lead.lostReason}
                          </div>
                        )}
                      </td>

                      {/* One-Click Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openOmnichannel(lead, "call")}
                            title="VoIP Call & Disposition Logger"
                            className="p-1.5 hover:bg-blue-50 rounded-lg text-slate-400 hover:text-blue-600 transition cursor-pointer"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openOmnichannel(lead, "whatsapp")}
                            title="WhatsApp Templates & AI Draft"
                            className="p-1.5 hover:bg-emerald-50 rounded-lg text-slate-400 hover:text-emerald-600 transition cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openLeadDetail(lead.id)}
                            title="Open Lead 360° Workspace"
                            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-emerald-700 cursor-pointer"
                          >
                            <ActivityIcon className="w-3.5 h-3.5" />
                          </button>
                          {lead.status !== "CONVERTED" && (
                            <button
                              onClick={() => openConvert(lead)}
                              className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[10px] transition cursor-pointer"
                            >
                              Convert
                            </button>
                          )}
                          <button
                            onClick={() => openEdit(lead)}
                            title="Edit Lead"
                            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-emerald-600 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteLead(lead.id, `${lead.firstName} ${lead.lastName}`)}
                            title="Delete Lead"
                            className="p-1.5 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Showing <strong className="text-slate-900">{filteredLeads.length}</strong> of{" "}
              <strong className="text-slate-900">{leads.length}</strong> total leads
            </span>
            <span>Tip: Click any lead name to open the Zoho-style Lead 360° Workspace</span>
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* ZOHO CRM LEAD 360° WORKSPACE SLIDEOVER                                   */}
      {/* ======================================================================== */}
      {detailModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-end p-0">
          <div className="bg-white w-full max-w-2xl h-full shadow-2xl border-l border-slate-200 flex flex-col">
            {/* Sticky Top Header */}
            <div className="p-5 border-b border-slate-200 bg-slate-50/80 space-y-4 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-base shadow-sm">
                    {activeLeadDetail ? activeLeadDetail.firstName.charAt(0) : "L"}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-black text-slate-900">
                        {activeLeadDetail ? `${activeLeadDetail.firstName} ${activeLeadDetail.lastName}` : "Loading Lead..."}
                      </h2>
                      {activeLeadDetail && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            getScoreBadge(Number(activeLeadDetail.score) || 0).cls
                          }`}
                        >
                          Score {activeLeadDetail.score || 0}/100
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeLeadDetail?.companyName || "Independent Prospect"} •{" "}
                      {activeLeadDetail?.assignedOwner?.fullName || "Unassigned"}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setDetailModalOpen(false);
                    setActiveLeadDetail(null);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Zoho Blueprint Interactive Stage Stepper */}
              {activeLeadDetail && (
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {LEAD_STAGES.filter((s) => s.id !== "LOST").map((stage, idx, arr) => {
                    const currentIndex = arr.findIndex((s) => s.id === activeLeadDetail.status);
                    const isCurrent = activeLeadDetail.status === stage.id;
                    const isPast = currentIndex > idx;
                    return (
                      <button
                        key={stage.id}
                        onClick={() => handleQuickStageChange(activeLeadDetail, stage.id)}
                        className={`flex-1 min-w-[90px] py-1.5 px-2 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition cursor-pointer border text-center ${
                          isCurrent
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                            : isPast
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                            : "bg-white text-slate-500 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {stage.label}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => handleQuickStageChange(activeLeadDetail, "LOST")}
                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold uppercase border cursor-pointer transition ${
                      activeLeadDetail.status === "LOST"
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-white text-rose-600 border-rose-200 hover:bg-rose-50"
                    }`}
                  >
                    Lost
                  </button>
                </div>
              )}

              {/* Quick Outreach Bar + Tabs */}
              {activeLeadDetail && (
                <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
                    {[
                      { id: "overview", label: "Overview" },
                      { id: "timeline", label: `Timeline (${activeLeadDetail.activities?.length || 0})` },
                      { id: "tasks", label: `Tasks (${activeLeadDetail.tasks?.length || 0})` },
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setDetailTab(t.id as any)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          detailTab === t.id
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openOmnichannel(activeLeadDetail, "call")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition cursor-pointer"
                    >
                      <PhoneCall className="w-3.5 h-3.5" /> Call / Log
                    </button>
                    <button
                      onClick={() => openOmnichannel(activeLeadDetail, "whatsapp")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold transition cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                    </button>
                    <button
                      onClick={() => openOmnichannel(activeLeadDetail, "email")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold transition cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" /> Email
                    </button>
                    {activeLeadDetail.status !== "CONVERTED" && (
                      <button
                        onClick={() => openConvert(activeLeadDetail)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Convert
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {loadingDetail || !activeLeadDetail ? (
                <div className="py-16 text-center text-xs text-slate-400">Loading Lead 360° Workspace...</div>
              ) : detailTab === "overview" ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        {isBatteries ? "Product Requirement" : "Service Required"}
                      </span>
                      <span className="font-bold text-slate-900 mt-0.5 block">
                        {activeLeadDetail.serviceRequired || "General Enquiry"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        {isBatteries ? "Est. Order Value" : "Deal Value"}
                      </span>
                      <span className="font-black text-emerald-700 text-sm mt-0.5 block">
                        {activeLeadDetail.dealValue
                          ? `₹${Number(activeLeadDetail.dealValue).toLocaleString("en-IN")}`
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Phone</span>
                      <span className="font-semibold text-slate-800 mt-0.5 block">
                        {activeLeadDetail.phone || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Email</span>
                      <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                        {activeLeadDetail.email || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Lead Source</span>
                      <span className="font-semibold text-slate-800 mt-0.5 block">
                        {activeLeadDetail.source || "Inbound"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Next Follow-Up</span>
                      <span className="font-semibold text-slate-800 mt-0.5 block">
                        {activeLeadDetail.nextFollowUp ? formatDate(activeLeadDetail.nextFollowUp) : "Not scheduled"}
                      </span>
                    </div>
                  </div>

                  {activeLeadDetail.status === "LOST" && activeLeadDetail.lostReason && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                      <span className="font-bold block">Closed Lost Reason:</span>
                      <span>{activeLeadDetail.lostReason}</span>
                    </div>
                  )}

                  {Array.isArray(activeLeadDetail.tags) && activeLeadDetail.tags.length > 0 && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">Tags & UTM Tracking</span>
                      <div className="flex flex-wrap gap-1.5">
                        {activeLeadDetail.tags.map((t: string) => (
                          <span key={t} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Log Activity Inline Box */}
                  <form
                    onSubmit={handleLogLeadActivity}
                    className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3"
                  >
                    <div className="text-xs font-bold text-slate-900 flex items-center justify-between">
                      <span>Quick Log Touchpoint</span>
                      <div className="flex items-center gap-1">
                        {(["CALL", "WHATSAPP", "EMAIL", "MEETING", "NOTE"] as const).map((tp) => (
                          <button
                            key={tp}
                            type="button"
                            onClick={() => setActType(tp)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition ${
                              actType === tp
                                ? "bg-slate-900 text-white"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            {tp}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder={`Summary of ${actType.toLowerCase()} (e.g. Discussed dealer credit terms & MOQ)...`}
                      value={actTitle}
                      onChange={(e) => setActTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Optional detailed notes or customer response..."
                        value={actDesc}
                        onChange={(e) => setActDesc(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingAct || !actTitle.trim()}
                        className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{savingAct ? "Logging..." : "Log"}</span>
                      </button>
                    </div>
                  </form>
                </div>
              ) : detailTab === "timeline" ? (
                <div className="space-y-4">
                  <form
                    onSubmit={handleLogLeadActivity}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      {(["CALL", "WHATSAPP", "EMAIL", "MEETING", "NOTE"] as const).map((tp) => (
                        <button
                          key={tp}
                          type="button"
                          onClick={() => setActType(tp)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                            actType === tp ? "bg-emerald-600 text-white" : "bg-white border border-slate-200 text-slate-600"
                          }`}
                        >
                          {tp}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Activity title..."
                      value={actTitle}
                      onChange={(e) => setActTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Notes..."
                        value={actDesc}
                        onChange={(e) => setActDesc(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                      />
                      <button
                        type="submit"
                        disabled={savingAct}
                        className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Log Activity
                      </button>
                    </div>
                  </form>

                  {!activeLeadDetail.activities || activeLeadDetail.activities.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                      No touchpoints logged yet. Log a call, WhatsApp, or meeting above.
                    </div>
                  ) : (
                    <div className="relative border-l-2 border-slate-200 ml-3 space-y-4 pl-4 py-1">
                      {activeLeadDetail.activities.map((act: any) => (
                        <div key={act.id} className="relative bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                          <span className="absolute -left-[22px] top-3.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-white" />
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[9px] font-extrabold uppercase">
                                {act.type}
                              </span>
                              <span className="text-xs font-bold text-slate-900">{act.title}</span>
                            </div>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatDate(act.occurredAt || act.createdAt)}
                            </span>
                          </div>
                          {act.description && (
                            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{act.description}</p>
                          )}
                          {act.performedBy && (
                            <div className="text-[10px] text-slate-400 mt-1">
                              By {act.performedBy.fullName}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* TASKS TAB */
                <div className="space-y-4">
                  <form
                    onSubmit={handleCreateLeadTask}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                  >
                    <div className="text-xs font-bold text-slate-800">Schedule Follow-Up Task</div>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Send revised dealer price list & warranty sheet"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={taskDue}
                        onChange={(e) => setTaskDue(e.target.value)}
                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                      />
                      <select
                        value={taskPriority}
                        onChange={(e) => setTaskPriority(e.target.value)}
                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl font-semibold"
                      >
                        <option value="URGENT">Urgent</option>
                        <option value="HIGH">High</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="LOW">Low</option>
                      </select>
                      <button
                        type="submit"
                        disabled={savingTask}
                        className="ml-auto px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {savingTask ? "Adding..." : "+ Add Task"}
                      </button>
                    </div>
                  </form>

                  {!activeLeadDetail.tasks || activeLeadDetail.tasks.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                      No open follow-up tasks linked to this lead.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {activeLeadDetail.tasks.map((task: any) => (
                        <div
                          key={task.id}
                          className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{task.title}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              Due: {task.dueDate ? formatDate(task.dueDate) : "No due date"} •{" "}
                              {task.assignedTo?.fullName || "Unassigned"}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              task.status === "COMPLETED"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {task.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <button
                onClick={() => {
                  if (activeLeadDetail) openEdit(activeLeadDetail);
                  setDetailModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Edit Full Record
              </button>
              <button
                onClick={() => setDetailModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Close 360° View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Lead Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isBatteries ? "Add New Battery / Dealer Enquiry" : "Add New Prospect Lead"}
                </h2>
                <p className="text-xs text-slate-500">Includes automatic duplicate phone/email detection & lead scoring.</p>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {duplicateWarning && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-rose-950">Duplicate Lead Prevention</h4>
                  <p className="text-[11px] text-rose-800 mt-0.5">{duplicateWarning}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateLead} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBatteries ? "Dealership / Firm / Fleet Name" : "Company / Brand Name"}
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder={isBatteries ? "e.g. Shree Balaji Battery Distributors" : "e.g. Apex Detailing Studios"}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contact@business.com"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {isBatteries ? "Product Requirement / Category *" : "Service Required *"}
                  </label>
                  {serviceRequired && (
                    <button
                      type="button"
                      onClick={() => setServiceRequired("")}
                      className="text-[10px] text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  list="serviceOptionsList"
                  required
                  value={serviceRequired}
                  onChange={(e) => setServiceRequired(e.target.value)}
                  placeholder={isBatteries ? "e.g. Lithium E-Rickshaw Fleet, Tubular Dealership..." : "e.g. Meta Ads, SEO Retainer..."}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-semibold text-slate-800"
                />
                <datalist id="serviceOptionsList">
                  {serviceOptions.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {serviceOptions.slice(0, 5).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setServiceRequired(opt)}
                      className={`text-[10px] px-2 py-0.5 rounded-md border transition cursor-pointer ${
                        serviceRequired === opt
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBatteries ? "Est. Order Value (₹ INR)" : "Deal Value (₹ INR)"}
                  </label>
                  <input
                    type="number"
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Next Follow-Up</label>
                  <input
                    type="datetime-local"
                    value={nextFollowUp}
                    onChange={(e) => setNextFollowUp(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Source</label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Owner</label>
                  <select
                    value={assignedOwnerId}
                    onChange={(e) => setAssignedOwnerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  >
                    <option value="">Auto / Unassigned</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  >
                    <option value="URGENT">Urgent</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Score</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tags</label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="vip, indore"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {creating ? "Saving..." : isBatteries ? "Create Battery Enquiry" : "Create Lead"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Lead Modal */}
      {editModalOpen && editingLead && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Edit Lead Record</h2>
              <button
                onClick={() => setEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateLead} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Firm</label>
                  <input
                    type="text"
                    value={editCompanyName}
                    onChange={(e) => setEditCompanyName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stage</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  >
                    {LEAD_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>{st.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="URGENT">Urgent</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
              </div>

              {editStatus === "LOST" && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl space-y-2">
                  <label className="block text-xs font-bold text-rose-900">
                    Lost Reason (Required for Lost Pipeline Insights)
                  </label>
                  <select
                    value={editLostReason}
                    onChange={(e) => setEditLostReason(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-rose-300 rounded-xl font-medium text-rose-950"
                  >
                    <option value="">Select lost reason</option>
                    {lostReasonOptions.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isBatteries ? "Product Requirement" : "Service Required"}
                </label>
                <input
                  type="text"
                  list="editServiceOptionsList"
                  value={editServiceRequired}
                  onChange={(e) => setEditServiceRequired(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
                <datalist id="editServiceOptionsList">
                  {serviceOptions.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Deal Value (₹ INR)</label>
                  <input
                    type="number"
                    value={editDealValue}
                    onChange={(e) => setEditDealValue(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Next Follow-Up</label>
                  <input
                    type="datetime-local"
                    value={editNextFollowUp}
                    onChange={(e) => setEditNextFollowUp(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
                  <input
                    type="text"
                    value={editSource}
                    onChange={(e) => setEditSource(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Account Owner</label>
                  <select
                    value={editAssignedOwnerId}
                    onChange={(e) => setEditAssignedOwnerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">Leave Unassigned</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Score (0-100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editScore}
                    onChange={(e) => setEditScore(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tags</label>
                  <input
                    type="text"
                    value={editTagsInput}
                    onChange={(e) => setEditTagsInput(e.target.value)}
                    placeholder="inbound, vip"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                {!isBatteries && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Client Workspace</label>
                    <select
                      value={editClientId}
                      onChange={(e) => setEditClientId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <option value="">None</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleDeleteLead(editingLead.id, `${editingLead.firstName} ${editingLead.lastName}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Lead</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingEdit ? "Saving..." : "Save Changes"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Zoho-Style 3-Record Convert Lead Modal (with Batteries Channel Partner Onboarding) */}
      {convertModalOpen && selectedLead && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isBatteries ? "Convert Enquiry to Deal & Channel Partner" : "Convert Lead to Account, Contact & Deal"}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {selectedLead.firstName} {selectedLead.lastName} ({selectedLead.companyName || "Direct"})
                </p>
              </div>
              <button
                onClick={() => setConvertModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConvert} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Opportunity / Deal Title</label>
                <input
                  type="text"
                  required
                  value={convertDealTitle}
                  onChange={(e) => setConvertDealTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Deal Value (₹ INR)</label>
                <input
                  type="number"
                  required
                  value={convertDealValue}
                  onChange={(e) => setConvertDealValue(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-emerald-700"
                />
              </div>

              {isBatteries && (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={convertToPartner}
                      onChange={(e) => setConvertToPartner(e.target.checked)}
                      className="rounded text-amber-600"
                    />
                    <span>Auto-Onboard to Goodwin Batteries Channel Network</span>
                  </label>

                  {convertToPartner && (
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <div>
                        <label className="block text-[10px] font-bold text-amber-900 mb-1">Partner Tier</label>
                        <select
                          value={convertPartnerType}
                          onChange={(e: any) => setConvertPartnerType(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-200 rounded-lg font-bold"
                        >
                          <option value="DEALER">Authorized Dealer</option>
                          <option value="DISTRIBUTOR">Regional Distributor</option>
                          <option value="RETAILER">Retail Counter</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-amber-900 mb-1">Credit Limit (₹)</label>
                        <input
                          type="number"
                          value={convertCreditLimit}
                          onChange={(e) => setConvertCreditLimit(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-200 rounded-lg font-bold"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-xs text-emerald-900 leading-relaxed">
                {isBatteries
                  ? "Atomically creates a Company, Contact, Sales Pipeline Deal, and (if enabled) an active Channel Partner with credit limit."
                  : "Atomically creates a Company Account, Contact, and active Opportunity Deal in your Sales Pipeline."}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConvertModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={converting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {converting ? "Converting..." : "Complete Conversion"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">Bulk CSV Lead Ingestion</h2>
              </div>
              <button
                onClick={() => setImportModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCsvImport} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Upload .csv file or paste records below
                  </label>
                  <label className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer">
                    Choose File
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          if (typeof ev.target?.result === "string") {
                            setImportRawText(ev.target.result);
                          }
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={6}
                  required
                  value={importRawText}
                  onChange={(e) => setImportRawText(e.target.value)}
                  className="w-full font-mono text-[11px] p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              {importResult && (
                <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-xs text-emerald-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Import Completed</span>
                  </div>
                  <div>• Successfully Created: {importResult.importedCount ?? importResult.count ?? 0} leads</div>
                  {(importResult.skippedCount ?? 0) > 0 && (
                    <div>• Duplicates Skipped: {importResult.skippedCount}</div>
                  )}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {importing
                    ? importProgress
                      ? `Importing ${importProgress.done}/${importProgress.total}...`
                      : "Importing..."
                    : "Process Import"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Frappe CRM & Krayin VoIP Omnichannel Modal */}
      <OmnichannelModal
        target={omnichannelTarget}
        initialTab={omnichannelTab}
        isBatteries={isBatteries}
        onClose={() => setOmnichannelTarget(null)}
        onLogged={(msg) => {
          showToast(msg);
          if (activeLeadDetail) refreshActiveLeadDetail(activeLeadDetail.id);
        }}
      />
    </div>
  );
}
