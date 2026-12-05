import { useEffect, useState } from "react";
import { Phone, Building2, KeyRound, ArrowRight, ArrowLeft, Mic, Sparkles, MessageCircle, BarChart3, ShieldCheck } from "lucide-react";
import { useApp } from "@/store/app";
import { repo, supabaseConfigured, exitDemo, type SupabaseRepo } from "@/lib/db";
import { Button, Card, Field, Input, Select, Avatar, Tabs, Wordmark } from "@/components/ui";
import { toast, errorMessage } from "@/components/ui/toast";
import { normalizePhone } from "@/lib/utils";
import { DEMO_MEMBER_IDS } from "@/lib/seed";

const INDUSTRIES = ["Travel agency & bus operator", "Real estate broker", "Coaching & admissions", "Two-wheeler / car dealer", "Solar installer", "Loan DSA / insurance agent", "Other"];

function Brand() {
  return <Wordmark size={36} />;
}

function Pitch() {
  const points = [
    { icon: Mic, text: "Reps call from their own Android phones. The built-in recorder captures every call." },
    { icon: Sparkles, text: "AI fills need, budget, next step, follow-up and lead temperature automatically." },
    { icon: MessageCircle, text: "A ready-to-send WhatsApp reply after every call. One tap." },
    { icon: BarChart3, text: "Owners see every rep's calls, hot leads and an 8 pm digest." },
  ];
  return (
    <div className="relative hidden overflow-hidden bg-[#06123a] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
      <div className="pointer-events-none absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-[#1d4ed8]/40 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[26rem] w-[26rem] rounded-full bg-[#10b981]/30 blur-[120px]" />
      <div className="pointer-events-none absolute right-24 top-40 h-60 w-60 rounded-full bg-[#0ea5e9]/20 blur-[100px]" />
      <div className="relative"><Wordmark size={40} light sub="AI sales CRM for Indian teams" /></div>

      <div className="relative max-w-lg">
        <h1 className="text-[42px] font-semibold leading-[1.08] tracking-tight">Your team keeps calling.<br /><span className="text-brand-gradient-light">The CRM fills itself.</span></h1>
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.06] p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-2 text-xs text-white/60">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10"><Sparkles className="h-3.5 w-3.5 text-[#6ee7c8]" /></span>
            AI call notes · Priya → Komal Pawar · 4m 12s
            <span className="ml-auto rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">🔥 Hot</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-white/90">Wants a Goa 3N/4D family trip for 4 from 25 Dec, ₹40–50k budget. Asked if the hotel is near the beach. Will confirm tomorrow evening.</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
            {[["Budget", "₹40–50k"], ["Next step", "Send photos"], ["Follow-up", "Tomorrow 11am"]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/[0.06] px-2.5 py-2"><p className="text-white/45">{k}</p><p className="mt-0.5 font-medium text-white/90">{v}</p></div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-[#0b3b33]/80 px-3 py-2 text-[12px] leading-snug text-emerald-50">
            <span className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-300"><MessageCircle className="h-3 w-3" />Suggested WhatsApp reply</span>
            Hi Komal, sharing the Goa 3N/4D family package with a beach-side hotel in Calangute. Photos and final price coming up!
          </div>
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4">
          {points.map((p) => (
            <li key={p.text} className="flex gap-2.5 text-[13px] leading-snug text-white/70">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/10"><p.icon className="h-3.5 w-3.5 text-white" /></span>
              {p.text}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative text-xs text-white/40">From ₹599 per user per month · 14-day free trial, no card · Made in Pune, India</p>
    </div>
  );
}

export function LoginPage() {
  const { isDemo, signInDemo } = useApp();
  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <Pitch />
      <div className="flex items-center justify-center bg-white p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden"><Brand /></div>
          {!supabaseConfigured && !import.meta.env.DEV ? <NotConfigured /> : isDemo ? <DemoLogin onPick={signInDemo} /> : <GoogleAuth />}
        </div>
      </div>
    </div>
  );
}

const GoogleIcon = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" /></svg>
);

function Divider({ label }: { label: string }) {
  return (
    <div className="relative my-5 text-center text-xs text-slate-400">
      <span className="relative z-10 bg-white px-2">{label}</span>
      <div className="absolute inset-x-0 top-1/2 border-t border-slate-200" />
    </div>
  );
}

function DemoLogin({ onPick }: { onPick: (id: string) => void }) {
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [otp, setOtp] = useState("");
  const people = [
    { id: DEMO_MEMBER_IDS.owner, name: "Anil Deshmukh", role: "Owner", desc: "Sees everything: dashboard, digest, billing" },
    { id: DEMO_MEMBER_IDS.manager, name: "Sneha Kulkarni", role: "Manager", desc: "Pune HQ branch manager, coaches reps" },
    { id: DEMO_MEMBER_IDS.rep, name: "Priya Jadhav", role: "Rep", desc: "Sees only her own leads" },
  ];
  return (
    <div>
      <h2 className="text-[28px] font-semibold tracking-tight">Explore the live demo</h2>
      <p className="mt-1 text-sm text-slate-500">A Pune travel agency with 2 branches, 4 reps and 2 weeks of calls.</p>
      <div className="mt-6 space-y-2">
        {people.map((p) => (
          <button key={p.id} onClick={() => onPick(p.id)} className="group flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-px hover:border-brand-300 hover:shadow-pop cursor-pointer">
            <Avatar name={p.name} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{p.name} <span className="text-slate-400">· {p.role}</span></span>
              <span className="block text-xs text-slate-500">{p.desc}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
          </button>
        ))}
      </div>
      {supabaseConfigured ? (
        <Button variant="outline" className="mt-6 w-full" onClick={exitDemo}><ArrowLeft className="h-4 w-4" />Back to sign in</Button>
      ) : (
        <>
          <Divider label="or try the sign-up flow" />
          {step === "phone" ? (
            <form onSubmit={(e) => { e.preventDefault(); if (normalizePhone(phone).length < 13) return toast.error("Enter a 10-digit mobile number"); setStep("otp"); toast("OTP sent (demo: use 123456)"); }} className="space-y-3">
              <Field label="Mobile number"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" inputMode="tel" /></Field>
              <Button className="w-full" type="submit"><Phone className="h-4 w-4" />Send OTP</Button>
            </form>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (otp !== "123456") return toast.error("Wrong OTP. In demo mode it's 123456"); sessionStorage.setItem("vistaleads-signup-phone", normalizePhone(phone)); window.location.hash = "#onboarding"; window.dispatchEvent(new HashChangeEvent("hashchange")); }} className="space-y-3">
              <Field label="Enter OTP" hint="Demo OTP: 123456"><Input value={otp} onChange={(e) => setOtp(e.target.value)} inputMode="numeric" maxLength={6} autoFocus /></Field>
              <Button className="w-full" type="submit"><KeyRound className="h-4 w-4" />Verify &amp; continue</Button>
            </form>
          )}
        </>
      )}
    </div>
  );
}

