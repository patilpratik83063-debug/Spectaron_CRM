import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, Upload, Download, Search, Users, Copy, X, FileDown } from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, Badge, Button, Card, Dialog, EmptyState, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { DueLabel, LeadFormDialog, SOURCES, StageBadge, TempBadge } from "@/components/crm";
import { addDays, downloadFile, endOfDay, formatPhone, last10, startOfDay, timeAgo, cn, groupBy } from "@/lib/utils";
import { parseLeadCsv, SAMPLE_CSV, type ImportRow } from "@/lib/csv";
import { toast, errorMessage } from "@/components/ui/toast";
import type { Lead } from "@/lib/types";

export function LeadsPage() {
  const app = useApp();
  const { leads, org, data, can, memberById } = app;
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showNew, setShowNew] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showDupes, setShowDupes] = useState(false);

  const f = {
    temp: params.get("temp") ?? "",
    rep: params.get("rep") ?? "",
    stage: params.get("stage") ?? "",
    due: params.get("due") ?? "",
    source: params.get("source") ?? "",
  };
  const setF = (k: keyof typeof f, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const activeFilters = Object.values(f).filter(Boolean).length;

  const segments = useMemo((): { label: string; count: number; params: Record<string, string>; dot: string; match: () => boolean }[] => {
    const t0 = startOfDay();
    const t1 = endOfDay();
    const only = (k: string, v: string) => () => activeFilters === 1 && params.get(k) === v;
    return [
      { label: "All leads", count: leads.length, params: {}, dot: "bg-slate-400", match: () => activeFilters === 0 },
      { label: "Hot", count: leads.filter((l) => l.temperature === "hot").length, params: { temp: "hot" }, dot: "bg-rose-500", match: only("temp", "hot") },
      { label: "Overdue", count: leads.filter((l) => l.next_follow_up_at && new Date(l.next_follow_up_at) < t0).length, params: { due: "overdue" }, dot: "bg-amber-500", match: only("due", "overdue") },
      { label: "Due today", count: leads.filter((l) => l.next_follow_up_at && new Date(l.next_follow_up_at) >= t0 && new Date(l.next_follow_up_at) <= t1).length, params: { due: "today" }, dot: "bg-sky-500", match: only("due", "today") },
      { label: "New", count: leads.filter((l) => l.stage === (org?.pipeline_stages[0] ?? "New")).length, params: { stage: org?.pipeline_stages[0] ?? "New" }, dot: "bg-fuchsia-500", match: only("stage", org?.pipeline_stages[0] ?? "New") },
      ...(can.seeAllLeads ? [{ label: "Unassigned", count: leads.filter((l) => !l.owner_member_id).length, params: { rep: "none" }, dot: "bg-slate-300", match: only("rep", "none") }] : []),
    ];
  }, [leads, params, activeFilters, org, can.seeAllLeads]);

  const filtered = useMemo(() => {
    const t0 = startOfDay();
    const t1 = endOfDay();
    const week = endOfDay(addDays(new Date(), 7));
    const query = q.trim().toLowerCase();
    const qDigits = query.replace(/\D/g, "");
    return leads
      .filter((l) => {
        if (query && !(l.name.toLowerCase().includes(query) || (qDigits.length >= 3 && l.phone.includes(qDigits)) || (l.need ?? "").toLowerCase().includes(query) || (l.city ?? "").toLowerCase().includes(query))) return false;
        if (f.temp && (f.temp === "none" ? l.temperature !== null : l.temperature !== f.temp)) return false;
        if (f.rep && (f.rep === "none" ? l.owner_member_id !== null : l.owner_member_id !== f.rep)) return false;
        if (f.stage && l.stage !== f.stage) return false;
        if (f.source && l.source !== f.source) return false;
        if (f.due) {
          const d = l.next_follow_up_at ? new Date(l.next_follow_up_at) : null;
          if (f.due === "overdue" && !(d && d < t0)) return false;
          if (f.due === "today" && !(d && d >= t0 && d <= t1)) return false;
          if (f.due === "week" && !(d && d >= t0 && d <= week)) return false;
          if (f.due === "none" && d) return false;
        }
        return true;
      })
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [leads, q, f.temp, f.rep, f.stage, f.source, f.due]);

  const lastSummary = useMemo(() => {
    const map = new Map<string, string>();
    const sorted = [...data.calls].filter((c) => c.status === "done").sort((a, b) => a.started_at.localeCompare(b.started_at));
    for (const c of sorted) {
      const ins = app.insightByCall.get(c.id);
      if (c.lead_id && ins) map.set(c.lead_id, ins.summary);
    }
    return map;
  }, [data.calls, app.insightByCall]);

  const dupeGroups = useMemo(() => Object.values(groupBy(leads, (l) => last10(l.phone))).filter((g) => g.length > 1), [leads]);

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allSelected = filtered.length > 0 && filtered.every((l) => selected.has(l.id));
  const selectedLeads = filtered.filter((l) => selected.has(l.id));

  const bulkAssign = async (memberId: string) => {
    if (!memberId) return;
    await app.assignLeads([...selected], memberId === "none" ? null : memberId);
    setSelected(new Set());
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Leads"
        description={`${filtered.length} of ${leads.length} leads${can.seeAllLeads ? "" : " assigned to you"}`}
        actions={
          <>
            {dupeGroups.length > 0 && can.seeAllLeads && (
              <Button variant="outline" size="sm" onClick={() => setShowDupes(true)}><Copy className="h-3.5 w-3.5" />Duplicates <Badge tone="amber">{dupeGroups.length}</Badge></Button>
            )}
            {can.seeAllLeads && <Button variant="outline" size="sm" onClick={() => setShowImport(true)}><Upload className="h-3.5 w-3.5" />Import CSV</Button>}
            <Button variant="outline" size="sm" onClick={() => app.exportLeads(filtered)}><Download className="h-3.5 w-3.5" />Export</Button>
            <Button size="sm" onClick={() => setShowNew(true)}><Plus className="h-3.5 w-3.5" />New lead</Button>
          </>
        }
      />

      <div className="mb-3 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {segments.map((sg) => {
          const on = sg.match();
          return (
            <button key={sg.label} onClick={() => setParams(on ? {} : sg.params, { replace: true })} className={cn("flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer", on ? "border-brand-300 bg-brand-50 text-brand-800 shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300")}>
              <span className={cn("h-1.5 w-1.5 rounded-full", sg.dot)} />{sg.label}<span className={cn("rounded-full px-1.5 text-[10px] tabular-nums", on ? "bg-brand-100" : "bg-slate-100")}>{sg.count}</span>
            </button>
          );
        })}
      </div>

      <Card className="mb-3 p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, need, city…" className="pl-9" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:flex">
            <Select value={f.temp} onChange={(e) => setF("temp", e.target.value)} className="lg:w-32">
              <option value="">All temps</option>
              <option value="hot">Hot</option>
              <option value="warm">Warm</option>
              <option value="cold">Cold</option>
              <option value="none">Not rated</option>
            </Select>
            {can.seeAllLeads && (
              <Select value={f.rep} onChange={(e) => setF("rep", e.target.value)} className="lg:w-40">
                <option value="">All reps</option>
                {data.members.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                <option value="none">Unassigned</option>
              </Select>
            )}
            <Select value={f.stage} onChange={(e) => setF("stage", e.target.value)} className="lg:w-36">
              <option value="">All stages</option>
              {org?.pipeline_stages.map((s) => <option key={s}>{s}</option>)}
            </Select>
            <Select value={f.due} onChange={(e) => setF("due", e.target.value)} className="lg:w-40">
              <option value="">Any follow-up</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due today</option>
              <option value="week">Next 7 days</option>
              <option value="none">No follow-up</option>
            </Select>
            <Select value={f.source} onChange={(e) => setF("source", e.target.value)} className="lg:w-40">
              <option value="">All sources</option>
              {SOURCES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          </div>
          {activeFilters > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setParams({}, { replace: true })}><X className="h-3.5 w-3.5" />Clear</Button>
          )}
        </div>
      </Card>

      {selected.size > 0 && (
        <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-sm">
          <span className="font-medium text-brand-900">{selected.size} selected</span>
          {can.seeAllLeads && (
            <Select value="" onChange={(e) => bulkAssign(e.target.value)} className="h-8 w-48 text-xs">
              <option value="">Assign to…</option>
              {data.members.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              <option value="none">Unassigned</option>
            </Select>
          )}
          <Button size="sm" variant="outline" onClick={() => app.exportLeads(selectedLeads)}><Download className="h-3.5 w-3.5" />Export selected</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
        </div>
      )}

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={<Users className="h-5 w-5" />} title="No leads match" description="Change the filters, add a lead, or import a CSV." action={<Button size="sm" onClick={() => setShowNew(true)}><Plus className="h-3.5 w-3.5" />New lead</Button>} />
        ) : (
          <>
            {/* Mobile cards */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {filtered.map((l) => (
                <li key={l.id}>
                  <Link to={`/leads/${l.id}`} className="block px-4 py-3 active:bg-slate-50">
                    <div className="flex items-center gap-2">
                      <p className="flex-1 truncate text-sm font-medium">{l.name}</p>
                      <TempBadge t={l.temperature} />
                    </div>
                    <p className="text-xs text-slate-500">{formatPhone(l.phone)} · {l.need ?? "No need captured yet"}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <StageBadge stage={l.stage} />
                      <DueLabel iso={l.next_follow_up_at} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                  <tr>
                    <th className="w-10 px-4 py-2.5"><input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(filtered.map((l) => l.id)))} className="accent-brand-700" /></th>
                    <th className="px-2 py-2.5 font-medium">Lead</th>
                    <th className="px-3 py-2.5 font-medium">Stage</th>
                    <th className="px-3 py-2.5 font-medium">Temp</th>
                    <th className="px-3 py-2.5 font-medium">Last AI summary</th>
                    {can.seeAllLeads && <th className="px-3 py-2.5 font-medium">Rep</th>}
                    <th className="px-3 py-2.5 font-medium">Follow-up</th>
                    <th className="px-4 py-2.5 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((l) => {
                    const rep = l.owner_member_id ? memberById.get(l.owner_member_id) : null;
                    return (
                      <tr key={l.id} className={cn("group hover:bg-slate-50/70", selected.has(l.id) && "bg-brand-50/40")}>
                        <td className="px-4 py-2.5"><input type="checkbox" checked={selected.has(l.id)} onChange={() => toggle(l.id)} className="accent-brand-700" /></td>
                        <td className="px-2 py-2.5">
                          <Link to={`/leads/${l.id}`} className="flex items-center gap-3">
                            <Avatar name={l.name} />
                            <span className="min-w-0">
                              <span className="block font-semibold text-slate-900 group-hover:text-brand-700">{l.name}</span>
                              <span className="block whitespace-nowrap text-xs text-slate-500">{formatPhone(l.phone)}{l.city && ` · ${l.city}`}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 py-2.5"><StageBadge stage={l.stage} /></td>
                        <td className="px-3 py-2.5"><TempBadge t={l.temperature} /></td>
                        <td className="max-w-xs px-3 py-2.5">
                          <p className="line-clamp-2 text-xs text-slate-600">{lastSummary.get(l.id) ?? <span className="text-slate-400">{l.need ?? "No calls analysed yet"}</span>}</p>
                        </td>
                        {can.seeAllLeads && (
                          <td className="px-3 py-2.5">
                            {rep ? <span className="flex items-center gap-1.5 text-xs"><Avatar name={rep.name} size="sm" />{rep.name.split(" ")[0]}</span> : <span className="text-xs text-slate-400">Unassigned</span>}
                          </td>
                        )}
                        <td className="px-3 py-2.5"><DueLabel iso={l.next_follow_up_at} /></td>
                        <td className="px-4 py-2.5 text-xs text-slate-500">{l.source}<span className="block text-[11px] text-slate-400">{timeAgo(l.created_at)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      {showNew && <LeadFormDialog open onClose={() => setShowNew(false)} />}
      {showImport && <ImportDialog onClose={() => setShowImport(false)} />}
      {showDupes && <DuplicatesDialog groups={dupeGroups} onClose={() => setShowDupes(false)} />}
    </div>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const { importLeads } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("pasted.csv");
  const [busy, setBusy] = useState(false);
  const parsed = useMemo<{ rows: ImportRow[]; errors: string[] }>(() => (text.trim() ? parseLeadCsv(text) : { rows: [], errors: [] }), [text]);

  const onFile = async (file: File) => {
    setFileName(file.name);
    setText(await file.text());
  };

  const run = async () => {
    setBusy(true);
    try {
      const r = await importLeads(parsed.rows, fileName);
      toast(`Import done: ${r.created} new, ${r.updated} updated, ${r.skipped} skipped`);
      onClose();
    } catch (e) {
      toast.error("Import failed", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Import leads from CSV"
      description="Columns: name, phone (required), source, stage, city, need, budget, owner. Existing numbers are updated, not duplicated."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={run} loading={busy} disabled={!parsed.rows.length}>Import {parsed.rows.length || ""} leads</Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5" />Choose file</Button>
          <Button variant="ghost" size="sm" onClick={() => downloadFile("vistaleads-leads-sample.csv", SAMPLE_CSV)}><FileDown className="h-3.5 w-3.5" />Download sample</Button>
          <Button variant="ghost" size="sm" onClick={() => { setText(SAMPLE_CSV); setFileName("sample.csv"); }}>Use sample data</Button>
        </div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="…or paste CSV here" className="min-h-[140px] font-mono text-xs" />
        {parsed.errors.length > 0 && <div className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{parsed.errors.map((e) => <p key={e}>{e}</p>)}</div>}
        {parsed.rows.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="px-3 py-1.5">Name</th><th className="px-3 py-1.5">Phone</th><th className="px-3 py-1.5">Need</th><th className="px-3 py-1.5">Owner</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {parsed.rows.slice(0, 6).map((r, i) => <tr key={i}><td className="px-3 py-1.5">{r.name}</td><td className="px-3 py-1.5">{r.phone}</td><td className="px-3 py-1.5">{r.need}</td><td className="px-3 py-1.5">{r.owner}</td></tr>)}
              </tbody>
            </table>
            {parsed.rows.length > 6 && <p className="bg-slate-50 px-3 py-1.5 text-xs text-slate-500">+{parsed.rows.length - 6} more</p>}
          </div>
        )}
      </div>
    </Dialog>
  );
}

function DuplicatesDialog({ groups, onClose }: { groups: Lead[][]; onClose: () => void }) {
  const { mergeLeads } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <Dialog open onClose={onClose} title="Duplicate leads" description="Same mobile number saved more than once. Merging moves calls, notes and tasks into the lead you keep.">
      <div className="space-y-3">
        {groups.length === 0 && <p className="text-sm text-slate-500">No duplicates left.</p>}
        {groups.map((g) => (
          <div key={g[0]!.id} className="rounded-lg border border-slate-200 p-3">
            <p className="mb-2 text-xs font-medium text-slate-500">{formatPhone(g[0]!.phone)}</p>
            {g.map((l, i) => (
              <div key={l.id} className="flex items-center justify-between py-1 text-sm">
                <span>{l.name} <span className="text-xs text-slate-400">· {l.stage} · {timeAgo(l.created_at)}</span></span>
                {i > 0 && (
                  <Button size="sm" variant="outline" loading={busy === l.id} onClick={async () => { setBusy(l.id); await mergeLeads(g[0]!.id, l.id); setBusy(null); }}>
                    Merge into {g[0]!.name.split(" ")[0]}
                  </Button>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </Dialog>
  );
}
