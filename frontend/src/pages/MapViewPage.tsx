import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { api } from "@/lib/api";
import { formatCategory } from "@/lib/utils";
import type { Complaint } from "@/types/complaint";
import { Card } from "@/components/ui/Card";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { ErrorState, LoadingState } from "@/components/ui/StateFeedback";

const STATUS_COLORS: Record<string, string> = {
  submitted: "#0F294A",
  acknowledged: "#1D4ED8",
  in_progress: "#D97706",
  resolved: "#15803D",
  rejected: "#DC2626",
};

export function MapViewPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMapData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listComplaints({ status: statusFilter });
      setComplaints(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load map complaints");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMapData();
  }, [statusFilter]);

  const center: [number, number] =
    complaints.length > 0
      ? [complaints[0].latitude, complaints[0].longitude]
      : [28.6139, 77.209];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
            Interactive Civic Issue Map
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Geospatial distribution of reported grievances across wards.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-civic-border bg-white px-3 py-2 text-sm focus:border-civic-navy focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading geospatial map..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadMapData} />
      ) : (
        <Card className="overflow-hidden">
          <div className="h-[520px] w-full">
            <MapContainer center={center} zoom={14} className="h-full w-full">
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {complaints.map((c) => (
                <CircleMarker
                  key={c.id}
                  center={[c.latitude, c.longitude]}
                  radius={9}
                  pathOptions={{
                    color: "#ffffff",
                    weight: 2,
                    fillColor: STATUS_COLORS[c.status] ?? "#0F294A",
                    fillOpacity: 0.9,
                  }}
                >
                  <Popup>
                    <div className="min-w-[210px] space-y-1.5 text-xs">
                      <div className="font-mono font-semibold text-civic-navy">
                        {c.reference_id}
                      </div>
                      <div className="font-semibold text-slate-900">{c.title}</div>
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={c.status} />
                        <UrgencyBadge urgency={c.urgency} />
                      </div>
                      <div className="text-slate-600">
                        {formatCategory(c.category)} • {c.address}
                      </div>
                      <Link
                        to={`/track?ref=${c.reference_id}`}
                        className="inline-block font-semibold text-civic-blue hover:underline pt-1"
                      >
                        View timeline →
                      </Link>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
          <div className="flex flex-wrap items-center gap-4 border-t border-civic-border bg-white px-4 py-3 text-xs text-slate-600">
            <span className="font-semibold text-civic-navy">Legend:</span>
            {Object.entries(STATUS_COLORS).map(([status, color]) => (
              <span key={status} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {status.replace("_", " ").replace(/\b\w/g, (l) => l.toUpperCase())}
              </span>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
