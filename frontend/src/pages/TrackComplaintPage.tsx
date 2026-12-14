import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  MapPin,
  RotateCcw,
  Search,
  UserCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatCategory, formatDateTime, formatStatus } from "@/lib/utils";
import type { Complaint } from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Input";
import { StatusBadge, UrgencyBadge, VerificationBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateFeedback";

const SAMPLE_REFS = ["CIV-2026-1001", "CIV-2026-1003", "CIV-2026-1004", "CIV-2026-1008"];

export function TrackComplaintPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRef = searchParams.get("ref") || "CIV-2026-1001";

  const [refInput, setRefInput] = useState(initialRef);
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const fetchComplaint = async (ref: string) => {
    if (!ref.trim()) return;
    setLoading(true);
    setError(null);
    setActionMsg(null);
    try {
      const data = await api.trackComplaint(ref.trim());
      setComplaint(data);
    } catch (err) {
      setComplaint(null);
      setError(err instanceof Error ? err.message : "Complaint not found");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialRef) {
      setRefInput(initialRef);
      fetchComplaint(initialRef);
    }
  }, [initialRef]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refInput.trim()) return;
    setSearchParams({ ref: refInput.trim().toUpperCase() });
  };

  const handleReopen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint || reopenReason.trim().length < 5) return;
    setSubmittingAction(true);
    setError(null);
    try {
      const updated = await api.reopenComplaint(complaint.id, reopenReason.trim());
      setComplaint(updated);
      setReopenOpen(false);
      setReopenReason("");
      setActionMsg("Complaint reopened and routed back to the municipal team.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reopen complaint");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmResolution = async () => {
    if (!complaint) return;
    setSubmittingAction(true);
    setError(null);
    try {
      const updated = await api.verifyResolution(complaint.id, {
        verification_state: "citizen_confirmed",
        comment: "Citizen confirmed issue resolution on site.",
      });
      setComplaint(updated);
      setActionMsg("Thank you! Resolution confirmed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to confirm resolution");
    } finally {
      setSubmittingAction(false);
    }
  };

  const canReopen =
    Boolean(user) &&
    Boolean(complaint) &&
    (complaint?.status === "resolved" || complaint?.status === "rejected") &&
    (user?.role === "admin" || user?.id === complaint?.citizen_id);

  const canConfirm =
    Boolean(user) &&
    complaint?.status === "resolved" &&
    complaint.resolution_verification_status === "pending_verification" &&
    user?.id === complaint.citizen_id;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
          Track Complaint Status
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter a complaint reference ID to view real-time municipal progress, officer comments, and resolution evidence.
        </p>
      </div>

      <div className="space-y-2.5">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={refInput}
            onChange={(e) => setRefInput(e.target.value)}
            placeholder="CIV-2026-1001"
            className="flex-1 rounded-xl border border-civic-border bg-white px-4 py-2.5 text-sm font-mono focus:border-civic-navy focus:outline-none"
          />
          <Button type="submit" size="lg">
            <Search className="h-4 w-4" />
            Track
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Quick lookup:</span>
          {SAMPLE_REFS.map((ref) => (
            <button
              key={ref}
              type="button"
              onClick={() => setSearchParams({ ref })}
              className="rounded-md border border-civic-border bg-white px-2 py-0.5 font-mono text-[11px] text-civic-navy hover:bg-slate-50"
            >
              {ref}
            </button>
          ))}
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {actionMsg}
        </div>
      )}

      {loading ? (
        <LoadingState label="Looking up grievance record..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchComplaint(refInput)} />
      ) : !complaint ? (
        <EmptyState
          title="No complaint selected"
          description="Enter a valid reference ID above to inspect its live audit trail."
        />
      ) : (
        <Card>
          <CardHeader
            title={complaint.title}
            subtitle={`Complaint ID: ${complaint.complaint_number}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={complaint.status} />
                <UrgencyBadge urgency={complaint.severity} />
              </div>
            }
          />
          <div className="p-5 sm:p-6 space-y-6">
            <p className="text-sm text-slate-700 leading-relaxed">{complaint.description}</p>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-xl bg-civic-surface p-4 border border-civic-border text-xs">
              <div>
                <span className="text-slate-500 block">Category</span>
                <span className="font-semibold text-civic-navy mt-1 block">
                  {formatCategory(complaint.category)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Assigned Department</span>
                <span className="font-semibold text-civic-navy mt-1 inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  {complaint.department_name || "General Municipal Services"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Location</span>
                <span className="font-semibold text-civic-navy mt-1 inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {complaint.address} ({complaint.ward})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Reported Date &amp; Time</span>
                <span className="font-semibold text-civic-navy mt-1 inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  {formatDateTime(complaint.created_at)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-civic-navy" />
                  Assigned Officer:{" "}
                  <strong className="text-slate-900">
                    {complaint.officer_name || "Pending Assignment"}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Last Updated: <strong>{formatDateTime(complaint.updated_at)}</strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canConfirm && (
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    disabled={submittingAction}
                    onClick={handleConfirmResolution}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm Resolution
                  </Button>
                )}
                {canReopen && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setReopenOpen(true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reopen Complaint
                  </Button>
                )}
              </div>
            </div>

            {complaint.rejection_reason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  Rejection Reason
                </div>
                <p className="mt-1">{complaint.rejection_reason}</p>
              </div>
            )}

            {complaint.reopen_reason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <div className="font-semibold flex items-center gap-1.5">
                  <RotateCcw className="h-4 w-4 text-amber-700" />
                  Reopen Reason
                </div>
                <p className="mt-1">{complaint.reopen_reason}</p>
              </div>
            )}

            {/* Evidence & Resolution Photos */}
            {(complaint.image_url || complaint.evidence.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {complaint.image_url && (
                  <div className="rounded-xl border border-civic-border p-3 bg-civic-surface">
                    <div className="text-xs font-semibold text-civic-navy mb-2 flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5" />
                      Citizen Submitted Photo
                    </div>
                    <img
                      src={complaint.image_url}
                      alt="Submitted civic issue"
                      className="h-48 w-full rounded-lg object-cover border border-slate-200"
                    />
                  </div>
                )}
                {complaint.evidence.map((ev) => (
                  <div key={ev.id} className="rounded-xl border border-emerald-200 p-3 bg-emerald-50/40 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-civic-green flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Evidence Submitted by Officer
                      </span>
                      <VerificationBadge state={ev.verification_state} />
                    </div>
                    <img
                      src={ev.image_url}
                      alt={ev.description || "Officer submitted evidence"}
                      className="h-48 w-full rounded-lg object-cover border border-emerald-200"
                    />
                    {ev.description && (
                      <p className="text-xs text-slate-600">{ev.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Chronological Status Timeline */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Chronological Status Timeline &amp; Officer Updates
              </h4>
              <ol className="relative border-l border-slate-200 ml-2.5 space-y-5">
                {complaint.updates.map((step) => (
                  <li key={step.id} className="ml-5">
                    <span className="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-civic-navy text-white">
                      <Clock className="h-2.5 w-2.5" />
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-civic-navy">
                        {formatStatus(step.new_status)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(step.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700">{step.comment}</p>
                    <p className="text-[11px] text-slate-400">
                      Actor: {step.actor_name || "System"}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Card>
      )}

      {/* Citizen Reopen Modal */}
      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title={`Reopen ${complaint?.complaint_number || "Complaint"}`}
        subtitle="Provide a clear reason why this grievance needs further municipal attention."
      >
        <form onSubmit={handleReopen} className="space-y-4">
          <Textarea
            label="Reason for Reopening (min 5 characters) *"
            required
            rows={3}
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            placeholder="e.g., Issue persists or repair washed out after rain..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReopenOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submittingAction || reopenReason.trim().length < 5}>
              {submittingAction ? "Reopening..." : "Submit Reopen Request"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
