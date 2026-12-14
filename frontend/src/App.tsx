import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { AppShell } from "@/components/layout/AppShell";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { SignupPage } from "@/pages/SignupPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { CitizenDashboard } from "@/pages/CitizenDashboard";
import { ReportIssuePage } from "@/pages/ReportIssuePage";
import { TrackComplaintPage } from "@/pages/TrackComplaintPage";
import { MyComplaintsPage } from "@/pages/MyComplaintsPage";
import { MapViewPage } from "@/pages/MapViewPage";
import { OfficerDashboardPage } from "@/pages/OfficerDashboardPage";
import { AdminAnalyticsPage } from "@/pages/AdminAnalyticsPage";

function WithShell({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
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
            <Route path="/my-complaints" element={<WithShell><MyComplaintsPage /></WithShell>} />
            <Route path="/history" element={<Navigate to="/my-complaints" replace />} />
            <Route path="/map" element={<WithShell><MapViewPage /></WithShell>} />
            <Route path="/officer" element={<WithShell><OfficerDashboardPage /></WithShell>} />
            <Route path="/analytics" element={<WithShell><AdminAnalyticsPage /></WithShell>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </I18nProvider>
    </AuthProvider>
  );
}
