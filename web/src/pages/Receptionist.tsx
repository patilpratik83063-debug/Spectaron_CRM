import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, PhoneForwarded, Copy, Plus, Trash2, PhoneIncoming, Flame } from "lucide-react";
import { useApp } from "@/store/app";
import { Badge, Button, Card, CardHeader, Input, PageHeader, Toggle } from "@/components/ui";
import { TempBadge } from "@/components/crm";
import { currentPeriod, formatDate, formatDuration, formatInr, formatPhone, last10 } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";

export function ReceptionistPage() {
  const app = useApp();
  const { org, data, insightByCall, leadById } = app;
  const [num, setNum] = useState({ phone: "", label: "" });
  const period = currentPeriod();

  const stats = useMemo(() => {
    const used = data.usage_ledger.filter((u) => u.period === period && u.kind === "agent_minutes").reduce((s, u) => s + u.quantity, 0);
    const calls = data.calls.filter((c) => c.channel === "ai_receptionist").sort((a, b) => b.started_at.localeCompare(a.started_at));
    const hot = calls.filter((c) => insightByCall.get(c.id)?.temperature === "hot").length;
    return { used, calls, hot };
  }, [data, period, insightByCall]);

  if (!org) return null;
  const vnum = org.virtual_number ? last10(org.virtual_number) : null;
  const included = org.receptionist_minutes_included;
  const overage = Math.max(0, stats.used - included);
  const dna = data.ignore_numbers.filter((n) => n.scope === "do_not_answer");

  const codes = vnum
    ? [
        { label: "When busy / declined", code: `**67*${vnum}#` },
        { label: "When not answered", code: `**61*${vnum}#` },
        { label: "When unreachable / switched off", code: `**62*${vnum}#` },
        { label: "Turn all forwarding off", code: "##002#" },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader
        title={<span className="flex items-center gap-2"><Bot className="h-5 w-5 text-violet-600" />AI Receptionist</span>}
        description="Answers your missed, busy and after-hours calls in Marathi, Hindi or English, qualifies the caller and puts the lead in the CRM."
        actions={<Toggle checked={org.receptionist_enabled} onChange={async (v) => { await app.updateOrg({ receptionist_enabled: v }); toast(v ? "AI Receptionist turned on" : "AI Receptionist paused"); }} label={org.receptionist_enabled ? "On" : "Off"} />}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-slate-500">Minutes this month</p><p className="mt-1 text-2xl font-semibold tabular-nums">{stats.used.toFixed(0)}<span className="text-sm font-normal text-slate-400"> / {included}</span></p><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-violet-600" style={{ width: `${Math.min(100, (stats.used / included) * 100)}%` }} /></div></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Overage</p><p className="mt-1 text-2xl font-semibold tabular-nums">{formatInr(overage * 4)}</p><p className="text-xs text-slate-400">₹4 per extra minute</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Calls answered</p><p className="mt-1 text-2xl font-semibold tabular-nums">{stats.calls.length}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Hot leads caught</p><p className="mt-1 flex items-center gap-1 text-2xl font-semibold tabular-nums"><Flame className="h-5 w-5 text-red-500" />{stats.hot}</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><PhoneForwarded className="h-4 w-4" />Call forwarding setup</span>} description={vnum ? `Your AI number: ${formatPhone(org.virtual_number!)}` : "A virtual number is assigned when the add-on is activated"} />
          <div className="space-y-2 p-5">
            <p className="text-xs text-slate-500">Dial these codes once from the owner's phone (Jio, Airtel, Vi and BSNL). Your number stays the same; only unanswered calls go to the AI.</p>
            {codes.map((c) => (
              <div key={c.code} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <div><p className="text-xs text-slate-500">{c.label}</p><p className="font-mono text-sm font-semibold">{c.code}</p></div>
                <div className="flex gap-1">
                  <a href={`tel:${encodeURIComponent(c.code)}`} className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">Dial</a>
                  <Button size="icon" variant="ghost" onClick={() => { navigator.clipboard.writeText(c.code); toast("Copied"); }} aria-label="Copy"><Copy className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            ))}
            <p className="pt-2 text-[11px] text-slate-400">Under TRAI rules the AI only answers forwarded inbound calls on the virtual number. It never calls out from your mobile number.</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Do-not-answer list" description="These callers always ring your phone normally and never reach the AI: family, vendors, your CA." />
          <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row">
            <Input placeholder="Mobile number" value={num.phone} onChange={(e) => setNum({ ...num, phone: e.target.value })} inputMode="tel" />
            <Input placeholder="Label" value={num.label} onChange={(e) => setNum({ ...num, label: e.target.value })} />
            <Button onClick={async () => { try { await app.addIgnore({ phone: num.phone, label: num.label || null, scope: "do_not_answer" }); setNum({ phone: "", label: "" }); toast("Added"); } catch (e) { toast.error("Could not add", errorMessage(e)); } }}><Plus className="h-4 w-4" />Add</Button>
          </div>
          <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
            {dna.map((n) => (
              <li key={n.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                <span className="flex-1">{formatPhone(n.phone)} {n.label && <span className="text-slate-400">· {n.label}</span>}</span>
                <Button size="icon" variant="ghost" onClick={() => app.deleteIgnore(n.id)} aria-label="Remove"><Trash2 className="h-4 w-4 text-slate-400" /></Button>
              </li>
            ))}
            {!dna.length && <li className="px-5 py-3 text-xs text-slate-400">Empty</li>}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="How the AI greets callers" description="Built from your business name and knowledge base" />
        <div className="space-y-2 p-5 text-sm">
          <p className="rounded-lg bg-violet-50 p-3 text-violet-950">🤖 “नमस्कार, {org.name} मध्ये आपले स्वागत आहे. मालक सध्या दुसऱ्या कॉलवर आहेत. मी आपली कशी मदत करू शकते?”</p>
          <p className="text-xs text-slate-500">
            It asks for the caller's need, name, budget and preferred call-back time, and answers simple questions from the {data.knowledge_base.length} entries in your <Link to="/knowledge" className="font-medium text-brand-700 hover:underline">knowledge base</Link>. For anything else it promises a call-back. Hot leads create a call-back task for the owner, due within 15 minutes.
          </p>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="Recent AI-answered calls" />
        <ul className="divide-y divide-slate-100">
          {stats.calls.slice(0, 20).map((c) => {
            const ins = insightByCall.get(c.id);
            const lead = c.lead_id ? leadById.get(c.lead_id) : null;
            return (
              <li key={c.id}>
                <Link to={lead ? `/leads/${lead.id}` : "/calls"} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50">
                  <PhoneIncoming className="mt-0.5 h-4 w-4 text-violet-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{lead?.name ?? formatPhone(c.phone)} <span className="font-normal text-slate-400">· {formatDate(c.started_at, true)} · {formatDuration(c.duration_s)}</span></p>
                    <p className="line-clamp-1 text-xs text-slate-500">{ins?.summary.replace("[AI Receptionist] ", "")}</p>
                  </div>
                  <TempBadge t={ins?.temperature} />
                </Link>
              </li>
            );
          })}
          {!stats.calls.length && <li className="px-5 py-6 text-center text-sm text-slate-400">No calls yet. Set up forwarding to start.</li>}
        </ul>
      </Card>
      {!org.receptionist_enabled && <Badge tone="amber">Paused: forwarded calls will hear a short "please call later" message.</Badge>}
    </div>
  );
}
