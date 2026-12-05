import { useMemo, useState } from "react";
import { Check, Minus, Plus, CreditCard, Gauge } from "lucide-react";
import { useApp } from "@/store/app";
import { repo, isDemo, type SupabaseRepo } from "@/lib/db";
import { Badge, Button, Card, CardHeader, PageHeader, Tabs } from "@/components/ui";
import { cn, currentPeriod, formatDate, formatInr, formatNumber } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";

export const PLANS = {
  starter: {
    name: "Starter",
    annual: 599,
    monthly: 799,
    features: ["CRM, pipeline & follow-ups", "Android app with recording sync", "AI call notes (2,500 min / user / month)", "Owner dashboard & 8 pm digest", "One-tap WhatsApp", "CSV import / export"],
  },
  growth: {
    name: "Growth",
    annual: 999,
    monthly: 1299,
    features: ["Everything in Starter", "Knowledge-grounded reply drafts", "Coaching tips per call", "WhatsApp reply capture", "Lead-source webhooks & Google Sheets sync", "Transcript search", "Manager role"],
  },
} as const;
const FAIR_USE_MIN = 2500;
const MIN_SEATS = 3;

export function BillingPage() {
  const { org, data, changePlan, activeMembers } = useApp();
  const sub = data.subscriptions[0];
  const [billing, setBilling] = useState<"annual" | "monthly">(sub?.billing ?? "annual");
  const [seats, setSeats] = useState(Math.max(MIN_SEATS, org?.seats ?? MIN_SEATS, activeMembers));
  const [busy, setBusy] = useState<string | null>(null);

  const period = currentPeriod();
  const usage = useMemo(() => {
    const u = data.usage_ledger.filter((x) => x.period === period);
    const asrMin = u.filter((x) => x.kind === "asr_seconds").reduce((s, x) => s + x.quantity, 0) / 60;
    const agentMin = u.filter((x) => x.kind === "agent_minutes").reduce((s, x) => s + x.quantity, 0);
    return { asrMin, agentMin };
  }, [data.usage_ledger, period]);

  if (!org) return null;
  const allowance = FAIR_USE_MIN * org.seats;
  const trialDays = Math.max(0, Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / 86400000));

  const checkout = async (plan: "starter" | "growth") => {
    setBusy(plan);
    try {
      if (!isDemo) {
        // Production: an Edge Function creates the Razorpay subscription and returns its short_url.
        const { data: res, error } = await (repo as SupabaseRepo).client.functions.invoke("razorpay-create-subscription", { body: { plan, billing, seats } });
        if (error) throw error;
        window.location.href = (res as { short_url: string }).short_url;
        return;
      }
      await new Promise((r) => setTimeout(r, 900));
      await changePlan(plan, billing, seats);
      toast(`Subscribed to ${PLANS[plan].name}: ${seats} seats, ${billing}`, { description: "Demo: Razorpay checkout skipped. A GST invoice would be emailed." });
    } catch (e) {
      toast.error("Checkout failed", errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader title="Billing" description="Prices exclude 18% GST. Billed through Razorpay with a GST invoice." />

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Current plan</p>
          <p className="mt-1 text-lg font-semibold">
            {org.plan === "trial" ? "Free trial (Growth features)" : PLANS[org.plan].name} · {org.seats} seats
            {sub && <Badge tone={sub.status === "active" ? "green" : sub.status === "trialing" ? "blue" : "red"} className="ml-2 align-middle">{sub.status}</Badge>}
          </p>
          <p className="text-sm text-slate-500">
            {org.plan === "trial" ? `${trialDays} days left · no card needed` : `${sub?.billing === "annual" ? "Annual" : "Monthly"} · renews ${formatDate(sub?.renews_at)}`}
            {sub?.razorpay_sub_id && <span className="ml-2 font-mono text-xs text-slate-400">{sub.razorpay_sub_id}</span>}
          </p>
        </div>
        <div className="w-full max-w-xs">
          <p className="mb-1 flex items-center justify-between text-xs text-slate-500"><span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5" />AI call-note minutes this month</span><span>{formatNumber(usage.asrMin)} / {formatNumber(allowance)}</span></p>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", usage.asrMin / allowance > 0.85 ? "bg-amber-500" : "bg-brand-600")} style={{ width: `${Math.min(100, (usage.asrMin / allowance) * 100)}%` }} /></div>
          <p className="mt-1 text-[11px] text-slate-400">Fair use: {formatNumber(FAIR_USE_MIN)} min per seat per month</p>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={billing} onChange={setBilling} items={[{ value: "annual", label: "Annual (save 25%)" }, { value: "monthly", label: "Monthly" }]} />
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-600">Seats</span>
          <Button size="icon" variant="outline" onClick={() => setSeats((s) => Math.max(MIN_SEATS, activeMembers, s - 1))} aria-label="Fewer seats"><Minus className="h-4 w-4" /></Button>
          <span className="w-8 text-center font-semibold tabular-nums">{seats}</span>
          <Button size="icon" variant="outline" onClick={() => setSeats((s) => s + 1)} aria-label="More seats"><Plus className="h-4 w-4" /></Button>
          <span className="text-xs text-slate-400">min {MIN_SEATS}</span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(Object.keys(PLANS) as ("starter" | "growth")[]).map((key) => {
          const p = PLANS[key];
          const per = billing === "annual" ? p.annual : p.monthly;
          const monthly = per * seats;
          const current = org.plan === key && sub?.billing === billing && org.seats === seats;
          return (
            <Card key={key} className={cn("flex flex-col p-6", key === "growth" && "border-brand-300 ring-1 ring-brand-200")}>
              <div className="flex items-center justify-between">
                <p className="text-lg font-semibold">{p.name}</p>
                {key === "growth" && <Badge tone="brand">Most popular</Badge>}
              </div>
              <p className="mt-3"><span className="text-3xl font-semibold tracking-tight">{formatInr(per)}</span><span className="text-sm text-slate-500"> / user / month</span></p>
              <p className="mt-1 text-sm text-slate-500">
                {seats} seats = {formatInr(monthly)}/month{billing === "annual" && <> · {formatInr(monthly * 12)} billed yearly</>} + GST
              </p>
              <ul className="mt-5 flex-1 space-y-2">
                {p.features.map((f) => <li key={f} className="flex gap-2 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{f}</li>)}
              </ul>
              <Button className="mt-6" variant={key === "growth" ? "primary" : "outline"} disabled={current} loading={busy === key} onClick={() => checkout(key)}>
                <CreditCard className="h-4 w-4" />{current ? "Current plan" : `Choose ${p.name}`}
              </Button>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader title="Add-ons" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-4">
            <p className="font-medium">AI Receptionist</p>
            <p className="text-sm text-slate-500">{formatInr(2999)} / org / month · 800 AI minutes · extra minutes ₹4 each</p>
            <p className="mt-2 text-xs text-slate-500">This month: {usage.agentMin.toFixed(0)} / {org.receptionist_minutes_included} min {org.receptionist_enabled ? <Badge tone="green">Active</Badge> : <Badge>Off</Badge>}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <p className="font-medium">Setup &amp; onboarding</p>
            <p className="text-sm text-slate-500">{formatInr(4999)} one-time, <b>waived on annual plans</b></p>
            <p className="mt-2 text-xs text-slate-500">On-site phone setup, knowledge base entry and team training in Marathi or Hindi.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
