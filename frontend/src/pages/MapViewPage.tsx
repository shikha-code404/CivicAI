import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { AlertTriangle, Compass, CopyCheck, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { ALL_CATEGORIES, formatCategory, formatDate } from "@/lib/utils";
import type { Complaint, NearbyComplaint } from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { ErrorState, LoadingState } from "@/components/ui/StateFeedback";
import { getSeverityStyle, SEVERITY_STYLES } from "@/components/map/mapStyles";

export function MapViewPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selected, setSelected] = useState<Complaint | null>(null);
  const [nearbyRadius, setNearbyRadius] = useState<number>(600);
  const [nearbyItems, setNearbyItems] = useState<NearbyComplaint[]>([]);
  const [loadingNearby, setLoadingNearby] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMapData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listComplaints({
        status: statusFilter,
        category: categoryFilter,
        severity: severityFilter,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setComplaints(data);
      if (data.length > 0) {
        const keep = selected ? data.find((c) => c.id === selected.id) : null;
        setSelected(keep || data[0]);
      } else {
        setSelected(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load map complaints");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMapData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, categoryFilter, severityFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (!selected) {
      setNearbyItems([]);
      return;
    }
    let cancelled = false;
    setLoadingNearby(true);
    api
      .getNearbyComplaints({
        latitude: selected.latitude,
        longitude: selected.longitude,
        radius_meters: nearbyRadius,
        reference_complaint_id: selected.id,
      })
      .then((res) => {
        if (!cancelled) setNearbyItems(res.items);
      })
      .catch(() => {
        if (!cancelled) setNearbyItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingNearby(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected, nearbyRadius]);

  const resetFilters = () => {
    setStatusFilter("all");
    setCategoryFilter("all");
    setSeverityFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  const center: [number, number] =
    selected
      ? [selected.latitude, selected.longitude]
      : complaints.length > 0
      ? [complaints[0].latitude, complaints[0].longitude]
      : [28.6139, 77.209];

  const anyObfuscated = complaints.some((c) => c.coordinates_obfuscated);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
            Interactive Civic Issue Map
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Geospatial distribution by severity, category, status, and date across municipal wards.
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
          Reset Filters
        </Button>
      </div>

      {/* Multi-Facet Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {formatCategory(cat)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
            <option value="reopened">Reopened</option>
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
          >
            <option value="all">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <input
            type="date"
            aria-label="Filter from date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
          />

          <input
            type="date"
            aria-label="Filter to date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
          />
        </div>
      </Card>

      {anyObfuscated && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-civic-green-soft px-4 py-2.5 text-xs text-civic-green">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>Privacy Protection Active:</strong> Public map markers are generalized (~100m
            area) and citizen personal details are hidden.
          </span>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading geospatial map..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadMapData} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Map Canvas */}
          <Card className="lg:col-span-8 overflow-hidden">
            <div className="h-[380px] sm:h-[520px] w-full">
              <MapContainer center={center} zoom={14} className="h-full w-full">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {complaints.map((c) => {
                  const style = getSeverityStyle(c.severity);
                  const isSelected = selected?.id === c.id;
                  return (
                    <CircleMarker
                      key={c.id}
                      center={[c.latitude, c.longitude]}
                      radius={isSelected ? style.radius + 3 : style.radius}
                      eventHandlers={{
                        click: () => setSelected(c),
                      }}
                      pathOptions={{
                        color: isSelected ? "#0F294A" : style.color,
                        weight: isSelected ? 3.5 : style.weight,
                        fillColor: style.fillColor,
                        fillOpacity: 0.85,
                      }}
                    >
                      <Popup>
                        <div className="min-w-[215px] space-y-1.5 text-xs">
                          <div className="font-mono font-semibold text-civic-navy">
                            {c.complaint_number}
                          </div>
                          <div className="font-semibold text-slate-900">{c.title}</div>
                          <div className="flex flex-wrap gap-1">
                            <StatusBadge status={c.status} />
                            <UrgencyBadge urgency={c.severity} />
                          </div>
                          <div className="text-slate-600">
                            {formatCategory(c.category)} • {c.ward}
                          </div>
                          <div className="text-slate-500">{c.address}</div>
                          {c.possible_duplicates.length > 0 && (
                            <div className="text-amber-800 font-medium">
                              {c.possible_duplicates.length} possible duplicate(s) linked
                            </div>
                          )}
                          <Link
                            to={`/track?ref=${c.complaint_number}`}
                            className="inline-block font-semibold text-civic-blue hover:underline pt-1"
                          >
                            View timeline →
                          </Link>
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
            </div>
            <div className="flex flex-wrap items-center gap-4 border-t border-civic-border bg-white px-4 py-3 text-xs text-slate-600">
              <span className="font-semibold text-civic-navy">Severity Markers:</span>
              {Object.entries(SEVERITY_STYLES).map(([sev, st]) => (
                <span key={sev} className="inline-flex items-center gap-1.5">
                  <span
                    className="rounded-full border"
                    style={{
                      backgroundColor: st.fillColor,
                      borderColor: st.color,
                      width: `${Math.max(10, st.radius)}px`,
                      height: `${Math.max(10, st.radius)}px`,
                    }}
                  />
                  {sev}
                </span>
              ))}
              <span className="ml-auto text-[11px] text-slate-400">
                Showing {complaints.length} issue(s)
              </span>
            </div>
          </Card>

          {/* Geospatial Inspector: Selected Complaint, Nearby & Possible Duplicates */}
          <div className="lg:col-span-4 space-y-4">
            <Card>
              <CardHeader
                title={selected ? selected.complaint_number : "Select a Marker"}
                subtitle={selected ? selected.title : "Click any map pin to inspect nearby & duplicate issues"}
              />
              {selected ? (
                <div className="p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={selected.status} />
                    <UrgencyBadge urgency={selected.severity} />
                    <span className="font-mono text-slate-500">
                      Urgency {selected.urgency_score}/100
                    </span>
                  </div>
                  <p className="text-slate-600">{selected.description}</p>
                  <div className="text-slate-500">
                    {formatCategory(selected.category)} • {selected.address} ({selected.ward})
                  </div>
                  <div className="text-slate-400">Reported {formatDate(selected.created_at)}</div>
                  <Link to={`/track?ref=${selected.complaint_number}`} className="inline-block">
                    <Button size="sm" variant="secondary">
                      Open Full Tracking
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="p-4 text-xs text-slate-500">
                  No complaints match the current map filters.
                </div>
              )}
            </Card>

            {selected && selected.possible_duplicates.length > 0 && (
              <Card className="border-amber-200 bg-amber-50/40">
                <CardHeader
                  title="Possible Duplicate Reports"
                  subtitle="Linked reports with high spatial & content similarity"
                  action={<CopyCheck className="h-4 w-4 text-amber-700" />}
                />
                <div className="divide-y divide-amber-200/60 px-4">
                  {selected.possible_duplicates.map((dup) => (
                    <div key={dup.id} className="py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between">
                        <Link
                          to={`/track?ref=${dup.possible_duplicate_number || ""}`}
                          className="font-mono font-semibold text-civic-navy hover:underline"
                        >
                          {dup.possible_duplicate_number || dup.possible_duplicate_id}
                        </Link>
                        <span className="font-medium text-amber-800">
                          {Math.round(dup.similarity_score * 100)}% match
                        </span>
                      </div>
                      {dup.possible_duplicate_title && (
                        <div className="text-slate-700">{dup.possible_duplicate_title}</div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {selected && (
              <Card>
                <CardHeader
                  title="Nearby Complaints"
                  subtitle="Geospatial proximity scan"
                  action={
                    <select
                      aria-label="Nearby radius"
                      value={nearbyRadius}
                      onChange={(e) => setNearbyRadius(Number(e.target.value))}
                      className="rounded-lg border border-civic-border bg-white px-2 py-1 text-xs focus:outline-none"
                    >
                      <option value={250}>250m</option>
                      <option value={600}>600m</option>
                      <option value={1200}>1.2km</option>
                      <option value={2500}>2.5km</option>
                    </select>
                  }
                />
                <div className="p-4 space-y-2.5 max-h-64 overflow-y-auto">
                  {loadingNearby ? (
                    <p className="text-xs text-slate-500">Scanning nearby coordinates...</p>
                  ) : nearbyItems.length === 0 ? (
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <Compass className="h-3.5 w-3.5" />
                      No other complaints within {nearbyRadius}m.
                    </p>
                  ) : (
                    nearbyItems.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-lg border border-slate-100 bg-civic-surface p-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/track?ref=${n.complaint_number}`}
                            className="font-mono font-semibold text-civic-navy hover:underline"
                          >
                            {n.complaint_number}
                          </Link>
                          <span className="text-[11px] font-medium text-slate-600">
                            {n.distance_meters}m away
                          </span>
                        </div>
                        <div className="font-medium text-slate-800">{n.title}</div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <UrgencyBadge urgency={n.severity} />
                          {n.is_possible_duplicate && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              <AlertTriangle className="h-3 w-3" />
                              Possible Duplicate
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
