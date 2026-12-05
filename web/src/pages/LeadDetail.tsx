import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Phone, MessageCircle, Pencil, Trash2, GitMerge, PhoneIncoming, PhoneOutgoing, StickyNote, ArrowRightLeft, UserCheck,
  Sparkles, Lightbulb, HelpCircle, ShieldAlert, Copy, FileText, ChevronDown, ChevronUp, Plus, Check, Bot, RotateCcw, Volume2,
} from "lucide-react";
import { useApp, useLeadTimeline } from "@/store/app";
import { isDemo, repo, type SupabaseRepo } from "@/lib/db";
import type { Activity, Call, CallInsight, InsightField, Lead, Temperature, Transcript } from "@/lib/types";
import { Avatar, Badge, Button, ButtonLink, Card, CardHeader, Dialog, EmptyState, Input, Select, Tabs, Textarea } from "@/components/ui";
import { CallStatusBadge, ChannelBadge, DueLabel, GrowthLock, LanguageBadge, LeadFormDialog, SentimentBadge, StageBadge, TempBadge } from "@/components/crm";
import { cn, formatDate, formatDuration, formatPhone, last10, telLink, timeAgo, toDateTimeInput, waLink } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";

export function LeadDetailPage() {
  const { id } = useParams();
  const app = useApp();
  const navigate = useNavigate();
  const lead = app.leads.find((l) => l.id === id);
  const timeline = useLeadTimeline(id);
  const [editing, setEditing] = useState(false);
  const [merging, setMerging] = useState(false);

  const leadCalls = useMemo(() => app.data.calls.filter((c) => c.lead_id === id).sort((a, b) => b.started_at.localeCompare(a.started_at)), [app.data.calls, id]);
  const latestInsight = useMemo(() => {
    for (const c of leadCalls) {
      const ins = app.insightByCall.get(c.id);
      if (ins) return ins;
    }
    return null;
  }, [leadCalls, app.insightByCall]);

  if (!lead) {
    return <EmptyState title="Lead not found" description="It may have been merged, deleted, or assigned to another rep." action={<Button variant="outline" onClick={() => navigate("/leads")}>Back to leads</Button>} />;
  }

  const talk = leadCalls.filter((c) => c.duration_s >= 30).reduce((s, c) => s + c.duration_s, 0);
  const rep = lead.owner_member_id ? app.memberById.get(lead.owner_member_id) : null;

  const set = async (patch: Partial<Lead>) => {
    try {
      await app.updateLead(lead.id, patch);
    } catch (e) {
      toast.error("Could not update", errorMessage(e));
    }
  };

  const del = async () => {
    if (!window.confirm(`Delete ${lead.name}? Calls stay in the call log.`)) return;
    await app.deleteLead(lead.id);
    toast("Lead deleted");
    navigate("/leads");
  };

  return (
    <div className="mx-auto max-w-7xl">
      <Link to="/leads" className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" />Leads</Link>

      <Card className="mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Avatar name={lead.name} size="lg" />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight">{lead.name}</h1>
              <p className="text-sm text-slate-500">{formatPhone(lead.phone)}{lead.city && ` · ${lead.city}`} · {lead.source}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <TempBadge t={lead.temperature} />
                <StageBadge stage={lead.stage} />
                <span className="text-xs text-slate-500">{leadCalls.length} calls · {Math.round(talk / 60)} min talk time</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={telLink(lead.phone)} variant="outline" size="sm"><Phone className="h-3.5 w-3.5" />Call</ButtonLink>
            <ButtonLink href={waLink(lead.phone, latestInsight?.suggested_message ?? "")} target="_blank" rel="noreferrer" variant="whatsapp" size="sm" onClick={() => latestInsight?.suggested_message && app.logWhatsApp(lead.id, latestInsight.suggested_message)}>
              <MessageCircle className="h-3.5 w-3.5" />WhatsApp
            </ButtonLink>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" />Edit</Button>
            {app.can.seeAllLeads && <Button variant="outline" size="sm" onClick={() => setMerging(true)}><GitMerge className="h-3.5 w-3.5" />Merge</Button>}
            {app.can.manageTeam && <Button variant="ghost" size="sm" onClick={del} className="text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></Button>}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Stage</p>
            <Select value={lead.stage} onChange={(e) => set({ stage: e.target.value })} className="h-8 text-xs">{app.org?.pipeline_stages.map((s) => <option key={s}>{s}</option>)}</Select>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Temperature</p>
            <Select value={lead.temperature ?? ""} onChange={(e) => set({ temperature: (e.target.value || null) as Temperature | null })} className="h-8 text-xs">
              <option value="">Not rated</option><option value="hot">Hot</option><option value="warm">Warm</option><option value="cold">Cold</option>
            </Select>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Assigned rep</p>
            {app.can.seeAllLeads ? (
              <Select value={lead.owner_member_id ?? ""} onChange={(e) => set({ owner_member_id: e.target.value || null })} className="h-8 text-xs">
                <option value="">Unassigned</option>
                {app.data.members.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            ) : (
              <p className="flex h-8 items-center text-sm">{rep?.name ?? "—"}</p>
            )}
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Next follow-up</p>
            <p className="flex h-8 items-center"><DueLabel iso={lead.next_follow_up_at} className="text-sm" /></p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:order-2">
          <Card>
            <CardHeader title={<span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-brand-600" />What we know</span>} description="Rolled up from the latest AI call notes" />
            <dl className="divide-y divide-slate-100 text-sm">
              <Row label="Need">{lead.need ?? "—"}</Row>
              <Row label="Budget">{lead.budget ?? "—"}</Row>
              <Row label="Next step">{latestInsight?.next_step ?? "—"}</Row>
              <Row label="Sentiment"><SentimentBadge s={latestInsight?.sentiment} /></Row>
              <Row label="Created">{formatDate(lead.created_at)}</Row>
            </dl>
            {latestInsight && (latestInsight.doubts.length > 0 || latestInsight.objections.length > 0) && (
              <div className="space-y-2 border-t border-slate-100 p-4">
                {latestInsight.doubts.map((d) => <p key={d} className="flex gap-2 text-xs text-slate-700"><HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />{d}</p>)}
                {latestInsight.objections.map((d) => <p key={d} className="flex gap-2 text-xs text-slate-700"><ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-600" />{d}</p>)}
              </div>
            )}
          </Card>
          <TasksCard lead={lead} />
        </div>

        <div className="space-y-4 lg:order-1 lg:col-span-2">
          <Composer lead={lead} />
          <div className="space-y-3">
            {timeline.length === 0 && <Card><EmptyState title="No activity yet" description="Calls from the rep's phone appear here automatically with AI notes." /></Card>}
            {timeline.map((a) => <TimelineItem key={a.id} a={a} lead={lead} />)}
          </div>
        </div>
      </div>

      {editing && <LeadFormDialog open lead={lead} onClose={() => setEditing(false)} />}
      {merging && <MergeDialog lead={lead} onClose={() => setMerging(false)} />}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 px-5 py-2.5">
      <dt className="w-20 shrink-0 text-xs text-slate-500">{label}</dt>
      <dd className="min-w-0 flex-1 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

function Composer({ lead }: { lead: Lead }) {
  const { addNote, logWhatsApp } = useApp();
  const [mode, setMode] = useState<"note" | "whatsapp">("note");
  const [text, setText] = useState("");
  const submit = async () => {
    if (!text.trim()) return;
    if (mode === "note") {
      await addNote(lead.id, text.trim());
      toast("Note added");
    } else {
      window.open(waLink(lead.phone, text.trim()), "_blank");
      await logWhatsApp(lead.id, text.trim());
    }
    setText("");
  };
  return (
    <Card className="p-3">
      <Tabs value={mode} onChange={setMode} items={[{ value: "note", label: <><StickyNote className="h-3.5 w-3.5" />Note</> }, { value: "whatsapp", label: <><MessageCircle className="h-3.5 w-3.5" />WhatsApp</> }]} />
      <Textarea value={text} onChange={(e) => setText(e.target.value)} className="mt-2 min-h-[64px]" placeholder={mode === "note" ? "Add a note for the team…" : "Type a message. It opens WhatsApp with this text; you press Send."} onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && submit()} />
      <div className="mt-2 flex justify-end">
        <Button size="sm" variant={mode === "whatsapp" ? "whatsapp" : "primary"} onClick={submit} disabled={!text.trim()}>
          {mode === "note" ? "Add note" : <><MessageCircle className="h-3.5 w-3.5" />Open in WhatsApp</>}
        </Button>
      </div>
    </Card>
  );
}

function TimelineItem({ a, lead }: { a: Activity; lead: Lead }) {
  const { data, memberById } = useApp();
  const who = a.member_id ? memberById.get(a.member_id)?.name : null;

  if (a.type === "call") {
    const call = data.calls.find((c) => c.id === a.ref_id);
    if (!call) return null;
    return <CallCard call={call} lead={lead} />;
  }
  if (a.type === "whatsapp_out" || a.type === "whatsapp_in") {
    const out = a.type === "whatsapp_out";
    return (
      <div className={cn("flex", out ? "justify-end" : "justify-start")}>
        <div className={cn("max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm", out ? "rounded-br-sm bg-[#dcf8c6] text-slate-800" : "rounded-bl-sm border border-slate-200 bg-white")}>
          <p className="mb-0.5 flex items-center gap-1 text-[11px] font-medium text-emerald-800"><MessageCircle className="h-3 w-3" />{out ? `WhatsApp sent${who ? ` by ${who}` : ""}` : `${lead.name.split(" ")[0]} replied (captured from notification)`}</p>
          <p className="whitespace-pre-wrap">{a.body}</p>
          <p className="mt-0.5 text-right text-[10px] text-slate-500">{formatDate(a.created_at, true)}</p>
        </div>
      </div>
    );
  }
  const icon = a.type === "note" ? <StickyNote className="h-3.5 w-3.5 text-amber-600" /> : a.type === "stage_change" ? <ArrowRightLeft className="h-3.5 w-3.5 text-brand-600" /> : <UserCheck className="h-3.5 w-3.5 text-violet-600" />;
  return (
    <div className={cn("flex gap-3 rounded-xl px-4 py-2.5 text-sm", a.type === "note" ? "border border-amber-200 bg-amber-50/60" : "text-slate-600")}>
      <span className="mt-0.5">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className={cn(a.type === "note" ? "whitespace-pre-wrap text-slate-800" : "text-xs")}>
          {a.type === "stage_change" ? <>Stage changed: <b>{a.body}</b></> : a.body}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-400">{who ?? "System"} · {timeAgo(a.created_at)}</p>
      </div>
    </div>
  );
}

function CallCard({ call, lead }: { call: Call; lead: Lead }) {
  const app = useApp();
  const ins = app.insightByCall.get(call.id);
  const rep = call.member_id ? app.memberById.get(call.member_id) : null;
  const isLatest = useMemo(() => {
    const latest = app.data.calls.filter((c) => c.lead_id === call.lead_id && c.status === "done").sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
    return latest?.id === call.id;
  }, [app.data.calls, call.lead_id, call.id]);
  const [open, setOpen] = useState(isLatest);
  const [transcript, setTranscript] = useState<Transcript | null | undefined>(undefined);
  const [showTranscript, setShowTranscript] = useState(false);
  const editedFields = new Set(app.data.field_edits.filter((e) => e.call_id === call.id).map((e) => e.field));
  const receptionist = call.channel === "ai_receptionist";

  useEffect(() => {
    if (showTranscript && transcript === undefined) app.loadTranscript(call.id).then(setTranscript);
  }, [showTranscript, transcript, app, call.id]);

  return (
    <Card className={cn("overflow-hidden", receptionist && "border-violet-200")}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50/60 cursor-pointer">
        <span className={cn("rounded-full p-2", receptionist ? "bg-violet-50 text-violet-600" : call.direction === "inbound" ? "bg-sky-50 text-sky-600" : "bg-brand-50 text-brand-700")}>
          {receptionist ? <Bot className="h-4 w-4" /> : call.direction === "inbound" ? <PhoneIncoming className="h-4 w-4" /> : <PhoneOutgoing className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">
            {receptionist ? "Answered by AI Receptionist" : `${call.direction === "inbound" ? "Incoming" : "Outgoing"} call${rep ? ` · ${rep.name}` : ""}`}
          </p>
          <p className="text-xs text-slate-500">{formatDate(call.started_at, true)} · {formatDuration(call.duration_s)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <ChannelBadge channel={call.channel} />
          {ins && <TempBadge t={ins.temperature} />}
          <CallStatusBadge status={call.status} />
          {ins && (open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />)}
        </div>
      </button>

      {ins && !open && <p className="line-clamp-1 border-t border-slate-100 px-4 py-2 text-xs text-slate-500">{ins.summary}</p>}
      {call.status === "failed" && (
        <div className="flex items-center justify-between gap-3 border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
          <span>AI processing failed: {call.error}</span>
          <Button size="sm" variant="outline" onClick={() => app.retryCall(call.id)}><RotateCcw className="h-3 w-3" />Retry</Button>
        </div>
      )}
      {(call.status === "processing" || call.status === "uploaded") && (
        <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">Transcribing and extracting fields… usually under 5 minutes.</div>
      )}
      {call.status === "no_recording" && (
        <div className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">Logged from the call log without a recording{call.outcome ? ` · outcome: ${call.outcome.replace("_", " ")}` : ""}.</div>
      )}

      {ins && open && (
        <div className="space-y-4 border-t border-slate-100 px-4 py-4">
          <InsightText callId={call.id} field="summary" value={ins.summary} edited={editedFields.has("summary")} className="text-sm leading-relaxed text-slate-800" multiline />

          <div className="grid gap-x-4 gap-y-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
            <FieldEdit label="Customer name" callId={call.id} field="customer_name" ins={ins} edited={editedFields} />
            <FieldEdit label="Need" callId={call.id} field="need" ins={ins} edited={editedFields} />
            <FieldEdit label="Budget" callId={call.id} field="budget" ins={ins} edited={editedFields} />
            <FieldEdit label="Next step" callId={call.id} field="next_step" ins={ins} edited={editedFields} />
            <FieldEdit label="Follow-up" callId={call.id} field="follow_up_date" ins={ins} edited={editedFields} kind="datetime" />
            <div className="grid grid-cols-2 gap-3">
              <FieldEdit label="Temperature" callId={call.id} field="temperature" ins={ins} edited={editedFields} kind="temperature" />
              <FieldEdit label="Sentiment" callId={call.id} field="sentiment" ins={ins} edited={editedFields} kind="sentiment" />
            </div>
          </div>

          {(ins.doubts.length > 0 || ins.objections.length > 0) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {ins.doubts.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-500"><HelpCircle className="h-3.5 w-3.5 text-sky-600" />Doubts</p>
                  <ul className="space-y-1">{ins.doubts.map((d) => <li key={d} className="rounded-md bg-sky-50 px-2 py-1 text-xs text-sky-900">{d}</li>)}</ul>
                </div>
              )}
              {ins.objections.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-500"><ShieldAlert className="h-3.5 w-3.5 text-orange-600" />Objections</p>
                  <ul className="space-y-1">{ins.objections.map((d) => <li key={d} className="rounded-md bg-orange-50 px-2 py-1 text-xs text-orange-900">{d}</li>)}</ul>
                </div>
              )}
            </div>
          )}

          {ins.suggested_message && <SuggestedReply call={call} ins={ins} lead={lead} edited={editedFields.has("suggested_message")} />}

          {ins.coaching_tip && (
            <GrowthLock feature="Coaching tips">
              <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="flex-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-amber-700">Coaching tip{rep ? ` for ${rep.name.split(" ")[0]}` : ""}</p>
                  <InsightText callId={call.id} field="coaching_tip" value={ins.coaching_tip} edited={editedFields.has("coaching_tip")} className="text-xs text-amber-950" multiline />
                </div>
              </div>
            </GrowthLock>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <AudioPlayer path={call.audio_path} />
            <Button size="sm" variant="ghost" onClick={() => setShowTranscript((s) => !s)}>
              <FileText className="h-3.5 w-3.5" />{showTranscript ? "Hide" : "Show"} transcript
            </Button>
            <span className="ml-auto text-[11px] text-slate-400">{ins.llm_tokens.toLocaleString("en-IN")} tokens</span>
          </div>
          {showTranscript && (
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              {transcript === undefined ? (
                <p className="text-xs text-slate-400">Loading…</p>
              ) : transcript ? (
                <>
                  <div className="mb-2 flex items-center gap-2 text-[11px] text-slate-500">
                    <LanguageBadge l={transcript.language} /> {transcript.asr_model} · {formatDuration(transcript.audio_seconds)} of speech
                  </div>
                  <div className="transcript space-y-1 text-sm">
                    {transcript.text.split("\n").map((line, i) => {
                      const [speaker, ...rest] = line.split(":");
                      const isCustomer = speaker?.trim() === "Customer";
                      return (
                        <p key={i}>
                          <span className={cn("mr-1 text-xs font-semibold", isCustomer ? "text-sky-700" : "text-brand-700")}>{speaker}:</span>
                          {rest.join(":")}
                        </p>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">Transcript not available (audio may be past retention).</p>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function SuggestedReply({ call, ins, lead, edited }: { call: Call; ins: CallInsight; lead: Lead; edited: boolean }) {
  const { logWhatsApp, editInsightField, hasGrowth } = useApp();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(ins.suggested_message ?? "");
  useEffect(() => setText(ins.suggested_message ?? ""), [ins.suggested_message]);

  const send = async () => {
    window.open(waLink(lead.phone, text), "_blank");
    await logWhatsApp(lead.id, text, call.id);
  };
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-emerald-800">
          <MessageCircle className="h-3.5 w-3.5" />Suggested WhatsApp reply {edited && <Badge tone="slate">edited</Badge>}
        </p>
        {hasGrowth && <span className="text-[10px] text-emerald-700">Grounded in your knowledge base</span>}
      </div>
      {editing ? (
        <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-[110px] bg-white" />
      ) : (
        <p className="whitespace-pre-wrap text-sm text-slate-800">{text}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="whatsapp" onClick={send}><MessageCircle className="h-3.5 w-3.5" />Send on WhatsApp</Button>
        {editing ? (
          <Button size="sm" variant="outline" onClick={async () => { await editInsightField(call.id, "suggested_message", text); setEditing(false); }}><Check className="h-3.5 w-3.5" />Save</Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" />Edit</Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(text); toast("Copied"); }}><Copy className="h-3.5 w-3.5" />Copy</Button>
      </div>
    </div>
  );
}

function FieldEdit({ label, callId, field, ins, edited, kind = "text" }: { label: string; callId: string; field: InsightField; ins: CallInsight; edited: Set<string>; kind?: "text" | "datetime" | "temperature" | "sentiment" }) {
  const { editInsightField } = useApp();
  const raw = ins[field as keyof CallInsight] as string | null;
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(kind === "datetime" ? toDateTimeInput(raw) : raw ?? "");

  const save = async (v: string) => {
    const out = v === "" ? null : kind === "datetime" ? new Date(v).toISOString() : v;
    await editInsightField(callId, field, out);
    setEditing(false);
  };

  const display = kind === "datetime" ? (raw ? formatDate(raw, true) : "—") : kind === "temperature" ? <TempBadge t={raw as Temperature} /> : kind === "sentiment" ? <SentimentBadge s={raw as CallInsight["sentiment"]} /> : raw || "—";

  return (
    <div className="min-w-0">
      <p className="mb-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">{label}{edited.has(field) && <span className="rounded bg-slate-200 px-1 text-[9px] text-slate-600">edited</span>}</p>
      {editing ? (
        kind === "temperature" || kind === "sentiment" ? (
          <Select autoFocus value={val} onChange={(e) => save(e.target.value)} onBlur={() => setEditing(false)} className="h-7 text-xs">
            {(kind === "temperature" ? ["hot", "warm", "cold"] : ["positive", "neutral", "negative"]).map((o) => <option key={o}>{o}</option>)}
          </Select>
        ) : (
          <Input autoFocus type={kind === "datetime" ? "datetime-local" : "text"} value={val} onChange={(e) => setVal(e.target.value)} onBlur={() => save(val)} onKeyDown={(e) => { if (e.key === "Enter") save(val); if (e.key === "Escape") setEditing(false); }} className="h-7 text-xs" />
        )
      ) : (
        <button onClick={() => setEditing(true)} className="group flex w-full items-start gap-1 text-left text-sm text-slate-800 cursor-text" title="Click to edit">
          <span className="min-w-0 flex-1 break-words">{display}</span>
          <Pencil className="mt-1 h-3 w-3 shrink-0 text-slate-300 opacity-0 group-hover:opacity-100" />
        </button>
      )}
    </div>
  );
}

function InsightText({ callId, field, value, edited, className, multiline }: { callId: string; field: InsightField; value: string; edited: boolean; className?: string; multiline?: boolean }) {
  const { editInsightField } = useApp();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value);
  useEffect(() => setVal(value), [value]);
  if (editing) {
    return (
      <div>
        {multiline ? <Textarea autoFocus value={val} onChange={(e) => setVal(e.target.value)} className="text-sm" /> : <Input autoFocus value={val} onChange={(e) => setVal(e.target.value)} />}
        <div className="mt-1.5 flex gap-2">
          <Button size="sm" onClick={async () => { await editInsightField(callId, field, val); setEditing(false); }}>Save</Button>
          <Button size="sm" variant="ghost" onClick={() => { setVal(value); setEditing(false); }}>Cancel</Button>
        </div>
      </div>
    );
  }
  return (
    <p onClick={() => setEditing(true)} className={cn("group cursor-text whitespace-pre-wrap", className)} title="Click to edit">
      {value}
      {edited && <span className="ml-1.5 rounded bg-slate-200 px-1 align-middle text-[9px] text-slate-600">edited</span>}
      <Pencil className="ml-1 inline h-3 w-3 text-slate-300 opacity-0 group-hover:opacity-100" />
    </p>
  );
}

function AudioPlayer({ path }: { path: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  if (!path) return null;
  if (isDemo) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs text-slate-500" title="Demo data has no real audio">
        <Volume2 className="h-3.5 w-3.5" />Recording (demo, no audio)
      </span>
    );
  }
  if (url) return <audio controls src={url} className="h-8 max-w-full" />;
  return (
    <Button
      size="sm"
      variant="outline"
      loading={loading}
      onClick={async () => {
        setLoading(true);
        const { data, error } = await (repo as SupabaseRepo).client.storage.from("call-audio").createSignedUrl(path, 3600);
        setLoading(false);
        if (error) return toast.error("Audio not available", error.message);
        setUrl(data.signedUrl);
      }}
    >
      <Volume2 className="h-3.5 w-3.5" />Play recording
    </Button>
  );
}

function TasksCard({ lead }: { lead: Lead }) {
  const app = useApp();
  const tasks = app.data.tasks.filter((t) => t.lead_id === lead.id).sort((a, b) => Number(!!a.done_at) - Number(!!b.done_at) || a.due_at.localeCompare(b.due_at));
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("Follow up call");
  const [due, setDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(11, 0, 0, 0);
    return toDateTimeInput(d.toISOString());
  });
  const add = async () => {
    await app.createTask({ lead_id: lead.id, title, due_at: new Date(due).toISOString(), assignee_id: lead.owner_member_id ?? app.me?.id ?? null, type: "follow_up" });
    setAdding(false);
    toast("Follow-up scheduled");
  };
  return (
    <Card>
      <CardHeader title="Follow-ups" action={<Button size="sm" variant="ghost" onClick={() => setAdding((a) => !a)}><Plus className="h-3.5 w-3.5" />Add</Button>} />
      {adding && (
        <div className="space-y-2 border-b border-slate-100 p-4">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
          <div className="flex gap-2"><Button size="sm" onClick={add}>Save</Button><Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button></div>
        </div>
      )}
      <ul className="divide-y divide-slate-100">
        {tasks.length === 0 && <li className="px-5 py-4 text-xs text-slate-400">No follow-ups. AI creates one after each analysed call.</li>}
        {tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3 px-5 py-2.5">
            <input type="checkbox" checked={!!t.done_at} onChange={() => app.toggleTask(t.id)} className="mt-1 accent-brand-700" />
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm", t.done_at && "text-slate-400 line-through")}>{t.title}</p>
              {t.done_at ? <span className="text-xs text-slate-400">Done {timeAgo(t.done_at)}</span> : <DueLabel iso={t.due_at} />}
              {t.assignee_id && <span className="ml-1 text-xs text-slate-400">· {app.memberById.get(t.assignee_id)?.name.split(" ")[0]}</span>}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function MergeDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { leads, mergeLeads } = useApp();
  const [q, setQ] = useState(last10(lead.phone).slice(-4));
  const [busy, setBusy] = useState(false);
  const candidates = leads.filter((l) => l.id !== lead.id && q.length >= 2 && (l.name.toLowerCase().includes(q.toLowerCase()) || l.phone.includes(q.replace(/\D/g, "") || "~"))).slice(0, 8);
  return (
    <Dialog open onClose={onClose} title={`Merge a duplicate into ${lead.name}`} description="The other lead's calls, notes and tasks move here, and then it is deleted.">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" autoFocus />
      <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
        {candidates.length === 0 && <li className="px-3 py-3 text-xs text-slate-400">No matching leads</li>}
        {candidates.map((c) => (
          <li key={c.id} className="flex items-center justify-between px-3 py-2 text-sm">
            <span>{c.name} <span className="text-xs text-slate-400">· {formatPhone(c.phone)} · {c.stage}</span></span>
            <Button size="sm" variant="outline" loading={busy} onClick={async () => { setBusy(true); try { await mergeLeads(lead.id, c.id); onClose(); } catch (e) { toast.error("Merge failed", errorMessage(e)); } finally { setBusy(false); } }}>Merge here</Button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
