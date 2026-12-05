import { useEffect, useMemo, useState } from "react";
import { Check, Minus, Plus, Gauge, ShieldCheck, Lock, FileText, Building2, Sparkles, Crown, Receipt, FlaskConical } from "lucide-react";
import { useApp } from "@/store/app";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, Tabs, Textarea } from "@/components/ui";
import { cn, currentPeriod, formatDate, formatInr, formatNumber } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";
import { CheckoutCancelled, getBillingConfig, localQuote, payForPlan, type BillingConfig } from "@/lib/razorpay";
import type { Organization, Payment } from "@/lib/types";

export const PLANS = {
  starter: {
    name: "Starter",
    annual: 599,
    monthly: 799,
    tagline: "For small teams getting started",
    features: ["CRM, pipeline & follow-ups", "Android app with recording sync", "AI call notes (2,500 min / user / month)", "Owner dashboard & 8 pm digest", "One-tap WhatsApp", "CSV import / export"],
  },
  growth: {
    name: "Growth",
    annual: 999,
    monthly: 1299,
    tagline: "For growing SMB sales teams",
    features: ["Everything in Starter", "Knowledge-grounded reply drafts", "Coaching tips on every call", "WhatsApp reply capture", "Lead-source webhooks & Google Sheets", "Transcript search", "Manager role"],
  },
} as const;
export const ENTERPRISE_FEATURES = ["Everything in Growth", "Branches, regions & team managers", "SSO: Google Workspace / SAML", "Custom roles & field-level permissions", "99.9% uptime SLA, India data residency", "API, webhooks & ERP/Tally integrations", "Dedicated success manager & on-site rollout"];
export const planPrice = (plan: Organization["plan"], billing: "annual" | "monthly" | undefined) => (plan === "starter" || plan === "growth" ? PLANS[plan][billing === "monthly" ? "monthly" : "annual"] : 0);

const FAIR_USE_MIN = 2500;
const MIN_SEATS = 3;
const SELLER = { name: "Vistaleads.ai", state: "Maharashtra", address: "Pune, Maharashtra, India", gstin: "GSTIN to be added" };
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const STATES = ["Maharashtra", "Gujarat", "Karnataka", "Goa", "Madhya Pradesh", "Delhi", "Uttar Pradesh", "Rajasthan", "Telangana", "Tamil Nadu", "West Bengal", "Other"];

