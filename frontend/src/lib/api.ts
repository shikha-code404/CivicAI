import type {
  AIAnalyzeResult,
  AIChatResponse,
  AnalyticsSummary,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DuplicateCheckResult,
  NotificationItem,
  SupportedLanguage,
  UrgencyLevel,
} from "@/types/complaint";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options?.headers,
    },
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore parse failure
    }
    throw new ApiError(detail, response.status);
  }

  return response.json() as Promise<T>;
}

export interface CreateComplaintPayload {
  title: string;
  description: string;
  category: ComplaintCategory;
  urgency: UrgencyLevel;
  department?: string;
  ward: string;
  address: string;
  latitude: number;
  longitude: number;
  image_url?: string;
  citizen_name: string;
  citizen_contact?: string;
  ai_confidence?: number;
  ai_summary?: string;
}

export const api = {
  health: () => request<{ status: string; demo_mode: boolean; ai_mode: string }>("/health"),

  listComplaints: (params?: {
    status?: string;
    category?: string;
    urgency?: string;
    search?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    if (params?.urgency && params.urgency !== "all") sp.set("urgency", params.urgency);
    if (params?.search) sp.set("search", params.search);
    const qs = sp.toString();
    return request<Complaint[]>(`/complaints${qs ? `?${qs}` : ""}`);
  },

  createComplaint: (payload: CreateComplaintPayload) =>
    request<Complaint>("/complaints", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  trackComplaint: (referenceId: string) =>
    request<Complaint>(`/complaints/track/${encodeURIComponent(referenceId)}`),

  updateComplaintStatus: (
    complaintId: number,
    payload: {
      status: ComplaintStatus;
      note: string;
      assigned_officer?: string;
      resolution_notes?: string;
      resolution_photo_url?: string;
      internal_notes?: string;
      actor?: string;
    }
  ) =>
    request<Complaint>(`/complaints/${complaintId}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  upvoteComplaint: (complaintId: number) =>
    request<Complaint>(`/complaints/${complaintId}/upvote`, {
      method: "POST",
    }),

  analyzeImage: (file: File, hint?: string, language: SupportedLanguage = "en") => {
    const form = new FormData();
    form.append("file", file);
    if (hint) form.append("hint", hint);
    form.append("language", language);
    return request<AIAnalyzeResult>("/ai/analyze-image", {
      method: "POST",
      body: form,
    });
  },

  checkDuplicates: (payload: {
    category: string;
    latitude: number;
    longitude: number;
    title?: string;
    description?: string;
    image_data_url?: string;
  }) =>
    request<DuplicateCheckResult>("/ai/check-duplicates", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  aiChat: (payload: {
    message: string;
    language: SupportedLanguage;
    complaint_draft?: string;
  }) =>
    request<AIChatResponse>("/ai/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAnalytics: () => request<AnalyticsSummary>("/analytics/summary"),

  listNotifications: () => request<NotificationItem[]>("/notifications"),

  markNotificationRead: (id: number) =>
    request<NotificationItem>(`/notifications/${id}/read`, { method: "PATCH" }),

  markAllNotificationsRead: () =>
    request<{ status: string }>("/notifications/read-all", { method: "POST" }),
};
