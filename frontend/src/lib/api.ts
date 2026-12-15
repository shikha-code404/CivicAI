import type {
  AdminDashboardData,
  AIAnalyzeResult,
  AIChatResponse,
  AnalyticsSummary,
  CivicInsightsResponse,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DuplicateCheckResult,
  NearbyComplaintsResponse,
  NotificationItem,
  OfficerDashboardData,
  SeverityLabel,
  SupportedLanguage,
} from "@/types/complaint";

const configuredBase = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1").replace(/\/+$/, "");
// Older local installations used /api before the server introduced versioned routes.
const API_BASE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api$/.test(configuredBase)
  ? configuredBase + "/v1"
  : configuredBase;
export const TOKEN_STORAGE_KEY = "civicai_access_token";

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface AuthProfile {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: "citizen" | "officer" | "admin";
  preferred_language: SupportedLanguage;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: AuthProfile;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let token: string | null = null;
  try {
    token = localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
  severity: SeverityLabel;
  urgency_score: number;
  latitude: number;
  longitude: number;
  address: string;
  ward: string;
  image_url?: string;
  department_name?: string;
  ai_analysis?: Record<string, unknown>;
}

export const api = {
  health: () => request<{ status: string; demo_mode: boolean; ai_mode: string }>("/health"),

  login: (email: string, password: string) =>
    request<AuthTokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  signup: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    preferred_language?: SupportedLanguage;
  }) =>
    request<AuthTokenResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMe: () => request<AuthProfile>("/auth/me"),

  listComplaints: (params?: {
    status?: string;
    category?: string;
    severity?: string;
    ward?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
    assigned_to_me?: boolean;
    mine_only?: boolean;
  }) => {
    const sp = new URLSearchParams();
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    if (params?.severity && params.severity !== "all") sp.set("severity", params.severity);
    if (params?.ward && params.ward !== "all") sp.set("ward", params.ward);
    if (params?.date_from) sp.set("date_from", params.date_from);
    if (params?.date_to) sp.set("date_to", params.date_to);
    if (params?.search) sp.set("search", params.search);
    if (params?.mine_only) sp.set("mine_only", "true");
    if (params?.assigned_to_me) sp.set("assigned_to_me", "true");
    const qs = sp.toString();
    return request<Complaint[]>(`/complaints${qs ? `?${qs}` : ""}`);
  },

  getNearbyComplaints: (params: {
    latitude: number;
    longitude: number;
    radius_meters?: number;
    category?: string;
    status?: string;
    reference_complaint_id?: string;
  }) => {
    const sp = new URLSearchParams({
      latitude: String(params.latitude),
      longitude: String(params.longitude),
      radius_meters: String(params.radius_meters ?? 500),
    });
    if (params.category && params.category !== "all") sp.set("category", params.category);
    if (params.status && params.status !== "all") sp.set("status", params.status);
    if (params.reference_complaint_id) sp.set("reference_complaint_id", params.reference_complaint_id);
    return request<NearbyComplaintsResponse>(`/complaints/nearby?${sp.toString()}`);
  },

  createComplaint: (payload: CreateComplaintPayload) =>
    request<Complaint>("/complaints", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  trackComplaint: (referenceId: string) =>
    request<Complaint>(`/complaints/track/${encodeURIComponent(referenceId)}`),

  updateComplaintStatus: (
    complaintId: string,
    payload: {
      status: ComplaintStatus;
      comment: string;
      assigned_officer?: string;
      assigned_department?: string;
      internal_notes?: string;
      evidence_image_url?: string;
      evidence_description?: string;
      evidence_not_applicable_reason?: string;
    }
  ) =>
    request<Complaint>(`/complaints/${complaintId}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  assignComplaint: (
    complaintId: string,
    payload: {
      assigned_department?: string;
      assigned_officer?: string;
      comment?: string;
    }
  ) =>
    request<Complaint>(`/complaints/${complaintId}/assign`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  uploadEvidence: (
    complaintId: string,
    payload: { image_url: string; description?: string }
  ) =>
    request<Complaint>(`/complaints/${complaintId}/evidence`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  reopenComplaint: (complaintId: string, reason: string) =>
    request<Complaint>(`/complaints/${complaintId}/reopen`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),

  verifyResolution: (
    complaintId: string,
    payload: {
      verification_state: "citizen_confirmed" | "disputed" | "admin_verified";
      comment?: string;
    }
  ) =>
    request<Complaint>(`/complaints/${complaintId}/verify-resolution`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getOfficerDashboard: () => request<OfficerDashboardData>("/dashboard/officer"),

  getAdminDashboard: () => request<AdminDashboardData>("/dashboard/admin"),

  upvoteComplaint: (complaintId: string) =>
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
    radius_meters?: number;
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

  getAnalytics: (params?: { date_from?: string; date_to?: string; category?: string }) => {
    const sp = new URLSearchParams();
    if (params?.date_from) sp.set("date_from", params.date_from);
    if (params?.date_to) sp.set("date_to", params.date_to);
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    const qs = sp.toString();
    return request<AnalyticsSummary>(`/analytics${qs ? `?${qs}` : ""}`);
  },

  getAnalyticsInsights: (params?: { date_from?: string; date_to?: string; category?: string }) => {
    const sp = new URLSearchParams();
    if (params?.date_from) sp.set("date_from", params.date_from);
    if (params?.date_to) sp.set("date_to", params.date_to);
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    const qs = sp.toString();
    return request<CivicInsightsResponse>(`/analytics/insights${qs ? `?${qs}` : ""}`);
  },

  exportAnalyticsCsv: async (params?: {
    date_from?: string;
    date_to?: string;
    category?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.date_from) sp.set("date_from", params.date_from);
    if (params?.date_to) sp.set("date_to", params.date_to);
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    const qs = sp.toString();
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const response = await fetch(`${API_BASE}/analytics/export${qs ? `?${qs}` : ""}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new ApiError(`CSV export failed (${response.status})`, response.status);
    }
    return response.text();
  },

  listNotifications: () => request<NotificationItem[]>("/notifications"),

  markNotificationRead: (id: string) =>
    request<NotificationItem>(`/notifications/${id}/read`, { method: "PATCH" }),

  markAllNotificationsRead: () =>
    request<{ status: string }>("/notifications/read-all", { method: "POST" }),
};
