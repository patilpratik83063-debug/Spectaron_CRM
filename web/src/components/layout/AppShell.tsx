import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Users, KanbanSquare, PhoneCall, CheckSquare, BookOpen, MessageSquareText, UserCog, Bot, CreditCard,
  Settings, ShieldCheck, LogOut, Menu, X, Sparkles, ChevronDown, Search, Bell, Flame, CalendarClock, Plus,
} from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, Button, Kbd, Logo, Skeleton, Wordmark } from "@/components/ui";
import { cn, timeAgo } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";
import { DEMO_MEMBER_IDS } from "@/lib/seed";
import { CommandPalette, type NavEntry } from "./CommandPalette";
import { LeadFormDialog } from "@/components/crm";

interface NavItem extends NavEntry {
  show?: boolean;
  badge?: number;
  group: "work" | "grow" | "admin";
}

export function AppShell() {
  const app = useApp();
  const { org, me, can, tasks, isDemo } = app;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [newLead, setNewLead] = useState(false);
  const loc = useLocation();

  useEffect(() => setMobileOpen(false), [loc.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const overdue = tasks.filter((t) => !t.done_at && new Date(t.due_at) < new Date() && (me?.role !== "rep" || t.assignee_id === me?.id)).length;

  const nav: NavItem[] = useMemo(
    () =>
      ([
        { to: "/", label: "Dashboard", icon: LayoutDashboard, group: "work" },
        { to: "/leads", label: "Leads", icon: Users, group: "work" },
        { to: "/pipeline", label: "Pipeline", icon: KanbanSquare, group: "work" },
        { to: "/calls", label: "Calls", icon: PhoneCall, group: "work" },
        { to: "/tasks", label: "Follow-ups", icon: CheckSquare, badge: overdue, group: "work" },
        { to: "/knowledge", label: "Knowledge base", icon: BookOpen, group: "grow" },
        { to: "/digest", label: "Daily digest", icon: MessageSquareText, show: can.manageTeam, group: "grow" },
        { to: "/receptionist", label: "AI Receptionist", icon: Bot, show: can.billing, group: "grow" },
        { to: "/team", label: "Team", icon: UserCog, show: can.manageTeam, group: "admin" },
        { to: "/billing", label: "Billing", icon: CreditCard, show: can.billing, group: "admin" },
        { to: "/settings", label: "Settings", icon: Settings, group: "admin" },
        { to: "/admin", label: "Internal admin", icon: ShieldCheck, show: can.platformAdmin, group: "admin" },
      ] as NavItem[]).filter((n) => n.show !== false),
    [can, overdue],
  );

  const trialDays = org && org.plan === "trial" ? Math.max(0, Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / 86400000)) : null;

  const simulate = useCallback(async () => {
    setSimulating(true);
    try {
      await app.simulateCall();
    } catch (e) {
      toast.error("Simulation failed", errorMessage(e));
    } finally {
      setSimulating(false);
    }
  }, [app]);

  const groups: { key: NavItem["group"]; label: string }[] = [
    { key: "work", label: "Sell" },
    { key: "grow", label: "Automate" },
    { key: "admin", label: "Manage" },
  ];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-4">
        <Link to="/"><Wordmark size={30} sub={org?.name} /></Link>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-3 scrollbar-thin">
        {groups.map((g) => {
          const items = nav.filter((n) => n.group === g.key);
          if (!items.length) return null;
          return (
            <div key={g.key} className="mt-4">
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{g.label}</p>
              <div className="space-y-0.5">
                {items.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.to === "/"}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] transition-colors",
                        isActive ? "bg-brand-50 font-semibold text-brand-800" : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="bg-brand-gradient absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full" />}
                        <n.icon className={cn("h-[18px] w-[18px] shrink-0", isActive ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600")} />
                        <span className="flex-1">{n.label}</span>
                        {!!n.badge && <span className="rounded-full bg-rose-500 px-1.5 py-px text-[10px] font-semibold text-white">{n.badge}</span>}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      {trialDays !== null && (
        <Link to={can.billing ? "/billing" : "#"} className="relative mx-3 mb-3 overflow-hidden rounded-2xl p-3.5 text-xs text-white">
          <span className="bg-brand-gradient absolute inset-0 opacity-95" />
          <span className="relative block">
            <span className="flex items-center justify-between font-semibold">Free trial <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">{trialDays} days left</span></span>
            <span className="mt-1 block text-white/85">Growth features unlocked. No card needed.</span>
            <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/25"><span className="block h-full rounded-full bg-white" style={{ width: `${Math.max(6, ((14 - trialDays) / 14) * 100)}%` }} /></span>
          </span>
        </Link>
      )}
      <UserBox />
    </div>
  );

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-white/70 backdrop-blur lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="animate-fade absolute inset-0 bg-slate-950/40" onClick={() => setMobileOpen(false)} />
          <aside className="animate-in absolute inset-y-0 left-0 w-72 bg-white shadow-pop">
            <button className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-slate-200/70 bg-canvas/85 px-4 backdrop-blur-xl lg:px-8">
          <button className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" className="lg:hidden"><Logo size={28} /></Link>
          <button onClick={() => setPaletteOpen(true)} className="ml-1 hidden h-9 w-72 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-400 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-slate-300 md:flex cursor-pointer">
            <Search className="h-3.5 w-3.5" /><span className="flex-1 text-left">Search leads, pages, actions…</span><Kbd>Ctrl K</Kbd>
          </button>
          <div className="flex-1" />
          <button onClick={() => setPaletteOpen(true)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden cursor-pointer" aria-label="Search"><Search className="h-5 w-5" /></button>
          {isDemo && <DemoSwitcher />}
          <Notifications />
          <Button size="sm" variant={isDemo ? "outline" : "primary"} className={isDemo ? "hidden sm:inline-flex" : ""} onClick={() => setNewLead(true)}><Plus className="h-3.5 w-3.5" /><span className={isDemo ? "" : "hidden sm:inline"}>New lead</span></Button>
{isDemo && (
          <Button size="sm" onClick={simulate} loading={simulating} title="Pretend a rep just finished a call on their Android phone">
            {!simulating && <Sparkles className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Simulate call</span>
          </Button>
          )}
        </header>
        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-6 pb-28 lg:px-8 lg:pb-10 scrollbar-thin">
          <div key={loc.pathname} className="page-enter">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
        {/* Mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {nav.slice(0, 5).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === "/"} className={({ isActive }) => cn("relative flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium", isActive ? "text-brand-700" : "text-slate-500")}>
              <n.icon className="h-5 w-5" />
              {n.label.split(" ")[0]}
              {!!n.badge && <span className="absolute right-[28%] top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />}
            </NavLink>
          ))}
        </nav>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} nav={nav} onNewLead={() => setNewLead(true)} onSimulate={isDemo ? simulate : undefined} />
      {newLead && <LeadFormDialog open onClose={() => setNewLead(false)} />}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-4 w-80" />
      <div className="grid grid-cols-2 gap-3 pt-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

function Notifications() {
  const { calls, tasks, insightByCall, leadById, me } = useApp();
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(() => localStorage.getItem("vistaleads-notif-seen") ?? "");
  const items = useMemo(() => {
    const ai = calls
      .filter((c) => c.status === "done" && insightByCall.has(c.id))
      .sort((a, b) => b.started_at.localeCompare(a.started_at))
      .slice(0, 8)
      .map((c) => {
        const ins = insightByCall.get(c.id)!;
        const lead = c.lead_id ? leadById.get(c.lead_id) : null;
        return { id: c.id, at: c.created_at, href: lead ? `/leads/${lead.id}` : "/calls", hot: ins.temperature === "hot", title: `${c.channel === "ai_receptionist" ? "AI Receptionist" : "AI notes"}: ${lead?.name ?? c.phone}`, body: ins.summary.replace("[AI Receptionist] ", "") };
      });
    return ai;
  }, [calls, insightByCall, leadById]);
  const overdue = tasks.filter((t) => !t.done_at && new Date(t.due_at) < new Date() && (me?.role !== "rep" || t.assignee_id === me?.id)).length;
  const unread = items.filter((i) => i.at > seenAt).length;

  const toggle = () => {
    setOpen((o) => !o);
    const now = new Date().toISOString();
    localStorage.setItem("vistaleads-notif-seen", now);
    setTimeout(() => setSeenAt(now), 1500);
  };

  return (
    <div className="relative">
      <button onClick={toggle} className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer" aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-canvas">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="animate-in absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-pop">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-semibold">Notifications</p>
              {overdue > 0 && <Link to="/tasks" onClick={() => setOpen(false)} className="flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700"><CalendarClock className="h-3 w-3" />{overdue} overdue</Link>}
            </div>
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto scrollbar-thin">
              {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">You're all caught up</li>}
              {items.map((n) => (
                <li key={n.id}>
                  <Link to={n.href} onClick={() => setOpen(false)} className={cn("flex gap-3 px-4 py-3 hover:bg-slate-50", n.at > seenAt && "bg-brand-50/40")}>
                    <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", n.hot ? "bg-rose-50 text-rose-600" : "bg-brand-50 text-brand-600")}>{n.hot ? <Flame className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><span className="truncate text-xs font-semibold text-slate-900">{n.title}</span><span className="shrink-0 text-[10px] text-slate-400">{timeAgo(n.at)}</span></span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{n.body}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

function UserBox() {
  const { me, signOut } = useApp();
  if (!me) return null;
  return (
    <div className="flex items-center gap-2.5 border-t border-slate-200/80 p-3">
      <Avatar name={me.name} />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[13px] font-semibold text-slate-900">{me.name}</p>
        <p className="text-[11px] capitalize text-slate-500">{me.role}</p>
      </div>
      <button onClick={signOut} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer" title="Sign out" aria-label="Sign out">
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
    { id: DEMO_MEMBER_IDS.owner, label: "Owner", desc: "Everything, incl. billing" },
    { id: DEMO_MEMBER_IDS.manager, label: "Manager", desc: "Team, leads, coaching" },
    { id: DEMO_MEMBER_IDS.rep, label: "Rep", desc: "Only own leads" },
  ];
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        <span className="hidden sm:inline">Demo ·</span> <span className="capitalize">{me.role}</span>
        <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="animate-in absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-pop">
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-slate-400">View the demo as…</p>
            {options.map((o) => {
              const m = data.members.find((x) => x.id === o.id);
              return (
                <button key={o.id} onClick={() => { setOpen(false); signInDemo(o.id); }} className={cn("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 cursor-pointer", me.id === o.id && "bg-brand-50")}>
                  <Avatar name={m?.name ?? o.label} size="sm" />
                  <span className="flex-1">
                    <span className="block text-xs font-semibold">{m?.name} <span className="font-normal text-slate-400">· {o.label}</span></span>
                    <span className="block text-[11px] text-slate-500">{o.desc}</span>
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
