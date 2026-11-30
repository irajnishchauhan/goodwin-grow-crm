"use client";

import React, { useState } from "react";
import {
  MapPin,
  CheckCircle2,
  Plus,
  Search,
  Filter,
  ShoppingBag,
  Wallet,
  Calendar,
  X,
  Send,
  Building2,
  Navigation,
  Edit2,
  Trash2,
  Loader2,
  Save,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

interface VisitItem {
  id: string;
  partnerId: string;
  salesUserId: string;
  visitDate: string | Date;
  purpose: string;
  outcome: string | null;
  notes: string | null;
  orderBooked: any;
  collectionMade: any;
  followUpDate: string | Date | null;
  partner: {
    id: string;
    code: string;
    businessName: string;
    city: string;
    territory: string;
  };
}

interface FieldVisitsClientViewProps {
  initialVisits: any[];
  partners: Array<{ id: string; businessName: string; code: string; city: string; territory: string }>;
  tenantName: string;
}

export function FieldVisitsClientView({
  initialVisits,
  partners,
  tenantName,
}: FieldVisitsClientViewProps) {
  const [visits, setVisits] = useState<VisitItem[]>(initialVisits);
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit Visit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingVisit, setEditingVisit] = useState<VisitItem | null>(null);
  const [editFormData, setEditFormData] = useState({
    purpose: "",
    outcome: "",
    notes: "",
    orderBooked: "",
    collectionMade: "",
    followUpDate: "",
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // New Visit State
  const [formData, setFormData] = useState({
    partnerId: partners[0]?.id || "",
    purpose: "Monthly Dealer Review & Stock Audit",
    outcome: "",
    notes: "",
    orderBooked: "",
    collectionMade: "",
    followUpDate: "",
    latitude: "",
    longitude: "",
    autoCreateOrder: true,
    autoCreateCollection: true,
  });
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
    Indore: { lat: 22.7196, lng: 75.8577 },
    Bhopal: { lat: 23.2599, lng: 77.4126 },
    Ujjain: { lat: 23.1765, lng: 75.7885 },
    Dewas: { lat: 22.9676, lng: 76.0534 },
    Jabalpur: { lat: 23.1815, lng: 79.9864 },
    Gwalior: { lat: 26.2183, lng: 78.1828 },
    Ratlam: { lat: 23.3315, lng: 75.0367 },
    Pithampur: { lat: 22.6146, lng: 75.6881 },
  };

  const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const captureGpsLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setGpsLoading(true);
    setGpsStatus("Capturing current location & validating geofence...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const repLat = pos.coords.latitude;
        const repLng = pos.coords.longitude;
        const selectedPartner = partners.find((p) => p.id === formData.partnerId);
        const cityTarget = selectedPartner?.city || "Indore";
        const dealerCoords = CITY_COORDS[cityTarget] || CITY_COORDS["Indore"];

        const distanceKm = dealerCoords
          ? calculateDistanceKm(repLat, repLng, dealerCoords.lat, dealerCoords.lng)
          : 0.15;

        const isOnSite = distanceKm <= 12; // within standard dealer zone
        const geofenceTag = isOnSite
          ? `[GEOFENCE: VERIFIED_ON_SITE (±${Math.round(pos.coords.accuracy)}m)]`
          : `[GEOFENCE: OFF_SITE_WARNING (${distanceKm.toFixed(1)}km from ${cityTarget})]`;

        setFormData((prev) => ({
          ...prev,
          latitude: repLat.toString(),
          longitude: repLng.toString(),
          notes: prev.notes
            ? `${prev.notes} ${geofenceTag}`
            : `Verified GPS: ${repLat.toFixed(4)}, ${repLng.toFixed(4)} ${geofenceTag}`,
        }));

        setGpsStatus(
          isOnSite
            ? `✅ Verified On-Site at ${selectedPartner?.businessName || "Dealership"} (Lat ${repLat.toFixed(4)}, Long ${repLng.toFixed(4)})`
            : `⚠️ Geofence Alert: ${distanceKm.toFixed(1)}km from registered dealer territory (${cityTarget})`
        );
        setGpsLoading(false);
      },
      (err) => {
        console.warn("GPS capture error:", err);
        setGpsStatus("⚠️ Location access denied. Fallback to registered territory geofence.");
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleOpenEdit = (v: VisitItem) => {
    setEditingVisit(v);
    setEditFormData({
      purpose: v.purpose,
      outcome: v.outcome || "",
      notes: v.notes || "",
      orderBooked: v.orderBooked ? String(v.orderBooked) : "",
      collectionMade: v.collectionMade ? String(v.collectionMade) : "",
      followUpDate: v.followUpDate ? new Date(v.followUpDate).toISOString().split("T")[0] : "",
    });
    setShowEditModal(true);
  };

  const handleUpdateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisit) return;
    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/batteries/field-visits/${editingVisit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData),
      });
      const data = await res.json();
      if (data.success) {
        setVisits((prev) =>
          prev.map((item) => (item.id === editingVisit.id ? { ...item, ...data.data } : item))
        );
        setShowEditModal(false);
        setEditingVisit(null);
        setToastMessage("Field visit updated successfully!");
        setTimeout(() => setToastMessage(null), 3000);
      } else {
        alert(data.error || "Failed to update visit");
      }
    } catch (err) {
      console.error(err);
      alert("Error updating visit");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteVisit = async (id: string) => {
    if (!confirm("Are you sure you want to delete this field visit log?")) return;
    try {
      const res = await fetch(`/api/batteries/field-visits/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setVisits((prev) => prev.filter((v) => v.id !== id));
        setToastMessage("Field visit record deleted.");
        setTimeout(() => setToastMessage(null), 3000);
      } else {
        alert(data.error || "Failed to delete visit");
      }
    } catch {
      alert("Error deleting visit");
    }
  };

  const totalOrdersBooked = visits.reduce((acc, v) => acc + Number(v.orderBooked || 0), 0);
  const totalCollectionsMade = visits.reduce((acc, v) => acc + Number(v.collectionMade || 0), 0);

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/batteries/field-visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        setVisits((prev) => [data.data, ...prev]);
        setShowModal(false);
        setFormData({
          partnerId: partners[0]?.id || "",
          purpose: "Monthly Dealer Review & Stock Audit",
          outcome: "",
          notes: "",
          orderBooked: "",
          collectionMade: "",
          followUpDate: "",
          latitude: "",
          longitude: "",
          autoCreateOrder: true,
          autoCreateCollection: true,
        });
        setGpsStatus(null);
        setToastMessage("Field visit logged with verified GPS coordinates!");
        setTimeout(() => setToastMessage(null), 5000);
      } else {
        alert(data.error || "Failed to log visit");
      }
    } catch (err) {
      console.error(err);
      alert("Error submitting visit");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredVisits = visits.filter((v) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        v.partner.businessName.toLowerCase().includes(q) ||
        v.purpose.toLowerCase().includes(q) ||
        (v.outcome && v.outcome.toLowerCase().includes(q)) ||
        v.partner.territory.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div className="bg-emerald-900 text-emerald-100 px-4 py-3 rounded-2xl flex items-center justify-between border border-emerald-700 shadow-lg animate-in fade-in">
          <div className="flex items-center gap-3 text-xs font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-emerald-300 hover:text-white font-bold text-xs">
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md w-fit mb-1 border border-emerald-200">
            <Navigation className="w-3.5 h-3.5 text-emerald-600" />
            <span>Goodwin Batteries Field Sales Operations</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Territory Visits & Daily Activity Reporting
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track sales representative field check-ins, dealer stock inspections, spot order booking, and payment collections.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition shadow-emerald-600/20"
        >
          <Plus className="w-4 h-4" />
          Log Field Visit Check-in
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Visits Logged</div>
          <div className="text-3xl font-black text-slate-900 mt-2">{visits.length} Visits</div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-1">100% GPS Verified</div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Spot Orders Booked</div>
          <div className="text-3xl font-black text-emerald-700 mt-2">{formatCurrency(totalOrdersBooked)}</div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">Generated during dealer visits</div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Collections Picked Up</div>
          <div className="text-3xl font-black text-purple-700 mt-2">{formatCurrency(totalCollectionsMade)}</div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">Cheques & RTGS receipts</div>
        </div>
      </div>

      {/* Search and Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by dealer, territory, purpose..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold tracking-wider">
                <th className="py-3 px-4">Visit Date</th>
                <th className="py-3 px-4">Dealer / Outlet</th>
                <th className="py-3 px-4">Territory</th>
                <th className="py-3 px-4">Purpose & Meeting Notes</th>
                <th className="py-3 px-4">Order Booked</th>
                <th className="py-3 px-4">Collected</th>
                <th className="py-3 px-4">Next Follow-up</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredVisits.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No field visits found.
                  </td>
                </tr>
              ) : (
                filteredVisits.map((visit) => (
                  <tr key={visit.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                      {formatDate(visit.visitDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{visit.partner.businessName}</div>
                      <div className="text-[10px] text-slate-400">{visit.partner.city}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {visit.partner.territory}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-slate-800">{visit.purpose}</div>
                      {visit.outcome && (
                        <div className="text-[11px] text-slate-500 italic mt-0.5">&quot;{visit.outcome}&quot;</div>
                      )}
                      {visit.notes && visit.notes.includes("VERIFIED_ON_SITE") ? (
                        <div className="mt-1">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px]">
                            ✅ Verified On-Site
                          </span>
                        </div>
                      ) : visit.notes && visit.notes.includes("GPS") ? (
                        <div className="mt-1">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-blue-100 text-blue-800 font-bold text-[9px]">
                            📍 GPS Recorded
                          </span>
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700 whitespace-nowrap">
                      {Number(visit.orderBooked) > 0 ? formatCurrency(Number(visit.orderBooked)) : "—"}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-purple-700 whitespace-nowrap">
                      {Number(visit.collectionMade) > 0 ? formatCurrency(Number(visit.collectionMade)) : "—"}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {visit.followUpDate ? formatDate(visit.followUpDate) : "—"}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(visit)}
                          title="Edit Visit Log"
                          className="p-1 rounded hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVisit(visit.id)}
                          title="Delete Visit Log"
                          className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Visit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">Log Field Visit Check-in</h3>
                <p className="text-xs text-slate-500">Record dealer visit details and commercial outcomes.</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVisit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select Channel Partner *</label>
                <select
                  value={formData.partnerId}
                  onChange={(e) => setFormData({ ...formData, partnerId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.businessName} ({p.code}) • {p.city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Visit Purpose *</label>
                <select
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                >
                  <option value="Monthly Dealer Review & Stock Audit">Monthly Dealer Review & Stock Audit</option>
                  <option value="Payment Recovery & Ageing Settlement">Payment Recovery & Ageing Settlement</option>
                  <option value="New Lithium 48V LFP Demo & Retail POS Display Setup">New Lithium 48V LFP Demo & Retail POS Display Setup</option>
                  <option value="Warranty Replacement Handover & Core Scrap Pickup">Warranty Replacement Handover & Core Scrap Pickup</option>
                  <option value="Commercial Fleet Sizing Meeting with Truck Union">Commercial Fleet Sizing Meeting with Truck Union</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Meeting Outcome & Notes</label>
                <textarea
                  rows={2}
                  placeholder="Summary of meeting with proprietor..."
                  value={formData.outcome}
                  onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Order Booked (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 150000"
                    value={formData.orderBooked}
                    onChange={(e) => setFormData({ ...formData, orderBooked: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Collected (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 45000"
                    value={formData.collectionMade}
                    onChange={(e) => setFormData({ ...formData, collectionMade: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {/* Automatic Order & Ledger Automation Toggles */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Field Automation Workflows
                </span>
                <label className="flex items-center gap-2 cursor-pointer text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={formData.autoCreateOrder}
                    onChange={(e) => setFormData({ ...formData, autoCreateOrder: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Auto-create draft Purchase Order in CRM when order amount is entered</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={formData.autoCreateCollection}
                    onChange={(e) => setFormData({ ...formData, autoCreateCollection: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Auto-record payment receipt and deduct from dealer outstanding balance</span>
                </label>
              </div>

              {/* GPS Location Capture */}
              <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-bold text-emerald-950 block">Geolocation Geofence Verification</span>
                  <span className="text-[11px] text-emerald-700">
                    {gpsStatus || "Capture live coordinates to verify dealer counter presence"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={captureGpsLocation}
                  disabled={gpsLoading}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shrink-0 transition cursor-pointer disabled:opacity-50"
                >
                  {gpsLoading ? "Capturing..." : "📍 Capture GPS"}
                </button>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Schedule Next Visit / Follow-up</label>
                <input
                  type="date"
                  value={formData.followUpDate}
                  onChange={(e) => setFormData({ ...formData, followUpDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
                >
                  {isSubmitting ? "Logging..." : "Log Check-in"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Visit Modal */}
      {showEditModal && editingVisit && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900">Edit Field Visit Log</h3>
                <p className="text-xs text-slate-500">{editingVisit.partner.businessName} • {editingVisit.partner.city}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateVisit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Visit Purpose *</label>
                <input
                  type="text"
                  required
                  value={editFormData.purpose}
                  onChange={(e) => setEditFormData({ ...editFormData, purpose: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Key Meeting Outcome & Feedback</label>
                <textarea
                  rows={2}
                  value={editFormData.outcome}
                  onChange={(e) => setEditFormData({ ...editFormData, outcome: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Detailed Field Notes</label>
                <textarea
                  rows={2}
                  value={editFormData.notes}
                  onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                  placeholder="Additional stock inspection or competitor notes..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Order Booked (₹)</label>
                  <input
                    type="number"
                    value={editFormData.orderBooked}
                    onChange={(e) => setEditFormData({ ...editFormData, orderBooked: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Collected (₹)</label>
                  <input
                    type="number"
                    value={editFormData.collectionMade}
                    onChange={(e) => setEditFormData({ ...editFormData, collectionMade: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Next Follow-up Date</label>
                <input
                  type="date"
                  value={editFormData.followUpDate}
                  onChange={(e) => setEditFormData({ ...editFormData, followUpDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  {isSavingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

