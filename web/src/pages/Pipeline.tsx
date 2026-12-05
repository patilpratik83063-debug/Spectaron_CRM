import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Settings2, GripVertical, Plus, Trash2, ArrowUp, ArrowDown, Search } from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, Button, Dialog, Input, PageHeader, Select } from "@/components/ui";
import { DueLabel, TempBadge } from "@/components/crm";
import { cn, formatPhone } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

export function PipelinePage() {
  const { leads, org, updateLead, memberById, can, data } = useApp();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [editStages, setEditStages] = useState(false);
  const [q, setQ] = useState("");
  const [rep, setRep] = useState("");
  const stages = org?.pipeline_stages ?? [];

  const byStage = useMemo(() => {
    const map: Record<string, typeof leads> = Object.fromEntries(stages.map((s) => [s, []]));
    const query = q.toLowerCase();
    for (const l of leads) {
      if (query && !l.name.toLowerCase().includes(query) && !l.phone.includes(query)) continue;
      if (rep && l.owner_member_id !== rep) continue;
      (map[l.stage] ??= []).push(l);
    }
    const rank = { hot: 0, warm: 1, cold: 2 } as const;
    for (const s in map) map[s]!.sort((a, b) => (rank[a.temperature ?? "cold"] ?? 3) - (rank[b.temperature ?? "cold"] ?? 3) || b.updated_at.localeCompare(a.updated_at));
    return map;
  }, [leads, stages, q, rep]);

  const drop = async (stage: string) => {
    setOver(null);
    if (!dragId) return;
    const lead = leads.find((l) => l.id === dragId);
    setDragId(null);
    if (lead && lead.stage !== stage) {
      await updateLead(lead.id, { stage });
      toast(`${lead.name} → ${stage}`);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Pipeline"
        description="Drag cards between stages. Hot leads float to the top."
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-8 w-40 pl-8 text-xs" />
            </div>
            {can.seeAllLeads && (
              <Select value={rep} onChange={(e) => setRep(e.target.value)} className="h-8 w-36 text-xs">
                <option value="">All reps</option>
                {data.members.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            )}
            {can.settings && <Button variant="outline" size="sm" onClick={() => setEditStages(true)}><Settings2 className="h-3.5 w-3.5" />Edit stages</Button>}
          </>
        }
      />
      <div className="-mx-4 flex flex-1 gap-3 overflow-x-auto px-4 pb-4 scrollbar-thin lg:-mx-6 lg:px-6">
        {stages.map((s) => {
          const list = byStage[s] ?? [];
          return (
            <div
              key={s}
              onDragOver={(e) => { e.preventDefault(); setOver(s); }}
              onDragLeave={() => setOver((o) => (o === s ? null : o))}
              onDrop={() => drop(s)}
              className={cn("flex w-72 shrink-0 flex-col rounded-xl border bg-slate-100/70 transition-colors", over === s ? "border-brand-400 bg-brand-50" : "border-transparent")}
            >
              <div className="flex items-center justify-between px-3 py-2.5">
                <p className="text-sm font-semibold text-slate-800">{s}</p>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-600">{list.length}</span>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2" style={{ maxHeight: "calc(100vh - 230px)" }}>
                {list.map((l) => {
                  const owner = l.owner_member_id ? memberById.get(l.owner_member_id) : null;
                  return (
                    <div
                      key={l.id}
                      draggable
                      onDragStart={() => setDragId(l.id)}
                      onDragEnd={() => { setDragId(null); setOver(null); }}
                      className={cn("group rounded-lg border border-slate-200 bg-white p-3 shadow-sm hover:border-brand-300", dragId === l.id && "opacity-50")}
                    >
                      <div className="flex items-start gap-1.5">
                        <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-grab text-slate-300" />
                        <Link to={`/leads/${l.id}`} className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900 hover:text-brand-700">{l.name}</p>
                          <p className="text-[11px] text-slate-500">{formatPhone(l.phone)}</p>
                        </Link>
                        <TempBadge t={l.temperature} />
                      </div>
                      {l.need && <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{l.need}</p>}
                      <div className="mt-2 flex items-center justify-between">
                        <DueLabel iso={l.next_follow_up_at} className="text-[11px]" />
                        {owner && <Avatar name={owner.name} size="sm" />}
                      </div>
                      {/* Touch fallback: no drag & drop on phones */}
                      <select value={l.stage} onChange={(e) => updateLead(l.id, { stage: e.target.value })} className="mt-2 w-full rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[11px] text-slate-600 lg:hidden">
                        {stages.map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </div>
                  );
                })}
                {list.length === 0 && <p className="px-2 py-6 text-center text-xs text-slate-400">Drop leads here</p>}
              </div>
            </div>
          );
        })}
      </div>
      {editStages && <StagesDialog onClose={() => setEditStages(false)} />}
    </div>
  );
}

function StagesDialog({ onClose }: { onClose: () => void }) {
  const { org, saveStages, data } = useApp();
  const original = org?.pipeline_stages ?? [];
  const [rows, setRows] = useState(original.map((s) => ({ orig: s as string | null, name: s })));
  const [busy, setBusy] = useState(false);

  const move = (i: number, d: -1 | 1) => setRows((r) => { const n = [...r]; const j = i + d; if (j < 0 || j >= n.length) return r; [n[i], n[j]] = [n[j]!, n[i]!]; return n; });
  const save = async () => {
    const names = rows.map((r) => r.name.trim()).filter(Boolean);
    if (names.length < 2) return toast.error("Keep at least two stages");
    if (new Set(names).size !== names.length) return toast.error("Stage names must be unique");
    const renames: Record<string, string> = {};
    for (const r of rows) if (r.orig && r.name.trim() && r.orig !== r.name.trim()) renames[r.orig] = r.name.trim();
    setBusy(true);
    await saveStages(names, renames);
    setBusy(false);
    onClose();
  };

  return (
    <Dialog open onClose={onClose} title="Edit pipeline stages" description="Leads in a removed stage move to the first stage." footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy}>Save stages</Button></>}>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input value={r.name} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} />
            <span className="w-10 text-right text-xs text-slate-400">{r.orig ? data.leads.filter((l) => l.stage === r.orig).length : 0}</span>
            <Button size="icon" variant="ghost" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4 text-red-500" /></Button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setRows((r) => [...r, { orig: null, name: "" }])}><Plus className="h-3.5 w-3.5" />Add stage</Button>
      </div>
    </Dialog>
  );
}
