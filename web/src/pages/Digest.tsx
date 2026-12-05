import { useMemo, useState } from "react";
import { Copy, Mail, Send, Clock } from "lucide-react";
import { useApp, type OrgData } from "@/store/app";
import { Button, Card, CardHeader, Field, Input, PageHeader, Select } from "@/components/ui";
import type { Organization } from "@/lib/types";
import { addDays, endOfDay, formatPhone, formatTalkTime, startOfDay, toDateInput } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

/** Builds the owner's 8 pm digest text. The production cron uses the same logic. */
export function buildDigest(org: Organization, data: OrgData, day: Date) {
  const d0 = startOfDay(day);
  const d1 = endOfDay(day);
  const tomorrow0 = startOfDay(addDays(day, 1));
  const tomorrow1 = endOfDay(addDays(day, 1));
  const inDay = (iso: string) => { const t = new Date(iso); return t >= d0 && t <= d1; };

  const calls = data.calls.filter((c) => inDay(c.started_at));
  const repCalls = calls.filter((c) => c.channel === "rep_phone");
  const connected = repCalls.filter((c) => c.duration_s >= 30);
  const talk = connected.reduce((s, c) => s + c.duration_s, 0);
  const aiCalls = calls.filter((c) => c.channel === "ai_receptionist");
  const newLeads = data.leads.filter((l) => inDay(l.created_at));
  const insights = new Map(data.call_insights.map((i) => [i.call_id, i]));
  const hotToday = [...new Map(calls.filter((c) => insights.get(c.id)?.temperature === "hot" && c.lead_id).map((c) => [c.lead_id!, c])).values()];
  const dueTomorrow = data.tasks.filter((t) => !t.done_at && new Date(t.due_at) >= tomorrow0 && new Date(t.due_at) <= tomorrow1);
  const overdue = data.tasks.filter((t) => !t.done_at && new Date(t.due_at) < d0);
  const won = data.leads.filter((l) => l.stage === "Won" && inDay(l.updated_at));
  const leadById = new Map(data.leads.map((l) => [l.id, l]));

  const reps = data.members
    .filter((m) => m.active && m.role === "rep")
    .map((m) => {
      const mc = repCalls.filter((c) => c.member_id === m.id);
      const mcon = mc.filter((c) => c.duration_s >= 30);
      return { name: m.name, calls: mc.length, connected: mcon.length, talk: mcon.reduce((s, c) => s + c.duration_s, 0) };
    })
    .sort((a, b) => b.talk - a.talk);

  const dateLabel = day.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const lines = [
    `📊 *${org.name}: daily report*`,
    dateLabel,
    "",
    `📞 Calls: *${repCalls.length}* (${connected.length} connected)`,
    `⏱️ Talk time: *${formatTalkTime(talk)}*`,
    `🆕 New leads: *${newLeads.length}*`,
    `🔥 Hot leads today: *${hotToday.length}*`,
    won.length ? `🏆 Won: *${won.length}*` : null,
    aiCalls.length ? `🤖 AI Receptionist answered: *${aiCalls.length}* missed calls` : null,
    "",
    "*Team*",
    ...reps.map((r, i) => `${i === 0 && r.talk > 0 ? "🥇" : "•"} ${r.name}: ${r.calls} calls, ${formatTalkTime(r.talk)}`),
    "",
    hotToday.length ? "*Hot leads to close*" : null,
    ...hotToday.slice(0, 5).map((c) => {
      const lead = leadById.get(c.lead_id!);
      const ins = insights.get(c.id);
      return `🔥 ${lead?.name} (${formatPhone(lead?.phone ?? "")}): ${ins?.need ?? ""}${ins?.budget ? `, ${ins.budget}` : ""}`;
    }),
    hotToday.length ? "" : null,
    `📅 Follow-ups due tomorrow: *${dueTomorrow.length}*`,
    overdue.length ? `⚠️ Overdue follow-ups: *${overdue.length}*` : null,
  ].filter((l): l is string => l !== null);

  return { text: lines.join("\n"), stats: { calls: repCalls.length, connected: connected.length, talk, newLeads: newLeads.length, hot: hotToday.length, dueTomorrow: dueTomorrow.length, overdue: overdue.length, aiCalls: aiCalls.length } };
}

