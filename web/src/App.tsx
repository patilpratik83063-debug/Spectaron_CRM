import { lazy, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider, useApp } from "@/store/app";
import { Toaster } from "@/components/ui/toast";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage, OnboardingPage, ResetPasswordPage } from "@/pages/Auth";
import { Logo } from "@/components/ui";

const page = <T extends string>(loader: () => Promise<Record<T, React.ComponentType>>, name: T) =>
  lazy(() => loader().then((m) => ({ default: m[name] })));
const DashboardPage = page(() => import("@/pages/Dashboard"), "DashboardPage");
const LeadsPage = page(() => import("@/pages/Leads"), "LeadsPage");
const LeadDetailPage = page(() => import("@/pages/LeadDetail"), "LeadDetailPage");
const PipelinePage = page(() => import("@/pages/Pipeline"), "PipelinePage");
const CallsPage = page(() => import("@/pages/Calls"), "CallsPage");
const TasksPage = page(() => import("@/pages/Tasks"), "TasksPage");
const KnowledgePage = page(() => import("@/pages/Knowledge"), "KnowledgePage");
const TeamPage = page(() => import("@/pages/Team"), "TeamPage");
const DigestPage = page(() => import("@/pages/Digest"), "DigestPage");
const SettingsPage = page(() => import("@/pages/Settings"), "SettingsPage");
const BillingPage = page(() => import("@/pages/Billing"), "BillingPage");
const ReceptionistPage = page(() => import("@/pages/Receptionist"), "ReceptionistPage");
const AdminPage = page(() => import("@/pages/Admin"), "AdminPage");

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

  if (!isDemo && window.location.pathname === "/reset-password" && status !== "loading") return <ResetPasswordPage />;
  if (status === "loading") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <Logo size={56} className="animate-pulse" />
        <p className="text-xs text-slate-500">Preparing your workspace…</p>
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
