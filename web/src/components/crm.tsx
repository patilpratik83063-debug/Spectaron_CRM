import { useState, type ReactNode } from "react";
import { Flame, Snowflake, ThermometerSun, Loader2, CheckCircle2, UploadCloud, AlertTriangle, PhoneMissed, Bot, Lock } from "lucide-react";
import type { CallStatus, LanguageCode, Lead, Sentiment, Temperature } from "@/lib/types";
import { Badge, Button, Dialog, Field, Input, Select } from "@/components/ui";
import { cn, formatDueLabel } from "@/lib/utils";
import { useApp } from "@/store/app";
import { toast, errorMessage } from "@/components/ui/toast";
import { useNavigate } from "react-router-dom";

export function TempBadge({ t }: { t: Temperature | null | undefined }) {
  if (!t) return <span className="text-xs text-slate-400">—</span>;
  if (t === "hot") return <Badge tone="red"><Flame className="h-3 w-3" />Hot</Badge>;
  if (t === "warm") return <Badge tone="amber"><ThermometerSun className="h-3 w-3" />Warm</Badge>;
  return <Badge tone="blue"><Snowflake className="h-3 w-3" />Cold</Badge>;
}

export function StageBadge({ stage }: { stage: string }) {
  const tone = stage === "Won" ? "green" : stage === "Lost" ? "slate" : stage === "New" ? "violet" : stage === "Interested" || stage === "Visit/Demo" ? "brand" : "blue";
  return <Badge tone={tone}>{stage}</Badge>;
}

export function SentimentBadge({ s }: { s: Sentiment | null | undefined }) {
  if (!s) return null;
  return <Badge tone={s === "positive" ? "green" : s === "negative" ? "red" : "slate"}>{s[0]!.toUpperCase() + s.slice(1)}</Badge>;
}

const LANG: Record<LanguageCode, string> = { mr: "मराठी", hi: "हिंदी", en: "English", hinglish: "Hinglish" };
export function LanguageBadge({ l }: { l: LanguageCode }) {
  return <Badge tone="violet">{LANG[l]}</Badge>;
}

export function CallStatusBadge({ status }: { status: CallStatus }) {
  switch (status) {
    case "uploaded":
      return <Badge tone="blue"><UploadCloud className="h-3 w-3" />Uploaded</Badge>;
    case "processing":
      return <Badge tone="amber"><Loader2 className="h-3 w-3 animate-spin" />Processing</Badge>;
    case "done":
      return <Badge tone="green"><CheckCircle2 className="h-3 w-3" />Done</Badge>;
    case "failed":
      return <Badge tone="red"><AlertTriangle className="h-3 w-3" />Failed</Badge>;
    case "no_recording":
      return <Badge tone="slate"><PhoneMissed className="h-3 w-3" />No recording</Badge>;
  }
}

export function ChannelBadge({ channel }: { channel: string }) {
  return channel === "ai_receptionist" ? <Badge tone="violet"><Bot className="h-3 w-3" />AI Receptionist</Badge> : null;
}

export function DueLabel({ iso, className }: { iso: string | null | undefined; className?: string }) {
  const d = formatDueLabel(iso);
  return (
    <span className={cn("text-xs", d.tone === "overdue" ? "font-medium text-red-600" : d.tone === "today" ? "font-medium text-amber-700" : d.tone === "none" ? "text-slate-400" : "text-slate-600", className)}>
      {d.label}
    </span>
  );
}

export function GrowthLock({ children, feature }: { children: ReactNode; feature: string }) {
  const { hasGrowth } = useApp();
  if (hasGrowth) return <>{children}</>;
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-500">
      <Lock className="h-3.5 w-3.5" /> {feature} is part of the Growth plan.
    </div>
  );
}

export const SOURCES = ["Manual", "Inbound call", "Facebook Lead Ads", "Website", "JustDial", "IndiaMART", "Referral", "Walk-in", "AI Receptionist", "CSV import"];

export function LeadFormDialog({ open, onClose, lead }: { open: boolean; onClose: () => void; lead?: Lead }) {
  const { createLead, updateLead, org, data, can, me } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => ({
    name: lead?.name ?? "",
    phone: lead?.phone ?? "",
    source: lead?.source ?? "Manual",
    city: lead?.city ?? "",
    need: lead?.need ?? "",
    budget: lead?.budget ?? "",
    stage: lead?.stage ?? org?.pipeline_stages[0] ?? "New",
    owner_member_id: lead?.owner_member_id ?? (me?.role === "rep" ? me.id : ""),
  }));
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.name.trim() || !form.phone.trim()) return toast.error("Name and phone are required");
    setSaving(true);
    try {
      const payload = { ...form, city: form.city || null, need: form.need || null, budget: form.budget || null, owner_member_id: form.owner_member_id || null };
      if (lead) {
        const { phone: _p, ...rest } = payload;
        void _p;
        await updateLead(lead.id, rest);
        toast("Lead updated");
      } else {
        const created = await createLead(payload);
        toast("Lead created");
        navigate(`/leads/${created.id}`);
      }
      onClose();
    } catch (e) {
      toast.error("Could not save lead", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={lead ? "Edit lead" : "New lead"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>{lead ? "Save" : "Create lead"}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *"><Input value={form.name} onChange={set("name")} autoFocus /></Field>
        <Field label="Mobile *" hint={lead ? "The phone number is the lead's identity and can't be changed. Use merge instead." : "10-digit Indian mobile"}>
          <Input value={form.phone} onChange={set("phone")} disabled={!!lead} inputMode="tel" placeholder="98XXXXXXXX" />
        </Field>
        <Field label="Stage">
          <Select value={form.stage} onChange={set("stage")}>{org?.pipeline_stages.map((s) => <option key={s}>{s}</option>)}</Select>
        </Field>
        <Field label="Source">
          <Select value={form.source} onChange={set("source")}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</Select>
        </Field>
        <Field label="Need" className="sm:col-span-2"><Input value={form.need} onChange={set("need")} placeholder="e.g. Goa family package for 4" /></Field>
        <Field label="Budget"><Input value={form.budget} onChange={set("budget")} placeholder="₹" /></Field>
        <Field label="City"><Input value={form.city} onChange={set("city")} /></Field>
        {can.seeAllLeads && (
          <Field label="Assigned rep" className="sm:col-span-2">
            <Select value={form.owner_member_id} onChange={set("owner_member_id")}>
              <option value="">Unassigned</option>
              {data.members.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
            </Select>
          </Field>
        )}
      </div>
    </Dialog>
  );
}
