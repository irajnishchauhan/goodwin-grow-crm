"use client";

import { useEffect, useState } from "react";
import {
  Users2,
  Plus,
  Search,
  Mail,
  Phone,
  Building2,
  X,
  Filter,
  User,
  Edit2,
  Trash2,
  Save,
  CheckSquare,
  Square,
  MessageSquare,
  Download,
  ChevronRight,
  Kanban,
  Activity as ActivityIcon,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";
import { formatDate, formatCurrency } from "@/lib/utils";
import { OmnichannelModal, type OmnichannelTarget } from "@/components/crm/OmnichannelModal";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [assignedOwnerFilter, setAssignedOwnerFilter] = useState("ALL");
  const [teamMembers, setTeamMembers] = useState<any[]>([]);

  // Create Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [assignedOwnerId, setAssignedOwnerId] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<any | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editCompanyId, setEditCompanyId] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editAssignedOwnerId, setEditAssignedOwnerId] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Twenty-Style 360° Slideover + Column Visibility + Omnichannel
  const [activeContact, setActiveContact] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [omnichannelTarget, setOmnichannelTarget] = useState<OmnichannelTarget | null>(null);
  const [omnichannelTab, setOmnichannelTab] = useState<"whatsapp" | "call" | "email">("whatsapp");
  const [isBatteries, setIsBatteries] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [visibleCols, setVisibleCols] = useState({
    company: true,
    jobTitle: true,
    email: true,
    phone: true,
    owner: true,
    deals: true,
  });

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

  async function openContact360(contactId: string) {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/contacts/${contactId}`);
      const data = await res.json();
      if (data.success) setActiveContact(data.data);
    } finally {
      setLoadingDetail(false);
    }
  }

  function exportContactsCSV() {
    if (filtered.length === 0) return;
    const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["First Name", "Last Name", "Company", "Job Title", "Email", "Phone", "Owner", "Deals"];
    const rows = filtered.map((c) => [
      esc(c.firstName),
      esc(c.lastName),
      esc(c.company?.name || ""),
      esc(c.jobTitle || ""),
      esc(c.email || ""),
      esc(c.phone || ""),
      esc(c.assignedOwner?.fullName || "Unassigned"),
      esc(c._count?.deals || 0),
    ]);
    const csv = "data:text/csv;charset=utf-8," + [headers.map(esc).join(","), ...rows.map((r) => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csv);
    link.download = `crm_contacts_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  useEffect(() => {
    fetchTeam();
    fetchCompanies();
  }, []);

  useEffect(() => {
    fetchContacts();
  }, [assignedOwnerFilter]);

  async function fetchTeam() {
    try {
      const res = await fetch("/api/team");
      const data = await res.json();
      if (data.success) {
        setTeamMembers(data.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch team members", err);
    }
  }

  async function fetchCompanies() {
    try {
      const res = await fetch("/api/companies");
      const data = await res.json();
      if (data.success) {
        setCompanies(data.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch companies", err);
    }
  }

  async function fetchContacts() {
    try {
      setLoading(true);
      const url =
        assignedOwnerFilter !== "ALL"
          ? `/api/contacts?assignedOwnerId=${encodeURIComponent(assignedOwnerFilter)}`
          : "/api/contacts";

      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setContacts(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);

    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          companyId: companyId || null,
          email: email || null,
          phone: phone || null,
          jobTitle: jobTitle || null,
          assignedOwnerId: assignedOwnerId || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setModalOpen(false);
        setFirstName("");
        setLastName("");
        setCompanyId("");
        setEmail("");
        setPhone("");
        setJobTitle("");
        setAssignedOwnerId("");
        fetchContacts();
      } else {
        alert(data.error || "Failed to create contact");
      }
    } catch {
      alert("Error creating contact");
    } finally {
      setCreating(false);
    }
  }

  function openEdit(c: any) {
    setEditingContact(c);
    setEditFirstName(c.firstName);
    setEditLastName(c.lastName);
    setEditCompanyId(c.companyId || "");
    setEditEmail(c.email || "");
    setEditPhone(c.phone || "");
    setEditJobTitle(c.jobTitle || "");
    setEditAssignedOwnerId(c.assignedOwnerId || "");
    setEditModalOpen(true);
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingContact) return;
    setSavingEdit(true);

    try {
      const res = await fetch(`/api/contacts/${editingContact.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: editFirstName,
          lastName: editLastName,
          companyId: editCompanyId || null,
          email: editEmail || null,
          phone: editPhone || null,
          jobTitle: editJobTitle || null,
          assignedOwnerId: editAssignedOwnerId || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setEditModalOpen(false);
        setEditingContact(null);
        fetchContacts();
      } else {
        alert(data.error || "Failed to update contact (RBAC restriction)");
      }
    } catch {
      alert("Error updating contact");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(contactId: string, contactName: string) {
    if (!confirm(`Are you sure you want to delete contact "${contactName}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/contacts/${contactId}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (data.success) {
        if (editingContact && editingContact.id === contactId) {
          setEditModalOpen(false);
          setEditingContact(null);
        }
        fetchContacts();
      } else {
        alert(data.error || "Failed to delete contact (RBAC check)");
      }
    } catch {
      alert("Error deleting contact");
    }
  }

  const filtered = contacts.filter(
    (c) =>
      `${c.firstName} ${c.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
      (c.email && c.email.toLowerCase().includes(search.toLowerCase())) ||
      (c.company?.name && c.company.name.toLowerCase().includes(search.toLowerCase()))
  );

  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const isAllContactsSelected =
    filtered.length > 0 && filtered.every((c) => selectedContactIds.includes(c.id));

  function handleSelectAllContacts() {
    if (isAllContactsSelected) {
      setSelectedContactIds([]);
    } else {
      setSelectedContactIds(filtered.map((c) => c.id));
    }
  }

  function handleToggleContact(id: string) {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleBulkDeleteContacts() {
    if (selectedContactIds.length === 0) return;
    if (!confirm(`Are you sure you want to permanently delete all ${selectedContactIds.length} selected contacts?`)) {
      return;
    }
    setBulkDeleting(true);
    try {
      const res = await fetch("/api/contacts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedContactIds }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedContactIds([]);
        fetchContacts();
      } else {
        alert(data.error || "Failed to delete contacts");
      }
    } catch {
      alert("Error deleting contacts");
    } finally {
      setBulkDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Contacts & Customer Profiles</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Twenty &amp; Zoho-style 360° customer records with linked deals, omnichannel outreach, and custom columns.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <button
              onClick={() => setShowColumnsMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <span>Columns</span>
            </button>
            {showColumnsMenu && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-slate-200 p-2.5 z-30 space-y-1.5 text-xs">
                <div className="text-[10px] font-bold uppercase text-slate-400 px-1">Toggle Columns</div>
                {(
                  [
                    ["company", "Company"],
                    ["jobTitle", "Job Title"],
                    ["email", "Email"],
                    ["phone", "Phone"],
                    ["owner", "Assigned Owner"],
                    ["deals", "Deals Count"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 px-1 py-0.5 hover:bg-slate-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={visibleCols[key]}
                      onChange={() => setVisibleCols((prev) => ({ ...prev, [key]: !prev[key] }))}
                      className="rounded text-emerald-600"
                    />
                    <span className="font-medium text-slate-700">{label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={exportContactsCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Contact</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="bg-slate-900 text-emerald-100 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {toastMsg}
          </span>
          <button onClick={() => setToastMsg(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search contacts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Filter className="w-3.5 h-3.5 text-emerald-600" />
          <span className="font-bold text-slate-600">Assigned Employee:</span>
          <select
            value={assignedOwnerFilter}
            onChange={(e) => setAssignedOwnerFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="ALL">All Team Members</option>
            <option value="me">👤 My Assigned Contacts</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.primaryRole})
              </option>
            ))}
          </select>
        </div>

        {/* Bulk Action Bar */}
        {selectedContactIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-emerald-50/90 border border-emerald-200 rounded-xl text-xs w-full animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <span className="font-bold text-emerald-950">
                {selectedContactIds.length} of {filtered.length} contacts selected
              </span>
              <button
                onClick={handleSelectAllContacts}
                className="underline text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer ml-1"
              >
                {isAllContactsSelected ? "Deselect All" : "Select All Visible"}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleBulkDeleteContacts}
                disabled={bulkDeleting}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition shadow-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bulk Delete ({selectedContactIds.length})</span>
              </button>

              <button
                onClick={() => setSelectedContactIds([])}
                className="px-2 py-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase text-[10px] tracking-wider">
                {/* SELECT ALL CHECKBOX */}
                <th className="py-3.5 px-4 w-10">
                  <button
                    onClick={handleSelectAllContacts}
                    title={isAllContactsSelected ? "Deselect All" : "Select All Contacts"}
                    className="flex items-center justify-center text-slate-500 hover:text-emerald-600 cursor-pointer"
                  >
                    {isAllContactsSelected ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                    ) : selectedContactIds.length > 0 ? (
                      <div className="w-4 h-4 rounded border-2 border-emerald-600 bg-emerald-100 flex items-center justify-center text-[10px] text-emerald-800 font-bold">
                        -
                      </div>
                    ) : (
                      <Square className="w-4 h-4 text-slate-300" />
                    )}
                  </button>
                </th>
                <th className="py-3.5 px-4">Contact</th>
                {visibleCols.company && <th className="py-3.5 px-4">Company</th>}
                {visibleCols.jobTitle && <th className="py-3.5 px-4">Job Title</th>}
                {visibleCols.email && <th className="py-3.5 px-4">Email</th>}
                {visibleCols.phone && <th className="py-3.5 px-4">Phone</th>}
                {visibleCols.owner && <th className="py-3.5 px-4">Assigned To</th>}
                {visibleCols.deals && <th className="py-3.5 px-4">Deals</th>}
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Loading contacts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No contacts found.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const isSelected = selectedContactIds.includes(c.id);
                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-slate-50/60 transition group ${
                        isSelected ? "bg-emerald-50/40" : ""
                      }`}
                    >
                      {/* Row Checkbox */}
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggleContact(c.id)}
                          className="flex items-center justify-center text-slate-400 hover:text-emerald-600 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300" />
                          )}
                        </button>
                      </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <button
                        onClick={() => openContact360(c.id)}
                        className="flex items-center gap-2.5 hover:text-emerald-700 transition cursor-pointer group/name"
                      >
                        <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
                          {c.firstName.charAt(0)}
                        </div>
                        <span>{c.firstName} {c.lastName}</span>
                        <ChevronRight className="w-3 h-3 text-slate-300 group-hover/name:text-emerald-600" />
                      </button>
                    </td>
                    {visibleCols.company && (
                      <td className="py-3.5 px-4">
                        {c.company ? (
                          <div className="flex items-center gap-1.5 text-slate-800 font-medium">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            <span>{c.company.name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    )}
                    {visibleCols.jobTitle && <td className="py-3.5 px-4 text-slate-600">{c.jobTitle || "—"}</td>}
                    {visibleCols.email && <td className="py-3.5 px-4 text-slate-600">{c.email || "—"}</td>}
                    {visibleCols.phone && <td className="py-3.5 px-4 text-slate-600">{c.phone || "—"}</td>}
                    {visibleCols.owner && (
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 text-slate-600">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{c.assignedOwner?.fullName || "Unassigned"}</span>
                        </div>
                      </td>
                    )}
                    {visibleCols.deals && <td className="py-3.5 px-4 font-bold text-slate-800">{c._count?.deals || 0} deals</td>}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setOmnichannelTab("whatsapp");
                            setOmnichannelTarget({
                              entityType: "contact",
                              entityId: c.id,
                              name: `${c.firstName} ${c.lastName}`,
                              company: c.company?.name,
                              phone: c.phone,
                              email: c.email,
                            });
                          }}
                          title="WhatsApp / Call / Email"
                          className="p-1 hover:bg-emerald-50 rounded text-slate-400 hover:text-emerald-600 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setOmnichannelTab("call");
                            setOmnichannelTarget({
                              entityType: "contact",
                              entityId: c.id,
                              name: `${c.firstName} ${c.lastName}`,
                              company: c.company?.name,
                              phone: c.phone,
                              email: c.email,
                            });
                          }}
                          title="VoIP Call Logger"
                          className="p-1 hover:bg-blue-50 rounded text-slate-400 hover:text-blue-600 cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openEdit(c)}
                          title="Edit Contact"
                          className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-emerald-600 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(c.id, `${c.firstName} ${c.lastName}`)}
                          title="Delete Contact"
                          className="p-1 hover:bg-rose-50 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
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

      {/* Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Add New Contact</h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
                >
                  <option value="">No Company</option>
                  {companies.map((comp) => (
                    <option key={comp.id} value={comp.id}>
                      {comp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Procurement Lead"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assign to Employee</label>
                <select
                  value={assignedOwnerId}
                  onChange={(e) => setAssignedOwnerId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
                >
                  <option value="">Leave Unassigned</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.primaryRole})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs cursor-pointer"
                >
                  {creating ? "Saving..." : "Save Contact"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editModalOpen && editingContact && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Edit Contact</h2>
              <button onClick={() => setEditModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdate} className="space-y-3">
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                <select
                  value={editCompanyId}
                  onChange={(e) => setEditCompanyId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
                >
                  <option value="">No Company</option>
                  {companies.map((comp) => (
                    <option key={comp.id} value={comp.id}>
                      {comp.name}
                    </option>
                  ))}
                </select>
              </div>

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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                <input
                  type="text"
                  value={editJobTitle}
                  onChange={(e) => setEditJobTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assign to Employee</label>
                <select
                  value={editAssignedOwnerId}
                  onChange={(e) => setEditAssignedOwnerId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
                >
                  <option value="">Leave Unassigned</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.primaryRole})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleDelete(editingContact.id, `${editingContact.firstName} ${editingContact.lastName}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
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
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs cursor-pointer"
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

      {/* Twenty-Style Contact 360° Slideover */}
      {(activeContact || loadingDetail) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-xl h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-black flex items-center justify-center">
                  {activeContact ? activeContact.firstName.charAt(0) : "C"}
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    {activeContact ? `${activeContact.firstName} ${activeContact.lastName}` : "Loading Contact..."}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeContact?.jobTitle || "Contact"} {activeContact?.company ? `at ${activeContact.company.name}` : ""}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveContact(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {loadingDetail || !activeContact ? (
                <div className="py-12 text-center text-slate-400">Loading 360° profile...</div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setOmnichannelTab("whatsapp");
                        setOmnichannelTarget({
                          entityType: "contact",
                          entityId: activeContact.id,
                          name: `${activeContact.firstName} ${activeContact.lastName}`,
                          company: activeContact.company?.name,
                          phone: activeContact.phone,
                          email: activeContact.email,
                        });
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                    </button>
                    <button
                      onClick={() => {
                        setOmnichannelTab("call");
                        setOmnichannelTarget({
                          entityType: "contact",
                          entityId: activeContact.id,
                          name: `${activeContact.firstName} ${activeContact.lastName}`,
                          company: activeContact.company?.name,
                          phone: activeContact.phone,
                          email: activeContact.email,
                        });
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" /> Log Call
                    </button>
                    <button
                      onClick={() => {
                        setOmnichannelTab("email");
                        setOmnichannelTarget({
                          entityType: "contact",
                          entityId: activeContact.id,
                          name: `${activeContact.firstName} ${activeContact.lastName}`,
                          company: activeContact.company?.name,
                          phone: activeContact.phone,
                          email: activeContact.email,
                        });
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" /> Email
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Email</span>
                      <span className="font-semibold text-slate-800">{activeContact.email || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Phone</span>
                      <span className="font-semibold text-slate-800">{activeContact.phone || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Company</span>
                      <span className="font-semibold text-slate-800">{activeContact.company?.name || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Owner</span>
                      <span className="font-semibold text-slate-800">{activeContact.assignedOwner?.fullName || "Unassigned"}</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                      <Kanban className="w-3.5 h-3.5 text-emerald-600" /> Linked Deals ({activeContact.deals?.length || 0})
                    </h3>
                    {activeContact.deals?.length > 0 ? (
                      <div className="space-y-2">
                        {activeContact.deals.map((d: any) => (
                          <div key={d.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                            <div>
                              <div className="font-bold text-slate-900">{d.title}</div>
                              <div className="text-[10px] text-slate-500">{d.stage?.name || d.status}</div>
                            </div>
                            <span className="font-extrabold text-emerald-700">{formatCurrency(Number(d.value))}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-slate-400">
                        No linked deals yet.
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                      <ActivityIcon className="w-3.5 h-3.5 text-blue-600" /> Touchpoint Timeline ({activeContact.activities?.length || 0})
                    </h3>
                    {activeContact.activities?.length > 0 ? (
                      <div className="space-y-2">
                        {activeContact.activities.map((a: any) => (
                          <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900">[{a.type}] {a.title}</span>
                              <span className="text-[10px] text-slate-400">{formatDate(a.occurredAt || a.createdAt)}</span>
                            </div>
                            {a.description && <p className="text-[11px] text-slate-600 mt-1">{a.description}</p>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-slate-400">
                        No activities logged yet. Use WhatsApp, Log Call, or Email above.
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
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
          setToastMsg(msg);
          setTimeout(() => setToastMsg(null), 4000);
          if (activeContact) openContact360(activeContact.id);
        }}
      />
    </div>
  );
}