export function DigestPage() {
  const { org, data, updateOrg, can } = useApp();
  const [day, setDay] = useState(toDateInput(new Date().toISOString()));
  const [hour, setHour] = useState(org?.digest_hour ?? 20);
  const [email, setEmail] = useState(org?.digest_email ?? "");

  const digest = useMemo(() => (org ? buildDigest(org, data, new Date(`${day}T12:00:00`)) : null), [org, data, day]);
  if (!org || !digest) return null;

  const renderWa = (t: string) =>
    t.split("\n").map((line, i) => (
      <p key={i} className="min-h-[1em]">
        {line.split(/(\*[^*]+\*)/g).map((part, j) => (part.startsWith("*") && part.endsWith("*") ? <b key={j}>{part.slice(1, -1)}</b> : part))}
      </p>
    ));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Owner's daily digest" description={`Sent every day at ${hour > 12 ? hour - 12 : hour} ${hour >= 12 ? "pm" : "am"} by push notification and email`} actions={<Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="h-8 w-40 text-xs" />} />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="mx-auto w-full max-w-[380px]">
          <div className="rounded-[2.2rem] border-[10px] border-slate-900 bg-slate-900 shadow-xl">
            <div className="flex items-center gap-2 rounded-t-[1.5rem] bg-[#075e54] px-4 py-3 text-white">
              <img src="/favicon.svg" className="h-8 w-8 rounded-full bg-white p-0.5" alt="" />
              <div className="leading-tight"><p className="text-sm font-medium">Spectraon</p><p className="text-[11px] text-emerald-100">Daily digest</p></div>
            </div>
            <div className="h-[560px] overflow-y-auto rounded-b-[1.5rem] bg-[#ece5dd] p-3">
              <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-white p-3 text-[13px] leading-snug text-slate-800 shadow-sm">
                {renderWa(digest.text)}
                <p className="mt-1 text-right text-[10px] text-slate-400">{hour}:00</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Calls", digest.stats.calls],
              ["Talk time", formatTalkTime(digest.stats.talk)],
              ["Hot leads", digest.stats.hot],
              ["Due tomorrow", digest.stats.dueTomorrow],
            ].map(([k, v]) => (
              <Card key={k as string} className="p-3"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 text-xl font-semibold tabular-nums">{v}</p></Card>
            ))}
          </div>
          <Card>
            <CardHeader title="Delivery" description="Push to the owner's phone plus an email copy" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Send at">
                <Select value={hour} onChange={(e) => setHour(Number(e.target.value))} disabled={!can.settings}>
                  {[18, 19, 20, 21, 22].map((h) => <option key={h} value={h}>{h - 12}:00 pm</option>)}
                </Select>
              </Field>
              <Field label="Email to"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!can.settings} /></Field>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                {can.settings && <Button size="sm" onClick={async () => { await updateOrg({ digest_hour: hour, digest_email: email || null }); toast("Digest settings saved"); }}><Clock className="h-3.5 w-3.5" />Save</Button>}
                <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(digest.text); toast("Digest copied"); }}><Copy className="h-3.5 w-3.5" />Copy text</Button>
                <Button size="sm" variant="whatsapp" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(digest.text)}`, "_blank")}><Send className="h-3.5 w-3.5" />Forward on WhatsApp</Button>
                <Button size="sm" variant="outline" onClick={() => (window.location.href = `mailto:${email}?subject=${encodeURIComponent(`${org.name}: daily report`)}&body=${encodeURIComponent(digest.text.replace(/\*/g, ""))}`)}><Mail className="h-3.5 w-3.5" />Email test</Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
