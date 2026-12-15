import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LayoutGrid, List, MapPin, Search, ThumbsUp } from "lucide-react";
import { api } from "@/lib/api";
import { ALL_CATEGORIES, formatCategory, formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import type { Complaint } from "@/types/complaint";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateFeedback";

type SortKey = "newest" | "oldest" | "urgency" | "upvotes";

const URGENCY_RANK: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function MyComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null);

  const loadComplaints = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listComplaints({
        mine_only: true,
        status: statusFilter,
        category: categoryFilter,
        search: search.trim() || undefined,
      });
      setComplaints(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load complaints");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
  }, [statusFilter, categoryFilter]);

  const sortedComplaints = useMemo(() => {
    const copy = [...complaints];
    if (sortBy === "newest") {
      copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else if (sortBy === "oldest") {
      copy.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    } else if (sortBy === "urgency") {
      copy.sort(
        (a, b) =>
          (URGENCY_RANK[b.severity.toLowerCase()] || 0) -
          (URGENCY_RANK[a.severity.toLowerCase()] || 0)
      );
    } else if (sortBy === "upvotes") {
      copy.sort((a, b) => b.upvotes - a.upvotes);
    }
    return copy;
  }, [complaints, sortBy]);

  const handleUpvote = async (id: string) => {
    try {
      const updated = await api.upvoteComplaint(id);
      setComplaints((prev) => prev.map((c) => (c.id === id ? updated : c)));
      if (activeComplaint?.id === id) setActiveComplaint(updated);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">My Complaints</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, sort, and inspect full details of submitted civic grievances.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-civic-border bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 ${
                viewMode === "cards" ? "bg-civic-navy text-white" : "text-slate-600"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 ${
                viewMode === "table" ? "bg-civic-navy text-white" : "text-slate-600"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
          <Link to="/report">
            <Button size="sm">New Report</Button>
          </Link>
        </div>
      </div>

      {/* Filters & Sorting */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 flex gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadComplaints()}
              placeholder="Search ID, title, ward, or address..."
              className="w-full rounded-lg border border-civic-border px-3 py-2 text-sm focus:border-civic-navy focus:outline-none"
            />
            <Button type="button" variant="outline" onClick={loadComplaints}>
              <Search className="h-4 w-4" />
            </Button>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-sm focus:border-civic-navy focus:outline-none"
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
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-sm focus:border-civic-navy focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {formatCategory(cat)}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border border-civic-border bg-white px-3 py-2 text-sm focus:border-civic-navy focus:outline-none"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="urgency">Sort: Highest Priority</option>
            <option value="upvotes">Sort: Most Endorsed</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingState label="Loading complaints..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadComplaints} />
      ) : sortedComplaints.length === 0 ? (
        <EmptyState
          title="No matching complaints"
          description="Try clearing your search or adjusting the filters."
        />
      ) : viewMode === "table" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-civic-border bg-civic-surface text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedComplaints.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-civic-navy">
                      {item.complaint_number}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 max-w-xs truncate">
                      {item.title}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatCategory(item.category)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3">
                      <UrgencyBadge urgency={item.severity} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(item.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveComplaint(item)}
                      >
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {sortedComplaints.map((item) => (
            <Card key={item.id} className="p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-civic-navy">
                      {item.complaint_number}
                    </span>
                    <StatusBadge status={item.status} />
                    <UrgencyBadge urgency={item.severity} />
                    <span className="text-xs text-slate-500">
                      {formatCategory(item.category)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveComplaint(item)}
                    className="text-left text-sm font-semibold text-slate-900 hover:text-civic-blue"
                  >
                    {item.title}
                  </button>
                  <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {item.address} ({item.ward})
                    </span>
                    <span>• Reported {formatDate(item.created_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => handleUpvote(item.id)}>
                    <ThumbsUp className="h-3.5 w-3.5" />
                    {item.upvotes}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setActiveComplaint(item)}>
                    Details
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Individual Complaint Details Modal */}
      <Modal
        open={Boolean(activeComplaint)}
        onClose={() => setActiveComplaint(null)}
        title={activeComplaint?.title || "Complaint Details"}
        subtitle={
          activeComplaint
            ? `${activeComplaint.complaint_number} • ${activeComplaint.department_name || "General Municipal Services"}`
            : undefined
        }
      >
        {activeComplaint && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={activeComplaint.status} />
              <UrgencyBadge urgency={activeComplaint.severity} />
              <span className="text-xs text-slate-500">
                {formatCategory(activeComplaint.category)}
              </span>
            </div>

            <p className="text-slate-700 leading-relaxed">{activeComplaint.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-civic-surface p-3.5 border border-civic-border text-xs">
              <div>
                <span className="text-slate-500 block">Location</span>
                <span className="font-semibold text-civic-navy">
                  {activeComplaint.address} ({activeComplaint.ward})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Submitted</span>
                <span className="font-semibold text-civic-navy">
                  {formatDateTime(activeComplaint.created_at)}
                </span>
              </div>
            </div>

            {activeComplaint.image_url && (
              <img
                src={activeComplaint.image_url}
                alt="Issue evidence"
                className="max-h-56 w-full rounded-xl object-cover border border-civic-border"
              />
            )}

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Recent Updates
              </div>
              <div className="space-y-2">
                {activeComplaint.updates.map((step) => (
                  <div
                    key={step.id}
                    className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <div className="flex justify-between font-semibold text-civic-navy">
                      <span>{formatStatus(step.new_status)}</span>
                      <span className="text-slate-400 font-normal">
                        {formatDateTime(step.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600">{step.comment}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Link to={`/track?ref=${activeComplaint.complaint_number}`}>
                <Button size="sm">Open Full Tracking Page</Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
