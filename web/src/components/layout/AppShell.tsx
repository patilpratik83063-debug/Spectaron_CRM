import { useState } from "react";
import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  KanbanSquare,
  PhoneCall,
  CheckSquare,
  BookOpen,
  MessageSquareText,
  UserCog,
  Bot,
  CreditCard,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";
import { DEMO_MEMBER_IDS } from "@/lib/seed";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  show?: boolean;
  badge?: number;
}

export function AppShell() {
  const app = useApp();
  const { org, me, can, tasks, isDemo } = app;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const loc = useLocation();

  const overdue = tasks.filter((t) => !t.done_at && new Date(t.due_at) < new Date() && (me?.role !== "rep" || t.assignee_id === me?.id)).length;

  const nav: NavItem[] = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/leads", label: "Leads", icon: Users },
    { to: "/pipeline", label: "Pipeline", icon: KanbanSquare },
    { to: "/calls", label: "Calls", icon: PhoneCall },
    { to: "/tasks", label: "Follow-ups", icon: CheckSquare, badge: overdue },
    { to: "/knowledge", label: "Knowledge base", icon: BookOpen },
    { to: "/digest", label: "Daily digest", icon: MessageSquareText, show: can.manageTeam },
    { to: "/team", label: "Team", icon: UserCog, show: can.manageTeam },
    { to: "/receptionist", label: "AI Receptionist", icon: Bot, show: can.billing },
    { to: "/billing", label: "Billing", icon: CreditCard, show: can.billing },
    { to: "/settings", label: "Settings", icon: Settings },
    { to: "/admin", label: "Internal admin", icon: ShieldCheck, show: can.platformAdmin },
  ].filter((n) => n.show !== false);

  const trialDays = org && org.plan === "trial" ? Math.max(0, Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / 86400000)) : null;

  const simulate = async () => {
    setSimulating(true);
    try {
      await app.simulateCall();
    } catch (e) {
      toast.error("Simulation failed", errorMessage(e));
    } finally {
      setSimulating(false);
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 px-4">
        <img src="/favicon.svg" className="h-7 w-7" alt="" />
        <div className="min-w-0 leading-tight">
          <p className="text-sm font-semibold text-white">Spectraon</p>
          <p className="truncate text-[11px] text-brand-200">{org?.name}</p>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3 scrollbar-thin">
        {nav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === "/"}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                isActive ? "bg-white/12 font-medium text-white" : "text-brand-100/80 hover:bg-white/6 hover:text-white",
              )
            }
          >
            <n.icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{n.label}</span>
            {!!n.badge && <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-semibold text-white">{n.badge}</span>}
          </NavLink>
        ))}
      </nav>
      {trialDays !== null && (
        <Link to={can.billing ? "/billing" : "#"} className="mx-3 mb-3 rounded-lg bg-white/8 p-3 text-xs text-brand-100 hover:bg-white/12">
          <p className="font-medium text-white">Free trial: {trialDays} days left</p>
          <p className="mt-0.5 text-brand-200">Growth features unlocked. No card needed.</p>
        </Link>
      )}
      <UserBox />
    </div>
  );

  return (
    <div className="flex h-full">
      <aside className="hidden w-60 shrink-0 bg-brand-900 lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-brand-900 shadow-xl">
            <button className="absolute right-2 top-3 rounded p-1.5 text-white/70 hover:text-white cursor-pointer" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-6">
          <button className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <p className="truncate text-sm font-medium text-slate-700 lg:hidden">{org?.name}</p>
          <div className="flex-1" />
          {isDemo && <DemoSwitcher />}
          <Button size="sm" onClick={simulate} loading={simulating} title="Pretend a rep just finished a call on their Android phone">
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Simulate a rep call</span>
            <span className="sm:hidden">Call</span>
          </Button>
        </header>
        <main key={loc.pathname} className="min-w-0 flex-1 overflow-y-auto px-4 py-5 pb-24 lg:px-6 lg:pb-8">
          <Outlet />
        </main>
        {/* Mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white lg:hidden">
          {nav.slice(0, 5).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === "/"} className={({ isActive }) => cn("relative flex flex-col items-center gap-0.5 py-2 text-[10px]", isActive ? "text-brand-700" : "text-slate-500")}>
              <n.icon className="h-5 w-5" />
              {n.label.split(" ")[0]}
              {!!n.badge && <span className="absolute right-1/4 top-1 h-2 w-2 rounded-full bg-red-500" />}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

function UserBox() {
  const { me, signOut } = useApp();
  if (!me) return null;
  return (
    <div className="flex items-center gap-2 border-t border-white/10 p-3">
      <Avatar name={me.name} size="sm" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-xs font-medium text-white">{me.name}</p>
        <p className="text-[11px] capitalize text-brand-200">{me.role}</p>
      </div>
      <button onClick={signOut} className="rounded p-1.5 text-brand-200 hover:bg-white/10 hover:text-white cursor-pointer" title="Sign out" aria-label="Sign out">
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

function DemoSwitcher() {
  const { me, signInDemo, data, demoOrgId } = useApp();
  const [open, setOpen] = useState(false);
  if (me?.org_id !== demoOrgId) return null;
  const options = [
    { id: DEMO_MEMBER_IDS.owner, label: "Owner" },
    { id: DEMO_MEMBER_IDS.manager, label: "Manager" },
    { id: DEMO_MEMBER_IDS.rep, label: "Rep" },
  ];
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer">
        Demo · viewing as <span className="capitalize">{me.role}</span>
        <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
            {options.map((o) => {
              const m = data.members.find((x) => x.id === o.id);
              return (
                <button key={o.id} onClick={() => { setOpen(false); signInDemo(o.id); }} className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-50 cursor-pointer", me.id === o.id && "bg-slate-50")}>
                  <Avatar name={m?.name ?? o.label} size="sm" />
                  <span className="flex-1">
                    <span className="block text-xs font-medium">{m?.name}</span>
                    <span className="block text-[11px] text-slate-500">{o.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