function GoogleAuth() {
  const client = (repo as SupabaseRepo).client;
  const [busy, setBusy] = useState(false);
  const google = async () => {
    setBusy(true);
    const invite = new URLSearchParams(window.location.search).get("invite");
    if (invite) sessionStorage.setItem("vistaleads-invite", invite);
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      setBusy(false);
      toast.error("Google sign-in is not available", error.message.includes("provider is not enabled") ? "Enable the Google provider in Supabase → Authentication → Providers." : error.message);
    }
  };
  return (
    <div>
      <h2 className="text-[28px] font-semibold tracking-tight">Welcome to Vistaleads.in</h2>
      <p className="mt-1 text-sm text-slate-500">Sign in or create your workspace with your Google account. New teams get a 14-day free trial, no card needed.</p>
      <Button variant="outline" className="mt-8 h-12 w-full text-[15px] shadow-card" onClick={google} loading={busy}>
        {!busy && <GoogleIcon />}Continue with Google
      </Button>
      <ul className="mt-8 space-y-2.5 text-sm text-slate-600">
        {["One click, no passwords to remember", "Invite your team: they sign in with their own Google account", "Your data stays private to your business (India data residency)"].map((t) => (
          <li key={t} className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" />{t}</li>
        ))}
      </ul>
      <p className="mt-10 text-center text-[11px] text-slate-400">By continuing you agree to the Terms and Privacy Policy (DPDP Act compliant).</p>
    </div>
  );
}

