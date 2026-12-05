import { forwardRef, useEffect, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn, initials } from "@/lib/utils";

// ---------- Button ----------
type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "whatsapp";
type Size = "sm" | "md" | "lg" | "icon";
const variants: Record<Variant, string> = {
  primary: "bg-brand-800 text-white hover:bg-brand-900 shadow-[0_1px_2px_rgba(1,29,86,0.35),inset_0_1px_0_rgba(255,255,255,0.15)]",
  secondary: "bg-brand-50 text-brand-800 hover:bg-brand-100",
  outline: "border border-slate-200 bg-white text-slate-800 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-slate-50 hover:border-slate-300",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger: "bg-red-600 text-white hover:bg-red-700",
  whatsapp: "bg-[#25D366] text-white hover:bg-[#1ebe5b] shadow-sm",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-9 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2",
  icon: "h-9 w-9",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, disabled, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[10px] font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
});

export function ButtonLink({ href, className, variant = "primary", size = "md", children, ...rest }: { href: string; variant?: Variant; size?: Size; className?: string; children: ReactNode; target?: string; rel?: string; onClick?: () => void }) {
  return (
    <a href={href} className={cn("inline-flex shrink-0 items-center justify-center rounded-[10px] font-medium transition-all active:scale-[0.98]", variants[variant], sizes[size], className)} {...rest}>
      {children}
    </a>
  );
}

// ---------- Inputs ----------
const field =
  "w-full rounded-[10px] border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] placeholder:text-slate-400 transition-shadow focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:bg-slate-50 disabled:text-slate-500";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn(field, "h-9", className)} {...p} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn(field, "min-h-[80px] py-2", className)} {...p} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...p }, ref) {
  return (
    <select ref={ref} className={cn(field, "h-9 cursor-pointer pr-8", className)} {...p}>
      {children}
    </select>
  );
});

export function Label({ children, className, htmlFor }: { children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("mb-1.5 block text-xs font-medium text-slate-600", className)}>
      {children}
    </label>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label>{label}</Label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

// ---------- Card ----------
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-slate-200/80 bg-white shadow-card", className)} {...p} />;
}
export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-4 pb-3", className)}>
      <div className="min-w-0">
        <h3 className="text-[13px] font-semibold tracking-tight text-slate-900">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

// ---------- Badge ----------
type Tone = "slate" | "green" | "red" | "amber" | "blue" | "violet" | "brand" | "orange";
const tones: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-600 ring-slate-200/70",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  violet: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200/70",
  brand: "bg-brand-50 text-brand-700 ring-brand-200/70",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
};
export function Badge({ tone = "slate", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", tones[tone], className)}>{children}</span>;
}

// ---------- Avatar ----------
const avatarColors = ["bg-gradient-to-br from-brand-500 to-brand-700", "bg-gradient-to-br from-sky-400 to-blue-600", "bg-gradient-to-br from-fuchsia-500 to-purple-700", "bg-gradient-to-br from-amber-400 to-orange-600", "bg-gradient-to-br from-rose-400 to-pink-600", "bg-gradient-to-br from-emerald-400 to-teal-600", "bg-gradient-to-br from-indigo-400 to-violet-600"];
export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const color = avatarColors[(name || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0) % avatarColors.length];
  const s = size === "sm" ? "h-6 w-6 text-[10px]" : size === "lg" ? "h-11 w-11 text-sm" : "h-8 w-8 text-xs";
  return <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white", color, s, className)} title={name}>{initials(name)}</span>;
}

// ---------- Dialog ----------
export function Dialog({ open, onClose, title, description, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const w = size === "sm" ? "max-w-md" : size === "lg" ? "max-w-3xl" : "max-w-xl";
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="animate-fade absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cn("animate-in relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-pop sm:rounded-2xl", w)}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Misc ----------
export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500">{icon}</div>}
      <p className="text-sm font-medium text-slate-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <div className={cn("inline-flex rounded-xl bg-slate-100/80 p-1 ring-1 ring-inset ring-slate-200/60", className)}>
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
            value === it.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
          )}
        >
          {it.label}
          {it.count !== undefined && <span className={cn("rounded px-1 text-[10px]", value === it.value ? "bg-slate-100" : "bg-slate-200/70")}>{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, icon, tone = "slate" }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: "slate" | "red" | "amber" | "green" | "brand" }) {
  const toneCls = { slate: "text-slate-500 bg-slate-100", red: "text-red-600 bg-red-50", amber: "text-amber-600 bg-amber-50", green: "text-emerald-600 bg-emerald-50", brand: "text-brand-700 bg-brand-50" }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {icon && <span className={cn("rounded-md p-1.5", toneCls)}>{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex items-center gap-2 cursor-pointer">
      <span className={cn("relative h-5 w-9 rounded-full transition-colors", checked ? "bg-brand-600" : "bg-slate-300")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </span>
      {label && <span className="text-sm text-slate-700">{label}</span>}
    </button>
  );
}

export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ---------- Brand ----------
export function Logo({ size = 32, className, light }: { size?: number; className?: string; light?: boolean }) {
  return (
    <picture>
      {!light && <source srcSet="/logo.webp" type="image/webp" />}
      <img src={light ? "/logo-light.png" : "/logo.png"} width={size} height={size} alt="Vistaleads.in" className={cn("shrink-0 select-none object-contain", className)} style={{ width: size, height: size }} draggable={false} />
    </picture>
  );
}

/** Full Vistaleads lockup (logo artwork) + ".in". `size` = height of the artwork in px. */
export function Wordmark({ size = 30, sub, light }: { size?: number; sub?: ReactNode; light?: boolean }) {
  const width = Math.round(size * (1285 / 253));
  return (
    <span className="flex min-w-0 flex-col leading-none">
      <span className="flex items-end">
        <picture>
          {!light && <source srcSet="/logo-wordmark.webp" type="image/webp" />}
          <img src={light ? "/logo-wordmark-light.png" : "/logo-wordmark.png"} alt="Vistaleads" width={width} height={size} style={{ height: size, width }} className="shrink-0 select-none" draggable={false} />
        </picture>
        <span className={cn("ml-0.5 font-bold tracking-tight", light ? "text-accent-300" : "text-accent-500")} style={{ fontSize: Math.round(size * 0.5), lineHeight: 1, marginBottom: Math.round(size * 0.13) }}>.in</span>
      </span>
      {sub && <span className={cn("mt-1.5 block truncate pl-[2px] text-[11px] font-medium", light ? "text-white/60" : "text-slate-500")}>{sub}</span>}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-500">{children}</kbd>;
}
