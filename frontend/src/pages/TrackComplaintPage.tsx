import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Calendar, CheckCircle2, Clock, Image as ImageIcon, MapPin, Search, UserCheck } from "lucide-react";
import { api } from "@/lib/api";
import { formatCategory, formatDateTime, formatStatus } from "@/lib/utils";
import type { Complaint } from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateFeedback";

const SAMPLE_REFS = ["CIV-2026-1001", "CIV-2026-1003", "CIV-2026-1004"];

export function TrackComplaintPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRef = searchParams.get("ref") || "CIV-2026-1001";

  const [refInput, setRefInput] = useState(initialRef);
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchComplaint = async (ref: string) => {
    if (!ref.trim()) return;
    setLoading(true);
    setError(null);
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">
          Track Complaint Status
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter a complaint reference ID to view real-time municipal progress, officer updates, and resolution proof.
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
            subtitle={`Complaint ID: ${complaint.reference_id}`}
            action={
              <div className="flex items-center gap-2">
                <StatusBadge status={complaint.status} />
                <UrgencyBadge urgency={complaint.urgency} />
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
                  {complaint.department}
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

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-civic-navy" />
                Assigned Officer:{" "}
                <strong className="text-slate-900">
                  {complaint.assigned_officer || "Pending Assignment"}
                </strong>
              </span>
              <span>•</span>
              <span>
                Last Updated: <strong>{formatDateTime(complaint.updated_at)}</strong>
              </span>
            </div>

            {/* Evidence & Resolution Photos */}
            {(complaint.image_url || complaint.resolution_photo_url) && (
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
                {complaint.resolution_photo_url && (
                  <div className="rounded-xl border border-emerald-200 p-3 bg-emerald-50/40">
                    <div className="text-xs font-semibold text-civic-green mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Official Resolution Proof Photo
                    </div>
                    <img
                      src={complaint.resolution_photo_url}
                      alt="Resolution proof"
                      className="h-48 w-full rounded-lg object-cover border border-emerald-200"
                    />
                  </div>
                )}
              </div>
            )}

            {complaint.resolution_notes && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <div className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-civic-green" />
                  Official Officer Resolution Update
                </div>
                <p className="mt-1 leading-relaxed">{complaint.resolution_notes}</p>
              </div>
            )}

            {/* Status Timeline */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Status Timeline &amp; Officer Updates
              </h4>
              <ol className="relative border-l border-slate-200 ml-2.5 space-y-5">
                {complaint.timeline.map((step) => (
                  <li key={step.id} className="ml-5">
                    <span className="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-civic-navy text-white">
                      <Clock className="h-2.5 w-2.5" />
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-civic-navy">
                        {formatStatus(step.status)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(step.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700">{step.note}</p>
                    <p className="text-[11px] text-slate-400">Actor: {step.actor}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
