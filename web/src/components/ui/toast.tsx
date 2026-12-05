import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  href?: string;
  error?: boolean;
}

type Listener = (t: ToastItem[]) => void;
let items: ToastItem[] = [];
const listeners = new Set<Listener>();
let counter = 0;

function emit() {
  listeners.forEach((l) => l(items));
}

export function toast(title: string, opts: { description?: string; href?: string; error?: boolean } = {}) {
  const t = { id: ++counter, title, ...opts };
  items = [...items, t].slice(-4);
  emit();
  setTimeout(() => dismiss(t.id), opts.error ? 7000 : 5000);
}
toast.error = (title: string, description?: string) => toast(title, { description, error: true });

function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

export function errorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}

export function Toaster() {
  const [list, setList] = useState<ToastItem[]>([]);
  useEffect(() => {
    listeners.add(setList);
    return () => void listeners.delete(setList);
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6">
      {list.map((t) => {
        const body = (
          <div className="flex items-start gap-3">
            {t.error ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">{t.title}</p>
              {t.description && <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>}
            </div>
          </div>
        );
        return (
          <div key={t.id} className={cn("pointer-events-auto relative w-full max-w-sm rounded-xl border bg-white p-3 pr-8 shadow-lg animate-in", t.error ? "border-red-200" : "border-slate-200")}>
            {t.href ? (
              <Link to={t.href} onClick={() => dismiss(t.id)}>
                {body}
              </Link>
            ) : (
              body
            )}
            <button onClick={() => dismiss(t.id)} className="absolute right-2 top-2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Dismiss">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
