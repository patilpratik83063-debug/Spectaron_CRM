import { useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, Link2, Package, Tag, HelpCircle, Info, ShieldCheck } from "lucide-react";
import { useApp } from "@/store/app";
import { Badge, Button, Card, Dialog, EmptyState, Field, Input, PageHeader, Select, Tabs, Textarea } from "@/components/ui";
import type { KbKind, KnowledgeItem } from "@/lib/types";
import { formatInr } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

const KINDS: { value: KbKind; label: string; icon: typeof Package }[] = [
  { value: "product", label: "Products & packages", icon: Package },
  { value: "offer", label: "Offers", icon: Tag },
  { value: "faq", label: "FAQs", icon: HelpCircle },
  { value: "info", label: "Business info", icon: Info },
];

export function KnowledgePage() {
  const { data, can, deleteKb } = useApp();
  const [kind, setKind] = useState<KbKind | "all">("all");
  const [editing, setEditing] = useState<Partial<KnowledgeItem> | null>(null);
  const items = data.knowledge_base.filter((k) => kind === "all" || k.kind === kind);
  const canEdit = can.manageTeam;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Knowledge base"
        description="The AI uses only these facts for WhatsApp replies and the AI Receptionist. It never invents prices."
        actions={canEdit && <Button size="sm" onClick={() => setEditing({ kind: kind === "all" ? "product" : kind })}><Plus className="h-3.5 w-3.5" />Add entry</Button>}
      />
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50/60 p-3 text-xs text-brand-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        Price ranges here are a hard limit. If a customer asks for something not listed, the AI promises a call-back instead of guessing. Reps always review a reply before pressing Send.
      </div>
      <Tabs className="mb-4" value={kind} onChange={setKind} items={[{ value: "all", label: "All", count: data.knowledge_base.length }, ...KINDS.map((k) => ({ value: k.value, label: k.label, count: data.knowledge_base.filter((x) => x.kind === k.value).length }))]} />
      {items.length === 0 ? (
        <Card><EmptyState icon={<BookOpen className="h-5 w-5" />} title="Nothing here yet" description="Add your products, price ranges, offers, FAQs, address and timings." /></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((k) => {
            const K = KINDS.find((x) => x.value === k.kind)!;
            return (
              <Card key={k.id} className="flex flex-col p-4">
                <div className="flex items-start gap-3">
                  <span className="rounded-lg bg-slate-100 p-2 text-slate-600"><K.icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{k.title}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <Badge>{K.label}</Badge>
                      {(k.price_min || k.price_max) && <Badge tone="green">{k.price_min ? formatInr(k.price_min) : "?"} – {k.price_max ? formatInr(k.price_max) : "?"}</Badge>}
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex">
                      <Button size="icon" variant="ghost" onClick={() => setEditing(k)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={async () => { if (confirm(`Delete "${k.title}"?`)) { await deleteKb(k.id); toast("Deleted"); } }} aria-label="Delete"><Trash2 className="h-4 w-4 text-slate-400" /></Button>
                    </div>
                  )}
                </div>
                <p className="mt-3 flex-1 whitespace-pre-wrap text-sm text-slate-600">{k.body}</p>
                {k.link && <a href={k.link} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"><Link2 className="h-3 w-3" />Brochure</a>}
              </Card>
            );
          })}
        </div>
      )}
      {editing && <KbDialog item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function KbDialog({ item, onClose }: { item: Partial<KnowledgeItem>; onClose: () => void }) {
  const { saveKb } = useApp();
  const [f, setF] = useState({
    kind: item.kind ?? "product",
    title: item.title ?? "",
    body: item.body ?? "",
    price_min: item.price_min?.toString() ?? "",
    price_max: item.price_max?.toString() ?? "",
    link: item.link ?? "",
  });
  const save = async () => {
    if (!f.title.trim()) return toast.error("Title is required");
    const min = f.price_min ? Number(f.price_min) : null;
    const max = f.price_max ? Number(f.price_max) : null;
    if (min !== null && max !== null && min > max) return toast.error("Minimum price is above maximum");
    await saveKb({ ...(item.id ? { id: item.id } : {}), kind: f.kind as KbKind, title: f.title, body: f.body, price_min: min, price_max: max, link: f.link || null });
    toast("Saved");
    onClose();
  };
  return (
    <Dialog open onClose={onClose} title={item.id ? "Edit entry" : "New knowledge entry"} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as KbKind })}>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</Select></Field>
        <Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Details" className="sm:col-span-2" hint="Write it the way you'd explain it to a new rep."><Textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className="min-h-[120px]" /></Field>
        {f.kind === "product" && (
          <>
            <Field label="Price from (₹)"><Input type="number" min={0} value={f.price_min} onChange={(e) => setF({ ...f, price_min: e.target.value })} /></Field>
            <Field label="Price up to (₹)"><Input type="number" min={0} value={f.price_max} onChange={(e) => setF({ ...f, price_max: e.target.value })} /></Field>
          </>
        )}
        <Field label="Brochure link" className="sm:col-span-2"><Input value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://" /></Field>
      </div>
    </Dialog>
  );
}
