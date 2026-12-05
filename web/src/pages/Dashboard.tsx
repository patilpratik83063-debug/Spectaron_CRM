import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PhoneCall, Timer, Flame, CalendarClock, Sparkles, Trophy, Smartphone, ArrowRight, PhoneIncoming } from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, Card, CardHeader, PageHeader, Stat, Tabs, Badge, EmptyState } from "@/components/ui";
import { DueLabel, StageBadge, TempBadge } from "@/components/crm";
import { addDays, endOfDay, formatTalkTime, startOfDay, timeAgo, formatPhone } from "@/lib/utils";
import { INSIGHT_FIELDS } from "@/lib/types";

const INSIGHT_FIELDS_COUNT = INSIGHT_FIELDS.length;

type Range = "today" | "7d" | "30d";

export function DashboardPage() {
  const { me, org, calls, leads, tasks, data, can, insightByCall, memberById, leadById } = useApp();
  const [range, setRange] = useState<Range>("today");

  const from = useMemo(() => (range === "today" ? startOfDay() : startOfDay(addDays(new Date(), range === "7d" ? -6 : -29))), [range]);

  const m = useMemo(() => {
    const inRange = calls.filter((c) => c.channel === "rep_phone" && new Date(c.started_at) >= from);
    const connected = inRange.filter((c) => c.duration_s >= 30);
    const talk = connected.reduce((s, c) => s + c.duration_s, 0);
    const openLeads = leads.filter((l) => l.stage !== "Won" && l.stage !== "Lost");
    const hot = openLeads.filter((l) => l.temperature === "hot");
    const open = tasks.filter((t) => !t.done_at && (me?.role !== "rep" || t.assignee_id === me.id));
    const today0 = startOfDay();
    const today1 = endOfDay();
    const overdue = open.filter((t) => new Date(t.due_at) < today0);
    const dueToday = open.filter((t) => new Date(t.due_at) >= today0 && new Date(t.due_at) <= today1);
    const receptionist = calls.filter((c) => c.channel === "ai_receptionist" && new Date(c.started_at) >= from);

    // Leaderboard
    const reps = data.members.filter((x) => x.active && x.role === "rep" && (can.seeAllLeads || x.id === me?.id));
    const board = reps
      .map((r) => {
        const rc = data.calls.filter((c) => c.member_id === r.id && new Date(c.started_at) >= from);
        const rcon = rc.filter((c) => c.duration_s >= 30);
        const myLeads = data.leads.filter((l) => l.owner_member_id === r.id);
        return {
          rep: r,
          calls: rc.length,
          connected: rcon.length,
          rate: rc.length ? Math.round((rcon.length / rc.length) * 100) : 0,
          talk: rcon.reduce((s, c) => s + c.duration_s, 0),
          hot: myLeads.filter((l) => l.temperature === "hot" && l.stage !== "Won" && l.stage !== "Lost").length,
          won: myLeads.filter((l) => l.stage === "Won" && new Date(l.updated_at) >= from).length,
        };
      })
      .sort((a, b) => b.talk - a.talk);

    // Calls per day (last 14 days)
    const days = Array.from({ length: 14 }, (_, i) => startOfDay(addDays(new Date(), i - 13)));
    const perDay = days.map((d) => {
      const dc = calls.filter((c) => c.channel === "rep_phone" && startOfDay(new Date(c.started_at)).getTime() === d.getTime());
      return {
        day: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        Connected: dc.filter((c) => c.duration_s >= 30).length,
        "Not connected": dc.filter((c) => c.duration_s < 30).length,
      };
    });

    // AI accuracy: share of fields accepted without edit
    const visibleCallIds = new Set(calls.map((c) => c.id));
    const analysed = calls.filter((c) => c.status === "done" && insightByCall.has(c.id)).length;
    const edits = data.field_edits.filter((e) => visibleCallIds.has(e.call_id)).length;
    const accuracy = analysed ? Math.max(0, 1 - edits / (analysed * INSIGHT_FIELDS_COUNT)) : 1;

    // Device sync health
    const stale = data.members.filter((x) => x.active && x.role === "rep" && (!x.last_sync_at || Date.now() - new Date(x.last_sync_at).getTime() > 4 * 3600 * 1000));

    const stageCounts = (org?.pipeline_stages ?? []).map((s) => ({ stage: s, count: leads.filter((l) => l.stage === s).length }));

    return { inRange, connected, talk, hot, overdue, dueToday, board, perDay, accuracy, analysed, stale, stageCounts, receptionist };
  }, [calls, leads, tasks, data, from, me, can.seeAllLeads, insightByCall, org]);

  const rate = m.inRange.length ? Math.round((m.connected.length / m.inRange.length) * 100) : 0;
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title={`${greeting}, ${me?.name.split(" ")[0]}`}
        description={me?.role === "rep" ? "Your calls, hot leads and follow-ups" : "Every rep's calls, hot leads and follow-ups on one screen"}
        actions={<Tabs value={range} onChange={setRange} items={[{ value: "today", label: "Today" }, { value: "7d", label: "7 days" }, { value: "30d", label: "30 days" }]} />}
      />

      {can.manageTeam && m.stale.length > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <b>{m.stale.map((s) => s.name).join(", ")}</b>: phone hasn't synced calls for over 4 hours. The app may have been killed by battery optimisation.
            <Link to="/team" className="ml-1 font-medium underline">Check devices</Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Calls" value={m.inRange.length} sub={`${m.connected.length} connected · ${rate}% connect rate`} icon={<PhoneCall className="h-4 w-4" />} tone="brand" />
        <Stat label="Talk time" value={formatTalkTime(m.talk)} sub={m.connected.length ? `avg ${Math.round(m.talk / m.connected.length / 60 * 10) / 10} min per call` : "—"} icon={<Timer className="h-4 w-4" />} />
        <Stat label="Hot leads (open)" value={m.hot.length} sub="Rated hot by AI or a rep" icon={<Flame className="h-4 w-4" />} tone="red" />
        <Stat label="Follow-ups" value={<>{m.dueToday.length}<span className="text-base font-normal text-slate-400"> today</span></>} sub={<span className={m.overdue.length ? "font-medium text-red-600" : ""}>{m.overdue.length} overdue</span>} icon={<CalendarClock className="h-4 w-4" />} tone={m.overdue.length ? "amber" : "slate"} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Calls per day" description="Last 14 days · connected = 30 seconds or more" />
          <div className="h-64 px-2 py-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.perDay} margin={{ left: -20, right: 8 }}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} interval="preserveStartEnd" />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                <Tooltip cursor={{ fill: "#f1f5f9" }} contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Bar dataKey="Connected" stackId="a" fill="#0f766e" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Not connected" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="AI call notes" description="Fields accepted without a human edit" />
          <div className="p-5">
            <div className="flex items-end gap-2">
              <span className="text-4xl font-semibold tabular-nums">{Math.round(m.accuracy * 100)}%</span>
              <Badge tone={m.accuracy >= 0.8 ? "green" : "amber"} className="mb-1.5">Target 80%+</Badge>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${m.accuracy * 100}%` }} />
            </div>
            <p className="mt-3 text-xs text-slate-500">{m.analysed} calls analysed. Every edit is stored to improve the prompts.</p>
            <div className="mt-5 space-y-2">
              {m.stageCounts.map((s) => (
                <div key={s.stage} className="flex items-center justify-between text-sm">
                  <StageBadge stage={s.stage} />
                  <span className="tabular-nums text-slate-600">{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {m.board.length > 0 && (
          <Card className="lg:col-span-2 overflow-hidden">
            <CardHeader title={<span className="flex items-center gap-1.5"><Trophy className="h-4 w-4 text-amber-500" />Leaderboard</span>} description="Ranked by talk time" />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2 font-medium">Rep</th>
                    <th className="px-3 py-2 text-right font-medium">Calls</th>
                    <th className="px-3 py-2 text-right font-medium">Connected</th>
                    <th className="px-3 py-2 text-right font-medium">Talk time</th>
                    <th className="px-3 py-2 text-right font-medium">Hot</th>
                    <th className="px-5 py-2 text-right font-medium">Won</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {m.board.map((r, i) => (
                    <tr key={r.rep.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-4 text-xs text-slate-400">{i + 1}</span>
                          <Avatar name={r.rep.name} size="sm" />
                          <span className="font-medium">{r.rep.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.calls}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.connected} <span className="text-xs text-slate-400">({r.rate}%)</span></td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatTalkTime(r.talk)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.hot}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums">{r.won}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <Card className={m.board.length ? "" : "lg:col-span-3"}>
          <CardHeader title="Follow-ups due" action={<Link to="/tasks" className="text-xs font-medium text-brand-700 hover:underline">All</Link>} />
          <ul className="divide-y divide-slate-100">
            {[...m.overdue, ...m.dueToday].slice(0, 7).map((t) => {
              const lead = t.lead_id ? leadById.get(t.lead_id) : null;
              return (
                <li key={t.id}>
                  <Link to={lead ? `/leads/${lead.id}` : "/tasks"} className="block px-5 py-2.5 hover:bg-slate-50">
                    <p className="truncate text-sm font-medium">{lead?.name ?? t.title}</p>
                    <p className="truncate text-xs text-slate-500">{t.title}</p>
                    <DueLabel iso={t.due_at} />
                  </Link>
                </li>
              );
            })}
            {!m.overdue.length && !m.dueToday.length && <EmptyState title="All caught up" description="No follow-ups due today." />}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><Flame className="h-4 w-4 text-red-500" />Hot leads</span>} action={<Link to="/leads?temp=hot" className="text-xs font-medium text-brand-700 hover:underline">View all</Link>} />
          <ul className="divide-y divide-slate-100">
            {m.hot.sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6).map((l) => (
              <li key={l.id}>
                <Link to={`/leads/${l.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{l.name} <span className="font-normal text-slate-400">· {formatPhone(l.phone)}</span></p>
                    <p className="truncate text-xs text-slate-500">{l.need ?? "—"} {l.budget && <>· {l.budget}</>}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StageBadge stage={l.stage} />
                    <span className="text-[11px] text-slate-400">{l.owner_member_id ? memberById.get(l.owner_member_id)?.name.split(" ")[0] : "Unassigned"}</span>
                  </div>
                </Link>
              </li>
            ))}
            {!m.hot.length && <EmptyState title="No hot leads yet" />}
          </ul>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-brand-600" />Latest AI call notes</span>} action={<Link to="/calls" className="text-xs font-medium text-brand-700 hover:underline">All calls</Link>} />
          <ul className="divide-y divide-slate-100">
            {calls
              .filter((c) => c.status === "done")
              .sort((a, b) => b.started_at.localeCompare(a.started_at))
              .slice(0, 6)
              .map((c) => {
                const ins = insightByCall.get(c.id);
                const lead = c.lead_id ? leadById.get(c.lead_id) : null;
                return (
                  <li key={c.id}>
                    <Link to={lead ? `/leads/${lead.id}` : "/calls"} className="block px-5 py-2.5 hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        {c.channel === "ai_receptionist" && <PhoneIncoming className="h-3.5 w-3.5 text-violet-600" />}
                        <p className="flex-1 truncate text-sm font-medium">{lead?.name ?? formatPhone(c.phone)}</p>
                        <TempBadge t={ins?.temperature} />
                        <span className="text-[11px] text-slate-400">{timeAgo(c.started_at)}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{ins?.summary}</p>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </Card>
      </div>

      {can.manageTeam && m.receptionist.length > 0 && (
        <Link to="/receptionist" className="mt-4 flex items-center gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900 hover:bg-violet-100">
          <PhoneIncoming className="h-5 w-5" />
          <span className="flex-1"><b>{m.receptionist.length}</b> missed calls were answered by the AI Receptionist in this period.</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
