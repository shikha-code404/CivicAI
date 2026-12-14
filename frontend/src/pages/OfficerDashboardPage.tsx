import React, { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardEdit,
  Clock,
  ExternalLink,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatCategory, formatDate } from "@/lib/utils";
import type { Complaint, ComplaintStatus } from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateFeedback";
import { getDirectionsUrl, getSeverityStyle } from "@/components/map/mapStyles";

function isOverdue(c: Complaint): boolean {
  if (c.status === "resolved" || c.status === "rejected") return false;
  const ageHours = (Date.now() - new Date(c.created_at).getTime()) / 3600000;
  return ageHours > 48;
}

export function OfficerDashboardPage() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"queue" | "map">("queue");
  const [statusFilter, setStatusFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [newStatus, setNewStatus] = useState<ComplaintStatus>("in_progress");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const selectComplaint = (c: Complaint) => {
    setSelected(c);
    setNewStatus(c.status);
    setComment("");
  };

  const loadQueue = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listComplaints({
        assigned_to_me: user?.role === "officer",
      });
      setComplaints(data);
      if (data.length > 0) {
        const keep = selected ? data.find((c) => c.id === selected.id) : null;
        selectComplaint(keep || data[0]);
      } else {
        setSelected(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load officer queue");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role]);

  const stats = useMemo(() => {
    const assigned = complaints.filter((c) => Boolean(c.assigned_officer)).length;
    const pending = complaints.filter((c) =>
      ["submitted", "acknowledged", "in_progress"].includes(c.status)
    ).length;
    const highPriority = complaints.filter(
      (c) => (c.severity === "High" || c.severity === "Critical") && c.status !== "resolved"
    ).length;
    const overdue = complaints.filter(isOverdue).length;
    return { assigned, pending, highPriority, overdue };
  }, [complaints]);

  const filteredQueue = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (severityFilter !== "all" && c.severity !== severityFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          c.complaint_number.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.ward.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [complaints, statusFilter, severityFilter, search]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || comment.trim().length < 3) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateComplaintStatus(selected.id, {
        status: newStatus,
        comment: comment.trim(),
      });
      setComplaints((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      selectComplaint(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update complaint status");
    } finally {
      setSaving(false);
    }
  };

  const mapCenter: [number, number] =
    selected
      ? [selected.latitude, selected.longitude]
      : filteredQueue.length > 0
      ? [filteredQueue[0].latitude, filteredQueue[0].longitude]
      : [28.6139, 77.209];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
            Municipal Officer Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Triage assigned grievances, inspect field locations on the Officer Map, and update status.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-civic-border bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode("queue")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === "queue" ? "bg-civic-navy text-white" : "text-slate-600"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Queue List
          </button>
          <button
            type="button"
            onClick={() => setViewMode("map")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === "map" ? "bg-civic-navy text-white" : "text-slate-600"
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Officer Map
          </button>
        </div>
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
          <Select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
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
          {/* Left: Queue List OR Officer Map */}
          {viewMode === "map" ? (
            <Card className="lg:col-span-7 overflow-hidden">
              <CardHeader
                title={`Assigned Field Map (${filteredQueue.length})`}
                subtitle="Exact site coordinates for dispatched officers with external directions"
              />
              <div className="h-[460px] sm:h-[540px] w-full">
                <MapContainer center={mapCenter} zoom={13} className="h-full w-full">
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {filteredQueue.map((c) => {
                    const st = getSeverityStyle(c.severity);
                    const active = selected?.id === c.id;
                    return (
                      <CircleMarker
                        key={c.id}
                        center={[c.latitude, c.longitude]}
                        radius={active ? st.radius + 3 : st.radius}
                        eventHandlers={{
                          click: () => selectComplaint(c),
                        }}
                        pathOptions={{
                          color: active ? "#0F294A" : st.color,
                          weight: active ? 3.5 : st.weight,
                          fillColor: st.fillColor,
                          fillOpacity: 0.9,
                        }}
                      >
                        <Popup>
                          <div className="min-w-[220px] space-y-2 text-xs">
                            <div className="font-mono font-semibold text-civic-navy">
                              {c.complaint_number}
                            </div>
                            <div className="font-semibold text-slate-900">{c.title}</div>
                            <div className="flex flex-wrap gap-1">
                              <UrgencyBadge urgency={c.severity} />
                              <StatusBadge status={c.status} />
                            </div>
                            <div className="text-slate-600">
                              {c.address} ({c.ward})
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => selectComplaint(c)}
                                className="rounded bg-civic-navy px-2.5 py-1 text-[11px] font-medium text-white hover:bg-civic-navy-light"
                              >
                                Open Details
                              </button>
                              <a
                                href={getDirectionsUrl(c.latitude, c.longitude)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-civic-border px-2 py-1 text-[11px] font-medium text-civic-blue hover:bg-slate-50"
                              >
                                Directions <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        </Popup>
                      </CircleMarker>
                    );
                  })}
                </MapContainer>
              </div>
            </Card>
          ) : (
            <Card className="lg:col-span-7 divide-y divide-slate-100">
              <CardHeader
                title={`Complaint Queue (${filteredQueue.length})`}
                subtitle="Select a ticket to inspect details, directions, or update status"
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
                          {c.complaint_number}
                        </span>
                        <StatusBadge status={c.status} />
                        <UrgencyBadge urgency={c.severity} />
                        <span className="text-[11px] font-mono text-slate-500">
                          {c.urgency_score}/100
                        </span>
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
          )}

          {/* Officer Action Panel */}
          {selected && (
            <Card className="lg:col-span-5 sticky top-20">
              <CardHeader
                title={`Manage ${selected.complaint_number}`}
                subtitle={selected.department_name || "General Municipal Services"}
                action={<ClipboardEdit className="h-4 w-4 text-civic-navy" />}
              />
              <form onSubmit={handleUpdate} className="p-5 space-y-4">
                <div className="rounded-lg bg-civic-surface p-3 border border-civic-border text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{selected.title}</span>
                    <UrgencyBadge urgency={selected.severity} />
                  </div>
                  <p className="text-slate-600">{selected.description}</p>
                  <p className="text-slate-500 pt-1">
                    Address: {selected.address} ({selected.ward})
                  </p>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                    <span className="font-mono text-[11px] text-slate-500">
                      {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}
                    </span>
                    <a
                      href={getDirectionsUrl(selected.latitude, selected.longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-civic-blue hover:underline"
                    >
                      Get Directions <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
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
                  label="Public Timeline Update Note *"
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="e.g., Dispatched repair crew to site"
                />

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
