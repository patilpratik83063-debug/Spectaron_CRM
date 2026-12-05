import { useEffect, useState } from "react";
import { Phone, Building2, KeyRound, ArrowRight, ArrowLeft, Mic, Sparkles, MessageCircle, BarChart3, Mail, Eye, EyeOff } from "lucide-react";
import { useApp } from "@/store/app";
import { repo, supabaseConfigured, enterDemo, exitDemo, type SupabaseRepo } from "@/lib/db";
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
    { icon: Sparkles, text: "AI fills need, budget, next step, follow-up and temperature in Marathi, Hindi and English." },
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
            नमस्कार कोमल जी, गोवा ३ रात्री / ४ दिवस फॅमिली पॅकेज, कलंगुट बीचजवळ हॉटेल… 🙏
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
          {isDemo ? <DemoLogin onPick={signInDemo} /> : <RealAuth />}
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
      <p className="mt-1 text-sm text-slate-500">A Pune travel agency with 2 branches, 4 reps and 2 weeks of Marathi, Hindi and Hinglish calls.</p>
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

type AuthMode = "signin" | "signup" | "forgot" | "phone";

function RealAuth() {
  const client = (repo as SupabaseRepo).client;
  const [mode, setMode] = useState<AuthMode>("signin");
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "", phone: "", otp: "" });
  const [otpSent, setOtpSent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const origin = window.location.origin;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      const msg = errorMessage(e);
      toast.error(msg.includes("Invalid login") ? "Wrong email or password" : msg.includes("Email not confirmed") ? "Please confirm your email first" : "Couldn't continue", msg);
    } finally {
      setBusy(false);
    }
  };

  const google = () =>
    run(async () => {
      const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: origin, queryParams: { prompt: "select_account" } } });
      if (error) throw error;
    });

  const submitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (mode === "signin") {
        const { error } = await client.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (f.password.length < 8) throw new Error("Use at least 8 characters for your password");
        const { data, error } = await client.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { full_name: f.name.trim() }, emailRedirectTo: origin } });
        if (error) throw error;
        if (!data.session) setNotice(`We've sent a confirmation link to ${f.email}. Open it to activate your account.`);
      } else if (mode === "forgot") {
        const { error } = await client.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: `${origin}/reset-password` });
        if (error) throw error;
        setNotice(`If an account exists for ${f.email}, a reset link is on its way.`);
      }
    });
  };

  const submitPhone = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (!otpSent) {
        const { error } = await client.auth.signInWithOtp({ phone: normalizePhone(f.phone) });
        if (error) throw error;
        setOtpSent(true);
        toast("OTP sent by SMS");
      } else {
        const { error } = await client.auth.verifyOtp({ phone: normalizePhone(f.phone), token: f.otp, type: "sms" });
        if (error) throw error;
      }
    });
  };

  const title = { signin: "Welcome back", signup: "Create your account", forgot: "Reset your password", phone: "Sign in with mobile" }[mode];
  const sub = { signin: "Sign in to your Vistaleads workspace.", signup: "14-day free trial. No card needed.", forgot: "We'll email you a secure reset link.", phone: "We'll send a one-time code by SMS." }[mode];

  return (
    <div>
      <h2 className="text-[28px] font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{sub}</p>

      {(mode === "signin" || mode === "signup") && (
        <>
          <Button variant="outline" className="mt-6 h-11 w-full" onClick={google} disabled={busy}><GoogleIcon />Continue with Google</Button>
          <Divider label="or with email" />
        </>
      )}

      {notice && <div className="mb-4 mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</div>}

      {mode === "phone" ? (
        <form onSubmit={submitPhone} className="mt-6 space-y-3">
          <Field label="Mobile number"><Input value={f.phone} onChange={set("phone")} placeholder="98XXXXXXXX" inputMode="tel" autoComplete="tel" disabled={otpSent} /></Field>
          {otpSent && <Field label="6-digit OTP"><Input value={f.otp} onChange={set("otp")} inputMode="numeric" maxLength={6} autoFocus autoComplete="one-time-code" /></Field>}
          <Button className="h-11 w-full" type="submit" loading={busy}>{otpSent ? "Verify & sign in" : <><Phone className="h-4 w-4" />Send OTP</>}</Button>
          {otpSent && <button type="button" className="w-full text-xs text-slate-500 hover:underline cursor-pointer" onClick={() => setOtpSent(false)}>Change number</button>}
        </form>
      ) : (
        <form onSubmit={submitEmail} className="space-y-3">
          {mode === "signup" && <Field label="Your name"><Input value={f.name} onChange={set("name")} autoComplete="name" required /></Field>}
          <Field label="Work email"><Input type="email" value={f.email} onChange={set("email")} autoComplete="email" placeholder="you@company.com" required /></Field>
          {mode !== "forgot" && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">Password</label>
                {mode === "signin" && <button type="button" onClick={() => setMode("forgot")} className="text-xs font-medium text-brand-700 hover:underline cursor-pointer">Forgot password?</button>}
              </div>
              <div className="relative">
                <Input type={showPw ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 8 : undefined} required className="pr-10" />
                <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer" aria-label={showPw ? "Hide password" : "Show password"}>{showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
              {mode === "signup" && <p className="mt-1 text-xs text-slate-500">At least 8 characters</p>}
            </div>
          )}
          <Button className="h-11 w-full" type="submit" loading={busy}>
            {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : <><Mail className="h-4 w-4" />Send reset link</>}
          </Button>
        </form>
      )}

      <div className="mt-5 space-y-2 text-center text-sm text-slate-500">
        {mode === "signin" && <p>New to Vistaleads? <button onClick={() => setMode("signup")} className="font-semibold text-brand-700 hover:underline cursor-pointer">Start free trial</button></p>}
        {mode === "signup" && <p>Already have an account? <button onClick={() => setMode("signin")} className="font-semibold text-brand-700 hover:underline cursor-pointer">Sign in</button></p>}
        {(mode === "forgot" || mode === "phone") && <p><button onClick={() => { setMode("signin"); setOtpSent(false); }} className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline cursor-pointer"><ArrowLeft className="h-3.5 w-3.5" />Back to sign in</button></p>}
        {(mode === "signin" || mode === "signup") && <p><button onClick={() => setMode("phone")} className="inline-flex items-center gap-1 hover:text-slate-800 hover:underline cursor-pointer"><Phone className="h-3.5 w-3.5" />Use mobile OTP instead</button></p>}
      </div>

      <button onClick={enterDemo} className="group mt-8 flex w-full items-center gap-3 rounded-2xl border border-dashed border-brand-200 bg-brand-50/50 p-3.5 text-left hover:border-brand-300 hover:bg-brand-50 cursor-pointer">
        <span className="bg-brand-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"><Sparkles className="h-4 w-4" /></span>
        <span className="flex-1"><span className="block text-sm font-semibold text-brand-900">Explore the live demo</span><span className="block text-xs text-brand-800/70">No sign-up. Sample data stays in your browser.</span></span>
        <ArrowRight className="h-4 w-4 text-brand-400 transition-transform group-hover:translate-x-0.5" />
      </button>
      <p className="mt-6 text-center text-[11px] text-slate-400">By continuing you agree to the Terms and Privacy Policy. Data stored in India (DPDP Act).</p>
    </div>
  );
}

