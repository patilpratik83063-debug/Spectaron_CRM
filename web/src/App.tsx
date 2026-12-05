import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider, useApp } from "@/store/app";
import { Toaster } from "@/components/ui/toast";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage, OnboardingPage } from "@/pages/Auth";
import { DashboardPage } from "@/pages/Dashboard";
import { LeadsPage } from "@/pages/Leads";
import { LeadDetailPage } from "@/pages/LeadDetail";
import { PipelinePage } from "@/pages/Pipeline";
import { CallsPage } from "@/pages/Calls";
import { TasksPage } from "@/pages/Tasks";
import { KnowledgePage } from "@/pages/Knowledge";
import { TeamPage } from "@/pages/Team";
import { DigestPage } from "@/pages/Digest";
import { SettingsPage } from "@/pages/Settings";
import { BillingPage } from "@/pages/Billing";
import { ReceptionistPage } from "@/pages/Receptionist";
import { AdminPage } from "@/pages/Admin";

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash;
}

function Gate() {
  const { status, can, isDemo } = useApp();
  const hash = useHash();
  const joinLink = window.location.pathname === "/join";

  if (status === "loading") {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
      </div>
    );
  }
  if (status === "signed_out") {
    if (isDemo && (hash === "#onboarding" || joinLink)) {
      return <OnboardingPage onBack={() => { window.history.replaceState(null, "", "/"); window.dispatchEvent(new HashChangeEvent("hashchange")); }} />;
    }
    return <LoginPage />;
  }
  if (status === "needs_org") return <OnboardingPage />;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="leads" element={<LeadsPage />} />
        <Route path="leads/:id" element={<LeadDetailPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="calls" element={<CallsPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="knowledge" element={<KnowledgePage />} />
        <Route path="settings" element={<SettingsPage />} />
        {can.manageTeam && <Route path="team" element={<TeamPage />} />}
        {can.manageTeam && <Route path="digest" element={<DigestPage />} />}
        {can.billing && <Route path="billing" element={<BillingPage />} />}
        {can.billing && <Route path="receptionist" element={<ReceptionistPage />} />}
        {can.platformAdmin && <Route path="admin" element={<AdminPage />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Gate />
        <Toaster />
      </AppProvider>
    </BrowserRouter>
  );
}
