import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, RotateCcw, PhoneIncoming, PhoneOutgoing, Bot, FileSearch, PhoneCall } from "lucide-react";
import { useApp } from "@/store/app";
import { Button, Card, EmptyState, Input, PageHeader, Select, Tabs } from "@/components/ui";
import { CallStatusBadge, ChannelBadge, GrowthLock, LanguageBadge, TempBadge } from "@/components/crm";
import { formatDate, formatDuration, formatPhone, startOfDay, addDays, cn } from "@/lib/utils";
import type { Transcript } from "@/lib/types";
import { toast, errorMessage } from "@/components/ui/toast";

export function CallsPage() {
  const app = useApp();
  const { calls, leadById, memberById, insightByCall, can, data } = app;
  const [tab, setTab] = useState<"log" | "search">("log");
  const [status, setStatus] = useState("");
  const [rep, setRep] = useState("");
  const [channel, setChannel] = useState("");
  const [range, setRange] = useState("7");

  const filtered = useMemo(() => {
    const from = range === "all" ? new Date(0) : startOfDay(addDays(new Date(), -Number(range) + 1));
    return calls
      .filter((c) => new Date(c.started_at) >= from && (!status || c.status === status) && (!rep || c.member_id === rep) && (!channel || c.channel === channel))
      .sort((a, b) => b.started_at.localeCompare(a.started_at))
      .slice(0, 300);
  }, [calls, status, rep, channel, range]);

  const counts = useMemo(() => {
    const c = { processing: 0, failed: 0 };
    for (const x of calls) {
      if (x.status === "processing" || x.status === "uploaded") c.processing++;
      if (x.status === "failed") c.failed++;
    }
    return c;
  }, [calls]);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Calls"
        description={`Synced from reps' phones${counts.processing ? ` · ${counts.processing} processing` : ""}${counts.failed ? ` · ${counts.failed} failed` : ""}`}
        actions={<Tabs value={tab} onChange={setTab} items={[{ value: "log", label: <><PhoneCall className="h-3.5 w-3.5" />Call log</> }, { value: "search", label: <><FileSearch className="h-3.5 w-3.5" />Search transcripts</> }]} />}
      />

      {tab === "search" ? (
        <GrowthLock feature="Transcript search"><TranscriptSearch /></GrowthLock>
      ) : (
        <>
          <Card className="mb-3 grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
            <Select value={range} onChange={(e) => setRange(e.target.value)}>
              <option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="all">All time</option>
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option><option value="done">Done</option><option value="processing">Processing</option><option value="uploaded">Uploaded</option><option value="failed">Failed</option><option value="no_recording">No recording</option>
            </Select>
            {can.seeAllLeads ? (
              <Select value={rep} onChange={(e) => setRep(e.target.value)}>
                <option value="">All reps</option>
                {data.members.filter((m) => m.role !== "manager").map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            ) : <div />}
            <Select value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="">All channels</option><option value="rep_phone">Rep phone</option><option value="ai_receptionist">AI Receptionist</option>
            </Select>
          </Card>
          <Card className="overflow-hidden">
            {filtered.length === 0 ? (
              <EmptyState icon={<PhoneCall className="h-5 w-5" />} title="No calls" description="Calls appear here once the Android app syncs a recording. Try “Simulate a rep call”." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const lead = c.lead_id ? leadById.get(c.lead_id) : null;
                  const ins = insightByCall.get(c.id);
                  const member = c.member_id ? memberById.get(c.member_id) : null;
                  return (
                    <li key={c.id} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50/60">
                      <span className={cn("mt-0.5 rounded-full p-1.5", c.channel === "ai_receptionist" ? "bg-violet-50 text-violet-600" : c.direction === "inbound" ? "bg-sky-50 text-sky-600" : "bg-brand-50 text-brand-700")}>
                        {c.channel === "ai_receptionist" ? <Bot className="h-3.5 w-3.5" /> : c.direction === "inbound" ? <PhoneIncoming className="h-3.5 w-3.5" /> : <PhoneOutgoing className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {lead ? <Link to={`/leads/${lead.id}`} className="text-sm font-medium hover:text-brand-700">{lead.name}</Link> : <span className="text-sm font-medium">{formatPhone(c.phone)}</span>}
                          <ChannelBadge channel={c.channel} />
                          {ins && <TempBadge t={ins.temperature} />}
                        </div>
                        <p className="text-xs text-slate-500">
                          {member ? member.name : c.channel === "ai_receptionist" ? "AI" : "—"} · {formatDate(c.started_at, true)} · {formatDuration(c.duration_s)}
                        </p>
                        {ins && <p className="mt-1 line-clamp-2 text-xs text-slate-600">{ins.summary}</p>}
                        {c.status === "failed" && <p className="mt-1 text-xs text-red-600">{c.error}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <CallStatusBadge status={c.status} />
                        {c.status === "failed" && (
                          <Button size="sm" variant="outline" onClick={async () => { try { await app.retryCall(c.id); } catch (e) { toast.error("Retry failed", errorMessage(e)); } }}>
                            <RotateCcw className="h-3 w-3" />Retry
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function TranscriptSearch() {
  const { searchTranscripts, data, leadById, calls } = useApp();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Transcript[] | null>(null);
  const [busy, setBusy] = useState(false);
  const visible = useMemo(() => new Set(calls.map((c) => c.id)), [calls]);

  const run = async () => {
    setBusy(true);
    try {
      setResults((await searchTranscripts(q)).filter((t) => visible.has(t.call_id)));
    } finally {
      setBusy(false);
    }
  };

  const snippet = (text: string) => {
    const i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return text.slice(0, 160);
    const start = Math.max(0, i - 60);
    const end = Math.min(text.length, i + q.length + 80);
    return (
      <>
        {start > 0 && "…"}{text.slice(start, i)}
        <mark className="rounded bg-amber-200 px-0.5">{text.slice(i, i + q.length)}</mark>
        {text.slice(i + q.length, end)}{end < text.length && "…"}
      </>
    );
  };

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); run(); }} className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search what customers said: “गोवा”, “refund”, “discount”, “Shirdi”…" className="pl-9" />
        </div>
        <Button type="submit" loading={busy} disabled={q.trim().length < 2}>Search</Button>
      </form>
      {results && (
        <Card className="overflow-hidden">
          {results.length === 0 ? <EmptyState title="No matches" /> : (
            <ul className="divide-y divide-slate-100">
              {results.slice(0, 100).map((t) => {
                const call = data.calls.find((c) => c.id === t.call_id);
                const lead = call?.lead_id ? leadById.get(call.lead_id) : null;
                return (
                  <li key={t.id} className="px-4 py-3">
                    <div className="mb-1 flex items-center gap-2">
                      {lead ? <Link to={`/leads/${lead.id}`} className="text-sm font-medium hover:text-brand-700">{lead.name}</Link> : <span className="text-sm">Unknown</span>}
                      <LanguageBadge l={t.language} />
                      {call && <span className="text-xs text-slate-400">{formatDate(call.started_at, true)}</span>}
                    </div>
                    <p className="transcript text-sm text-slate-700">{snippet(t.text)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
