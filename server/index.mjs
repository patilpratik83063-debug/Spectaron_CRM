// Vistaleads.in — billing API (Razorpay). Zero dependencies, Node 20+.
//
//   GET  /api/health
//   GET  /api/billing/config        → public key id + mode + price list
//   POST /api/billing/order         → server-priced Razorpay order
//   POST /api/billing/verify        → signature check + capture + receipt
//   POST /api/billing/webhook       → Razorpay webhook (optional secret)
//
// Env (see server/.env.example): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,
// RAZORPAY_WEBHOOK_SECRET (optional), PORT, ALLOWED_ORIGINS,
// SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (optional: write payments to Postgres).

import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.PORT || 3140);
const KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";
const ALLOWED = (process.env.ALLOWED_ORIGINS || "https://app.vistaleads.in,https://vistaleads.in,https://www.vistaleads.in,http://localhost:5173,http://localhost:4173").split(",").map((s) => s.trim());
// Razorpay accounts have a per-transaction cap (this account: ₹50,000). Raise via Razorpay support for live mode.
const MAX_ORDER_INR = Number(process.env.RAZORPAY_MAX_ORDER_INR || 50000);
const SB_URL = process.env.SUPABASE_URL || "";
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const DATA_DIR = process.env.DATA_DIR || path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "data");
fs.mkdirSync(DATA_DIR, { recursive: true });

if (!KEY_ID || !KEY_SECRET) {
  console.error("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing");
  process.exit(1);
}
const MODE = KEY_ID.startsWith("rzp_live_") ? "live" : "test";

// Prices are decided here, never by the browser (PRD "Pricing", ex-GST, ₹ per user per month).
export const PRICES = {
  starter: { name: "Starter", annual: 599, monthly: 799 },
  growth: { name: "Growth", annual: 999, monthly: 1299 },
};
export const GST_RATE = 0.18;
export const MIN_SEATS = 3;
export const MAX_SEATS = 500;

export function quote(plan, billing, seats) {
  const p = PRICES[plan];
  if (!p) throw httpError(400, "Unknown plan");
  if (billing !== "annual" && billing !== "monthly") throw httpError(400, "billing must be annual or monthly");
  seats = Number(seats);
  if (!Number.isInteger(seats) || seats < MIN_SEATS || seats > MAX_SEATS) throw httpError(400, `seats must be ${MIN_SEATS}–${MAX_SEATS}`);
  const perSeat = p[billing];
  const months = billing === "annual" ? 12 : 1;
  const subtotal = perSeat * seats * months;
  const subtotalPaise = subtotal * 100;
  const gstPaise = Math.round(subtotalPaise * GST_RATE);
  return { plan, plan_name: p.name, billing, seats, per_seat: perSeat, months, subtotal, gst: gstPaise / 100, total: (subtotalPaise + gstPaise) / 100, amount_paise: subtotalPaise + gstPaise, currency: "INR" };
}

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

