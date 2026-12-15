import React, { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth, UserRole } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/StateFeedback";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { SignupPage } from "@/pages/SignupPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";

const CitizenDashboard = lazy(() =>
  import("@/pages/CitizenDashboard").then((m) => ({ default: m.CitizenDashboard }))
);
const ReportIssuePage = lazy(() =>
  import("@/pages/ReportIssuePage").then((m) => ({ default: m.ReportIssuePage }))
);
const TrackComplaintPage = lazy(() =>
  import("@/pages/TrackComplaintPage").then((m) => ({ default: m.TrackComplaintPage }))
);
const MyComplaintsPage = lazy(() =>
  import("@/pages/MyComplaintsPage").then((m) => ({ default: m.MyComplaintsPage }))
);
const MapViewPage = lazy(() =>
  import("@/pages/MapViewPage").then((m) => ({ default: m.MapViewPage }))
);
const OfficerDashboardPage = lazy(() =>
  import("@/pages/OfficerDashboardPage").then((m) => ({ default: m.OfficerDashboardPage }))
);
const AdminAnalyticsPage = lazy(() =>
  import("@/pages/AdminAnalyticsPage").then((m) => ({ default: m.AdminAnalyticsPage }))
);

function WithShell({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <Suspense fallback={<LoadingState label="Loading workspace..." />}>{children}</Suspense>
    </AppShell>
  );
}

function RequireRole({
  allowed,
  children,
}: {
  allowed: UserRole[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!allowed.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <I18nProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Landing & Auth Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* App Workspace Routes */}
            <Route path="/dashboard" element={<WithShell><CitizenDashboard /></WithShell>} />
            <Route path="/report" element={<WithShell><ReportIssuePage /></WithShell>} />
            <Route path="/track" element={<WithShell><TrackComplaintPage /></WithShell>} />
            <Route path="/my-complaints" element={
              <RequireRole allowed={["citizen", "officer", "admin"]}>
                <WithShell><MyComplaintsPage /></WithShell>
              </RequireRole>
            } />
            <Route path="/history" element={<Navigate to="/my-complaints" replace />} />
            <Route path="/map" element={<WithShell><MapViewPage /></WithShell>} />
            <Route
              path="/officer"
              element={
                <RequireRole allowed={["officer", "admin"]}>
                  <WithShell><OfficerDashboardPage /></WithShell>
                </RequireRole>
              }
            />
            <Route
              path="/analytics"
              element={
                <RequireRole allowed={["admin"]}>
                  <WithShell><AdminAnalyticsPage /></WithShell>
                </RequireRole>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </I18nProvider>
    </AuthProvider>
  );
}