export function BillingPage() {
  const app = useApp();
  const { org, data, me, activeMembers } = app;
  const sub = data.subscriptions[0];
  const [billing, setBilling] = useState<"annual" | "monthly">(sub?.billing ?? "annual");
  const [seats, setSeats] = useState(Math.max(MIN_SEATS, org?.seats ?? MIN_SEATS, activeMembers));
  const [selected, setSelected] = useState<"starter" | "growth">(org?.plan === "starter" ? "starter" : "growth");
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    getBillingConfig().then(setConfig).catch((e) => setConfigError(errorMessage(e)));
  }, []);

  const period = currentPeriod();
  const usage = useMemo(() => {
    const u = data.usage_ledger.filter((x) => x.period === period);
    return {
      asrMin: u.filter((x) => x.kind === "asr_seconds").reduce((s, x) => s + x.quantity, 0) / 60,
      agentMin: u.filter((x) => x.kind === "agent_minutes").reduce((s, x) => s + x.quantity, 0),
    };
  }, [data.usage_ledger, period]);

  if (!org || !me) return null;
  const prices = config?.prices ?? { starter: PLANS.starter, growth: PLANS.growth };
  const q = localQuote(selected, billing, seats, prices, config?.gst_rate ?? 0.18);
  const allowance = FAIR_USE_MIN * org.seats;
  const trialDays = Math.max(0, Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / 86400000));
  const maxOrder = config?.max_order_inr ?? Infinity;
  const overLimit = q.total > maxOrder;
  const monthlyQ = localQuote(selected, "monthly", seats, prices, config?.gst_rate ?? 0.18);
  const isCurrent = org.plan === selected && sub?.billing === billing && org.seats === seats && sub?.status === "active";

  const pay = async () => {
    setPaying(true);
    try {
      const receipt = await payForPlan({
        plan: selected,
        billing,
        seats,
        orgId: org.id,
        orgName: org.billing_name || org.name,
        prefill: { name: me.name, email: me.email ?? org.digest_email, contact: me.phone },
        onFailedAttempt: (reason) => toast.error("Payment attempt failed", `${reason}. You can retry in the same window.`),
      });
      await app.recordPayment(receipt);
      toast(`Payment successful: ${formatInr(receipt.total, { decimals: 2 })}`, { description: `${receipt.plan_name} · ${receipt.seats} seats activated. Invoice ${receipt.invoice_number}.` });
    } catch (e) {
      if (e instanceof CheckoutCancelled) toast("Checkout closed", { description: "No money was charged." });
      else toast.error("Payment not completed", errorMessage(e));
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Billing & plans" description="Secure payments by Razorpay · UPI, cards, netbanking · GST invoice for every payment" />

      {config?.mode === "test" && (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-sm text-sky-900">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <b>Razorpay test mode.</b> No real money moves. Pay with UPI ID <code className="rounded bg-white px-1">success@razorpay</code>, or card <code className="rounded bg-white px-1">4111 1111 1111 1111</code> with any future expiry and any CVV, then click <i>Success</i> on the test bank page.
          </div>
        </div>
      )}
      {configError && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">Billing server unreachable: {configError}. Payments are paused, but your plan is unaffected.</div>}

      <Card className="grid gap-5 p-5 md:grid-cols-[1fr_auto]">
        <div className="flex items-start gap-4">
          <span className="bg-brand-gradient flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"><Crown className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Current plan</p>
            <p className="mt-0.5 text-lg font-semibold">
              {org.plan === "trial" ? "Free trial · Growth features" : org.plan === "enterprise" ? "Enterprise" : PLANS[org.plan].name} · {org.seats} seats
              {sub && <Badge tone={sub.status === "active" ? "green" : sub.status === "trialing" ? "blue" : "red"} className="ml-2 align-middle">{sub.status}</Badge>}
            </p>
            <p className="text-sm text-slate-500">{org.plan === "trial" ? `${trialDays} days left · no card needed until you choose a plan` : `${sub?.billing === "annual" ? "Annual" : "Monthly"} · renews ${formatDate(sub?.renews_at)}`}</p>
          </div>
        </div>
        <div className="w-full md:w-72">
          <p className="mb-1.5 flex items-center justify-between text-xs text-slate-500"><span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5" />AI call-note minutes ({period})</span><span className="tabular-nums">{formatNumber(usage.asrMin)} / {formatNumber(allowance)}</span></p>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", usage.asrMin / allowance > 0.85 ? "bg-amber-500" : "bg-brand-gradient")} style={{ width: `${Math.min(100, (usage.asrMin / allowance) * 100)}%` }} /></div>
          <p className="mt-1 text-[11px] text-slate-400">Fair use: {formatNumber(FAIR_USE_MIN)} min per seat per month</p>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={billing} onChange={setBilling} items={[{ value: "annual", label: <>Annual <span className="rounded-full bg-emerald-100 px-1.5 text-[10px] font-semibold text-emerald-700">save 25%</span></> }, { value: "monthly", label: "Monthly" }]} />
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1 pl-3 text-sm shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <span className="text-slate-500">Seats</span>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setSeats((s) => Math.max(MIN_SEATS, activeMembers, s - 1))} aria-label="Fewer seats"><Minus className="h-4 w-4" /></Button>
          <input value={seats} onChange={(e) => setSeats(Math.max(1, Math.min(500, Number(e.target.value.replace(/\D/g, "")) || MIN_SEATS)))} onBlur={() => setSeats((s) => Math.max(MIN_SEATS, activeMembers, s))} className="w-10 bg-transparent text-center font-semibold tabular-nums outline-none" inputMode="numeric" aria-label="Seats" />
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setSeats((s) => Math.min(500, s + 1))} aria-label="More seats"><Plus className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {(["starter", "growth"] as const).map((key) => {
          const p = PLANS[key];
          const per = prices[key][billing];
          const on = selected === key;
          return (
            <button key={key} onClick={() => setSelected(key)} className={cn("relative flex flex-col rounded-2xl border bg-white p-6 text-left shadow-card transition-all cursor-pointer", on ? "border-brand-400 ring-4 ring-brand-500/10" : "border-slate-200/80 hover:border-slate-300")}>
              {key === "growth" && <span className="bg-brand-gradient absolute -top-2.5 right-5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">Most popular</span>}
              <div className="flex items-center justify-between">
                <p className="text-lg font-semibold">{p.name}</p>
                <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border-2", on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300")}>{on && <Check className="h-3 w-3" />}</span>
              </div>
              <p className="text-xs text-slate-500">{p.tagline}</p>
              <p className="mt-4"><span className="text-[34px] font-semibold tracking-tight">{formatInr(per)}</span><span className="text-sm text-slate-500"> /user/month</span></p>
              <p className="text-xs text-slate-500">{billing === "annual" ? "billed yearly" : "billed monthly"} · + 18% GST</p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {p.features.map((f) => <li key={f} className="flex gap-2 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{f}</li>)}
              </ul>
            </button>
          );
        })}
        <div className="relative flex flex-col overflow-hidden rounded-2xl bg-[#06123a] p-6 text-white shadow-pop">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#0d9488]/40 blur-3xl" />
          <div className="relative flex items-center gap-2"><Building2 className="h-5 w-5 text-[#6ee7c8]" /><p className="text-lg font-semibold">Enterprise</p></div>
          <p className="relative text-xs text-white/60">For large businesses, 50+ seats and multi-branch teams</p>
          <p className="relative mt-4"><span className="text-[34px] font-semibold tracking-tight">Custom</span></p>
          <p className="relative text-xs text-white/60">Volume pricing · annual contract · PO / invoice billing</p>
          <ul className="relative mt-5 flex-1 space-y-2.5">
            {ENTERPRISE_FEATURES.map((f) => <li key={f} className="flex gap-2 text-sm text-white/85"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#6ee7c8]" />{f}</li>)}
          </ul>
          <a href={`mailto:sales@vistaleads.ai?subject=${encodeURIComponent(`Enterprise plan for ${org.name}`)}&body=${encodeURIComponent(`Hi Vistaleads team,\n\nWe'd like an Enterprise quote.\nCompany: ${org.name}\nSeats needed: \nBranches/cities: \nContact: ${me.name}, ${me.phone}\n`)}`} className="relative mt-6 inline-flex h-10 items-center justify-center rounded-[10px] bg-white text-sm font-semibold text-slate-900 hover:bg-white/90">Talk to sales</a>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <GstDetails />
        <Card className="p-5">
          <p className="flex items-center gap-1.5 text-sm font-semibold"><Receipt className="h-4 w-4 text-brand-600" />Order summary</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">{q.plan_name} × {q.seats} seats × {q.months} {q.months === 1 ? "month" : "months"}</dt><dd className="tabular-nums">{formatInr(q.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">GST 18% {org.billing_state && org.billing_state !== SELLER.state ? "(IGST)" : "(CGST 9% + SGST 9%)"}</dt><dd className="tabular-nums">{formatInr(q.gst, { decimals: 2 })}</dd></div>
            {billing === "annual" && <div className="flex justify-between text-emerald-700"><dt>Setup & onboarding (₹4,999)</dt><dd>Waived</dd></div>}
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-semibold"><dt>Total today</dt><dd className="tabular-nums">{formatInr(q.total, { decimals: 2 })}</dd></div>
          </dl>
          {overLimit && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              This total is above the <b>{formatInr(maxOrder)}</b> online payment limit per transaction.
              {monthlyQ.total <= maxOrder ? <> Switch to monthly billing ({formatInr(monthlyQ.total, { decimals: 2 })}/month), or </> : " "}
              pay annually by invoice and bank transfer (NEFT/RTGS) through our sales team.
              <div className="mt-2 flex flex-wrap gap-2">
                {monthlyQ.total <= maxOrder && <Button size="sm" variant="outline" onClick={() => setBilling("monthly")}>Switch to monthly</Button>}
                <a href={`mailto:sales@vistaleads.ai?subject=${encodeURIComponent(`Invoice for ${q.plan_name} annual: ${org.name}`)}&body=${encodeURIComponent(`Please send a GST invoice for ${q.plan_name}, ${q.seats} seats, annual (₹${q.total.toLocaleString("en-IN")} incl. GST).
GSTIN: ${org.gstin ?? "-"}
`)}`} className="inline-flex h-8 items-center rounded-[10px] border border-amber-300 bg-white px-3 font-medium">Request invoice</a>
              </div>
            </div>
          )}
          <Button className="mt-5 h-11 w-full text-[15px]" onClick={pay} loading={paying} disabled={!config || isCurrent || overLimit}>
            {!paying && <Lock className="h-4 w-4" />}{isCurrent ? "This is your current plan" : `Pay ${formatInr(q.total, { decimals: 2 })} securely`}
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5" />Secured by Razorpay · PCI-DSS · UPI · Cards · Netbanking</p>
        </Card>
      </div>

      <PaymentHistory payments={data.payments} />

      <Card>
        <CardHeader title="Add-ons" />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="flex items-center gap-1.5 font-medium"><Sparkles className="h-4 w-4 text-fuchsia-600" />AI Receptionist</p>
            <p className="text-sm text-slate-500">{formatInr(2999)} / org / month · 800 AI minutes · extra minutes ₹4 each</p>
            <p className="mt-2 text-xs text-slate-500">This month: {usage.agentMin.toFixed(0)} / {org.receptionist_minutes_included} min {org.receptionist_enabled ? <Badge tone="green">Active</Badge> : <Badge>Off</Badge>}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="font-medium">Setup & onboarding</p>
            <p className="text-sm text-slate-500">{formatInr(4999)} one-time, <b>waived on annual plans</b></p>
            <p className="mt-2 text-xs text-slate-500">On-site phone setup, knowledge base entry and team training in Marathi or Hindi.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function GstDetails() {
  const { org, updateOrg } = useApp();
  const [f, setF] = useState({ billing_name: org?.billing_name ?? org?.name ?? "", gstin: org?.gstin ?? "", billing_address: org?.billing_address ?? "", billing_state: org?.billing_state ?? "Maharashtra" });
  const [saving, setSaving] = useState(false);
  const gstinOk = !f.gstin || GSTIN_RE.test(f.gstin.toUpperCase());
  const save = async () => {
    if (!gstinOk) return toast.error("Invalid GSTIN", "Format: 27ABCDE1234F1Z5");
    setSaving(true);
    try {
      await updateOrg({ billing_name: f.billing_name || null, gstin: f.gstin ? f.gstin.toUpperCase() : null, billing_address: f.billing_address || null, billing_state: f.billing_state });
      toast("Billing details saved", { description: "They'll appear on your GST invoices." });
    } catch (e) {
      toast.error("Could not save", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-1.5"><FileText className="h-4 w-4 text-brand-600" />GST invoice details</span>} description="Add your GSTIN to claim input tax credit on every invoice" />
      <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
        <Field label="Legal business name"><Input value={f.billing_name} onChange={(e) => setF({ ...f, billing_name: e.target.value })} /></Field>
        <Field label="GSTIN (optional)" hint={!gstinOk ? <span className="text-rose-600">Invalid format, e.g. 27ABCDE1234F1Z5</span> : "15 characters"}>
          <Input value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} className={cn("font-mono uppercase", !gstinOk && "border-rose-300")} placeholder="27ABCDE1234F1Z5" />
        </Field>
        <Field label="Billing address" className="sm:col-span-2"><Textarea value={f.billing_address} onChange={(e) => setF({ ...f, billing_address: e.target.value })} className="min-h-[64px]" /></Field>
        <Field label="State (place of supply)">
          <Select value={f.billing_state} onChange={(e) => setF({ ...f, billing_state: e.target.value })}>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
        </Field>
        <div className="flex items-end"><Button variant="outline" onClick={save} loading={saving}>Save details</Button></div>
      </div>
    </Card>
  );
}

function PaymentHistory({ payments }: { payments: Payment[] }) {
  const { org } = useApp();
  const list = [...payments].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Payments & invoices" description="Every successful payment, with a downloadable GST invoice" />
      {list.length === 0 ? (
        <EmptyState icon={<Receipt className="h-5 w-5" />} title="No payments yet" description="Your invoices will appear here after your first payment." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
              <tr><th className="px-5 py-2.5 font-medium">Date</th><th className="px-3 py-2.5 font-medium">Invoice</th><th className="px-3 py-2.5 font-medium">Plan</th><th className="px-3 py-2.5 font-medium">Method</th><th className="px-3 py-2.5 text-right font-medium">Amount</th><th className="px-5 py-2.5" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">{formatDate(p.created_at, true)}</td>
                  <td className="px-3 py-3 font-mono text-xs">{p.invoice_number}</td>
                  <td className="px-3 py-3 capitalize">{p.plan} · {p.seats} seats · {p.billing}</td>
                  <td className="px-3 py-3 uppercase text-slate-500">{p.method ?? "—"}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{formatInr(p.amount_paise / 100, { decimals: 2 })}</td>
                  <td className="px-5 py-3 text-right"><Button size="sm" variant="outline" onClick={() => org && openInvoice(p, org)}><FileText className="h-3.5 w-3.5" />Invoice</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function openInvoice(p: Payment, org: Organization) {
  const total = p.amount_paise / 100;
  const sub = Math.round((total / 1.18) * 100) / 100;
  const gst = Math.round((total - sub) * 100) / 100;
  const intra = !org.billing_state || org.billing_state === SELLER.state;
  const esc = (s: string | null | undefined) => (s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const inr = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(p.invoice_number)}</title>
<style>body{font-family:Inter,system-ui,sans-serif;color:#0f1222;margin:40px;font-size:13px}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{padding:10px;border-bottom:1px solid #e5e7eb;text-align:left}th{background:#f6f7fb;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#64748b}.r{text-align:right}.muted{color:#64748b}.grid{display:flex;justify-content:space-between;gap:24px;margin-top:28px}.tot td{font-weight:700;font-size:15px}.head{display:flex;justify-content:space-between;align-items:center}img{height:40px}@media print{button{display:none}}</style></head><body>
<div class="head"><div style="display:flex;gap:12px;align-items:center"><img src="${location.origin}/logo-wordmark.png" style="height:40px"><div><h1>Tax Invoice</h1><div class="muted">${esc(p.invoice_number)} · ${new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</div></div></div><button onclick="print()" style="padding:8px 16px;border-radius:8px;border:1px solid #bfd0fb;background:#eef3ff;cursor:pointer">Print / Save PDF</button></div>
<div class="grid"><div><b>From</b><br>${SELLER.name}<br><span class="muted">${SELLER.address}<br>${SELLER.gstin}</span></div><div><b>Billed to</b><br>${esc(org.billing_name || org.name)}<br><span class="muted">${esc(org.billing_address) || ""}${org.billing_address ? "<br>" : ""}${org.gstin ? "GSTIN: " + esc(org.gstin) : "GSTIN: not provided"}<br>Place of supply: ${esc(org.billing_state || "Maharashtra")}</span></div></div>
<table><thead><tr><th>Description</th><th>SAC</th><th class="r">Qty</th><th class="r">Amount</th></tr></thead><tbody>
<tr><td>Vistaleads.ai: ${esc(p.plan[0]!.toUpperCase() + p.plan.slice(1))} plan (${p.billing === "annual" ? "12 months" : "1 month"})</td><td>998315</td><td class="r">${p.seats} seats</td><td class="r">${inr(sub)}</td></tr>
${intra ? `<tr><td colspan="3" class="r muted">CGST 9%</td><td class="r">${inr(gst / 2)}</td></tr><tr><td colspan="3" class="r muted">SGST 9%</td><td class="r">${inr(gst / 2)}</td></tr>` : `<tr><td colspan="3" class="r muted">IGST 18%</td><td class="r">${inr(gst)}</td></tr>`}
<tr class="tot"><td colspan="3" class="r">Total paid</td><td class="r">${inr(total)}</td></tr></tbody></table>
<p class="muted" style="margin-top:24px">Paid via Razorpay (${esc(p.method || "online")}) · Payment ID ${esc(p.razorpay_payment_id)} · Order ${esc(p.razorpay_order_id)}</p>
<p class="muted">This is a computer-generated invoice.</p></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return toast.error("Allow pop-ups to view the invoice");
  w.document.write(html);
  w.document.close();
}