async function rzp(method, pathname, body) {
  const res = await fetch(`https://api.razorpay.com/v1${pathname}`, {
    method,
    headers: { Authorization: "Basic " + Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString("base64"), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw httpError(502, `Razorpay: ${json?.error?.description || res.statusText}`);
  return json;
}

function safeEqualHex(a, b) {
  const ba = Buffer.from(String(a), "utf8");
  const bb = Buffer.from(String(b), "utf8");
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function appendLog(file, obj) {
  fs.appendFileSync(path.join(DATA_DIR, file), JSON.stringify({ at: new Date().toISOString(), ...obj }) + "\n");
}

async function recordInSupabase(receipt) {
  if (!SB_URL || !SB_KEY || !receipt.org_id || !/^[0-9a-f-]{36}$/i.test(receipt.org_id)) return;
  // Legacy service_role keys are JWTs (sent as Bearer too); new sb_secret_ keys go in the apikey header only.
  const h = { apikey: SB_KEY, ...(SB_KEY.startsWith("sb_") ? {} : { Authorization: `Bearer ${SB_KEY}` }), "Content-Type": "application/json", Prefer: "return=minimal,resolution=merge-duplicates" };
  const renews = new Date();
  if (receipt.billing === "annual") renews.setFullYear(renews.getFullYear() + 1);
  else renews.setMonth(renews.getMonth() + 1);
  await fetch(`${SB_URL}/rest/v1/payments?on_conflict=razorpay_payment_id`, { method: "POST", headers: h, body: JSON.stringify({ org_id: receipt.org_id, razorpay_order_id: receipt.order_id, razorpay_payment_id: receipt.payment_id, amount_paise: receipt.amount_paise, currency: "INR", plan: receipt.plan, billing: receipt.billing, seats: receipt.seats, status: receipt.status, method: receipt.method, invoice_number: receipt.invoice_number }) });
  await fetch(`${SB_URL}/rest/v1/subscriptions?on_conflict=org_id`, { method: "POST", headers: h, body: JSON.stringify({ org_id: receipt.org_id, plan: receipt.plan, billing: receipt.billing, seats: receipt.seats, status: "active", renews_at: renews.toISOString() }) });
  await fetch(`${SB_URL}/rest/v1/organizations?id=eq.${receipt.org_id}`, { method: "PATCH", headers: h, body: JSON.stringify({ plan: receipt.plan, seats: receipt.seats }) });
}

// --- tiny rate limiter (per IP, per minute) ---
const hits = new Map();
function limited(ip, max = 30) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 60_000) { rec.n = 0; rec.t = now; }
  rec.n++;
  hits.set(ip, rec);
  return rec.n > max;
}

async function readBody(req, limit = 64 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw httpError(413, "Body too large");
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function send(res, status, obj, origin) {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (origin && ALLOWED.includes(origin)) Object.assign(headers, { "Access-Control-Allow-Origin": origin, Vary: "Origin" });
  res.writeHead(status, headers);
  res.end(JSON.stringify(obj));
}

const routes = {
  "GET /api/health": async () => ({ ok: true, mode: MODE }),

  "GET /api/billing/config": async () => ({ key_id: KEY_ID, mode: MODE, prices: PRICES, gst_rate: GST_RATE, min_seats: MIN_SEATS, max_order_inr: MAX_ORDER_INR }),

  "POST /api/billing/order": async (body) => {
    const q = quote(body.plan, body.billing, body.seats);
    if (q.total > MAX_ORDER_INR) throw httpError(400, `Total ₹${q.total.toLocaleString("en-IN")} is above the ₹${MAX_ORDER_INR.toLocaleString("en-IN")} online payment limit. Choose monthly billing, or contact sales to pay by invoice / bank transfer.`);
    const orgId = String(body.org_id || "").slice(0, 64);
    const order = await rzp("POST", "/orders", {
      amount: q.amount_paise,
      currency: "INR",
      receipt: `vl_${Date.now().toString(36)}`,
      notes: { plan: q.plan, billing: q.billing, seats: String(q.seats), org_id: orgId, org_name: String(body.org_name || "").slice(0, 120) },
    });
    appendLog("orders.jsonl", { order_id: order.id, org_id: orgId, ...q });
    return { order_id: order.id, key_id: KEY_ID, mode: MODE, quote: q };
  },

  "POST /api/billing/verify": async (body) => {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body;
    if (!orderId || !paymentId || !signature) throw httpError(400, "Missing payment fields");
    const expected = crypto.createHmac("sha256", KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
    if (!safeEqualHex(expected, signature)) {
      appendLog("security.jsonl", { event: "bad_signature", orderId, paymentId });
      throw httpError(400, "Payment signature mismatch");
    }
    const order = await rzp("GET", `/orders/${encodeURIComponent(orderId)}`);
    let payment = await rzp("GET", `/payments/${encodeURIComponent(paymentId)}`);
    if (payment.order_id !== orderId) throw httpError(400, "Payment does not belong to this order");
    if (payment.status === "authorized") payment = await rzp("POST", `/payments/${encodeURIComponent(paymentId)}/capture`, { amount: payment.amount, currency: payment.currency });
    if (payment.status !== "captured") throw httpError(402, `Payment is ${payment.status}`);
    if (payment.amount !== order.amount) throw httpError(400, "Amount mismatch");
    const q = quote(order.notes.plan, order.notes.billing, Number(order.notes.seats));
    const receipt = {
      ok: true,
      mode: MODE,
      order_id: orderId,
      payment_id: paymentId,
      org_id: order.notes.org_id || null,
      invoice_number: `VL-${new Date().getFullYear()}-${paymentId.slice(-8).toUpperCase()}`,
      status: payment.status,
      method: payment.method,
      email: payment.email || null,
      contact: payment.contact || null,
      paid_at: new Date(payment.created_at * 1000).toISOString(),
      ...q,
    };
    appendLog("payments.jsonl", receipt);
    recordInSupabase(receipt).catch((e) => console.error("supabase write failed", e.message));
    return receipt;
  },
};

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").toString().split(",")[0].trim();
  const url = new URL(req.url, "http://x");
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, origin && ALLOWED.includes(origin) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET,POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" } : {});
      return res.end();
    }

    // Webhook: raw body needed for signature
    if (req.method === "POST" && url.pathname === "/api/billing/webhook") {
      const raw = await readBody(req, 512 * 1024);
      if (WEBHOOK_SECRET) {
        const sig = req.headers["x-razorpay-signature"] || "";
        const expected = crypto.createHmac("sha256", WEBHOOK_SECRET).update(raw).digest("hex");
        if (!safeEqualHex(expected, sig)) return send(res, 400, { error: "bad signature" });
      }
      const evt = JSON.parse(raw || "{}");
      const pay = evt.payload?.payment?.entity;
      appendLog("webhooks.jsonl", { event: evt.event, payment: pay?.id, order: pay?.order_id, verified: !!WEBHOOK_SECRET });
      // Backstop for closed tabs: a verified payment.captured is recorded even if /verify never ran.
      if (WEBHOOK_SECRET && evt.event === "payment.captured" && pay?.order_id) {
        try {
          const order = await rzp("GET", `/orders/${encodeURIComponent(pay.order_id)}`);
          const q = quote(order.notes.plan, order.notes.billing, Number(order.notes.seats));
          await recordInSupabase({ order_id: order.id, payment_id: pay.id, org_id: order.notes.org_id, invoice_number: `VL-${new Date().getFullYear()}-${pay.id.slice(-8).toUpperCase()}`, status: "captured", method: pay.method, ...q });
        } catch (e) {
          console.error("webhook record failed", e.message);
        }
      }
      return send(res, 200, { ok: true });
    }

    if (limited(ip)) return send(res, 429, { error: "Too many requests" }, origin);
    const handler = routes[`${req.method} ${url.pathname}`];
    if (!handler) return send(res, 404, { error: "Not found" }, origin);
    if (req.method === "POST" && origin && !ALLOWED.includes(origin)) return send(res, 403, { error: "Origin not allowed" });
    const body = req.method === "POST" ? JSON.parse((await readBody(req)) || "{}") : {};
    send(res, 200, await handler(body), origin);
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error(e);
    send(res, status, { error: status >= 500 && !e.status ? "Server error" : e.message }, origin);
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`vistaleads billing api on 127.0.0.1:${PORT} (${MODE} mode)`));
