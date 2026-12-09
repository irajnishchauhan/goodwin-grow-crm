"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Kanban,
  Plus,
  Building2,
  ChevronRight,
  ChevronLeft,
  X,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Sparkles,
  Filter,
  User,
  Edit2,
  Trash2,
  Save,
  CheckSquare,
  Square,
  List,
  Search,
  Download,
  RotateCcw,
  TrendingUp,
  Award,
  Clock,
  Send,
  History,
  Activity as ActivityIcon,
  Trophy,
  XCircle,
  GripVertical,
  MessageSquare,
  PhoneCall,
  Mail,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { OmnichannelModal, type OmnichannelTarget } from "@/components/crm/OmnichannelModal";

type DealSmartView = "ALL" | "OPEN" | "CLOSING_MONTH" | "OVERDUE" | "WON" | "LOST";

export default function DealsPage() {
  const [pipeline, setPipeline] = useState<any | null>(null);
  const [stages, setStages] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [assignedOwnerFilter, setAssignedOwnerFilter] = useState("ALL");
  const [smartView, setSmartView] = useState<DealSmartView>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Drag-and-drop state
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);

  // Deal 360° Workspace Slideover
  const [detailOpen, setDetailOpen] = useState(false);
  const [activeDeal, setActiveDeal] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<"overview" | "timeline" | "tasks">("overview");
  const [actType, setActType] = useState<"CALL" | "MEETING" | "EMAIL" | "NOTE">("CALL");
  const [actTitle, setActTitle] = useState("");
  const [actDesc, setActDesc] = useState("");
  const [savingAct, setSavingAct] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [taskPriority, setTaskPriority] = useState("HIGH");
  const [savingTask, setSavingTask] = useState(false);

  // New Deal Modal
  const [newDealModal, setNewDealModal] = useState(false);
  const [title, setTitle] = useState("");
  const [value, setValue] = useState(250000);
  const [stageId, setStageId] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [contactId, setContactId] = useState("");
  const [expectedCloseDate, setExpectedCloseDate] = useState("");
  const [assignedOwnerId, setAssignedOwnerId] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit Deal Modal
  const [editDealModal, setEditDealModal] = useState(false);
  const [editingDeal, setEditingDeal] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editValue, setEditValue] = useState(0);
  const [editStageId, setEditStageId] = useState("");
  const [editCompanyId, setEditCompanyId] = useState("");
  const [editContactId, setEditContactId] = useState("");
  const [editExpectedCloseDate, setEditExpectedCloseDate] = useState("");
  const [editStatus, setEditStatus] = useState("OPEN");
  const [editAssignedOwnerId, setEditAssignedOwnerId] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Bulk Selection & View Mode
  const [selectedDealIds, setSelectedDealIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [viewMode, setViewMode] = useState<"board" | "table">("board");
  const [isBatteries, setIsBatteries] = useState(false);
  const [omnichannelTarget, setOmnichannelTarget] = useState<OmnichannelTarget | null>(null);
  const [omnichannelTab, setOmnichannelTab] = useState<"whatsapp" | "call" | "email">("whatsapp");

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data?.activeTenant?.code === "goodwin-batteries") {
          setIsBatteries(true);
        }
      })
      .catch(() => {});
  }, []);

  function showToast(text: string, type: "success" | "error" = "success") {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  }

  useEffect(() => {
    fetchTeam();
    fetchCompaniesAndContacts();
  }, []);

  useEffect(() => {
    fetchPipelineAndDeals();
  }, [assignedOwnerFilter]);

  async function fetchTeam() {
    try {
      const res = await fetch("/api/team");
      const data = await res.json();
      if (data.success) setTeamMembers(data.data || []);
    } catch (err) {
      console.error("Failed to fetch team members", err);
    }
  }

  async function fetchCompaniesAndContacts() {
    try {
      const [compRes, contRes] = await Promise.all([
        fetch("/api/companies"),
        fetch("/api/contacts"),
      ]);
      const compData = await compRes.json();
      const contData = await contRes.json();
      if (compData.success) setCompanies(compData.data || []);
      if (contData.success) setContacts(contData.data || []);
    } catch (err) {
      console.error("Failed to fetch companies/contacts", err);
    }
  }

  async function fetchPipelineAndDeals() {
    try {
      setLoading(true);
      const dealsUrl =
        assignedOwnerFilter !== "ALL"
          ? `/api/deals?assignedOwnerId=${encodeURIComponent(assignedOwnerFilter)}`
          : "/api/deals";

      const [pipeRes, dealsRes] = await Promise.all([
        fetch("/api/pipelines"),
        fetch(dealsUrl),
      ]);

      const pipeData = await pipeRes.json();
      const dealsData = await dealsRes.json();

      if (pipeData.success && pipeData.data.length > 0) {
        const defaultPipe = pipeData.data[0];
        setPipeline(defaultPipe);
        setStages(defaultPipe.stages || []);
        if (defaultPipe.stages && defaultPipe.stages.length > 0) {
          setStageId((prev) => prev || defaultPipe.stages[0].id);
        }
      }

      if (dealsData.success) {
        setDeals(dealsData.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const now = new Date();
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const kpis = useMemo(() => {
    const openDeals = deals.filter((d) => d.status === "OPEN");
    const wonDeals = deals.filter((d) => d.status === "WON");
    const lostDeals = deals.filter((d) => d.status === "LOST");
    const overdueDeals = openDeals.filter(
      (d) => d.expectedCloseDate && new Date(d.expectedCloseDate) < now
    );
    const closingMonth = openDeals.filter(
      (d) =>
        d.expectedCloseDate &&
        new Date(d.expectedCloseDate) >= now &&
        new Date(d.expectedCloseDate) <= endOfMonth
    );
    const totalPipelineVal = openDeals.reduce((acc, d) => acc + Number(d.value), 0);
    const weightedRevenue = openDeals.reduce(
      (acc, d) =>
        acc +
        Number(d.value) * ((Number(d.probability) || Number(d.stage?.winProbability) || 0) / 100),
      0
    );
    const wonDealsVal = wonDeals.reduce((acc, d) => acc + Number(d.value), 0);
    const closedTotal = wonDeals.length + lostDeals.length;
    const winRate = closedTotal > 0 ? Math.round((wonDeals.length / closedTotal) * 100) : 0;

    return {
      total: deals.length,
      openCount: openDeals.length,
      wonCount: wonDeals.length,
      lostCount: lostDeals.length,
      overdueCount: overdueDeals.length,
      closingMonthCount: closingMonth.length,
      totalPipelineVal,
      weightedRevenue,
      wonDealsVal,
      winRate,
    };
  }, [deals]);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
      if (smartView === "OPEN" && d.status !== "OPEN") return false;
      if (smartView === "WON" && d.status !== "WON") return false;
      if (smartView === "LOST" && d.status !== "LOST") return false;
      if (
        smartView === "OVERDUE" &&
        !(d.status === "OPEN" && d.expectedCloseDate && new Date(d.expectedCloseDate) < now)
      )
        return false;
      if (
        smartView === "CLOSING_MONTH" &&
        !(
          d.status === "OPEN" &&
          d.expectedCloseDate &&
          new Date(d.expectedCloseDate) >= now &&
          new Date(d.expectedCloseDate) <= endOfMonth
        )
      )
        return false;

      if (q) {
        const hay = [
          d.title,
          d.company?.name,
          d.contact?.firstName,
          d.contact?.lastName,
          d.assignedOwner?.fullName,
          d.stage?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deals, smartView, search]);

  const isAllDealsSelected =
    filteredDeals.length > 0 && filteredDeals.every((d) => selectedDealIds.includes(d.id));

  function handleSelectAllDeals() {
    if (isAllDealsSelected) {
      setSelectedDealIds([]);
    } else {
      setSelectedDealIds(filteredDeals.map((d) => d.id));
    }
  }

  function handleToggleDeal(id: string) {
    setSelectedDealIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function openDealDetail(dealId: string) {
    setDetailOpen(true);
    setDetailTab("overview");
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/deals/${dealId}`);
      const data = await res.json();
      if (data.success) {
        setActiveDeal(data.data);
      } else {
        showToast(data.error || "Failed to load deal details", "error");
        setDetailOpen(false);
      }
    } catch {
      showToast("Error loading deal", "error");
      setDetailOpen(false);
    } finally {
      setLoadingDetail(false);
    }
  }

  async function refreshActiveDeal(dealId: string) {
    try {
      const res = await fetch(`/api/deals/${dealId}`);
      const data = await res.json();
      if (data.success) setActiveDeal(data.data);
    } catch {
      // ignore
    }
  }

  async function handleMoveStage(dealId: string, targetStageId: string) {
    const targetStage = stages.find((s) => s.id === targetStageId);
    try {
      // Optimistic update
      const lowerName = (targetStage?.name || "").toLowerCase();
      const derivedStatus =
        targetStage?.winProbability === 100 || lowerName.includes("won")
          ? "WON"
          : targetStage?.winProbability === 0 && lowerName.includes("lost")
          ? "LOST"
          : "OPEN";

      setDeals((prev) =>
        prev.map((d) =>
          d.id === dealId
            ? {
                ...d,
                stageId: targetStageId,
                stage: targetStage || d.stage,
                probability: targetStage?.winProbability ?? d.probability,
                status: derivedStatus,
              }
            : d
        )
      );

      const res = await fetch(`/api/deals/${dealId}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stageId: targetStageId }),
      });

      if (res.ok) {
        showToast(`Deal moved to ${targetStage?.name || "new stage"}`);
        if (activeDeal && activeDeal.id === dealId) {
          refreshActiveDeal(dealId);
        }
      } else {
        showToast("Failed to move deal stage", "error");
        fetchPipelineAndDeals();
      }
    } catch {
      fetchPipelineAndDeals();
    }
  }

  async function handleQuickOutcome(deal: any, outcome: "WON" | "LOST") {
    let lostReason: string | undefined;
    if (outcome === "LOST") {
      const r = window.prompt("Enter Lost Reason for pipeline analytics:", "Competitor pricing");
      if (r === null) return;
      lostReason = r.trim() || "Unspecified";
    }
    try {
      const targetStage = stages.find((s) =>
        outcome === "WON"
          ? s.winProbability === 100 || s.name.toLowerCase().includes("won")
          : s.winProbability === 0 && s.name.toLowerCase().includes("lost")
      );
      const res = await fetch(`/api/deals/${deal.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: outcome,
          stageId: targetStage?.id || deal.stageId,
          lostReason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(outcome === "WON" ? `🎉 Deal marked Closed Won!` : "Deal marked Closed Lost");
        fetchPipelineAndDeals();
        if (activeDeal && activeDeal.id === deal.id) refreshActiveDeal(deal.id);
      } else {
        showToast(data.error || "Failed to update deal outcome", "error");
      }
    } catch {
      showToast("Error updating deal outcome", "error");
    }
  }

  async function handleLogDealActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDeal || !actTitle.trim()) return;
    setSavingAct(true);
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: actType,
          title: actTitle.trim(),
          description: actDesc.trim() || null,
          dealId: activeDeal.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActTitle("");
        setActDesc("");
        showToast(`${actType} logged to deal timeline`);
        await refreshActiveDeal(activeDeal.id);
      } else {
        showToast(data.error || "Failed to log activity", "error");
      }
    } catch {
      showToast("Error logging activity", "error");
    } finally {
      setSavingAct(false);
    }
  }

  async function handleCreateDealTask(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDeal || !taskTitle.trim()) return;
    setSavingTask(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          dueDate: taskDue ? new Date(taskDue).toISOString() : undefined,
          priority: taskPriority,
          dealId: activeDeal.id,
          assignedToId: activeDeal.assignedOwnerId || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTaskTitle("");
        showToast("Follow-up task added to deal");
        await refreshActiveDeal(activeDeal.id);
      } else {
        showToast(data.error || "Failed to create task", "error");
      }
    } catch {
      showToast("Error creating task", "error");
    } finally {
      setSavingTask(false);
    }
  }

  async function handleBulkPatchDeals(payload: Record<string, any>, successMsg: string) {
    if (selectedDealIds.length === 0) return;
    setBulkProcessing(true);
    try {
      const res = await fetch("/api/deals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedDealIds, ...payload }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedDealIds([]);
        showToast(data.message || successMsg);
        fetchPipelineAndDeals();
      } else {
        showToast(data.error || "Bulk update failed", "error");
      }
    } catch {
      showToast("Error updating deals", "error");
    } finally {
      setBulkProcessing(false);
    }
  }

  async function handleBulkDeleteDeals() {
    if (selectedDealIds.length === 0) return;
    if (!confirm(`Are you sure you want to permanently delete ${selectedDealIds.length} selected deals?`)) {
      return;
    }
    setBulkProcessing(true);
    try {
      const res = await fetch("/api/deals", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedDealIds }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedDealIds([]);
        showToast(`Deleted ${data.deletedCount || selectedDealIds.length} deals`);
        fetchPipelineAndDeals();
      } else {
        showToast(data.error || "Failed to delete deals", "error");
      }
    } catch {
      showToast("Error deleting deals", "error");
    } finally {
      setBulkProcessing(false);
    }
  }

  async function handleCreateDeal(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          value,
          pipelineId: pipeline?.id,
          stageId: stageId || stages[0]?.id,
          companyId: companyId || null,
          contactId: contactId || null,
          expectedCloseDate: expectedCloseDate || null,
          assignedOwnerId: assignedOwnerId || null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setNewDealModal(false);
        setTitle("");
        setValue(250000);
        setCompanyId("");
        setContactId("");
        setExpectedCloseDate("");
        setAssignedOwnerId("");
        showToast("Deal created in pipeline");
        fetchPipelineAndDeals();
      } else {
        showToast(data.error || "Failed to create deal", "error");
      }
    } catch {
      showToast("Error creating deal", "error");
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(deal: any) {
    setEditingDeal(deal);
    setEditTitle(deal.title);
    setEditValue(Number(deal.value));
    setEditStageId(deal.stageId);
    setEditCompanyId(deal.companyId || "");
    setEditContactId(deal.contactId || "");
    setEditExpectedCloseDate(
      deal.expectedCloseDate ? new Date(deal.expectedCloseDate).toISOString().slice(0, 10) : ""
    );
    setEditStatus(deal.status || "OPEN");
    setEditAssignedOwnerId(deal.assignedOwnerId || "");
    setEditDealModal(true);
  }

  async function handleUpdateDeal(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDeal) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/deals/${editingDeal.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          value: editValue,
          stageId: editStageId,
          companyId: editCompanyId || null,
          contactId: editContactId || null,
          expectedCloseDate: editExpectedCloseDate || null,
          status: editStatus,
          assignedOwnerId: editAssignedOwnerId || null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditDealModal(false);
        setEditingDeal(null);
        showToast("Deal updated");
        fetchPipelineAndDeals();
      } else {
        showToast(data.error || "Failed to update deal", "error");
      }
    } catch {
      showToast("Error updating deal", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteDeal(dealId: string, dealTitle: string) {
    if (!confirm(`Are you sure you want to permanently delete "${dealTitle}"?`)) return;
    try {
      const res = await fetch(`/api/deals/${dealId}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        if (editingDeal && editingDeal.id === dealId) {
          setEditDealModal(false);
          setEditingDeal(null);
        }
        if (activeDeal && activeDeal.id === dealId) {
          setDetailOpen(false);
          setActiveDeal(null);
        }
        showToast(`Deleted "${dealTitle}"`);
        fetchPipelineAndDeals();
      } else {
        showToast(data.error || "Failed to delete deal", "error");
      }
    } catch {
      showToast("Error deleting deal", "error");
    }
  }

  function exportDealsCSV() {
    if (filteredDeals.length === 0) {
      showToast("No deals to export", "error");
      return;
    }
    const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["Deal Title", "Stage", "Status", "Value (INR)", "Probability (%)", "Company", "Contact", "Owner", "Expected Close"];
    const rows = filteredDeals.map((d) => [
      esc(d.title),
      esc(d.stage?.name || ""),
      esc(d.status),
      esc(Number(d.value) || 0),
      esc(d.probability ?? d.stage?.winProbability ?? 0),
      esc(d.company?.name || ""),
      esc(d.contact ? `${d.contact.firstName} ${d.contact.lastName || ""}`.trim() : ""),
      esc(d.assignedOwner?.fullName || "Unassigned"),
      esc(d.expectedCloseDate ? new Date(d.expectedCloseDate).toISOString().slice(0, 10) : ""),
    ]);
    const csv = "data:text/csv;charset=utf-8," + [headers.map(esc).join(","), ...rows.map((r) => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csv);
    link.download = `sales_pipeline_deals_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const hasFilters = search.trim() !== "" || smartView !== "ALL" || assignedOwnerFilter !== "ALL";

  const smartTabs: Array<{ id: DealSmartView; label: string; count: number; accent?: string }> = [
    { id: "ALL", label: "All Deals", count: kpis.total },
    { id: "OPEN", label: "Open Pipeline", count: kpis.openCount },
    { id: "CLOSING_MONTH", label: "Closing This Month", count: kpis.closingMonthCount, accent: "text-blue-600" },
    { id: "OVERDUE", label: "Overdue Close Date", count: kpis.overdueCount, accent: "text-amber-600" },
    { id: "WON", label: "Closed Won", count: kpis.wonCount, accent: "text-emerald-600" },
    { id: "LOST", label: "Closed Lost", count: kpis.lostCount, accent: "text-rose-600" },
  ];

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2.5 animate-in fade-in ${
            toast.type === "error"
              ? "bg-rose-900 text-rose-50 border-rose-700"
              : "bg-slate-900 text-emerald-100 border-emerald-700"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          )}
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {pipeline ? pipeline.name : "Sales Pipeline"}
            </h1>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200">
              {kpis.openCount} Open Opportunities
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Drag & drop deals across stages, track probability-weighted Zoho revenue forecasts, and manage deal 360° timelines.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setViewMode("board")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === "board" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === "table" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          <button
            onClick={exportDealsCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setNewDealModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Opportunity Deal</span>
          </button>
        </div>
      </div>

      {/* Zoho Forecast KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Open Pipeline Value</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {formatCurrency(kpis.totalPipelineVal)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Across {kpis.openCount} active deals</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Weighted Forecast</span>
            <Sparkles className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1.5">
            {formatCurrency(kpis.weightedRevenue)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Stage win-probability weighted</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Closed Won Revenue</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {formatCurrency(kpis.wonDealsVal)}
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
            {kpis.wonCount} won • {kpis.winRate}% Win Rate
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Deal Velocity & Risk</span>
            <Clock className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{kpis.overdueCount}</span>
            <span className="text-xs font-bold text-amber-700">Overdue Close</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {kpis.closingMonthCount} deals expected this month
          </div>
        </div>
      </div>

      {/* Zoho Smart Views Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {smartTabs.map((tab) => {
          const active = smartView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSmartView(tab.id)}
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

      {/* Search & Owner Filter Toolbar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search deals by title, company, contact, or stage..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-bold text-slate-700">Owner:</span>
            <select
              value={assignedOwnerFilter}
              onChange={(e) => setAssignedOwnerFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-800 cursor-pointer"
            >
              <option value="ALL">All Team Members</option>
              <option value="me">Assigned to Me</option>
              {teamMembers.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.fullName} ({member.primaryRole})
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button
              onClick={() => {
                setSearch("");
                setSmartView("ALL");
                setAssignedOwnerFilter("ALL");
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Zoho Bulk Action Bar */}
      {selectedDealIds.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2 text-emerald-900 font-semibold">
            <CheckSquare className="w-4 h-4 text-emerald-600" />
            <span>{selectedDealIds.length} of {filteredDeals.length} opportunities selected</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              disabled={bulkProcessing}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  handleBulkPatchDeals({ stageId: e.target.value }, "Moved selected deals to new stage");
                  e.target.value = "";
                }
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
            >
              <option value="" disabled>Move to Stage...</option>
              {stages.map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>

            <select
              disabled={bulkProcessing}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  handleBulkPatchDeals({ assignedOwnerId: e.target.value }, "Reassigned selected deals");
                  e.target.value = "";
                }
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold text-xs cursor-pointer"
            >
              <option value="" disabled>Reassign Owner...</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>Assign to {m.fullName}</option>
              ))}
            </select>

            <button
              onClick={handleBulkDeleteDeals}
              disabled={bulkProcessing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete ({selectedDealIds.length})</span>
            </button>
            <button
              onClick={() => setSelectedDealIds([])}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-medium cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Main Content: Kanban Board (HTML5 Drag & Drop) or Table View */}
      {loading ? (
        <div className="py-24 text-center text-xs text-slate-400">Loading pipeline deals...</div>
      ) : viewMode === "table" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase text-[10px] tracking-wider">
                  <th className="py-3.5 px-4 w-10">
                    <button
                      onClick={handleSelectAllDeals}
                      className="p-1 hover:text-emerald-600 transition flex items-center justify-center cursor-pointer"
                    >
                      {isAllDealsSelected ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">Deal Title</th>
                  <th className="py-3.5 px-4">Stage</th>
                  <th className="py-3.5 px-4">Value & Forecast</th>
                  <th className="py-3.5 px-4">Company</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Expected Close</th>
                  <th className="py-3.5 px-4">Owner</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredDeals.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No deals match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredDeals.map((deal) => {
                    const prob = Number(deal.probability ?? deal.stage?.winProbability ?? 0);
                    const isOverdue = Boolean(
                      deal.status === "OPEN" && deal.expectedCloseDate && new Date(deal.expectedCloseDate) < now
                    );
                    return (
                      <tr
                        key={deal.id}
                        className={`hover:bg-slate-50/60 transition group ${
                          selectedDealIds.includes(deal.id) ? "bg-emerald-50/40" : ""
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <button
                            onClick={() => handleToggleDeal(deal.id)}
                            className="p-1 hover:text-emerald-600 transition flex items-center justify-center cursor-pointer"
                          >
                            {selectedDealIds.includes(deal.id) ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-300 group-hover:text-slate-400" />
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            onClick={() => openDealDetail(deal.id)}
                            className="font-bold text-slate-900 hover:text-emerald-700 text-left cursor-pointer"
                          >
                            {deal.title}
                          </button>
                          <div className="text-[10px] text-slate-400">{deal.status}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={deal.stageId}
                            onChange={(e) => handleMoveStage(deal.id, e.target.value)}
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer"
                          >
                            {stages.map((st) => (
                              <option key={st.id} value={st.id}>{st.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-emerald-700">{formatCurrency(Number(deal.value))}</div>
                          <div className="text-[10px] text-slate-400">{prob}% prob</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 font-medium">{deal.company?.name || "—"}</td>
                        <td className="py-3.5 px-4 text-slate-600 font-medium">
                          {deal.contact ? `${deal.contact.firstName} ${deal.contact.lastName || ""}` : "—"}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {deal.expectedCloseDate ? (
                            <span className={isOverdue ? "text-amber-700 font-bold" : "text-slate-500"}>
                              {formatDate(deal.expectedCloseDate)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{deal.assignedOwner?.fullName || "Unassigned"}</td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openDealDetail(deal.id)}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
                            >
                              360°
                            </button>
                            <button
                              onClick={() => openEditModal(deal)}
                              className="p-1.5 hover:bg-slate-100 rounded text-slate-400 hover:text-emerald-600 cursor-pointer"
                              title="Edit Deal"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteDeal(deal.id, deal.title)}
                              className="p-1.5 hover:bg-rose-50 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Delete Deal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* HTML5 DRAG-AND-DROP ZOHO KANBAN BOARD */
        <div className="flex gap-4 overflow-x-auto pb-6 pt-1 items-start min-h-[calc(100vh-280px)]">
          {stages.map((stage, idx) => {
            const stageDeals = filteredDeals.filter((d) => d.stageId === stage.id);
            const stageTotal = stageDeals.reduce((acc, d) => acc + Number(d.value), 0);
            const isDropTarget = dragOverStageId === stage.id;

            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStageId(stage.id);
                }}
                onDragLeave={() => setDragOverStageId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStageId(null);
                  const droppedId = e.dataTransfer.getData("text/plain") || draggedDealId;
                  if (droppedId) {
                    const target = deals.find((d) => d.id === droppedId);
                    if (target && target.stageId !== stage.id) {
                      handleMoveStage(droppedId, stage.id);
                    }
                  }
                  setDraggedDealId(null);
                }}
                className={`w-80 shrink-0 rounded-2xl flex flex-col max-h-[calc(100vh-250px)] shadow-xs border transition ${
                  isDropTarget
                    ? "bg-emerald-50/80 border-emerald-400 ring-2 ring-emerald-400/30"
                    : "bg-slate-100/70 border-slate-200/80"
                }`}
              >
                <div className="p-3.5 border-b border-slate-200 bg-white/80 rounded-t-2xl">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">{stage.name}</span>
                    <span className="text-[11px] font-extrabold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                      {stageDeals.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5 font-medium">
                    <span className="font-bold text-slate-700">{formatCurrency(stageTotal)}</span>
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">
                      {stage.winProbability}% prob
                    </span>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                  {stageDeals.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                      Drag & drop a deal here
                    </div>
                  ) : (
                    stageDeals.map((deal) => {
                      const isOverdue = Boolean(
                        deal.status === "OPEN" && deal.expectedCloseDate && new Date(deal.expectedCloseDate) < now
                      );
                      return (
                        <div
                          key={deal.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedDealId(deal.id);
                            e.dataTransfer.setData("text/plain", deal.id);
                          }}
                          onDragEnd={() => {
                            setDraggedDealId(null);
                            setDragOverStageId(null);
                          }}
                          className={`bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs hover:border-emerald-500 hover:shadow-md transition space-y-2.5 group relative cursor-grab active:cursor-grabbing ${
                            selectedDealIds.includes(deal.id) ? "ring-2 ring-emerald-500 bg-emerald-50/20" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 flex-1">
                              <GripVertical className="w-3.5 h-3.5 text-slate-300 mt-0.5 shrink-0" />
                              <button
                                onClick={() => handleToggleDeal(deal.id)}
                                className="mt-0.5 p-0.5 hover:text-emerald-600 transition cursor-pointer"
                              >
                                {selectedDealIds.includes(deal.id) ? (
                                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Square className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-400" />
                                )}
                              </button>
                              <button
                                onClick={() => openDealDetail(deal.id)}
                                className="font-bold text-xs text-slate-900 hover:text-emerald-700 transition leading-snug text-left cursor-pointer"
                              >
                                {deal.title}
                              </button>
                            </div>
                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                              <button
                                onClick={() => openEditModal(deal)}
                                title="Edit Deal"
                                className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-emerald-600 cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteDeal(deal.id, deal.title)}
                                title="Delete Deal"
                                className="p-1 hover:bg-rose-50 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {deal.company && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-medium">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{deal.company.name}</span>
                            </div>
                          )}

                          {isOverdue && (
                            <div className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>Close date overdue ({formatDate(deal.expectedCloseDate)})</span>
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                            <span className="font-extrabold text-emerald-700">
                              {formatCurrency(Number(deal.value))}
                            </span>
                            <span className="text-[10px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded-md font-medium border border-slate-100 flex items-center gap-1 max-w-[130px] truncate">
                              <User className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                              <span className="truncate">{deal.assignedOwner?.fullName || "Unassigned"}</span>
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-slate-50 text-[10px] text-slate-400">
                            {idx > 0 ? (
                              <button
                                onClick={() => handleMoveStage(deal.id, stages[idx - 1].id)}
                                className="hover:text-emerald-600 font-bold flex items-center gap-0.5 cursor-pointer"
                              >
                                <ChevronLeft className="w-3 h-3" />
                                <span>Back</span>
                              </button>
                            ) : (
                              <span />
                            )}

                            <button
                              onClick={() => openDealDetail(deal.id)}
                              className="text-slate-500 hover:text-slate-900 font-bold cursor-pointer"
                            >
                              Open 360°
                            </button>

                            {idx < stages.length - 1 ? (
                              <button
                                onClick={() => handleMoveStage(deal.id, stages[idx + 1].id)}
                                className="hover:text-emerald-600 font-bold flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>Advance</span>
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            ) : (
                              <span className="text-emerald-600 font-bold">Final</span>
                            )}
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
      )}

      {/* ==================================================================== */}
      {/* ZOHO CRM DEAL 360° WORKSPACE SLIDEOVER                               */}
      {/* ==================================================================== */}
      {detailOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-end p-0">
          <div className="bg-white w-full max-w-2xl h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="p-5 border-b border-slate-200 bg-slate-50/80 space-y-4 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-black text-slate-900">
                      {activeDeal ? activeDeal.title : "Loading Deal..."}
                    </h2>
                    {activeDeal && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          activeDeal.status === "WON"
                            ? "bg-emerald-100 text-emerald-800"
                            : activeDeal.status === "LOST"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {activeDeal.status}
                      </span>
                    )}
                  </div>
                  {activeDeal && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeDeal.company?.name || "Direct Opportunity"} •{" "}
                      <strong className="text-emerald-700">{formatCurrency(Number(activeDeal.value))}</strong> (
                      {activeDeal.probability ?? activeDeal.stage?.winProbability ?? 0}% probability)
                    </p>
                  )}
                </div>
                <button
                  onClick={() => {
                    setDetailOpen(false);
                    setActiveDeal(null);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Blueprint Stage Stepper */}
              {activeDeal && stages.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {stages.map((st, idx) => {
                    const currentIdx = stages.findIndex((s) => s.id === activeDeal.stageId);
                    const isCurrent = activeDeal.stageId === st.id;
                    const isPast = currentIdx > idx;
                    return (
                      <button
                        key={st.id}
                        onClick={() => handleMoveStage(activeDeal.id, st.id)}
                        className={`flex-1 min-w-[95px] py-1.5 px-2 rounded-lg text-[10px] font-extrabold transition cursor-pointer border text-center truncate ${
                          isCurrent
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                            : isPast
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                            : "bg-white text-slate-500 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {st.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tabs + Won/Lost Actions */}
              {activeDeal && (
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
                    {[
                      { id: "overview", label: "Overview & History" },
                      { id: "timeline", label: `Activities (${activeDeal.activities?.length || 0})` },
                      { id: "tasks", label: `Tasks (${activeDeal.tasks?.length || 0})` },
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setDetailTab(t.id as any)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          detailTab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {activeDeal.status === "OPEN" && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleQuickOutcome(activeDeal, "WON")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5" /> Mark Won
                      </button>
                      <button
                        onClick={() => handleQuickOutcome(activeDeal, "LOST")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Mark Lost
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {loadingDetail || !activeDeal ? (
                <div className="py-16 text-center text-xs text-slate-400">Loading Deal 360° Workspace...</div>
              ) : detailTab === "overview" ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setOmnichannelTab("whatsapp");
                        setOmnichannelTarget({
                          entityType: "deal",
                          entityId: activeDeal.id,
                          name: activeDeal.contact
                            ? `${activeDeal.contact.firstName} ${activeDeal.contact.lastName || ""}`.trim()
                            : activeDeal.company?.name || activeDeal.title,
                          company: activeDeal.company?.name,
                          phone: activeDeal.contact?.phone || activeDeal.company?.phone,
                          email: activeDeal.contact?.email || activeDeal.company?.email,
                          topic: activeDeal.title,
                          value: Number(activeDeal.value),
                        });
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Follow-Up
                    </button>
                    <button
                      onClick={() => {
                        setOmnichannelTab("call");
                        setOmnichannelTarget({
                          entityType: "deal",
                          entityId: activeDeal.id,
                          name: activeDeal.contact
                            ? `${activeDeal.contact.firstName} ${activeDeal.contact.lastName || ""}`.trim()
                            : activeDeal.company?.name || activeDeal.title,
                          company: activeDeal.company?.name,
                          phone: activeDeal.contact?.phone || activeDeal.company?.phone,
                          email: activeDeal.contact?.email || activeDeal.company?.email,
                          topic: activeDeal.title,
                          value: Number(activeDeal.value),
                        });
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PhoneCall className="w-3.5 h-3.5" /> Log VoIP Call
                    </button>
                    <button
                      onClick={() => {
                        setOmnichannelTab("email");
                        setOmnichannelTarget({
                          entityType: "deal",
                          entityId: activeDeal.id,
                          name: activeDeal.contact
                            ? `${activeDeal.contact.firstName} ${activeDeal.contact.lastName || ""}`.trim()
                            : activeDeal.company?.name || activeDeal.title,
                          company: activeDeal.company?.name,
                          phone: activeDeal.contact?.phone || activeDeal.company?.phone,
                          email: activeDeal.contact?.email || activeDeal.company?.email,
                          topic: activeDeal.title,
                          value: Number(activeDeal.value),
                        });
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" /> AI Email
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Deal Value</span>
                      <span className="font-black text-emerald-700 text-base">{formatCurrency(Number(activeDeal.value))}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Weighted Forecast</span>
                      <span className="font-bold text-slate-900">
                        {formatCurrency(
                          Number(activeDeal.value) * ((Number(activeDeal.probability) || Number(activeDeal.stage?.winProbability) || 0) / 100)
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Company</span>
                      <span className="font-semibold text-slate-800">{activeDeal.company?.name || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Primary Contact</span>
                      <span className="font-semibold text-slate-800">
                        {activeDeal.contact ? `${activeDeal.contact.firstName} ${activeDeal.contact.lastName || ""}` : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Expected Close</span>
                      <span className="font-semibold text-slate-800">
                        {activeDeal.expectedCloseDate ? formatDate(activeDeal.expectedCloseDate) : "Not set"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Deal Owner</span>
                      <span className="font-semibold text-slate-800">{activeDeal.assignedOwner?.fullName || "Unassigned"}</span>
                    </div>
                  </div>

                  {/* Stage History Audit Log */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
                      <History className="w-4 h-4 text-emerald-600" />
                      <span>Stage Progression Audit Trail ({activeDeal.stageHistory?.length || 0})</span>
                    </h3>
                    {!activeDeal.stageHistory || activeDeal.stageHistory.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                        Stage transitions will be recorded here automatically.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {activeDeal.stageHistory.map((h: any) => (
                          <div
                            key={h.id}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex items-center justify-between"
                          >
                            <div>
                              <span className="text-slate-500">{h.fromStage?.name || "Created"}</span>
                              <span className="mx-1.5 text-emerald-600 font-bold">→</span>
                              <span className="font-bold text-slate-900">{h.toStage?.name}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">{formatDate(h.createdAt)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : detailTab === "timeline" ? (
                <div className="space-y-4">
                  <form onSubmit={handleLogDealActivity} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center gap-1.5">
                      {(["CALL", "MEETING", "EMAIL", "NOTE"] as const).map((tp) => (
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
                      placeholder="Activity summary..."
                      value={actTitle}
                      onChange={(e) => setActTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Details or outcome..."
                        value={actDesc}
                        onChange={(e) => setActDesc(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                      />
                      <button
                        type="submit"
                        disabled={savingAct}
                        className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Log</span>
                      </button>
                    </div>
                  </form>

                  {!activeDeal.activities || activeDeal.activities.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                      No activities recorded on this deal yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeDeal.activities.map((act: any) => (
                        <div key={act.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">
                              [{act.type}] {act.title}
                            </span>
                            <span className="text-[10px] text-slate-400">{formatDate(act.occurredAt || act.createdAt)}</span>
                          </div>
                          {act.description && <p className="text-[11px] text-slate-600 mt-1">{act.description}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <form onSubmit={handleCreateDealTask} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="text-xs font-bold text-slate-800">Schedule Deal Follow-up Task</div>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Share final proforma invoice & dispatch schedule"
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
                        + Add Task
                      </button>
                    </div>
                  </form>

                  {!activeDeal.tasks || activeDeal.tasks.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                      No open tasks linked to this deal.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {activeDeal.tasks.map((t: any) => (
                        <div key={t.id} className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between text-xs">
                          <div>
                            <div className="font-bold text-slate-900">{t.title}</div>
                            <div className="text-[10px] text-slate-500">
                              Due: {t.dueDate ? formatDate(t.dueDate) : "No date"} • {t.assignedTo?.fullName || "Unassigned"}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {t.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <button
                onClick={() => {
                  if (activeDeal) openEditModal(activeDeal);
                  setDetailOpen(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Edit Deal
              </button>
              <button
                onClick={() => setDetailOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Close 360° View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Deal Modal */}
      {newDealModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Add Pipeline Deal</h2>
              <button onClick={() => setNewDealModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDeal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Deal Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 500-Unit Enterprise Contract"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estimated Value (₹ INR) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={value}
                  onChange={(e) => setValue(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Stage</label>
                <select
                  value={stageId}
                  onChange={(e) => setStageId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {stages.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.winProbability}% Win Probability)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                  <select
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">No Company</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact</label>
                  <select
                    value={contactId}
                    onChange={(e) => setContactId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">No Contact</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Close Date</label>
                  <input
                    type="date"
                    value={expectedCloseDate}
                    onChange={(e) => setExpectedCloseDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Owner</label>
                  <select
                    value={assignedOwnerId}
                    onChange={(e) => setAssignedOwnerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">Assign to Me</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewDealModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Deal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Deal Modal */}
      {editDealModal && editingDeal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Edit Opportunity Deal</h2>
              <button onClick={() => setEditDealModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateDeal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Deal Title *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Value (₹ INR)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editValue}
                    onChange={(e) => setEditValue(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="WON">WON</option>
                    <option value="LOST">LOST</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pipeline Stage</label>
                <select
                  value={editStageId}
                  onChange={(e) => setEditStageId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {stages.map((st) => (
                    <option key={st.id} value={st.id}>{st.name} ({st.winProbability}%)</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                  <select
                    value={editCompanyId}
                    onChange={(e) => setEditCompanyId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">None</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact</label>
                  <select
                    value={editContactId}
                    onChange={(e) => setEditContactId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">None</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Close Date</label>
                  <input
                    type="date"
                    value={editExpectedCloseDate}
                    onChange={(e) => setEditExpectedCloseDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Owner</label>
                  <select
                    value={editAssignedOwnerId}
                    onChange={(e) => setEditAssignedOwnerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">Unassigned</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleDeleteDeal(editingDeal.id, editingDeal.title)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-2 rounded-xl cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditDealModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs cursor-pointer disabled:opacity-50"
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

      {/* Frappe / Krayin Omnichannel Modal */}
      <OmnichannelModal
        target={omnichannelTarget}
        initialTab={omnichannelTab}
        isBatteries={isBatteries}
        onClose={() => setOmnichannelTarget(null)}
        onLogged={(msg) => {
          showToast(msg);
          if (activeDeal) refreshActiveDeal(activeDeal.id);
        }}
      />
    </div>
  );
}
