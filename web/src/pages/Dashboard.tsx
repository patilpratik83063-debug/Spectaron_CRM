import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  PhoneCall, Timer, Flame, CalendarClock, Sparkles, Trophy, Smartphone, ArrowRight, PhoneIncoming, Phone, MessageCircle,
  TrendingUp, TrendingDown, StickyNote, ArrowRightLeft, Bot, Target, Check,
} from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, ButtonLink, Card, CardHeader, PageHeader, Tabs, EmptyState } from "@/components/ui";
import { TempBadge } from "@/components/crm";
import { addDays, cn, endOfDay, formatDueLabel, formatTalkTime, startOfDay, telLink, timeAgo, waLink } from "@/lib/utils";
import { INSIGHT_FIELDS, type Lead } from "@/lib/types";

type Range = "today" | "7d" | "30d";
const DAYS: Record<Range, number> = { today: 1, "7d": 7, "30d": 30 };

function Sparkline({ data, color = "#1d3fa8" }: { data: number[]; color?: string }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const w = 84;
  const h = 32;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 2 - (v / max) * (h - 6)] as const);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const id = `sg${color.replace("#", "")}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Kpi({ label, value, sub, delta, series, icon, color, to }: { label: string; value: ReactNode; sub?: ReactNode; delta?: number | null; series: number[]; icon: ReactNode; color: string; to?: string }) {
  const body = (
    <Card className="group relative h-full overflow-hidden p-4 transition-shadow hover:shadow-pop">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: `${color}14`, color }}>{icon}</span>
        <p className="text-xs font-medium text-slate-500">{label}</p>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[28px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">{value}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
            {delta !== undefined && delta !== null && Number.isFinite(delta) && (
              <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-px font-semibold", delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                {delta >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {Math.abs(Math.round(delta))}%
              </span>
            )}
            <span className="text-slate-500">{sub}</span>
          </div>
        </div>
        <div className="hidden shrink-0 sm:block"><Sparkline data={series} color={color} /></div>
      </div>
    </Card>
  );
  return to ? <Link to={to} className="block h-full">{body}</Link> : body;
}

export function DashboardPage() {
  const { me, org, calls, leads, tasks, data, can, insightByCall, memberById, leadById } = useApp();
  const [range, setRange] = useState<Range>("today");

  const m = useMemo(() => {
    const now = new Date();
    const days = DAYS[range];
    const from = startOfDay(addDays(now, -(days - 1)));
    const prevFrom = startOfDay(addDays(from, -days));
    const repCalls = calls.filter((c) => c.channel === "rep_phone");
    const inR = (iso: string, a: Date, b: Date) => { const t = new Date(iso); return t >= a && t < b; };
    const cur = repCalls.filter((c) => inR(c.started_at, from, addDays(endOfDay(now), 0)));
    const prev = repCalls.filter((c) => inR(c.started_at, prevFrom, from));
    const conn = (l: typeof cur) => l.filter((c) => c.duration_s >= 30);
    const talkOf = (l: typeof cur) => conn(l).reduce((s, c) => s + c.duration_s, 0);
    const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);

    const openLeads = leads.filter((l) => l.stage !== "Won" && l.stage !== "Lost");
    const hot = openLeads.filter((l) => l.temperature === "hot");
    const myTasks = tasks.filter((t) => !t.done_at && (me?.role !== "rep" || t.assignee_id === me.id));
    const t0 = startOfDay();
    const t1 = endOfDay();
    const overdue = myTasks.filter((t) => new Date(t.due_at) < t0);
    const dueToday = myTasks.filter((t) => new Date(t.due_at) >= t0 && new Date(t.due_at) <= t1);

    // 14-day series for sparklines + chart
    const series = Array.from({ length: 14 }, (_, i) => startOfDay(addDays(now, i - 13))).map((d) => {
      const dc = repCalls.filter((c) => startOfDay(new Date(c.started_at)).getTime() === d.getTime());
      const dcon = conn(dc);
      return {
        day: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        calls: dc.length,
        connected: dcon.length,
        talk: Math.round(dcon.reduce((s, c) => s + c.duration_s, 0) / 60),
        hot: calls.filter((c) => startOfDay(new Date(c.started_at)).getTime() === d.getTime() && insightByCall.get(c.id)?.temperature === "hot").length,
      };
    });

    // Call next: score open leads by urgency
    const lastInsight = new Map<string, { summary: string; msg: string | null }>();
    for (const c of [...calls].filter((c) => c.status === "done").sort((a, b) => a.started_at.localeCompare(b.started_at))) {
      const ins = insightByCall.get(c.id);
      if (c.lead_id && ins) lastInsight.set(c.lead_id, { summary: ins.summary, msg: ins.suggested_message });
    }
    const score = (l: Lead) => {
      let s = 0;
      const due = l.next_follow_up_at ? new Date(l.next_follow_up_at) : null;
      if (due && due < t0) s += 50 + Math.min(20, (t0.getTime() - due.getTime()) / 86400000);
      else if (due && due <= t1) s += 40;
      if (l.temperature === "hot") s += 35;
      else if (l.temperature === "warm") s += 15;
      if (!due && l.stage === "New") s += 20;
      return s;
    };
    const callNext = openLeads
      .filter((l) => me?.role !== "rep" || l.owner_member_id === me.id)
      .map((l) => ({ l, s: score(l), last: lastInsight.get(l.id) }))
      .filter((x) => x.s >= 35)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6);

    // Pipeline funnel
    const stages = org?.pipeline_stages ?? [];
    const stageCounts = stages.map((s) => ({ stage: s, count: leads.filter((l) => l.stage === s).length }));
    const maxStage = Math.max(1, ...stageCounts.map((s) => s.count));
    const won = leads.filter((l) => l.stage === "Won").length;
    const closed = won + leads.filter((l) => l.stage === "Lost").length;

    // Leaderboard
    const reps = data.members.filter((x) => x.active && x.role === "rep" && (can.seeAllLeads || x.id === me?.id));
    const board = reps
      .map((r) => {
        const rc = data.calls.filter((c) => c.member_id === r.id && new Date(c.started_at) >= from);
        const rcon = conn(rc);
        const mine = data.leads.filter((l) => l.owner_member_id === r.id);
        return { rep: r, calls: rc.length, connected: rcon.length, talk: rcon.reduce((s, c) => s + c.duration_s, 0), hot: mine.filter((l) => l.temperature === "hot" && l.stage !== "Won" && l.stage !== "Lost").length, won: mine.filter((l) => l.stage === "Won").length };
      })
      .sort((a, b) => b.talk - a.talk);
    const maxTalk = Math.max(1, ...board.map((b) => b.talk));

    // AI accuracy
    const visible = new Set(calls.map((c) => c.id));
    const analysed = calls.filter((c) => c.status === "done" && insightByCall.has(c.id)).length;
    const edits = data.field_edits.filter((e) => visible.has(e.call_id)).length;
    const accuracy = analysed ? Math.max(0, 1 - edits / (analysed * INSIGHT_FIELDS.length)) : 1;

    // Activity feed
    const feed = data.activities
      .filter((a) => a.type !== "assignment" && leadById.has(a.lead_id) && (can.seeAllLeads || leadById.get(a.lead_id)?.owner_member_id === me?.id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 7);

    const stale = data.members.filter((x) => x.active && x.role === "rep" && (!x.last_sync_at || Date.now() - new Date(x.last_sync_at).getTime() > 4 * 3600 * 1000));
    const receptionist = calls.filter((c) => c.channel === "ai_receptionist" && new Date(c.started_at) >= from).length;

    return {
      cur, prev, conn: conn(cur), talk: talkOf(cur),
      dCalls: pct(cur.length, prev.length), dTalk: pct(talkOf(cur), talkOf(prev)),
      hot, overdue, dueToday, series, callNext, stageCounts, maxStage, won, closed, board, maxTalk, accuracy, analysed, feed, stale, receptionist,
    };
  }, [calls, leads, tasks, data, range, me, can.seeAllLeads, insightByCall, org, leadById]);

  const rate = m.cur.length ? Math.round((m.conn.length / m.cur.length) * 100) : 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const rangeLabel = range === "today" ? "vs yesterday" : `vs previous ${DAYS[range]} days`;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title={<>{greeting}, {me?.name.split(" ")[0]} <span className="inline-block origin-[70%_70%] animate-[wave_2s_ease-in-out_1]">👋</span></>}
        description={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) + (me?.role === "rep" ? " · your calls and follow-ups" : ` · ${org?.name}`)}
        actions={<Tabs value={range} onChange={setRange} items={[{ value: "today", label: "Today" }, { value: "7d", label: "7 days" }, { value: "30d", label: "30 days" }]} />}
      />

      {can.manageTeam && <GettingStarted />}

      {can.manageTeam && m.stale.length > 0 && (
        <Link to="/team" className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-orange-50/40 px-4 py-3 text-sm text-amber-900 hover:border-amber-300">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100"><Smartphone className="h-4 w-4" /></span>
          <span className="flex-1"><b>{m.stale.map((s) => s.name).join(", ")}</b>'s phone hasn't synced calls for 4+ hours. Battery optimisation may have stopped the app.</span>
          <span className="hidden items-center gap-1 font-medium sm:flex">Check devices <ArrowRight className="h-4 w-4" /></span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Calls" value={m.cur.length} delta={m.dCalls} sub={`${rate}% connected`} series={m.series.map((s) => s.calls)} icon={<PhoneCall className="h-4 w-4" />} color="#1d3fa8" to="/calls" />
        <Kpi label="Talk time" value={formatTalkTime(m.talk)} delta={m.dTalk} sub={rangeLabel} series={m.series.map((s) => s.talk)} icon={<Timer className="h-4 w-4" />} color="#0ea5e9" />
        <Kpi label="Hot leads open" value={m.hot.length} sub="rated hot by AI or rep" series={m.series.map((s) => s.hot)} icon={<Flame className="h-4 w-4" />} color="#e11d48" to="/leads?temp=hot" />
        <Kpi label="Follow-ups today" value={m.dueToday.length} sub={<span className={m.overdue.length ? "font-semibold text-rose-600" : ""}>{m.overdue.length} overdue</span>} series={[]} icon={<CalendarClock className="h-4 w-4" />} color="#d97706" to="/tasks" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Call activity"
            description="Last 14 days · connected = 30 seconds or more"
            action={<div className="flex items-center gap-3 text-[11px] text-slate-500"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-600" />Connected</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-sky-300" />All calls</span></div>}
          />
          <div className="h-64 px-2 pb-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={m.series} margin={{ left: -18, right: 12, top: 8 }}>
                <defs>
                  <linearGradient id="gAll" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7dd3fc" stopOpacity={0.35} /><stop offset="1" stopColor="#7dd3fc" stopOpacity={0} /></linearGradient>
                  <linearGradient id="gCon" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1d3fa8" stopOpacity={0.35} /><stop offset="1" stopColor="#1d3fa8" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#eef0f4" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} interval="preserveStartEnd" minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
                <Tooltip cursor={{ stroke: "#bfd0fb" }} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12, boxShadow: "0 12px 32px -8px rgba(30,26,77,.18)" }} />
                <Area type="monotone" dataKey="calls" name="All calls" stroke="#38bdf8" strokeWidth={2} fill="url(#gAll)" />
                <Area type="monotone" dataKey="connected" name="Connected" stroke="#1d3fa8" strokeWidth={2.25} fill="url(#gCon)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Pipeline" description={`${m.closed ? Math.round((m.won / m.closed) * 100) : 0}% win rate on closed leads`} action={<Link to="/pipeline" className="text-xs font-medium text-brand-700 hover:underline">Open</Link>} />
          <div className="space-y-2.5 px-5 pb-5">
            {m.stageCounts.map((s, i) => (
              <Link to={`/leads?stage=${encodeURIComponent(s.stage)}`} key={s.stage} className="group block">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 group-hover:text-brand-700">{s.stage}</span>
                  <span className="tabular-nums text-slate-500">{s.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn("h-full rounded-full transition-all", s.stage === "Won" ? "bg-emerald-500" : s.stage === "Lost" ? "bg-slate-300" : "")}
                    style={{ width: `${Math.max(3, (s.count / m.maxStage) * 100)}%`, ...(s.stage !== "Won" && s.stage !== "Lost" ? { background: `linear-gradient(90deg, #0ea5e9, ${["#1d4ed8", "#1d3fa8", "#0d9488", "#0ea5a4"][i % 4]})` } : {}) }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={<span className="flex items-center gap-1.5"><Target className="h-4 w-4 text-brand-600" />Call next</span>}
            description="Ranked by overdue follow-ups, AI temperature and what's due today"
            action={<Link to="/tasks" className="text-xs font-medium text-brand-700 hover:underline">All follow-ups</Link>}
          />
          {m.callNext.length === 0 ? (
            <EmptyState icon={<Sparkles className="h-5 w-5" />} title="Nothing urgent right now" description="Hot leads and due follow-ups show up here." />
          ) : (
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {m.callNext.map(({ l, last }) => {
                const due = formatDueLabel(l.next_follow_up_at);
                const owner = l.owner_member_id ? memberById.get(l.owner_member_id) : null;
                return (
                  <li key={l.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60">
                    <Avatar name={l.name} />
                    <Link to={`/leads/${l.id}`} className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900 hover:text-brand-700">{l.name}</span>
                        <TempBadge t={l.temperature} />
                        {due.tone === "overdue" && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200/70">{due.label}</span>}
                        {due.tone === "today" && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200/70">{due.label}</span>}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{last?.summary ?? l.need ?? "New lead: first call pending"}</p>
                    </Link>
                    {can.seeAllLeads && owner && <span className="hidden text-[11px] text-slate-400 md:block">{owner.name.split(" ")[0]}</span>}
                    <div className="flex shrink-0 gap-1.5">
                      <ButtonLink href={telLink(l.phone)} variant="outline" size="icon" className="h-8 w-8"><Phone className="h-3.5 w-3.5" /></ButtonLink>
                      <ButtonLink href={waLink(l.phone, last?.msg ?? "")} target="_blank" rel="noreferrer" variant="whatsapp" size="icon" className="h-8 w-8"><MessageCircle className="h-3.5 w-3.5" /></ButtonLink>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col">
          <CardHeader title={<span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-brand-600" />AI accuracy</span>} description="Fields accepted without a human edit" />
          <div className="flex items-center gap-4 px-5 pb-4">
            <div className="relative h-20 w-20 shrink-0">
              <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#eef3ff" strokeWidth="3.5" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="url(#ring)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${m.accuracy * 97.4} 97.4`} />
                <defs><linearGradient id="ring" x1="0" x2="1"><stop offset="0" stopColor="#0ea5e9" /><stop offset="0.6" stopColor="#1d3fa8" /><stop offset="1" stopColor="#10b981" /></linearGradient></defs>
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold tabular-nums">{Math.round(m.accuracy * 100)}%</span>
            </div>
            <div className="text-xs text-slate-500">
              <p><b className="text-slate-800">{m.analysed}</b> calls analysed</p>
              <p className="mt-1">Target <b className="text-slate-800">80%+</b>. Every edit trains the prompts.</p>
            </div>
          </div>
          <div className="border-t border-slate-100 px-5 pb-2 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Live activity</p>
          </div>
          <ul className="flex-1 space-y-0.5 px-3 pb-3">
            {m.feed.map((a) => {
              const lead = leadById.get(a.lead_id)!;
              const call = a.type === "call" ? data.calls.find((c) => c.id === a.ref_id) : null;
              const icon = a.type === "call" ? (call?.channel === "ai_receptionist" ? <Bot className="h-3.5 w-3.5" /> : <PhoneCall className="h-3.5 w-3.5" />) : a.type.startsWith("whatsapp") ? <MessageCircle className="h-3.5 w-3.5" /> : a.type === "note" ? <StickyNote className="h-3.5 w-3.5" /> : <ArrowRightLeft className="h-3.5 w-3.5" />;
              const tone = a.type === "call" ? "bg-brand-50 text-brand-600" : a.type.startsWith("whatsapp") ? "bg-emerald-50 text-emerald-600" : a.type === "note" ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500";
              const verb = a.type === "call" ? (call?.status === "done" ? "AI notes ready" : call?.status === "no_recording" ? "No answer" : "Call synced") : a.type === "whatsapp_out" ? "WhatsApp sent" : a.type === "whatsapp_in" ? "replied on WhatsApp" : a.type === "note" ? "Note added" : (a.body ?? "Stage changed");
              return (
                <li key={a.id}>
                  <Link to={`/leads/${lead.id}`} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-slate-50">
                    <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", tone)}>{icon}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-600"><b className="font-semibold text-slate-800">{lead.name.split(" ")[0]}</b> · {verb}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(a.created_at)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {m.board.length > 0 && (
        <Card className="mt-4 overflow-hidden">
          <CardHeader title={<span className="flex items-center gap-1.5"><Trophy className="h-4 w-4 text-amber-500" />Leaderboard</span>} description={`Ranked by talk time · ${range === "today" ? "today" : `last ${DAYS[range]} days`}`} />
          <div className="grid gap-px bg-slate-100 sm:grid-cols-2 xl:grid-cols-4">
            {m.board.map((r, i) => (
              <div key={r.rep.id} className="bg-white p-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Avatar name={r.rep.name} size="lg" />
                    <span className={cn("absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ring-2 ring-white", i === 0 ? "bg-amber-400 text-amber-950" : i === 1 ? "bg-slate-300 text-slate-800" : i === 2 ? "bg-orange-300 text-orange-950" : "bg-slate-100 text-slate-500")}>{i + 1}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{r.rep.name}</p>
                    <p className="text-xs text-slate-500">{formatTalkTime(r.talk)} talk · {r.calls} calls</p>
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="bg-brand-gradient h-full rounded-full" style={{ width: `${Math.max(4, (r.talk / m.maxTalk) * 100)}%` }} />
                </div>
                <div className="mt-3 grid grid-cols-3 text-center">
                  {[["Connected", r.connected], ["Hot", r.hot], ["Won", r.won]].map(([k, v]) => (
                    <div key={k as string}><p className="text-sm font-semibold tabular-nums">{v}</p><p className="text-[10px] uppercase tracking-wide text-slate-400">{k}</p></div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {can.manageTeam && m.receptionist > 0 && (
        <Link to="/receptionist" className="relative mt-4 flex items-center gap-3 overflow-hidden rounded-2xl p-4 text-sm text-white">
          <span className="bg-brand-gradient absolute inset-0" />
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/20"><PhoneIncoming className="h-4 w-4" /></span>
          <span className="relative flex-1"><b>{m.receptionist}</b> missed calls were answered by your AI Receptionist {range === "today" ? "today" : "in this period"}. None of those leads were lost.</span>
          <ArrowRight className="relative h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

function GettingStarted() {
  const { data, leads, org } = useApp();
  const steps = [
    { done: data.knowledge_base.length > 0, title: "Add your products & price ranges", desc: "The AI uses only these facts in WhatsApp replies. It never invents prices.", to: "/knowledge", cta: "Add products" },
    { done: leads.length > 0, title: "Add or import your leads", desc: "Import a CSV from Excel or Google Sheets, or add leads one by one.", to: "/leads", cta: "Add leads" },
    { done: data.members.filter((m) => m.active).length > 1, title: "Invite your telecallers", desc: "Share an invite code. Reps sign in with their own Google account.", to: "/team", cta: "Invite team" },
    { done: data.members.some((m) => !!m.device_id), title: "Install the phone app on reps' phones", desc: "Calls are recorded by the phone and AI notes appear here automatically.", to: "/team", cta: "Setup guide" },
    { done: org?.plan !== "trial", title: "Choose your plan", desc: "From ₹599 per user per month. Pay by UPI, card or netbanking.", to: "/billing", cta: "See plans" },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  if (doneCount === steps.length) return null;
  return (
    <Card className="mb-4 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-base font-semibold tracking-tight">Get Vistaleads.ai ready for your team</p>
          <p className="text-sm text-slate-500">{doneCount} of {steps.length} done. Most teams finish in under 30 minutes.</p>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 sm:w-56"><div className="bg-brand-gradient h-full rounded-full transition-all" style={{ width: `${Math.max(4, (doneCount / steps.length) * 100)}%` }} /></div>
      </div>
      <ol className="divide-y divide-slate-100">
        {steps.map((st, i) => (
          <li key={st.title} className="flex items-center gap-4 px-5 py-3.5">
            <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold", st.done ? "bg-accent-500 text-white" : "bg-slate-100 text-slate-500")}>{st.done ? <Check className="h-4 w-4" /> : i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium", st.done && "text-slate-400 line-through")}>{st.title}</p>
              {!st.done && <p className="text-xs text-slate-500">{st.desc}</p>}
            </div>
            {!st.done && <Link to={st.to} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[10px] border border-slate-200 bg-white px-3 text-xs font-medium hover:border-slate-300">{st.cta}<ArrowRight className="h-3.5 w-3.5" /></Link>}
          </li>
        ))}
      </ol>
    </Card>
  );
}