function NotConfigured() {
  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight">Almost there</h2>
      <p className="mt-2 text-sm text-slate-500">This build has no backend configured. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in <code>web/.env</code> and rebuild.</p>
    </div>
  );
}

export function OnboardingPage({ onBack }: { onBack?: () => void }) {
  const { createOrganization, joinOrganization, signOut, isDemo } = useApp();
  const inviteCode = new URLSearchParams(window.location.search).get("invite") ?? sessionStorage.getItem("vistaleads-invite") ?? "";
  const [mode, setMode] = useState<"create" | "join">(inviteCode ? "join" : "create");
  const [busy, setBusy] = useState(false);
  const signupPhone = sessionStorage.getItem("vistaleads-signup-phone") ?? "";
  const [f, setF] = useState({ org_name: "", industry: INDUSTRIES[0]!, member_name: "", phone: signupPhone, email: "", code: inviteCode });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  // Prefill from the signed-in account (Google / email sign-up)
  useEffect(() => {
    if (isDemo) return;
    (repo as SupabaseRepo).client.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      setF((x) => ({ ...x, member_name: x.member_name || (u.user_metadata?.full_name as string) || (u.user_metadata?.name as string) || "", email: x.email || u.email || "", phone: x.phone || u.phone || "" }));
    });
  }, [isDemo]);

  const submit = async () => {
    setBusy(true);
    try {
      if (mode === "create") {
        if (!f.org_name || !f.member_name) throw new Error("Business name and your name are required");
        await createOrganization({ org_name: f.org_name, industry: f.industry, member_name: f.member_name, phone: normalizePhone(f.phone), email: f.email || null });
        toast("Workspace created. Your 14-day trial has started.");
      } else {
        if (!f.code || !f.member_name) throw new Error("Invite code and your name are required");
        await joinOrganization({ code: f.code, member_name: f.member_name, phone: normalizePhone(f.phone) });
        toast("You've joined the team");
      }
      sessionStorage.removeItem("vistaleads-signup-phone");
      sessionStorage.removeItem("vistaleads-invite");
    } catch (e) {
      toast.error("Could not continue", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden p-6">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-brand-300/30 blur-[120px]" />
      <Card className="relative w-full max-w-lg p-7 shadow-pop">
        <Brand />
        <h2 className="mt-6 text-xl font-semibold">Set up your workspace</h2>
        <p className="mt-1 text-sm text-slate-500">Most teams of 5 are calling with AI notes in under 30 minutes.</p>
        <Tabs className="mt-5" value={mode} onChange={setMode} items={[{ value: "create", label: <><Building2 className="h-3.5 w-3.5" />Create a business</> }, { value: "join", label: <><KeyRound className="h-3.5 w-3.5" />Join with invite code</> }]} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {mode === "create" ? (
            <>
              <Field label="Business name" className="sm:col-span-2"><Input value={f.org_name} onChange={set("org_name")} placeholder="e.g. Sahyadri Tours & Travels" /></Field>
              <Field label="Industry" className="sm:col-span-2"><Select value={f.industry} onChange={set("industry")}>{INDUSTRIES.map((i) => <option key={i}>{i}</option>)}</Select></Field>
              <Field label="Email for daily digest"><Input type="email" value={f.email} onChange={set("email")} /></Field>
            </>
          ) : (
            <Field label="Invite code" className="sm:col-span-2" hint={isDemo ? "Demo code: SAHY42 (joins Sahyadri Tours as a rep)" : "From your invite link, or ask your owner for the 6-letter code"}>
              <Input value={f.code} onChange={set("code")} className="uppercase tracking-widest" maxLength={6} />
            </Field>
          )}
          <Field label="Your name"><Input value={f.member_name} onChange={set("member_name")} /></Field>
          <Field label="Mobile (optional)" hint="Used to match calls from your phone. No verification needed."><Input value={f.phone} onChange={set("phone")} inputMode="tel" placeholder="98XXXXXXXX" /></Field>
        </div>
        <div className="mt-6 flex items-center justify-between">
          <button className="text-xs text-slate-500 hover:underline cursor-pointer" onClick={() => (onBack ? onBack() : signOut())}>Back</button>
          <Button onClick={submit} loading={busy}>{mode === "create" ? "Start free trial" : "Join team"}<ArrowRight className="h-4 w-4" /></Button>
        </div>
      </Card>
    </div>
  );
}
