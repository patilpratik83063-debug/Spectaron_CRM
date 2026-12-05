import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Search, User, ArrowRight, Plus, Sparkles, CornerDownLeft } from "lucide-react";
import { useApp } from "@/store/app";
import { TempBadge, StageBadge } from "@/components/crm";
import { cn, formatPhone } from "@/lib/utils";
import { Kbd } from "@/components/ui";

export interface NavEntry {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

type Item =
  | { kind: "lead"; id: string; label: string; sub: string; run: () => void; lead: ReturnType<typeof useApp>["leads"][number] }
  | { kind: "page" | "action"; id: string; label: string; sub?: string; icon: React.ComponentType<{ className?: string }>; run: () => void };

export function CommandPalette({ open, onClose, nav, onNewLead, onSimulate }: { open: boolean; onClose: () => void; nav: NavEntry[]; onNewLead: () => void; onSimulate?: () => void }) {
  const { leads } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const query = q.trim().toLowerCase();
    const digits = query.replace(/\D/g, "");
    const go = (to: string) => () => { navigate(to); onClose(); };
    const actions: Item[] = [
      { kind: "action", id: "new-lead", label: "Create a new lead", icon: Plus, run: () => { onClose(); onNewLead(); } },
      ...(onSimulate ? [{ kind: "action" as const, id: "simulate", label: "Simulate a rep call (demo)", sub: "Upload → AI notes → CRM", icon: Sparkles, run: () => { onClose(); onSimulate(); } }] : []),
    ];
    const pages: Item[] = nav.map((n) => ({ kind: "page", id: n.to, label: n.label, icon: n.icon, run: go(n.to) }));
    const leadMatches: Item[] = (query
      ? leads.filter((l) => l.name.toLowerCase().includes(query) || (digits.length >= 3 && l.phone.includes(digits)) || (l.need ?? "").toLowerCase().includes(query) || (l.city ?? "").toLowerCase().includes(query))
      : [...leads].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    )
      .slice(0, query ? 8 : 5)
      .map((l) => ({ kind: "lead", id: l.id, label: l.name, sub: `${formatPhone(l.phone)}${l.need ? ` · ${l.need}` : ""}`, lead: l, run: go(`/leads/${l.id}`) }));
    const filt = (arr: Item[]) => (query ? arr.filter((i) => i.label.toLowerCase().includes(query)) : arr);
    return [...leadMatches, ...filt(actions), ...filt(pages)];
  }, [q, leads, nav, navigate, onClose, onNewLead, onSimulate]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === "Enter") { e.preventDefault(); items[active]?.run(); }
    if (e.key === "Escape") onClose();
  };

  let lastKind = "";
  const heading: Record<string, string> = { lead: q ? "Leads" : "Recent leads", action: "Actions", page: "Go to" };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]" onKeyDown={onKey}>
      <div className="animate-fade absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="animate-in relative w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-pop">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4">
          <Search className="h-4 w-4 text-slate-400" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search leads by name, phone, need… or jump to a page" className="h-13 flex-1 bg-transparent py-4 text-sm outline-none placeholder:text-slate-400" />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-2 scrollbar-thin">
          {items.length === 0 && <p className="px-3 py-8 text-center text-sm text-slate-500">No results for “{q}”</p>}
          {items.map((it, i) => {
            const showHeading = it.kind !== lastKind;
            lastKind = it.kind;
            return (
              <div key={it.kind + it.id}>
                {showHeading && <p className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">{heading[it.kind]}</p>}
                <button
                  data-idx={i}
                  onMouseMove={() => setActive(i)}
                  onClick={it.run}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left cursor-pointer", active === i ? "bg-brand-50" : "hover:bg-slate-50")}
                >
                  {it.kind === "lead" ? (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><User className="h-4 w-4" /></span>
                  ) : (
                    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", it.kind === "action" ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500")}><it.icon className="h-4 w-4" /></span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{it.label}</span>
                    {it.sub && <span className="block truncate text-xs text-slate-500">{it.sub}</span>}
                  </span>
                  {it.kind === "lead" && <span className="hidden items-center gap-1.5 sm:flex"><StageBadge stage={it.lead.stage} /><TempBadge t={it.lead.temperature} /></span>}
                  {active === i ? <CornerDownLeft className="h-3.5 w-3.5 text-brand-500" /> : <ArrowRight className="h-3.5 w-3.5 text-transparent" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-slate-100 bg-slate-50/60 px-4 py-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
          <span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
