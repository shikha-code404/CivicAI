import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardEdit,
  Clock,
  Loader2,
  MapPin,
  ShieldAlert,
  UploadCloud,
  UserCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatCategory, formatDate } from "@/lib/utils";
import type { Complaint, ComplaintStatus } from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateFeedback";

function isOverdue(c: Complaint): boolean {
  if (c.status === "resolved" || c.status === "rejected") return false;
  const ageHours = (Date.now() - new Date(c.created_at).getTime()) / 3600000;
  return ageHours > 48;
}

async function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = () => resolve("");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function OfficerDashboardPage() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [urgencyFilter, setUrgencyFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [newStatus, setNewStatus] = useState<ComplaintStatus>("in_progress");
  const [officerName, setOfficerName] = useState("");
  const [note, setNote] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [resolutionPhotoUrl, setResolutionPhotoUrl] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const selectComplaint = (c: Complaint) => {
    setSelected(c);
    setNewStatus(c.status);
    setOfficerName(c.assigned_officer || user?.name || "Eng. Rajesh Verma");
    setNote("");
    setInternalNotes(c.internal_notes || "");
    setResolutionNotes(c.resolution_notes || "");
    setResolutionPhotoUrl(c.resolution_photo_url || "");
  };

  const loadQueue = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listComplaints();
      setComplaints(data);
      if (data.length > 0 && !selected) {
        selectComplaint(data[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load officer queue");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const stats = useMemo(() => {
    const assigned = complaints.filter((c) => Boolean(c.assigned_officer)).length;
    const pending = complaints.filter((c) =>
      ["submitted", "acknowledged", "in_progress"].includes(c.status)
    ).length;
    const highPriority = complaints.filter(
      (c) => (c.urgency === "high" || c.urgency === "critical") && c.status !== "resolved"
    ).length;
    const overdue = complaints.filter(isOverdue).length;
    return { assigned, pending, highPriority, overdue };
  }, [complaints]);

  const filteredQueue = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (urgencyFilter !== "all" && c.urgency !== urgencyFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          c.reference_id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.ward.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [complaints, statusFilter, urgencyFilter, search]);

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToCompressedDataUrl(file);
    setResolutionPhotoUrl(dataUrl);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || note.trim().length < 3) return;
    setSaving(true);
    try {
      const updated = await api.updateComplaintStatus(selected.id, {
        status: newStatus,
        note: note.trim(),
        assigned_officer: officerName.trim() || undefined,
        resolution_notes: resolutionNotes.trim() || undefined,
        resolution_photo_url: resolutionPhotoUrl || undefined,
        internal_notes: internalNotes.trim() || undefined,
        actor: officerName.trim() || "Municipal Officer",
      });
      setComplaints((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      selectComplaint(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update complaint status");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
          Municipal Officer Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Triage assigned grievances, monitor overdue SLAs, add internal notes, and upload resolution proof.
        </p>
      </div>

      {/* Officer KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Assigned Complaints</div>
            <div className="mt-1 text-2xl font-bold text-civic-navy">{stats.assigned}</div>
          </div>
          <UserCheck className="h-5 w-5 text-civic-blue" />
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Pending Queue</div>
            <div className="mt-1 text-2xl font-bold text-amber-700">{stats.pending}</div>
          </div>
          <Clock className="h-5 w-5 text-amber-600" />
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">High Priority</div>
            <div className="mt-1 text-2xl font-bold text-rose-700">{stats.highPriority}</div>
          </div>
          <ShieldAlert className="h-5 w-5 text-rose-600" />
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Overdue (&gt;48h)</div>
            <div className="mt-1 text-2xl font-bold text-rose-700">{stats.overdue}</div>
          </div>
          <AlertTriangle className="h-5 w-5 text-rose-600" />
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ID, title, or ward..."
          />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </Select>
          <Select value={urgencyFilter} onChange={(e) => setUrgencyFilter(e.target.value)}>
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <LoadingState label="Loading municipal queue..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadQueue} />
      ) : filteredQueue.length === 0 ? (
        <EmptyState
          title="No matching complaints in queue"
          description="Adjust your status, priority, or search filters."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Queue List */}
          <Card className="lg:col-span-7 divide-y divide-slate-100">
            <CardHeader
              title={`Complaint Queue (${filteredQueue.length})`}
              subtitle="Select a ticket to update status, internal notes, or resolution proof"
            />
            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredQueue.map((c) => {
                const active = selected?.id === c.id;
                const overdue = isOverdue(c);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectComplaint(c)}
                    className={`w-full text-left px-5 py-4 transition-colors ${
                      active ? "bg-civic-blue-soft/60" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-civic-navy">
                        {c.reference_id}
                      </span>
                      <StatusBadge status={c.status} />
                      <UrgencyBadge urgency={c.urgency} />
                      {overdue && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          Overdue
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">{c.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>{formatCategory(c.category)}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {c.ward}
                      </span>
                      <span>{formatDate(c.created_at)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Officer Action Panel */}
          {selected && (
            <Card className="lg:col-span-5 sticky top-20">
              <CardHeader
                title={`Manage ${selected.reference_id}`}
                subtitle={selected.department}
                action={<ClipboardEdit className="h-4 w-4 text-civic-navy" />}
              />
              <form onSubmit={handleUpdate} className="p-5 space-y-4">
                <div className="rounded-lg bg-civic-surface p-3 border border-civic-border text-xs space-y-1">
                  <div className="font-semibold text-slate-900">{selected.title}</div>
                  <p className="text-slate-600">{selected.description}</p>
                  <p className="text-slate-500 pt-1">
                    Address: {selected.address} ({selected.ward})
                  </p>
                </div>

                <Select
                  label="Workflow Status"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as ComplaintStatus)}
                >
                  <option value="submitted">Submitted</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="rejected">Rejected</option>
                </Select>

                <Input
                  label="Assigned Officer / Crew"
                  value={officerName}
                  onChange={(e) => setOfficerName(e.target.value)}
                  placeholder="e.g., Eng. Rajesh Verma"
                />

                <Input
                  label="Public Timeline Update Note *"
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Dispatched repair crew to site"
                />

                <Textarea
                  label="Internal Officer Notes (staff only)"
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Equipment needed, contractor ID, or site inspection notes..."
                />

                <Textarea
                  label="Official Resolution Summary"
                  rows={2}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Summary visible to the citizen upon resolution..."
                />

                {/* Upload Resolution Proof */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Upload Resolution Proof Photo
                  </label>
                  <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-civic-surface px-3 py-2.5 text-xs font-medium text-slate-700 cursor-pointer hover:border-civic-navy">
                    <UploadCloud className="h-4 w-4 text-civic-navy" />
                    <span>{resolutionPhotoUrl ? "Replace Proof Photo" : "Choose Proof Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofUpload}
                      className="hidden"
                    />
                  </label>
                  {resolutionPhotoUrl && (
                    <img
                      src={resolutionPhotoUrl}
                      alt="Resolution proof preview"
                      className="mt-2 h-28 w-full rounded-lg object-cover border border-emerald-200"
                    />
                  )}
                </div>

                <Button type="submit" variant="primary" className="w-full" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving Update...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Save Officer Update
                    </>
                  )}
                </Button>
              </form>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
