/** Deterministic demo data: a Pune travel agency with 4 reps and 2 weeks of calls. */
import type {
  Activity,
  AuditEntry,
  Call,
  CallInsight,
  FieldEdit,
  IgnoreNumber,
  Invite,
  KnowledgeItem,
  Lead,
  Member,
  Organization,
  Subscription,
  Task,
  Transcript,
  UsageEntry,
} from "./types";
import { COST, estimateTokens, runScenario } from "./ai-sim";
import { addDays, currentPeriod, startOfDay } from "./utils";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_ORG_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_MEMBER_IDS = {
  owner: "00000000-0000-4000-8000-0000000000a1",
  manager: "00000000-0000-4000-8000-0000000000a2",
  rep: "00000000-0000-4000-8000-0000000000a3",
};

const FIRST = ["Rahul", "Sneha", "Vikram", "Pooja", "Nitin", "Swati", "Mahesh", "Anjali", "Sachin", "Rupali", "Ganesh", "Meera", "Prashant", "Shweta", "Tushar", "Neha", "Yogesh", "Aarti", "Kiran", "Deepak", "Manisha", "Suresh", "Vaishali", "Omkar", "Ritu", "Ajay", "Smita", "Harish", "Komal", "Rajesh", "Varsha", "Abhijit", "Pallavi", "Sandeep", "Madhuri", "Ketan", "Snehal", "Mangesh", "Jyoti", "Nilesh"];
const LAST = ["Joshi", "Kulkarni", "Deshpande", "Gaikwad", "Bhosale", "Chavan", "Pawar", "Sawant", "Kale", "Mane", "Patankar", "Wagh", "Sharma", "Verma", "Gupta", "Agarwal", "Mehta", "Iyer", "Naik", "Thakur", "Jagtap", "Shirke", "Salunkhe", "Kadam"];
const CITIES = ["Pune", "Pune", "Pune", "Mumbai", "Nashik", "Nagpur", "Satara", "Kolhapur", "Pimpri-Chinchwad", "Thane"];
const SOURCES = ["Inbound call", "Facebook Lead Ads", "Website", "JustDial", "IndiaMART", "Referral", "Walk-in"];
const DEVICES = ["Xiaomi Redmi Note 13", "Samsung Galaxy M34", "Vivo Y28", "Realme Narzo 70", "OnePlus Nord CE4"];

