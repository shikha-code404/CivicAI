import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileText,
  Hourglass,
  Sparkles,
  UserCog,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { ALL_CATEGORIES, formatCategory, formatStatus } from "@/lib/utils";
import type {
  AdminDashboardData,
  AnalyticsSummary,
  CivicInsightsResponse,
  Complaint,
} from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge, StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { ErrorState, LoadingState } from "@/components/ui/StateFeedback";

const SEVERITY_COLORS: Record<string, string> = {
  Critical: "#DC2626",
  High: "#EA580C",
  Medium: "#2563EB",
  Low: "#64748B",
};

const STATUS_COLORS = ["#0F294A", "#1D4ED8", "#4338CA", "#D97706", "#15803D", "#DC2626", "#B91C1C"];

export function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [insights, setInsights] = useState<CivicInsightsResponse | null>(null);
  const [adminDash, setAdminDash] = useState<AdminDashboardData | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [trendMode, setTrendMode] = useState<"weekly" | "monthly">("weekly");

  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [assignNotice, setAssignNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const filterParams = {
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
      };
      const [summary, insightsRes, list, dash] = await Promise.all([
        api.getAnalytics(filterParams),
        api.getAnalyticsInsights(filterParams),
        api.listComplaints(filterParams),
        api.getAdminDashboard(),
      ]);
      setData(summary);
      setInsights(insightsRes);
      setComplaints(list);
      setAdminDash(dash);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFrom, dateTo, categoryFilter]);

  const handleAssign = async (
    complaintId: string,
    assignedDepartment?: string,
    assignedOfficer?: string
  ) => {
    setAssigningId(complaintId);
    setAssignNotice(null);
    try {
      const updated = await api.assignComplaint(complaintId, {
        assigned_department: assignedDepartment || undefined,
        assigned_officer: assignedOfficer || undefined,
        comment: "Assigned/reassigned by municipal administrator.",
      });
      setAssignNotice(`Updated assignment for ${updated.complaint_number}.`);
      await loadAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign complaint");
    } finally {
      setAssigningId(null);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const csvText = await api.exportAnalyticsCsv({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
      });
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "civicai_complaints_export.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV export failed");
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingState label="Computing database-backed civic analytics..." />;
  if (error || !data) {
    return <ErrorState message={error || "No analytics available"} onRetry={loadAnalytics} />;
  }

  const trendSeries = trendMode === "weekly" ? data.weekly_trends : data.monthly_trends;
  const categoryChartData = data.by_category.map((c) => ({
    name: formatCategory(c.category),
    count: c.count,
  }));
  const statusChartData = data.by_status.map((s) => ({
    name: formatStatus(s.status),
    count: s.count,
  }));
  const mapCenter: [number, number] =
    data.hotspots.length > 0
      ? [data.hotspots[0].latitude, data.hotspots[0].longitude]
      : [28.6139, 77.209];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
            Admin Analytics &amp; Civic Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live database metrics, Recharts visualizations, hotspot intelligence, and officer operations.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={exporting}
        >
          <Download className="h-4 w-4" />
          {exporting ? "Exporting..." : "Export CSV"}
        </Button>
      </div>

      {/* Filters + Demo vs Live Provenance */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">From Date</label>
            <input
              type="date"
              aria-label="Analytics from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">To Date</label>
            <input
              type="date"
              aria-label="Analytics to date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
            <select
              aria-label="Analytics category filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-civic-border bg-white px-3 py-2 text-xs sm:text-sm focus:border-civic-navy focus:outline-none"
            >
              <option value="all">All Categories</option>
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {formatCategory(cat)}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDateFrom("");
              setDateTo("");
              setCategoryFilter("all");
            }}
          >
            Reset Filters
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
          <Database className="h-3.5 w-3.5 text-civic-navy" />
          <span>
            <strong>Data Provenance:</strong> Computed strictly from{" "}
            <strong>{data.total_complaints}</strong> database record(s) —{" "}
            <span className="font-semibold text-amber-800">
              {data.demo_record_count} demo seed record(s)
            </span>{" "}
            and{" "}
            <span className="font-semibold text-civic-green">
              {data.live_record_count} live submitted record(s)
            </span>
            .
          </span>
        </div>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total</span>
            <FileText className="h-4 w-4 text-civic-navy" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-civic-navy">{data.total_complaints}</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Resolved</span>
            <CheckCircle2 className="h-4 w-4 text-civic-green" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-civic-green">
            {data.resolved_complaints}
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending</span>
            <Hourglass className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700">{data.open_complaints}</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Critical/High Open</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-rose-700">{data.critical_complaints}</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Resolution %</span>
            <CheckCircle2 className="h-4 w-4 text-civic-blue" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-civic-navy">
            {data.resolution_rate_percent}%
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Avg Resolution</span>
            <Clock className="h-4 w-4 text-civic-blue" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-civic-navy">
            {data.avg_resolution_hours > 0 ? `${data.avg_resolution_hours}h` : "N/A"}
          </div>
        </Card>
      </div>

      {/* AI Executive Summary & Civic Intelligence */}
      {insights && (
        <Card className="border-blue-200 bg-civic-blue-soft/30">
          <CardHeader
            title="AI Executive Summary & Civic Intelligence"
            subtitle="Grounded exclusively in filtered database records"
            action={
              <Badge variant={insights.analysis_source === "gemini_analytics" ? "green" : "blue"}>
                <Sparkles className="h-3.5 w-3.5" />
                {insights.analysis_source === "gemini_analytics"
                  ? "Gemini AI Summary"
                  : "Deterministic DB Summary"}
              </Badge>
            }
          />
          <div className="p-5 space-y-4">
            <p className="text-sm text-civic-navy leading-relaxed font-medium">
              {insights.executive_summary}
            </p>
            {insights.insights.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {insights.insights.map((item, idx) => (
                  <div
                    key={`${item.kind}-${idx}`}
                    className={`rounded-xl border p-3.5 text-xs bg-white ${
                      item.severity === "critical"
                        ? "border-rose-200"
                        : item.severity === "warning"
                        ? "border-amber-200"
                        : "border-civic-border"
                    }`}
                  >
                    <div className="font-semibold text-civic-navy">{item.title}</div>
                    <p className="mt-1 text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Recharts Row 1: Trend Line + Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Complaint Reporting & Resolution Trends"
            subtitle="Actual DB volume across selected period"
            action={
              <div className="inline-flex rounded-lg border border-civic-border bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTrendMode("weekly")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    trendMode === "weekly" ? "bg-civic-navy text-white" : "text-slate-600"
                  }`}
                >
                  Weekly (7d)
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode("monthly")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    trendMode === "monthly" ? "bg-civic-navy text-white" : "text-slate-600"
                  }`}
                >
                  Monthly (6m)
                </button>
              </div>
            }
          />
          <div className="p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="reported"
                  name="Reported"
                  stroke="#0F294A"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#15803D"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Category Distribution"
            subtitle="Database breakdown across civic domains"
          />
          <div className="p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={135} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" name="Complaints" fill="#1D4ED8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recharts Row 2: Severity Distribution + Department Performance + Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader title="Severity Distribution" subtitle="By triage priority level" />
          <div className="p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.by_severity}
                  dataKey="count"
                  nameKey="severity"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {data.by_severity.map((entry) => (
                    <Cell
                      key={entry.severity}
                      fill={SEVERITY_COLORS[entry.severity] || "#64748B"}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Department Performance" subtitle="Resolved vs. Open backlog" />
          <div className="p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.by_department}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="department_name" tick={{ fontSize: 9 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="resolved" name="Resolved" stackId="a" fill="#15803D" />
                <Bar dataKey="open" name="Open" stackId="a" fill="#D97706" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Complaint Status Chart" subtitle="Workflow stage distribution" />
          <div className="p-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Tickets" radius={[4, 4, 0, 0]}>
                  {statusChartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Geographic Hotspot Map + Locality Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7 overflow-hidden">
          <CardHeader
            title="Geographic Hotspot Map"
            subtitle="Ward centroids sized by complaint volume & highlighted by High/Critical density"
          />
          <div className="h-80 w-full">
            <MapContainer center={mapCenter} zoom={13} className="h-full w-full">
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {data.hotspots.map((h) => (
                <CircleMarker
                  key={h.ward}
                  center={[h.latitude, h.longitude]}
                  radius={Math.min(26, 10 + h.total * 4)}
                  pathOptions={{
                    color: h.critical_or_high >= 1 ? "#991B1B" : "#1E40AF",
                    weight: 2,
                    fillColor: h.critical_or_high >= 1 ? "#DC2626" : "#2563EB",
                    fillOpacity: 0.45,
                  }}
                >
                  <Popup>
                    <div className="text-xs space-y-1">
                      <div className="font-semibold text-civic-navy">{h.ward}</div>
                      <div>Total Complaints: {h.total}</div>
                      <div>Open Backlog: {h.open_count}</div>
                      <div className="text-rose-700 font-medium">
                        High/Critical Open: {h.critical_or_high}
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Complaints by Locality / Ward"
            subtitle="Total vs. open backlog across wards"
          />
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-civic-border bg-civic-surface text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Locality / Ward</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.by_ward.map((w) => (
                  <tr key={w.ward} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{w.ward}</td>
                    <td className="px-4 py-3 text-slate-700">{w.count}</td>
                    <td className="px-4 py-3 font-semibold text-amber-700">{w.open_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Admin Operations: Assignment, Overdue Cases & Officer Workload */}
      {adminDash && (
        <div className="space-y-6">
          {assignNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              {assignNotice}
            </div>
          )}

          <Card>
            <CardHeader
              title={`Complaint Assignment & Triage (${complaints.length})`}
              subtitle="Assign departments, dispatch officers, or reassign unresolved grievances"
              action={<UserCog className="h-4 w-4 text-civic-navy" />}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-civic-border bg-civic-surface text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Issue</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Assigned Officer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {complaints.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-civic-navy whitespace-nowrap">
                        {c.complaint_number}
                        {c.is_overdue && (
                          <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 max-w-[220px] truncate">
                        {c.title}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-3">
                        <UrgencyBadge urgency={c.severity} />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Assign department for ${c.complaint_number}`}
                          value={c.assigned_department || ""}
                          disabled={assigningId === c.id}
                          onChange={(e) =>
                            handleAssign(c.id, e.target.value, c.assigned_officer || undefined)
                          }
                          className="rounded-lg border border-civic-border bg-white px-2 py-1 text-xs focus:border-civic-navy focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {adminDash.departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Assign officer for ${c.complaint_number}`}
                          value={c.assigned_officer || ""}
                          disabled={assigningId === c.id}
                          onChange={(e) =>
                            handleAssign(c.id, c.assigned_department || undefined, e.target.value)
                          }
                          className="rounded-lg border border-civic-border bg-white px-2 py-1 text-xs focus:border-civic-navy focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {adminDash.officers.map((off) => (
                            <option key={off.id} value={off.id}>
                              {off.full_name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title={`Overdue SLA Cases (${adminDash.overdue_complaints.length})`}
                subtitle="Unresolved complaints exceeding SLA threshold"
                action={<AlertTriangle className="h-4 w-4 text-rose-600" />}
              />
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {adminDash.overdue_complaints.length === 0 ? (
                  <p className="p-5 text-xs text-slate-500">No overdue complaints.</p>
                ) : (
                  adminDash.overdue_complaints.map((c) => (
                    <div
                      key={c.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-civic-navy">
                          {c.complaint_number}
                        </span>{" "}
                        <span className="font-medium text-slate-800">{c.title}</span>
                        <div className="text-slate-500 mt-0.5">
                          {c.department_name} • {c.officer_name || "Unassigned"}
                        </div>
                      </div>
                      <UrgencyBadge urgency={c.severity} />
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Officer Workload"
                subtitle="Active backlog and resolved throughput per municipal officer"
                action={<Users className="h-4 w-4 text-civic-navy" />}
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-civic-border bg-civic-surface text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Officer</th>
                      <th className="px-4 py-3">Assigned</th>
                      <th className="px-4 py-3">Open</th>
                      <th className="px-4 py-3">Overdue</th>
                      <th className="px-4 py-3">Resolved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {adminDash.officer_workload.map((w) => (
                      <tr key={w.officer_id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">{w.full_name}</td>
                        <td className="px-4 py-3 text-slate-700">{w.assigned_count}</td>
                        <td className="px-4 py-3 text-amber-700 font-medium">{w.open_count}</td>
                        <td className="px-4 py-3 text-rose-700 font-semibold">{w.overdue_count}</td>
                        <td className="px-4 py-3 text-civic-green font-medium">{w.resolved_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