/** Landing page for the password-reset email link. */
export function ResetPasswordPage() {
  const client = (repo as SupabaseRepo).client;
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error("Use at least 8 characters");
    if (pw !== pw2) return toast.error("Passwords don't match");
    setBusy(true);
    const { error } = await client.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast.error("Couldn't update password", error.message);
    toast("Password updated. You're signed in.");
    window.location.href = "/";
  };
  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <Card className="w-full max-w-sm p-7 shadow-pop">
        <Brand />
        <h2 className="mt-6 text-xl font-semibold">Choose a new password</h2>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <Field label="New password"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" autoFocus /></Field>
          <Field label="Confirm password"><Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
          <Button className="h-11 w-full" type="submit" loading={busy}>Update password</Button>
        </form>
      </Card>
    </div>
  );
}

export function OnboardingPage({ onBack }: { onBack?: () => void }) {
  const { createOrganization, joinOrganization, signOut, isDemo } = useApp();
  const inviteCode = new URLSearchParams(window.location.search).get("code") ?? "";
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
            <Field label="Invite code" className="sm:col-span-2" hint={isDemo ? "Demo code: SAHY42 (joins Sahyadri Tours as a rep)" : "Ask your owner for the 6-letter code"}>
              <Input value={f.code} onChange={set("code")} className="uppercase tracking-widest" maxLength={6} />
            </Field>
          )}
          <Field label="Your name"><Input value={f.member_name} onChange={set("member_name")} /></Field>
          <Field label="Your mobile"><Input value={f.phone} onChange={set("phone")} inputMode="tel" /></Field>
        </div>
        <div className="mt-6 flex items-center justify-between">
          <button className="text-xs text-slate-500 hover:underline cursor-pointer" onClick={() => (onBack ? onBack() : signOut())}>Back</button>
          <Button onClick={submit} loading={busy}>{mode === "create" ? "Start free trial" : "Join team"}<ArrowRight className="h-4 w-4" /></Button>
        </div>
      </Card>
    </div>
  );
}
