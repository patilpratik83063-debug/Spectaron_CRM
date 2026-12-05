import { useState } from "react";
import { Phone, Building2, KeyRound, ArrowRight, Mic, Sparkles, MessageCircle, BarChart3 } from "lucide-react";
import { useApp } from "@/store/app";
import { repo, type SupabaseRepo } from "@/lib/db";
import { Button, Card, Field, Input, Select, Avatar, Tabs } from "@/components/ui";
import { toast, errorMessage } from "@/components/ui/toast";
import { normalizePhone } from "@/lib/utils";
import { DEMO_MEMBER_IDS } from "@/lib/seed";

const INDUSTRIES = ["Travel agency & bus operator", "Real estate broker", "Coaching & admissions", "Two-wheeler / car dealer", "Solar installer", "Loan DSA / insurance agent", "Other"];

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <img src="/favicon.svg" className="h-8 w-8" alt="" />
      <span className="text-lg font-semibold tracking-tight">Spectraon</span>
    </div>
  );
}

function Pitch() {
  const points = [
    { icon: Mic, text: "Reps call from their own Android phones. The phone's recorder captures the call." },
    { icon: Sparkles, text: "AI fills need, budget, next step, follow-up date and lead temperature, in Marathi, Hindi or English." },
    { icon: MessageCircle, text: "A ready-to-send WhatsApp reply after every call. One tap to send." },
    { icon: BarChart3, text: "Owners get every rep's calls, hot leads and an 8 pm daily digest." },
  ];
  return (
    <div className="relative hidden overflow-hidden bg-brand-900 p-10 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-700/40 blur-3xl" />
      <div className="relative">
        <div className="flex items-center gap-2">
          <img src="/favicon.svg" className="h-8 w-8" alt="" />
          <span className="text-lg font-semibold">Spectraon</span>
        </div>
      </div>
      <div className="relative max-w-md">
        <h1 className="text-4xl font-semibold leading-tight tracking-tight">Your team keeps calling.<br />The CRM fills itself.</h1>
        <ul className="mt-8 space-y-4">
          {points.map((p) => (
            <li key={p.text} className="flex gap-3 text-sm text-brand-100">
              <span className="mt-0.5 rounded-lg bg-white/10 p-1.5"><p.icon className="h-4 w-4" /></span>
              {p.text}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative text-xs text-brand-300">From ₹599 per user per month · 14-day free trial, no card</p>
    </div>
  );
}

export function LoginPage() {
  const { isDemo, signInDemo } = useApp();
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <Pitch />
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use your mobile number or Google account.</p>
          {isDemo ? <DemoLogin onPick={signInDemo} /> : <SupabaseLogin />}
        </div>
      </div>
    </div>
  );
}

function DemoLogin({ onPick }: { onPick: (id: string) => void }) {
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [otp, setOtp] = useState("");
  const people = [
    { id: DEMO_MEMBER_IDS.owner, name: "Anil Deshmukh", role: "Owner", desc: "Sees everything: dashboard, digest, billing" },
    { id: DEMO_MEMBER_IDS.manager, name: "Sneha Kulkarni", role: "Manager", desc: "Assigns leads, coaches reps" },
    { id: DEMO_MEMBER_IDS.rep, name: "Priya Jadhav", role: "Rep", desc: "Sees only her own leads" },
  ];
  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <b>Demo mode.</b> No Supabase keys are configured, so data is stored in this browser. Pick a person to explore a Pune travel agency with 4 reps and 2 weeks of calls.
      </div>
      <div className="space-y-2">
        {people.map((p) => (
          <button key={p.id} onClick={() => onPick(p.id)} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-brand-400 hover:bg-brand-50/40 cursor-pointer">
            <Avatar name={p.name} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{p.name} <span className="text-slate-400">· {p.role}</span></span>
              <span className="block text-xs text-slate-500">{p.desc}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </button>
        ))}
      </div>
      <div className="relative text-center text-xs text-slate-400">
        <span className="bg-slate-50 px-2">or try the sign-up flow</span>
        <div className="absolute inset-x-0 top-1/2 -z-10 border-t border-slate-200" />
      </div>
      {step === "phone" ? (
        <form onSubmit={(e) => { e.preventDefault(); if (normalizePhone(phone).length < 13) return toast.error("Enter a 10-digit mobile number"); setStep("otp"); toast("OTP sent (demo: use 123456)"); }} className="space-y-3">
          <Field label="Mobile number"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" inputMode="tel" /></Field>
          <Button className="w-full" type="submit"><Phone className="h-4 w-4" />Send OTP</Button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (otp !== "123456") return toast.error("Wrong OTP. In demo mode it's 123456"); sessionStorage.setItem("spectraon-signup-phone", normalizePhone(phone)); window.location.hash = "#onboarding"; window.dispatchEvent(new HashChangeEvent("hashchange")); }} className="space-y-3">
          <Field label="Enter OTP" hint="Demo OTP: 123456"><Input value={otp} onChange={(e) => setOtp(e.target.value)} inputMode="numeric" maxLength={6} autoFocus /></Field>
          <Button className="w-full" type="submit"><KeyRound className="h-4 w-4" />Verify &amp; continue</Button>
        </form>
      )}
    </div>
  );
}

