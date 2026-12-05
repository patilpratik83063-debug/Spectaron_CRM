import type { PaymentReceipt } from "@/store/app";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

export interface BillingConfig {
  key_id: string;
  mode: "test" | "live";
  prices: Record<"starter" | "growth", { name: string; annual: number; monthly: number }>;
  gst_rate: number;
  min_seats: number;
  max_order_inr: number;
}

export interface Quote {
  plan: "starter" | "growth";
  plan_name: string;
  billing: "annual" | "monthly";
  seats: number;
  per_seat: number;
  months: number;
  subtotal: number;
  gst: number;
  total: number;
  amount_paise: number;
}

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(API_BASE + path, body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error || `Billing server error (${res.status})`);
  return json as T;
}

export const getBillingConfig = () => api<BillingConfig>("/api/billing/config");

/** Mirrors the server's price logic, for showing totals before checkout. The server's quote is authoritative. */
export function localQuote(plan: "starter" | "growth", billing: "annual" | "monthly", seats: number, prices: BillingConfig["prices"], gstRate = 0.18): Quote {
  const per = prices[plan][billing];
  const months = billing === "annual" ? 12 : 1;
  const subtotal = per * seats * months;
  const gst = Math.round(subtotal * 100 * gstRate) / 100;
  return { plan, plan_name: prices[plan].name, billing, seats, per_seat: per, months, subtotal, gst, total: subtotal + gst, amount_paise: Math.round((subtotal + gst) * 100) };
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: { error?: { description?: string } }) => void) => void };
  }
}

let scriptPromise: Promise<void> | null = null;
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load Razorpay. Check your internet connection."));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export class CheckoutCancelled extends Error {
  constructor() {
    super("Payment cancelled");
  }
}

/**
 * Full flow: server creates & prices the order → Razorpay Checkout → server verifies
 * the signature, captures the payment and returns a receipt.
 */
export async function payForPlan(args: {
  plan: "starter" | "growth";
  billing: "annual" | "monthly";
  seats: number;
  orgId: string;
  orgName: string;
  prefill: { name?: string; email?: string | null; contact?: string };
  onFailedAttempt?: (reason: string) => void;
}): Promise<PaymentReceipt> {
  const [order] = await Promise.all([
    api<{ order_id: string; key_id: string; mode: string; quote: Quote }>("/api/billing/order", { plan: args.plan, billing: args.billing, seats: args.seats, org_id: args.orgId, org_name: args.orgName }),
    loadCheckout(),
  ]);

  return new Promise<PaymentReceipt>((resolve, reject) => {
    let settled = false;
    const rzp = new window.Razorpay!({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.quote.amount_paise,
      currency: "INR",
      name: "Vistaleads.ai",
      description: `${order.quote.plan_name} · ${order.quote.seats} seats · ${order.quote.billing === "annual" ? "12 months" : "1 month"}`,
      image: `${window.location.origin}/logo-192.png`,
      prefill: { name: args.prefill.name, email: args.prefill.email ?? undefined, contact: args.prefill.contact },
      notes: { org_id: args.orgId },
      theme: { color: "#1d3fa8" },
      retry: { enabled: true },
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (!settled) reject(new CheckoutCancelled());
        },
      },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        settled = true;
        try {
          resolve(await api<PaymentReceipt>("/api/billing/verify", resp));
        } catch (e) {
          reject(e);
        }
      },
    });
    rzp.on("payment.failed", (r) => args.onFailedAttempt?.(r.error?.description ?? "Payment failed"));
    rzp.open();
  });
}
