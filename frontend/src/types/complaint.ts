export type ComplaintCategory =
  | "pothole_road_damage"
  | "garbage_waste_overflow"
  | "broken_streetlight"
  | "water_leakage"
  | "drainage_sewage"
  | "damaged_footpath"
  | "traffic_signal_damage"
  | "public_property_damage"
  | "other_civic_issues";

export type UrgencyLevel = "low" | "medium" | "high" | "critical";
export type SeverityLabel = "Low" | "Medium" | "High" | "Critical";
export type SupportedLanguage = "en" | "hi" | "mr";

export type ComplaintStatus =
  | "submitted"
  | "under_review"
  | "assigned"
  | "in_progress"
  | "resolved"
  | "rejected"
  | "reopened";

export type VerificationState =
  | "officer_submitted"
  | "citizen_confirmed"
  | "disputed"
  | "admin_verified";

export interface ComplaintUpdateEntry {
  id: string;
  complaint_id: string;
  updated_by?: string | null;
  actor_name?: string | null;
  previous_status?: string | null;
  new_status: string;
  comment: string;
  created_at: string;
}

export interface ResolutionEvidenceEntry {
  id: string;
  complaint_id: string;
  image_url: string;
  description: string;
  verification_state: string;
  uploaded_by?: string | null;
  created_at: string;
}

export interface DuplicatePairEntry {
  id: string;
  complaint_id: string;
  possible_duplicate_id: string;
  possible_duplicate_number?: string | null;
  possible_duplicate_title?: string | null;
  similarity_score: number;
}

export interface Complaint {
  id: string;
  complaint_number: string;
  citizen_id: string;
  citizen_name?: string | null;
  title: string;
  description: string;
  category: ComplaintCategory;
  severity: SeverityLabel;
  urgency_score: number;
  latitude: number;
  longitude: number;
  address: string;
  ward: string;
  image_url?: string | null;
  status: ComplaintStatus;
  assigned_department?: string | null;
  department_name?: string | null;
  assigned_officer?: string | null;
  officer_name?: string | null;
  ai_analysis?: Record<string, unknown> | null;
  internal_notes?: string | null;
  rejection_reason?: string | null;
  reopen_reason?: string | null;
  resolution_verification_status: string;
  sla_due_at?: string | null;
  resolved_at?: string | null;
  is_overdue: boolean;
  upvotes: number;
  created_at: string;
  updated_at: string;
  updates: ComplaintUpdateEntry[];
  evidence: ResolutionEvidenceEntry[];
  possible_duplicates: DuplicatePairEntry[];
  coordinates_obfuscated: boolean;
}

export interface NearbyComplaint {
  id: string;
  complaint_number: string;
  title: string;
  category: string;
  severity: SeverityLabel;
  urgency_score: number;
  status: string;
  ward: string;
  address: string;
  latitude: number;
  longitude: number;
  distance_meters: number;
  upvotes: number;
  created_at: string;
  is_possible_duplicate: boolean;
  similarity_score?: number | null;
  coordinates_obfuscated: boolean;
}

export interface NearbyComplaintsResponse {
  center_latitude: number;
  center_longitude: number;
  radius_meters: number;
  total: number;
  items: NearbyComplaint[];
}

export interface AIAnalyzeResult {
  detected_issue: string;
  category: ComplaintCategory;
  short_title: string;
  detailed_description: string;
  severity: SeverityLabel;
  urgency_score: number;
  recommended_department: string;
  suggested_action: string;
  safety_concerns: string[];
  confidence_score: number;
  additional_information_required: string[];
  language: SupportedLanguage;
  analysis_source: "gemini_vision" | "demo_fallback";
  is_demo_output: boolean;
  ai_initial_severity: SeverityLabel;
  ai_initial_urgency_score: number;
  applied_urgency_rules: string[];
  urgency_assessment_basis: string;
  fallback_reason?: string | null;
}

export interface DuplicateCandidate {
  id: string;
  complaint_number: string;
  title: string;
  category: string;
  status: string;
  address: string;
  distance_meters: number;
  similarity_score: number;
  text_similarity: number;
  image_similarity: number;
  hours_since_submitted: number;
  upvotes: number;
}

export interface DuplicateCheckResult {
  has_potential_duplicates: boolean;
  possible_duplicate_ids: string[];
  highest_similarity_score: number;
  closest_distance_meters?: number | null;
  duplicate_warning?: string | null;
  candidates: DuplicateCandidate[];
}

export interface AIChatResponse {
  reply: string;
  suggested_rewrite?: string | null;
  missing_information: string[];
  detected_reference_id?: string | null;
  analysis_source: "gemini_chat" | "demo_fallback";
  is_demo_output: boolean;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  complaint_id?: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AnalyticsSummary {
  total_complaints: number;
  open_complaints: number;
  resolved_complaints: number;
  critical_complaints: number;
  resolution_rate_percent: number;
  avg_resolution_hours: number;
  demo_record_count: number;
  live_record_count: number;
  by_category: { category: string; count: number }[];
  by_status: { status: string; count: number }[];
  by_severity: { severity: string; count: number }[];
  by_ward: { ward: string; count: number; open_count: number }[];
  by_department: {
    department_id?: string | null;
    department_name: string;
    total: number;
    resolved: number;
    open: number;
    resolution_rate_percent: number;
    avg_resolution_hours?: number | null;
  }[];
  weekly_trends: { label: string; reported: number; resolved: number }[];
  monthly_trends: { label: string; reported: number; resolved: number }[];
  hotspots: {
    ward: string;
    latitude: number;
    longitude: number;
    total: number;
    open_count: number;
    critical_or_high: number;
  }[];
}

export interface CivicInsightItem {
  kind: string;
  title: string;
  detail: string;
  severity: "info" | "warning" | "critical";
}

export interface CivicInsightsResponse {
  sufficient_data: boolean;
  record_count: number;
  executive_summary: string;
  insights: CivicInsightItem[];
  analysis_source: "gemini_analytics" | "deterministic_db";
  is_demo_output: boolean;
}

export interface DepartmentItem {
  id: string;
  name: string;
  description: string;
}

export interface OfficerProfileItem {
  id: string;
  full_name: string;
  email: string;
  role: "citizen" | "officer" | "admin";
  department_id?: string | null;
}

export interface OfficerWorkloadItem {
  officer_id: string;
  full_name: string;
  email: string;
  department_id?: string | null;
  assigned_count: number;
  open_count: number;
  overdue_count: number;
  resolved_count: number;
}

export interface OfficerDashboardData {
  assigned_complaints: number;
  pending_complaints: number;
  high_priority_complaints: number;
  overdue_complaints: number;
  queue: Complaint[];
}

export interface AdminDashboardData {
  analytics: AnalyticsSummary;
  recent_complaints: Complaint[];
  overdue_complaints: Complaint[];
  departments: DepartmentItem[];
  officers: OfficerProfileItem[];
  officer_workload: OfficerWorkloadItem[];
}
