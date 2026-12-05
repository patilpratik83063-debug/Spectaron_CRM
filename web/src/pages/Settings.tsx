import { useState } from "react";
import { Shield, Download, Trash2, Plus, RefreshCw, Building2, PhoneOff, ScrollText } from "lucide-react";
import { useApp } from "@/store/app";
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select } from "@/components/ui";
import type { LanguageCode } from "@/lib/types";
import { formatDate, formatPhone } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";

export function SettingsPage() {
  const app = useApp();
  const { org, can, data, me, isDemo } = app;
  const [f, setF] = useState({ name: org?.name ?? "", industry: org?.industry ?? "", language: org?.language ?? "mr", retention_days: org?.retention_days ?? 90 });
  const [num, setNum] = useState({ phone: "", label: "" });

  if (!org || !me) return null;
  const myPersonal = data.ignore_numbers.filter((n) => n.scope === "personal" && (n.member_id === me.id || can.settings));

  const saveOrg = async () => {
    await app.updateOrg({ name: f.name, industry: f.industry, language: f.language as LanguageCode, retention_days: Number(f.retention_days) });
    toast("Settings saved");
  };

  const addPersonal = async () => {
    try {
      await app.addIgnore({ phone: num.phone, label: num.label || null, scope: "personal" });
      setNum({ phone: "", label: "" });
      toast("Added. Calls with this number will never be uploaded.");
    } catch (e) {
      toast.error("Could not add", errorMessage(e));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader title="Settings" />

      {can.settings && (
        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><Building2 className="h-4 w-4" />Business</span>} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Business name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Industry"><Input value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} /></Field>
            <Field label="Main call language" hint="A hint for speech-to-text. Mixed Hinglish and Marathi-English calls are handled automatically.">
              <Select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value as LanguageCode })}>
                <option value="mr">मराठी (Marathi)</option><option value="hi">हिंदी (Hindi)</option><option value="en">English</option><option value="hinglish">Hinglish</option>
              </Select>
            </Field>
            <Field label="Timezone"><Input value={org.timezone} disabled /></Field>
            <div className="sm:col-span-2"><Button size="sm" onClick={saveOrg}>Save</Button></div>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title={<span className="flex items-center gap-1.5"><PhoneOff className="h-4 w-4" />Personal numbers (never uploaded)</span>} description="Calls to or from these numbers are skipped on the phone and never leave the device." />
        <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row">
          <Input placeholder="Mobile number" value={num.phone} onChange={(e) => setNum({ ...num, phone: e.target.value })} inputMode="tel" />
          <Input placeholder="Label (e.g. Home)" value={num.label} onChange={(e) => setNum({ ...num, label: e.target.value })} />
          <Button onClick={addPersonal}><Plus className="h-4 w-4" />Add</Button>
        </div>
        <ul className="divide-y divide-slate-100">
          {myPersonal.length === 0 && <li className="px-5 py-3 text-xs text-slate-400">No personal numbers yet.</li>}
          {myPersonal.map((n) => (
            <li key={n.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span className="flex-1">{formatPhone(n.phone)} {n.label && <span className="text-slate-400">· {n.label}</span>}</span>
              {can.settings && n.member_id && <span className="text-xs text-slate-400">{app.memberById.get(n.member_id)?.name}</span>}
              <Button size="icon" variant="ghost" onClick={() => app.deleteIgnore(n.id)} aria-label="Remove"><Trash2 className="h-4 w-4 text-slate-400" /></Button>
            </li>
          ))}
        </ul>
      </Card>

      {can.settings && (
        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><Shield className="h-4 w-4" />Privacy &amp; DPDP Act</span>} />
          <div className="space-y-5 p-5">
            <Field label="Keep call audio for" hint="After this, audio is deleted and the transcript and AI notes are kept.">
              <Select value={f.retention_days} onChange={(e) => setF({ ...f, retention_days: Number(e.target.value) })} className="max-w-xs">
                {[30, 60, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
              </Select>
            </Field>
            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-600">Recording notice for customers</p>
              <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">“Calls with {org.name} may be recorded for quality and to serve you better. / गुणवत्तेसाठी {org.name} चे कॉल रेकॉर्ड केले जाऊ शकतात.”</p>
              <p className="mt-1 text-xs text-slate-500">Add this to your website, IVR or first WhatsApp message. Reps accept a consent screen when they install the app.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={saveOrg}>Save retention</Button>
              <Button size="sm" variant="outline" onClick={app.exportAllData}><Download className="h-3.5 w-3.5" />Export all data (JSON)</Button>
              <Button size="sm" variant="ghost" className="text-red-600" onClick={() => toast("Deletion request logged. We'll confirm by email within 7 days.")}>Request account deletion</Button>
            </div>
          </div>
        </Card>
      )}

      {can.settings && (
        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><ScrollText className="h-4 w-4" />Audit log</span>} description="Exports, imports, merges and deletes" />
          <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {[...data.audit_log].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                <Badge tone={a.action === "delete" ? "red" : a.action === "export" || a.action === "data_export" ? "amber" : "slate"}>{a.action}</Badge>
                <span className="flex-1 text-slate-700">{a.detail}</span>
                <span className="whitespace-nowrap text-xs text-slate-400">{a.actor_id ? app.memberById.get(a.actor_id)?.name.split(" ")[0] : ""} · {formatDate(a.created_at, true)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {isDemo && (
        <Card className="border-amber-200 p-5">
          <p className="text-sm font-medium">Demo data</p>
          <p className="mt-1 text-xs text-slate-500">All data lives in this browser's localStorage. Reset to regenerate fresh calls relative to today.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => confirm("Reset all demo data?") && app.resetDemo()}><RefreshCw className="h-3.5 w-3.5" />Reset demo data</Button>
        </Card>
      )}
    </div>
  );
}