function SupabaseLogin() {
  const client = (repo as SupabaseRepo).client;
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    try {
      const { error } = await client.auth.signInWithOtp({ phone: normalizePhone(phone) });
      if (error) throw error;
      setStep("otp");
      toast("OTP sent by SMS");
    } catch (e) {
      toast.error("Could not send OTP", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    setBusy(true);
    try {
      const { error } = await client.auth.verifyOtp({ phone: normalizePhone(phone), token: otp, type: "sms" });
      if (error) throw error;
    } catch (e) {
      toast.error("Invalid OTP", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const google = async () => {
    const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) toast.error("Google sign-in failed", error.message);
  };

  return (
    <div className="mt-6 space-y-4">
      {step === "phone" ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="space-y-3">
          <Field label="Mobile number"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" inputMode="tel" /></Field>
          <Button className="w-full" type="submit" loading={busy}><Phone className="h-4 w-4" />Send OTP</Button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="space-y-3">
          <Field label={`OTP sent to ${phone}`}><Input value={otp} onChange={(e) => setOtp(e.target.value)} inputMode="numeric" maxLength={6} autoFocus /></Field>
          <Button className="w-full" type="submit" loading={busy}>Verify</Button>
          <button type="button" className="w-full text-xs text-slate-500 hover:underline cursor-pointer" onClick={() => setStep("phone")}>Change number</button>
        </form>
      )}
      <div className="relative text-center text-xs text-slate-400">
        <span className="bg-slate-50 px-2">or</span>
        <div className="absolute inset-x-0 top-1/2 -z-10 border-t border-slate-200" />
      </div>
      <Button variant="outline" className="w-full" onClick={google}>
        <svg className="h-4 w-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" /></svg>
        Continue with Google
      </Button>
    </div>
  );
}

export function OnboardingPage({ onBack }: { onBack?: () => void }) {
  const { createOrganization, joinOrganization, signOut, isDemo } = useApp();
  const inviteCode = new URLSearchParams(window.location.search).get("code") ?? "";
  const [mode, setMode] = useState<"create" | "join">(inviteCode ? "join" : "create");
  const [busy, setBusy] = useState(false);
  const signupPhone = sessionStorage.getItem("spectraon-signup-phone") ?? "";
  const [f, setF] = useState({ org_name: "", industry: INDUSTRIES[0]!, member_name: "", phone: signupPhone, email: "", code: inviteCode });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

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
      sessionStorage.removeItem("spectraon-signup-phone");
    } catch (e) {
      toast.error("Could not continue", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <Card className="w-full max-w-lg p-6">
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
