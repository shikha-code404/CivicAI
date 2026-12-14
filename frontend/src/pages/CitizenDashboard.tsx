import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Search,
  ThumbsUp,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatCategory, formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import type { Complaint } from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateFeedback";

export function CitizenDashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listComplaints();
      setComplaints(list);
      if (list.length > 0) setSelected(list[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load citizen dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const summary = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === "resolved").length;
    const open = complaints.filter((c) => c.status !== "resolved" && c.status !== "rejected").length;
    return { total_complaints: total, open_complaints: open, resolved_complaints: resolved };
  }, [complaints]);

  const handleUpvote = async (id: string) => {
    try {
      const updated = await api.upvoteComplaint(id);
      setComplaints((prev) => prev.map((c) => (c.id === id ? updated : c)));
      if (selected?.id === id) setSelected(updated);
    } catch {
      // ignore
    }
  };

  const mapCenter: [number, number] =
    complaints.length > 0
      ? [complaints[0].latitude, complaints[0].longitude]
      : [28.6139, 77.209];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="rounded-2xl bg-gradient-to-br from-civic-navy via-civic-navy to-civic-navy-light p-6 sm:p-7 text-white shadow-elevated flex flex-col md:flex-row md:items-center justify-between gap-5"
      >
        <div>
          <div className="text-xs font-medium text-emerald-300">Citizen Command Center</div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {user?.name || "Citizen"}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-slate-200">
            Report neighborhood infrastructure issues with AI, track resolution milestones,
            and endorse community grievances.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link to="/report">
            <Button variant="success" size="lg">
              <Camera className="h-4 w-4" />
              Quick Report
            </Button>
          </Link>
          <Link to="/track">
            <Button
              variant="outline"
              size="lg"
              className="border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              <Search className="h-4 w-4" />
              Track ID
            </Button>
          </Link>
        </div>
      </motion.section>

      {loading ? (
        <LoadingState label="Loading citizen dashboard..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <>
          {/* KPI Row */}
          {summary && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Total Complaints</div>
                  <div className="mt-1 text-2xl font-bold text-civic-navy">
                    {summary.total_complaints}
                  </div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-civic-blue-soft text-civic-navy">
                  <FileText className="h-5 w-5" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Pending / Active</div>
                  <div className="mt-1 text-2xl font-bold text-amber-700">
                    {summary.open_complaints}
                  </div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Clock className="h-5 w-5" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Resolved</div>
                  <div className="mt-1 text-2xl font-bold text-civic-green">
                    {summary.resolved_complaints}
                  </div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-civic-green-soft text-civic-green">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </Card>
            </div>
          )}

          {/* Main Grid: Recent Complaints + Status Timeline & Map Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Recently Submitted Complaints */}
            <Card className="lg:col-span-7">
              <CardHeader
                title="Recently Submitted Complaints"
                subtitle="Click any ticket to preview its live status timeline"
                action={
                  <Link
                    to="/my-complaints"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-civic-navy hover:underline"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
              {complaints.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No complaints yet"
                    description="Submit your first civic grievance using the Quick Report button."
                  />
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {complaints.slice(0, 5).map((item) => {
                    const isSelected = selected?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelected(item)}
                        className={`cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 transition-colors ${
                          isSelected ? "bg-civic-blue-soft/50" : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-civic-navy">
                              {item.complaint_number}
                            </span>
                            <StatusBadge status={item.status} />
                            <UrgencyBadge urgency={item.severity} />
                          </div>
                          <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>{formatCategory(item.category)}</span>
                            <span>• {item.address}</span>
                            <span>• {formatDate(item.created_at)}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpvote(item.id);
                            }}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                            {item.upvotes}
                          </Button>
                          <Link
                            to={`/track?ref=${item.complaint_number}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button variant="secondary" size="sm">
                              Track
                            </Button>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Right Column: Status Timeline + Small Map Preview */}
            <div className="lg:col-span-5 space-y-6">
              <Card>
                <CardHeader
                  title={
                    selected
                      ? `Status Timeline: ${selected.complaint_number}`
                      : "Complaint Status Timeline"
                  }
                  subtitle={selected ? selected.title : "Select a complaint to inspect progress"}
                />
                <div className="p-5">
                  {selected && selected.updates.length > 0 ? (
                    <ol className="relative border-l border-slate-200 ml-2.5 space-y-4">
                      {selected.updates.map((step) => (
                        <li key={step.id} className="ml-5">
                          <span className="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-civic-navy text-white">
                            <Clock className="h-2.5 w-2.5" />
                          </span>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-civic-navy">
                              {formatStatus(step.new_status)}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatDateTime(step.created_at)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">{step.comment}</p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No timeline events recorded yet.
                    </p>
                  )}
                </div>
              </Card>

              <Card className="overflow-hidden">
                <CardHeader
                  title="Neighborhood Map Preview"
                  subtitle="Active civic reports nearby"
                  action={
                    <Link
                      to="/map"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-civic-navy hover:underline"
                    >
                      Full map <MapPin className="h-3.5 w-3.5" />
                    </Link>
                  }
                />
                <div className="h-56 w-full">
                  <MapContainer center={mapCenter} zoom={13} className="h-full w-full">
                    <TileLayer
                      attribution="&copy; OpenStreetMap"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    {complaints.slice(0, 10).map((c) => (
                      <CircleMarker
                        key={c.id}
                        center={[c.latitude, c.longitude]}
                        radius={7}
                        pathOptions={{
                          color: "#fff",
                          weight: 1.5,
                          fillColor: c.status === "resolved" ? "#15803D" : "#0F294A",
                          fillOpacity: 0.9,
                        }}
                      >
                        <Popup>
                          <div className="text-xs space-y-1">
                            <div className="font-mono font-semibold">{c.complaint_number}</div>
                            <div className="font-medium">{c.title}</div>
                          </div>
                        </Popup>
                      </CircleMarker>
                    ))}
                  </MapContainer>
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
