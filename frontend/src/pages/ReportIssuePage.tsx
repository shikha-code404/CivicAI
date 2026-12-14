import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  UploadCloud,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { ALL_CATEGORIES, formatCategory } from "@/lib/utils";
import type {
  AIAnalyzeResult,
  ComplaintCategory,
  DuplicateCheckResult,
  SeverityLabel,
  SupportedLanguage,
} from "@/types/complaint";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge, StatusBadge, UrgencyBadge } from "@/components/ui/Badge";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { LocationPickerMap } from "@/components/map/LocationPickerMap";

const SEVERITIES: SeverityLabel[] = ["Low", "Medium", "High", "Critical"];
const SEVERITY_DEFAULT_SCORE: Record<SeverityLabel, number> = {
  Low: 25,
  Medium: 50,
  High: 75,
  Critical: 92,
};
const SPEECH_LANG_MAP: Record<SupportedLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = () => resolve("");
      img.src = String(reader.result);
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

export function ReportIssuePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { locale } = useI18n();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressedDataUrl, setCompressedDataUrl] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);

  const [aiLanguage, setAiLanguage] = useState<SupportedLanguage>(locale);
  const [userHint, setUserHint] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<AIAnalyzeResult | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ComplaintCategory>("pothole_road_damage");
  const [severity, setSeverity] = useState<SeverityLabel>("Medium");
  const [urgencyScore, setUrgencyScore] = useState<number>(50);
  const [department, setDepartment] = useState("Roads & Highways");
  const [ward, setWard] = useState("Ward 4 - Central");
  const [address, setAddress] = useState("MG Road, Sector 4");
  const [latitude, setLatitude] = useState(28.6139);
  const [longitude, setLongitude] = useState(77.209);
  const [duplicateRadius, setDuplicateRadius] = useState<number>(400);
  const [citizenName, setCitizenName] = useState(user?.name || "");
  const [citizenContact, setCitizenContact] = useState(user?.email || "");

  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const [duplicateResult, setDuplicateResult] = useState<DuplicateCheckResult | null>(null);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const acceptFile = async (selected: File) => {
    if (!selected.type.startsWith("image/")) {
      setFormError("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }
    setFormError(null);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setAiResult(null);
    const dataUrl = await compressImageToDataUrl(selected);
    setCompressedDataUrl(dataUrl);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) acceptFile(dropped);
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceNotice("Voice input is not supported in this browser. Please type your description.");
      return;
    }

    setVoiceNotice(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition = new (SpeechRecognition as any)();
    recognition.lang = SPEECH_LANG_MAP[aiLanguage] || "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results[0][0].transcript;
      setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setUserHint((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    recognition.onerror = () => {
      setVoiceNotice("Microphone permission denied or speech not recognized.");
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleAnalyze = async () => {
    if (!file) {
      setFormError("Please upload or capture an image first so AI can analyze the issue.");
      return;
    }
    setFormError(null);
    setAnalyzing(true);
    try {
      const result = await api.analyzeImage(file, userHint, aiLanguage);
      setAiResult(result);
      setCategory(result.category);
      setSeverity(result.severity);
      setUrgencyScore(result.urgency_score);
      setTitle(result.short_title);
      setDescription(result.detailed_description);
      setDepartment(result.recommended_department);

      setCheckingDuplicates(true);
      const dupRes = await api.checkDuplicates({
        category: result.category,
        latitude,
        longitude,
        title: result.short_title,
        description: result.detailed_description,
        image_data_url: compressedDataUrl || undefined,
        radius_meters: duplicateRadius,
      });
      setDuplicateResult(dupRes);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "AI analysis failed.");
    } finally {
      setAnalyzing(false);
      setCheckingDuplicates(false);
    }
  };

  const handleCheckDuplicates = async () => {
    setCheckingDuplicates(true);
    try {
      const dupRes = await api.checkDuplicates({
        category,
        latitude,
        longitude,
        title,
        description,
        image_data_url: compressedDataUrl || undefined,
        radius_meters: duplicateRadius,
      });
      setDuplicateResult(dupRes);
    } catch {
      // ignore
    } finally {
      setCheckingDuplicates(false);
    }
  };

  const handleEndorseDuplicate = async (dupId: string, refId: string) => {
    try {
      await api.upvoteComplaint(dupId);
      navigate(`/track?ref=${refId}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to endorse existing report.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 5) {
      setFormError("Title must be at least 5 characters.");
      return;
    }
    if (description.trim().length < 10) {
      setFormError("Description must be at least 10 characters.");
      return;
    }
    if (address.trim().length < 3) {
      setFormError("Please provide a valid street address or landmark.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createComplaint({
        title: title.trim(),
        description: description.trim(),
        category,
        severity,
        urgency_score: urgencyScore,
        department_name: department,
        ward,
        address: address.trim(),
        latitude,
        longitude,
        image_url: compressedDataUrl || undefined,
        ai_analysis: aiResult
          ? {
              detected_issue: aiResult.detected_issue,
              confidence_score: aiResult.confidence_score,
              suggested_action: aiResult.suggested_action,
              safety_concerns: aiResult.safety_concerns,
              analysis_source: aiResult.analysis_source,
            }
          : undefined,
      });
      navigate(`/track?ref=${created.complaint_number}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to submit complaint.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-civic-navy">Report a Civic Issue</h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload or capture a photo, choose English/Hindi/Marathi, and let CivicAI triage urgency and check duplicates.
        </p>
      </div>

      {formError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Step 1: Photo Upload + AI Analysis */}
      <Card>
        <CardHeader
          title="1. Photo Evidence & AI Vision Triage"
          subtitle="Drag and drop an image or capture directly from your mobile camera"
          action={
            aiResult && (
              <Badge variant={aiResult.is_demo_output ? "amber" : "green"}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {aiResult.is_demo_output ? "Demo Fallback (Not Live AI)" : "Gemini Vision"} •{" "}
                {Math.round(aiResult.confidence_score * 100)}%
              </Badge>
            )
          }
        />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors min-h-[210px] ${
                isDragging
                  ? "border-civic-blue bg-civic-blue-soft/50"
                  : "border-slate-300 bg-civic-surface hover:border-civic-navy"
              }`}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Uploaded issue preview"
                  className="max-h-48 rounded-lg object-contain"
                />
              ) : (
                <>
                  <UploadCloud className="h-8 w-8 text-civic-navy/70" />
                  <span className="mt-2 text-sm font-medium text-slate-700">
                    Drag &amp; drop photo here, or click to browse
                  </span>
                  <span className="mt-1 text-xs text-slate-400">JPG, PNG, WebP up to 8MB</span>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && acceptFile(e.target.files[0])}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => e.target.files?.[0] && acceptFile(e.target.files[0])}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-4 w-4" />
                Use Camera
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleVoiceInput}>
                {listening ? (
                  <>
                    <MicOff className="h-4 w-4 text-rose-600" />
                    Listening...
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    Voice Input
                  </>
                )}
              </Button>
            </div>
            {voiceNotice && <p className="text-xs text-amber-700">{voiceNotice}</p>}
          </div>

          <div className="space-y-3">
            <Select
              label="AI Output & Voice Language"
              value={aiLanguage}
              onChange={(e) => setAiLanguage(e.target.value as SupportedLanguage)}
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिंदी)</option>
              <option value="mr">Marathi (मराठी)</option>
            </Select>

            <Input
              label="Optional Context Hint"
              value={userHint}
              onChange={(e) => setUserHint(e.target.value)}
              placeholder="e.g., Exposed electrical wiring near school gate"
            />

            <Button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !file}
              className="w-full"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing with CivicAI...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze Image with AI
                </>
              )}
            </Button>

            {aiResult && (
              <div className="rounded-xl bg-civic-blue-soft border border-blue-200 p-4 text-xs text-civic-navy space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">Structured AI Triage</span>
                  <div className="flex items-center gap-1.5">
                    <UrgencyBadge urgency={aiResult.severity.toLowerCase()} />
                    <span className="font-mono font-bold text-civic-navy">
                      {aiResult.urgency_score}/100
                    </span>
                  </div>
                </div>
                <p>
                  <strong>Detected:</strong> {aiResult.detected_issue}
                </p>
                <p>
                  <strong>Department:</strong> {aiResult.recommended_department}
                </p>
                <p>
                  <strong>Suggested Action:</strong> {aiResult.suggested_action}
                </p>
                {aiResult.safety_concerns.length > 0 && (
                  <p className="text-rose-800 flex items-start gap-1">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>
                      <strong>Safety:</strong> {aiResult.safety_concerns.join("; ")}
                    </span>
                  </p>
                )}
                {aiResult.additional_information_required.length > 0 && (
                  <p className="text-slate-700">
                    <strong>Helpful to add:</strong>{" "}
                    {aiResult.additional_information_required.join(", ")}
                  </p>
                )}
                <div className="border-t border-blue-200/80 pt-2 text-[11px] text-slate-600">
                  <strong>Urgency Basis:</strong> {aiResult.urgency_assessment_basis}
                </div>
                {aiResult.fallback_reason && (
                  <div className="text-[11px] text-amber-800">
                    <strong>Note:</strong> {aiResult.fallback_reason}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Duplicate Warning */}
      {duplicateResult?.has_potential_duplicates && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader
            title="Potential Duplicate Reports Nearby"
            subtitle={
              duplicateResult.duplicate_warning ||
              "Similar active complaints found nearby. You can endorse an existing ticket or proceed if this is separate."
            }
          />
          <div className="divide-y divide-amber-200/60 px-5">
            {duplicateResult.candidates.map((dup) => (
              <div
                key={dup.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-civic-navy">
                      {dup.complaint_number}
                    </span>
                    <StatusBadge status={dup.status} />
                    <span className="text-xs text-slate-600">
                      {dup.distance_meters}m away • {Math.round(dup.similarity_score * 100)}% match
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-800 mt-0.5">{dup.title}</p>
                  <p className="text-xs text-slate-500">{dup.address}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleEndorseDuplicate(dup.id, dup.complaint_number)}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  Endorse ({dup.upvotes})
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Step 2: Complaint Form */}
      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader
            title="2. Complaint Details & Location"
            subtitle="Review or edit the complaint details before submitting"
            action={
              <div className="flex items-center gap-2">
                <select
                  aria-label="Duplicate check radius"
                  value={duplicateRadius}
                  onChange={(e) => setDuplicateRadius(Number(e.target.value))}
                  className="rounded-lg border border-civic-border bg-white px-2.5 py-1.5 text-xs focus:border-civic-navy focus:outline-none"
                >
                  <option value={200}>Radius: 200m</option>
                  <option value={400}>Radius: 400m</option>
                  <option value={800}>Radius: 800m</option>
                  <option value={1500}>Radius: 1500m</option>
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCheckDuplicates}
                  disabled={checkingDuplicates}
                >
                  {checkingDuplicates ? "Checking..." : "Check Duplicates"}
                </Button>
              </div>
            }
          />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Category *"
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {formatCategory(c)}
                  </option>
                ))}
              </Select>

              <Select
                label="Severity Level *"
                value={severity}
                onChange={(e) => {
                  const next = e.target.value as SeverityLabel;
                  setSeverity(next);
                  setUrgencyScore(SEVERITY_DEFAULT_SCORE[next]);
                }}
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>

            <Input
              label="Issue Title *"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Concise summary of the civic issue"
            />

            <Textarea
              label="Complaint Description *"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue, hazards, and how long it has persisted..."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Manual Location / Street Address *"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Input
                label="Municipal Ward *"
                required
                value={ward}
                onChange={(e) => setWard(e.target.value)}
              />
            </div>

            <LocationPickerMap
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Latitude (manual override)"
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
              />
              <Input
                label="Longitude (manual override)"
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <Input
                label="Your Name (optional)"
                value={citizenName}
                onChange={(e) => setCitizenName(e.target.value)}
                placeholder="Anonymous Citizen"
              />
              <Input
                label="Phone or Email (optional)"
                value={citizenContact}
                onChange={(e) => setCitizenContact(e.target.value)}
                placeholder="For status notifications"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="success" size="lg" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Grievance...
                  </>
                ) : (
                  "Submit Complaint"
                )}
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </div>
  );
}
