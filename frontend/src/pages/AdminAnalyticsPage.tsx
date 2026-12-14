import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileText, UserCog, Users } from "lucide-react";
import { api } from "@/lib/api";
import { formatCategory } from "@/lib/utils";
import type { AdminDashboardData, AnalyticsSummary, Complaint } from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { ErrorState, LoadingState } from "@/components/ui/StateFeedback";

const WEEKLY_DEMO_TREND = [
  { label: "Mon", reports: 14, resolved: 11 },
  { label: "Tue", reports: 19, resolved: 15 },
  { label: "Wed", reports: 12, resolved: 10 },
  { label: "Thu", reports: 24, resolved: 18 },
  { label: "Fri", reports: 21, resolved: 19 },
  { label: "Sat", reports: 16, resolved: 13 },
  { label: "Sun", reports: 9, resolved: 8 },
];

const MONTHLY_DEMO_TREND = [
  { label: "Jul", reports: 142, resolved: 121 },
  { label: "Aug", reports: 168, resolved: 149 },
  { label: "Sep", reports: 155, resolved: 138 },
  { label: "Oct", reports: 190, resolved: 171 },
  { label: "Nov", reports: 176, resolved: 162 },
  { label: "Dec", reports: 128, resolved: 114 },
];

export function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [adminDash, setAdminDash] = useState<AdminDashboardData | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [trendMode, setTrendMode] = useState<"weekly" | "monthly">("weekly");
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [assignNotice, setAssignNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const [summary, list, dash] = await Promise.all([
        api.getAnalytics(),
        api.listComplaints(),
        api.getAdminDashboard(),
      ]);
      setData(summary);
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
  }, []);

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

  const departmentStats = useMemo(() => {
    const map = new Map<string, { total: number; resolved: number; open: number }>();
    for (const c of complaints) {
      const dept = c.department_name || "General Municipal Services";
      const curr = map.get(dept) || { total: 0, resolved: 0, open: 0 };
      curr.total += 1;
      if (c.status === "resolved") curr.resolved += 1;
      else curr.open += 1;
      map.set(dept, curr);
    }
    return Array.from(map.entries()).map(([department, vals]) => ({
      department,
      ...vals,
      rate: vals.total ? Math.round((vals.resolved / vals.total) * 100) : 0,
    }));
  }, [complaints]);

  if (loading) return <LoadingState label="Computing city-wide analytics..." />;
  if (error || !data) {
    return <ErrorState message={error || "No analytics available"} onRetry={loadAnalytics} />;
  }

  const maxCategory = Math.max(1, ...data.by_category.map((c) => c.count));
  const trendSeries = trendMode === "weekly" ? WEEKLY_DEMO_TREND : MONTHLY_DEMO_TREND;
  const maxTrend = Math.max(1, ...trendSeries.map((t) => t.reports));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
          Admin Analytics Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Municipal SLA performance, department efficiency, category mix, and geographic hotspots.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Reports</span>
            <FileText className="h-4 w-4 text-civic-navy" />
          </div>
          <div className="mt-2 text-2xl font-bold text-civic-navy">{data.total_complaints}</div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Resolution Rate</span>
            <CheckCircle2 className="h-4 w-4 text-civic-green" />
          </div>
          <div className="mt-2 text-2xl font-bold text-civic-green">
            {data.resolution_rate_percent}%
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>High / Critical Open</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">{data.critical_complaints}</div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg. Resolution Time</span>
            <Clock className="h-4 w-4 text-civic-blue" />
          </div>
          <div className="mt-2 text-2xl font-bold text-civic-navy">
            {data.avg_resolution_hours} hrs
          </div>
        </Card>
      </div>

      {/* Weekly / Monthly Trends + Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Reporting & Resolution Trends"
            subtitle="Demo baseline series (illustrative historical volume)"
            action={
              <div className="inline-flex rounded-lg border border-civic-border bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTrendMode("weekly")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    trendMode === "weekly" ? "bg-civic-navy text-white" : "text-slate-600"
                  }`}
                >
                  Weekly
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode("monthly")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    trendMode === "monthly" ? "bg-civic-navy text-white" : "text-slate-600"
                  }`}
                >
                  Monthly
                </button>
              </div>
            }
          />
          <div className="p-5">
            <div className="flex items-end justify-between gap-3 h-44 pt-4">
              {trendSeries.map((pt) => {
                const reportH = Math.round((pt.reports / maxTrend) * 100);
                const resolvedH = Math.round((pt.resolved / maxTrend) * 100);
                return (
                  <div key={pt.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <div className="flex items-end gap-1 w-full justify-center h-32">
                      <div
                        className="w-3 rounded-t bg-civic-navy transition-all"
                        style={{ height: `${reportH}%` }}
                        title={`Reported: ${pt.reports}`}
                      />
                      <div
                        className="w-3 rounded-t bg-civic-green transition-all"
                        style={{ height: `${resolvedH}%` }}
                        title={`Resolved: ${pt.resolved}`}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">{pt.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center gap-4 text-xs text-slate-600 border-t border-slate-100 pt-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-civic-navy" /> Reported
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-civic-green" /> Resolved
              </span>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Category Distribution"
            subtitle="Live breakdown across civic infrastructure domains"
          />
          <div className="p-5 space-y-3.5">
            {data.by_category.map((item) => {
              const pct = Math.round((item.count / maxCategory) * 100);
              return (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {formatCategory(item.category)}
                    </span>
                    <span className="font-semibold text-civic-navy">{item.count}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-civic-navy transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Department Performance & Geographic Ward Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Department Performance"
            subtitle="Ticket throughput and closure rate by municipal department"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-civic-border bg-civic-surface text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Resolved</th>
                  <th className="px-5 py-3">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departmentStats.map((d) => (
                  <tr key={d.department} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">{d.department}</td>
                    <td className="px-5 py-3 text-slate-700">{d.total}</td>
                    <td className="px-5 py-3 text-civic-green font-medium">{d.resolved}</td>
                    <td className="px-5 py-3 font-semibold text-civic-navy">{d.rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Geographic Complaint Distribution"
            subtitle="Total vs. open backlog across municipal wards"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-civic-border bg-civic-surface text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Ward</th>
                  <th className="px-5 py-3">Total Reports</th>
                  <th className="px-5 py-3">Open Backlog</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.by_ward.map((w) => (
                  <tr key={w.ward} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">{w.ward}</td>
                    <td className="px-5 py-3 text-slate-700">{w.count}</td>
                    <td className="px-5 py-3 font-semibold text-amber-700">{w.open_count}</td>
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
                    <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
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
