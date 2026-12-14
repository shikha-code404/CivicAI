import React from "react";
import { AlertCircle, Inbox, Loader2 } from "lucide-react";
import { Button } from "./Button";

export function LoadingState({ label = "Loading data..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-civic-border bg-white py-14 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-civic-navy" />
      <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-civic-border bg-civic-surface py-12 px-6 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm border border-civic-border">
        <Inbox className="h-5 w-5 text-slate-400" />
      </div>
      <h4 className="mt-3 text-sm font-semibold text-civic-navy">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/50 py-10 px-6 text-center">
      <AlertCircle className="h-6 w-6 text-rose-600" />
      <h4 className="mt-2 text-sm font-semibold text-rose-900">Unable to load data</h4>
      <p className="mt-1 max-w-md text-xs text-rose-700">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
