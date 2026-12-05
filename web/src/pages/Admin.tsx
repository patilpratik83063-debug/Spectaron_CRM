import { useEffect, useMemo, useState } from "react";
import { ShieldCheck, AlertTriangle } from "lucide-react";
import { useApp, type AdminSnapshot } from "@/store/app";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Stat } from "@/components/ui";
import { currentPeriod, formatDate, formatInr, formatNumber } from "@/lib/utils";
import { PLANS } from "./Billing";

/** Internal admin panel (F4): tenants, usage, cost per tenant, failed jobs. */
export function AdminPage() {
  const { loadAdmin, can } = useApp();
  const [snap, setSnap] = useState<AdminSnapshot | null>(null);
  const period = currentPeriod();

  useEffect(() => {
    if (can.platformAdmin) loadAdmin().then(setSnap);
  }, [can.platformAdmin, loadAdmin]);

  const rows = useMemo(() => {
    if (!snap) return [];
    return snap.organizations.map((o) => {
      const usage = snap.usage.filter((u) => u.org_id === o.id && u.period === period);
      const sum = (k: string) => usage.filter((u) => u.kind === k).reduce((s, u) => s + u.quantity, 0);
      const cost = usage.reduce((s, u) => s + u.cost_inr, 0);
      const sub = snap.subscriptions.find((s) => s.org_id === o.id);
      const members = snap.members.filter((m) => m.org_id === o.id && m.active).length;
      const perSeat = o.plan === "trial" ? 0 : sub?.billing === "monthly" ? PLANS[o.plan].monthly : PLANS[o.plan].annual;
      const revenue = perSeat * o.seats + (o.receptionist_enabled && o.plan !== "trial" ? 2999 : 0);
      const gateway = revenue * 0.02;
      const totalCost = cost + gateway;
      return { o, sub, members, asrMin: sum("asr_seconds") / 60, tokens: sum("llm_tokens"), agentMin: sum("agent_minutes"), cost: totalCost, revenue, margin: revenue ? (revenue - totalCost) / revenue : null };
    }).sort((a, b) => b.revenue - a.revenue);
  }, [snap, period]);

  if (!can.platformAdmin) return <EmptyState title="Not authorised" description="This page is for Spectraon staff only." />;
  if (!snap) return <p className="text-sm text-slate-500">Loading…</p>;

  const mrr = rows.reduce((s, r) => s + r.revenue, 0);
  const cost = rows.reduce((s, r) => s + r.cost, 0);
  const seats = rows.reduce((s, r) => s + (r.o.plan === "trial" ? 0 : r.o.seats), 0);

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand-700" />Internal admin</span>} description={`All tenants · usage for ${period} · variable costs only`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Tenants" value={rows.length} sub={`${rows.filter((r) => r.o.plan === "trial").length} on trial`} />
        <Stat label="Paid seats" value={seats} sub="Target: 100 in 90 days" />
        <Stat label="MRR" value={formatInr(mrr)} />
        <Stat label="Variable cost" value={formatInr(cost)} sub="ASR + LLM + agent + gateway" />
        <Stat label="Gross margin" value={mrr ? `${Math.round(((mrr - cost) / mrr) * 100)}%` : "—"} sub="Target 65%+" tone={mrr && (mrr - cost) / mrr >= 0.65 ? "green" : "amber"} />
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Tenants" description="Cost per tenant from usage_ledger. Review weekly." />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Organization</th>
                <th className="px-3 py-2.5 font-medium">Plan</th>
                <th className="px-3 py-2.5 text-right font-medium">Seats</th>
                <th className="px-3 py-2.5 text-right font-medium">ASR min</th>
                <th className="px-3 py-2.5 text-right font-medium">LLM tokens</th>
                <th className="px-3 py-2.5 text-right font-medium">Agent min</th>
                <th className="px-3 py-2.5 text-right font-medium">Cost</th>
                <th className="px-3 py-2.5 text-right font-medium">Revenue</th>
                <th className="px-4 py-2.5 text-right font-medium">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.o.id}>
                  <td className="px-4 py-2.5"><p className="font-medium">{r.o.name}</p><p className="text-xs text-slate-500">{r.o.industry} · since {formatDate(r.o.created_at)}</p></td>
                  <td className="px-3 py-2.5"><Badge tone={r.o.plan === "trial" ? "blue" : r.o.plan === "growth" ? "brand" : "slate"}>{r.o.plan}</Badge> {r.o.receptionist_enabled && <Badge tone="violet">AI rec.</Badge>}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.members}/{r.o.seats}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(r.asrMin)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{(r.tokens / 1e6).toFixed(2)}M</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(r.agentMin)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatInr(r.cost)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatInr(r.revenue)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.margin === null ? "—" : <span className={r.margin >= 0.65 ? "text-emerald-700" : "text-amber-700"}>{Math.round(r.margin * 100)}%</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title={<span className="flex items-center gap-1.5"><AlertTriangle className="h-4 w-4 text-red-500" />Failed jobs</span>} description="Calls that failed AI processing after one retry. Fix, then re-queue." />
        <ul className="divide-y divide-slate-100">
          {snap.failed.length === 0 && <li className="px-5 py-4 text-sm text-slate-400">No failed jobs 🎉</li>}
          {snap.failed.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span className="w-48 truncate font-medium">{snap.organizations.find((o) => o.id === c.org_id)?.name}</span>
              <span className="flex-1 text-red-600">{c.error}</span>
              <span className="text-xs text-slate-400">{formatDate(c.started_at, true)}</span>
              <code className="text-[11px] text-slate-400">{c.id.slice(-8)}</code>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