export function buildSeed() {
  const rnd = mulberry32(42);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]!;
  const between = (a: number, b: number) => Math.round(a + rnd() * (b - a));
  let idCounter = 1;
  const id = () => `00000000-0000-4000-9000-${(idCounter++).toString(16).padStart(12, "0")}`;

  const now = new Date();
  const today = startOfDay(now);
  const period = currentPeriod(now);
  const iso = (d: Date) => d.toISOString();

  const org: Organization = {
    id: DEMO_ORG_ID,
    name: "Sahyadri Tours & Travels",
    industry: "Travel agency & bus operator",
    plan: "trial",
    seats: 7,
    language: "mr",
    timezone: "Asia/Kolkata",
    virtual_number: "+918047192231",
    pipeline_stages: ["New", "Contacted", "Interested", "Visit/Demo", "Won", "Lost"],
    retention_days: 90,
    digest_hour: 20,
    digest_email: "owner@sahyadritours.example",
    receptionist_enabled: true,
    receptionist_minutes_included: 800,
    trial_ends_at: iso(addDays(today, 9)),
    created_at: iso(addDays(today, -5 - 14)),
  };

  const mk = (mid: string, name: string, role: Member["role"], phone: string, device: string | null, syncAgoMin: number | null, admin = false): Member => ({
    id: mid,
    org_id: org.id,
    user_id: null,
    name,
    role,
    phone,
    email: null,
    device_id: device ? `dev-${mid.slice(-4)}` : null,
    device_model: device,
    last_sync_at: syncAgoMin === null ? null : iso(new Date(now.getTime() - syncAgoMin * 60000)),
    active: true,
    is_platform_admin: admin,
    created_at: org.created_at,
  });

  const members: Member[] = [
    mk(DEMO_MEMBER_IDS.owner, "Anil Deshmukh", "owner", "+919822011122", "Samsung Galaxy S23", 12, true),
    mk(DEMO_MEMBER_IDS.manager, "Sneha Kulkarni", "manager", "+919822033344", null, null),
    mk(DEMO_MEMBER_IDS.rep, "Priya Jadhav", "rep", "+919822055566", DEVICES[0]!, 4),
    mk(id(), "Amit Shinde", "rep", "+919822077788", DEVICES[1]!, 9),
    mk(id(), "Kavita More", "rep", "+919822099900", DEVICES[2]!, 26),
    mk(id(), "Sagar Pawar", "rep", "+919823011223", DEVICES[3]!, 60 * 9), // stale device → sync alert
  ];
  const reps = members.filter((m) => m.role === "rep");

  // Branches (enterprise feature): Pune HQ and Nashik
  const teamPune = id();
  const teamNashik = id();
  const teams = [
    { id: teamPune, org_id: org.id, name: "Pune HQ", city: "Pune", manager_member_id: DEMO_MEMBER_IDS.manager, created_at: org.created_at },
    { id: teamNashik, org_id: org.id, name: "Nashik branch", city: "Nashik", manager_member_id: null, created_at: org.created_at },
  ];
  members[1]!.team_id = teamPune;
  reps.forEach((r, i) => (r.team_id = i < 2 ? teamPune : teamNashik));

  // ---------- Leads ----------
  const leads: Lead[] = [];
  const leadScenario = new Map<string, number>();
  const usedPhones = new Set<string>();
  for (let i = 0; i < 64; i++) {
    let phone = "";
    do phone = `+91${pick(["98", "97", "96", "88", "70", "90", "99"])}${between(10000000, 99999999)}`;
    while (usedPhones.has(phone));
    usedPhones.add(phone);
    const created = addDays(today, -between(1, 16));
    const lead: Lead = {
      id: id(),
      org_id: org.id,
      phone,
      name: `${pick(FIRST)} ${pick(LAST)}`,
      source: pick(SOURCES),
      stage: "New",
      temperature: null,
      owner_member_id: reps[i % reps.length]!.id,
      next_follow_up_at: null,
      need: null,
      budget: null,
      city: pick(CITIES),
      created_at: iso(created),
      updated_at: iso(created),
    };
    leads.push(lead);
    leadScenario.set(lead.id, Math.floor(rnd() * 10));
  }

  const calls: Call[] = [];
  const transcripts: Transcript[] = [];
  const insights: CallInsight[] = [];
  const activities: Activity[] = [];
  const tasks: Task[] = [];
  const usage: UsageEntry[] = [];
  const edits: FieldEdit[] = [];

  const lastInsightByLead = new Map<string, { ins: CallInsight; stage: string; at: Date }>();

  // ---------- Calls over the past 14 days ----------
  for (let dayOffset = 13; dayOffset >= 0; dayOffset--) {
    const day = addDays(today, -dayOffset);
    if (day.getDay() === 0) continue; // Sunday off
    for (const rep of reps) {
      const myLeads = leads.filter((l) => l.owner_member_id === rep.id && new Date(l.created_at) <= day);
      if (!myLeads.length) continue;
      const isToday = dayOffset === 0;
      const maxHour = isToday ? Math.max(10, now.getHours()) : 19;
      const n = isToday ? between(3, 7) : between(5, 10);
      for (let k = 0; k < n; k++) {
        const lead = pick(myLeads);
        const at = new Date(day);
        at.setHours(between(10, Math.min(19, maxHour)), between(0, 59), 0, 0);
        if (at > now) at.setTime(now.getTime() - between(5, 90) * 60000);
        const connected = rnd() > 0.25;
        const scenarioIdx = leadScenario.get(lead.id)!;
        const callId = id();

        if (!connected) {
          calls.push({
            id: callId, org_id: org.id, lead_id: lead.id, member_id: rep.id, phone: lead.phone,
            direction: "outbound", started_at: iso(at), duration_s: between(0, 25), audio_path: null,
            status: "no_recording", channel: "rep_phone", outcome: "no_answer", error: null, created_at: iso(at),
          });
          activities.push({ id: id(), org_id: org.id, lead_id: lead.id, type: "call", ref_id: callId, body: null, member_id: rep.id, created_at: iso(at) });
          continue;
        }

        const out = runScenario(scenarioIdx, { name: lead.name, rep: rep.name.split(" ")[0]!, biz: org.name }, at);
        const duration = between(out.durationRange[0], out.durationRange[1]);
        const recent = now.getTime() - at.getTime() < 25 * 60000;
        const failed = !recent && rnd() < 0.03;
        const status: Call["status"] = recent ? (rnd() > 0.5 ? "processing" : "uploaded") : failed ? "failed" : "done";

        calls.push({
          id: callId, org_id: org.id, lead_id: lead.id, member_id: rep.id, phone: lead.phone,
          direction: rnd() > 0.8 ? "inbound" : "outbound", started_at: iso(at), duration_s: duration,
          audio_path: `${org.id}/${callId}.opus`, status, channel: "rep_phone", outcome: null,
          error: failed ? "LLM returned invalid JSON twice" : null, created_at: iso(at),
        });
        activities.push({ id: id(), org_id: org.id, lead_id: lead.id, type: "call", ref_id: callId, body: null, member_id: rep.id, created_at: iso(at) });

        if (status !== "done") continue;

        const tokens = estimateTokens(out.transcript);
        const speech = Math.round(duration * 0.82);
        transcripts.push({ id: id(), call_id: callId, org_id: org.id, text: out.transcript, language: out.language, asr_model: out.language === "en" ? "omnilingual-300m" : "indicconformer-600m", audio_seconds: speech });
        const ins: CallInsight = {
          id: id(), call_id: callId, org_id: org.id, customer_name: lead.name, need: out.need, budget: out.budget,
          next_step: out.next_step, follow_up_date: out.follow_up_date, temperature: out.temperature, sentiment: out.sentiment,
          doubts: out.doubts, objections: out.objections, summary: out.summary, suggested_message: out.suggested_message,
          coaching_tip: out.coaching_tip, llm_tokens: tokens,
        };
        insights.push(ins);
        usage.push(
          { id: id(), org_id: org.id, period: currentPeriod(at), kind: "asr_seconds", quantity: speech, cost_inr: +(speech * COST.asrPerSecond).toFixed(3), call_id: callId, created_at: iso(at) },
          { id: id(), org_id: org.id, period: currentPeriod(at), kind: "llm_tokens", quantity: tokens, cost_inr: +(tokens * COST.llmPerToken).toFixed(3), call_id: callId, created_at: iso(at) },
        );
        if (rnd() < 0.14) {
          const field = pick(["budget", "next_step", "follow_up_date", "need"] as const);
          edits.push({ id: id(), org_id: org.id, call_id: callId, field, ai_value: String(ins[field] ?? ""), human_value: field === "budget" ? "₹45,000" : String(ins[field] ?? "") + " (edited)", edited_by: rep.id, created_at: iso(at) });
        }
        lastInsightByLead.set(lead.id, { ins, stage: out.stage, at });

        if (rnd() < 0.55) {
          const t = new Date(at.getTime() + between(2, 20) * 60000);
          activities.push({ id: id(), org_id: org.id, lead_id: lead.id, type: "whatsapp_out", ref_id: callId, body: out.suggested_message, member_id: rep.id, created_at: iso(t) });
          if (rnd() < 0.45) {
            activities.push({ id: id(), org_id: org.id, lead_id: lead.id, type: "whatsapp_in", ref_id: null, body: pick(["Thanks, will check and revert 👍", "Ok", "Can you share hotel photos?", "Price thoda kam hoga kya?", "Thank you, will let you know", "Okay, let's talk in the evening"]), member_id: null, created_at: iso(new Date(t.getTime() + between(10, 240) * 60000)) });
          }
        }
      }
    }
  }

  // ---------- Roll insights up to leads, create tasks ----------
  for (const lead of leads) {
    const last = lastInsightByLead.get(lead.id);
    if (!last) {
      const anyCall = calls.some((c) => c.lead_id === lead.id);
      lead.stage = anyCall ? "Contacted" : "New";
      if (!anyCall) {
        const due = new Date(today);
        due.setHours(between(11, 17), 0, 0, 0);
        tasks.push({ id: id(), org_id: org.id, lead_id: lead.id, assignee_id: lead.owner_member_id, title: "First call to new lead", type: "call_back", due_at: iso(due), done_at: null, created_at: lead.created_at });
        lead.next_follow_up_at = iso(due);
      }
      continue;
    }
    const { ins, stage, at } = last;
    lead.need = ins.need;
    lead.budget = ins.budget;
    lead.temperature = ins.temperature;
    lead.stage = stage;
    if (stage === "Visit/Demo" && rnd() < 0.45) lead.stage = "Won";
    lead.updated_at = iso(at);
    if (lead.stage !== "New") {
      activities.push({ id: id(), org_id: org.id, lead_id: lead.id, type: "stage_change", ref_id: null, body: `New → ${lead.stage}`, member_id: lead.owner_member_id, created_at: iso(new Date(at.getTime() + 60000)) });
    }
    if (ins.follow_up_date && lead.stage !== "Won" && lead.stage !== "Lost") {
      lead.next_follow_up_at = ins.follow_up_date;
      tasks.push({ id: id(), org_id: org.id, lead_id: lead.id, assignee_id: lead.owner_member_id, title: ins.next_step ?? "Follow up", type: "follow_up", due_at: ins.follow_up_date, done_at: null, created_at: iso(at) });
    }
  }
  // Some completed historical tasks
  for (const lead of leads.slice(0, 18)) {
    const d = addDays(today, -between(2, 10));
    tasks.push({ id: id(), org_id: org.id, lead_id: lead.id, assignee_id: lead.owner_member_id, title: "Send brochure on WhatsApp", type: "follow_up", due_at: iso(d), done_at: iso(d), created_at: iso(addDays(d, -1)) });
  }
  // Notes
  for (const lead of leads.filter((_, i) => i % 7 === 0)) {
    activities.push({ id: id(), org_id: org.id, lead_id: lead.id, type: "note", ref_id: null, body: pick(["Customer prefers calls after 6 pm.", "Referred by Joshi family (Kothrud).", "Asked for EMI option on packages above ₹1L.", "Senior citizens in group: request ground-floor rooms."]), member_id: DEMO_MEMBER_IDS.manager, created_at: iso(addDays(today, -between(0, 6))) });
  }

  // ---------- AI Receptionist calls ----------
  const receptionistScenarios = [0, 2, 4, 6];
  for (let i = 0; i < 9; i++) {
    const at = addDays(now, -between(0, 6));
    at.setHours(between(13, 21), between(0, 59));
    if (at > now) at.setTime(now.getTime() - 3600000);
    const lead = leads[40 + i]!;
    const callId = id();
    const out = runScenario(receptionistScenarios[i % 4]!, { name: lead.name, rep: "Sahyadri AI", biz: org.name }, at);
    const duration = between(70, 160);
    calls.push({ id: callId, org_id: org.id, lead_id: lead.id, member_id: null, phone: lead.phone, direction: "inbound", started_at: iso(at), duration_s: duration, audio_path: `${org.id}/${callId}.opus`, status: "done", channel: "ai_receptionist", outcome: null, error: null, created_at: iso(at) });
    transcripts.push({ id: id(), call_id: callId, org_id: org.id, text: `AI: Hello, thank you for calling ${org.name}. How can I help you?\n${out.transcript.split("\n").filter((l) => l.startsWith("Customer")).join("\nAI: Noted, thank you.\n")}\nAI: Thank you! Our team will call you back within 15 minutes.`, language: out.language, asr_model: "sarvam-saarika-v2", audio_seconds: duration });
    insights.push({ id: id(), call_id: callId, org_id: org.id, customer_name: lead.name, need: out.need, budget: out.budget, next_step: "Owner to call back within 15 minutes", follow_up_date: iso(new Date(at.getTime() + 15 * 60000)), temperature: out.temperature, sentiment: out.sentiment, doubts: out.doubts, objections: [], summary: `[AI Receptionist] ${out.summary}`, suggested_message: out.suggested_message, coaching_tip: null, llm_tokens: estimateTokens(out.transcript) });
    activities.push({ id: id(), org_id: org.id, lead_id: lead.id, type: "call", ref_id: callId, body: null, member_id: null, created_at: iso(at) });
    usage.push(
      { id: id(), org_id: org.id, period: currentPeriod(at), kind: "agent_minutes", quantity: +(duration / 60).toFixed(2), cost_inr: +((duration / 60) * COST.agentPerMinute).toFixed(2), call_id: callId, created_at: iso(at) },
      { id: id(), org_id: org.id, period: currentPeriod(at), kind: "telephony_minutes", quantity: Math.ceil(duration / 60), cost_inr: +(Math.ceil(duration / 60) * 0.45).toFixed(2), call_id: callId, created_at: iso(at) },
    );
    if (out.temperature === "hot") {
      tasks.push({ id: id(), org_id: org.id, lead_id: lead.id, assignee_id: DEMO_MEMBER_IDS.owner, title: `Call back (AI Receptionist hot lead): ${out.need}`, type: "call_back", due_at: iso(new Date(at.getTime() + 15 * 60000)), done_at: i % 3 === 0 ? null : iso(new Date(at.getTime() + 12 * 60000)), created_at: iso(at) });
    }
    if (lead.source !== "AI Receptionist" && i % 2 === 0) lead.source = "AI Receptionist";
  }

  // ---------- Knowledge base ----------
  const kb = (kind: KnowledgeItem["kind"], title: string, body: string, price_min: number | null = null, price_max: number | null = null, link: string | null = null): KnowledgeItem => ({ id: id(), org_id: org.id, kind, title, body, price_min, price_max, link, created_at: org.created_at });
  const knowledge: KnowledgeItem[] = [
    kb("product", "Goa 3N/4D family package", "Calangute beach hotel (pool), breakfast, North & South Goa sightseeing, airport/railway pickup-drop. Kids under 5 free.", 38000, 52000, "https://example.com/goa.pdf"),
    kb("product", "Kashmir 5N/6D honeymoon", "Srinagar houseboat (1N), Gulmarg (2N), Pahalgam (2N), Gulmarg gondola phase 1, airport pickup, candle-light dinner add-on ₹2,500.", 72000, 85000),
    kb("product", "Pune–Shirdi AC pushback bus", "Daily 6:00 am from Swargate, return 7:00 pm. Group fare for 10+ people.", 1400, 1600),
    kb("product", "Ashtavinayak 2-day yatra", "AC bus, pure veg sattvik meals, night stay at Ranjangaon, darshan assistance for senior citizens.", 3200, 3800),
    kb("product", "Corporate offsites: Lonavala / Mahabaleshwar", "Resorts with conference halls, team-building activities, 45-seater AC coach from Hinjewadi / Magarpatta.", 4500, 8000),
    kb("product", "Dubai 4N/5D family package", "Burj Khalifa (124th floor), desert safari with BBQ dinner, Dhow cruise, visa, flights ex-Pune/Mumbai.", 38000, 45000),
    kb("offer", "Early-bird summer 2027", "Book Kerala / Kashmir packages before 31 Jan and get 8% off plus free travel insurance."),
    kb("faq", "Cancellation & refund policy", "Free cancellation 15+ days before travel; 50% refund 7–14 days; no refund within 7 days. Refunds within 7 working days."),
    kb("faq", "Passport validity for international trips", "Passport must be valid for at least 6 months from the return date. We assist with Tatkal renewal checklists."),
    kb("info", "Office address & timings", "Office 12, Shivaji Nagar, Pune 411005. Mon–Sat 10 am – 8 pm. Sunday closed."),
  ];

  const ignore: IgnoreNumber[] = [
    { id: id(), org_id: org.id, phone: "+919822000001", label: "Home", scope: "personal", member_id: DEMO_MEMBER_IDS.rep, created_at: org.created_at },
    { id: id(), org_id: org.id, phone: "+919822000002", label: "Family: Aai", scope: "personal", member_id: DEMO_MEMBER_IDS.owner, created_at: org.created_at },
    { id: id(), org_id: org.id, phone: "+919811122233", label: "Accountant (CA Mehta)", scope: "do_not_answer", member_id: null, created_at: org.created_at },
    { id: id(), org_id: org.id, phone: "+919811144455", label: "Bus vendor: Prasanna Travels", scope: "do_not_answer", member_id: null, created_at: org.created_at },
  ];

  const invites: Invite[] = [{ id: id(), org_id: org.id, code: "SAHY42", role: "rep", created_by: DEMO_MEMBER_IDS.owner, accepted_by: null, created_at: iso(addDays(today, -1)) }];

  const subscriptions: Subscription[] = [
    { id: id(), org_id: org.id, razorpay_sub_id: null, plan: "trial", billing: "annual", seats: 7, status: "trialing", renews_at: org.trial_ends_at, created_at: org.created_at },
  ];

  const audit: AuditEntry[] = [
    { id: id(), org_id: org.id, actor_id: DEMO_MEMBER_IDS.owner, action: "import", detail: "Imported 42 leads from CSV (leads_nov.csv)", created_at: iso(addDays(today, -15)) },
    { id: id(), org_id: org.id, actor_id: DEMO_MEMBER_IDS.manager, action: "export", detail: "Exported 64 leads to CSV", created_at: iso(addDays(today, -3)) },
  ];

  // ---------- Other tenants (internal admin panel only) ----------
  const otherOrgs: Organization[] = [];
  const tenants: [string, string, Organization["plan"], number, number, number][] = [
    ["Nashik Realty Associates", "Real estate broker", "starter", 5, 3100, 210],
    ["Pinnacle Coaching Classes", "Coaching & admissions", "growth", 9, 6400, 380],
    ["Shree Ganesh Motors", "Two-wheeler dealer", "starter", 4, 2200, 140],
    ["SunPower Solar Nagpur", "Solar installer", "trial", 3, 900, 60],
  ];
  for (const [name, industry, plan, seats, minutes, callsN] of tenants) {
    const oid = id();
    otherOrgs.push({ ...org, id: oid, name, industry, plan, seats, virtual_number: null, receptionist_enabled: name.startsWith("Pinnacle"), digest_email: null, created_at: iso(addDays(today, -between(20, 60))) });
    subscriptions.push({ id: id(), org_id: oid, razorpay_sub_id: plan === "trial" ? null : `sub_${id().slice(-10)}`, plan, billing: plan === "growth" ? "monthly" : "annual", seats, status: plan === "trial" ? "trialing" : "active", renews_at: iso(addDays(today, between(20, 300))), created_at: iso(addDays(today, -30)) });
    for (let s = 0; s < seats; s++) {
      members.push({ ...mk(id(), `${pick(FIRST)} ${pick(LAST)}`, s === 0 ? "owner" : "rep", `+9198${between(10000000, 99999999)}`, pick(DEVICES), between(5, 300)), org_id: oid });
    }
    const tokens = callsN * 3150;
    usage.push(
      { id: id(), org_id: oid, period, kind: "asr_seconds", quantity: minutes * 60, cost_inr: +(minutes * 60 * COST.asrPerSecond).toFixed(2), call_id: null, created_at: iso(now) },
      { id: id(), org_id: oid, period, kind: "llm_tokens", quantity: tokens, cost_inr: +(tokens * COST.llmPerToken).toFixed(2), call_id: null, created_at: iso(now) },
    );
    if (name.startsWith("Pinnacle")) {
      usage.push({ id: id(), org_id: oid, period, kind: "agent_minutes", quantity: 412, cost_inr: 412 * COST.agentPerMinute, call_id: null, created_at: iso(now) });
      calls.push({ id: id(), org_id: oid, lead_id: null, member_id: null, phone: "+919900011122", direction: "outbound", started_at: iso(addDays(now, -1)), duration_s: 212, audio_path: `${oid}/x.opus`, status: "failed", channel: "rep_phone", outcome: null, error: "ASR timeout after 120s", created_at: iso(addDays(now, -1)) });
    }
  }

  return {
    organizations: [org, ...otherOrgs],
    members,
    leads,
    calls,
    transcripts,
    call_insights: insights,
    field_edits: edits,
    activities,
    tasks,
    knowledge_base: knowledge,
    ignore_numbers: ignore,
    usage_ledger: usage,
    subscriptions,
    invites,
    audit_log: audit,
    teams,
    payments: [],
  };
}
