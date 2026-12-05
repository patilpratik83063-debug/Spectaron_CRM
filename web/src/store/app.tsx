import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isDemo, repo, LocalRepo, SupabaseRepo, supabaseConfigured, exitDemo } from "@/lib/db";
import type { CreateOrgArgs, JoinOrgArgs } from "@/lib/db/repo";
import type {
  Activity,
  Call,
  CallInsight,
  IgnoreNumber,
  InsightField,
  KnowledgeItem,
  Lead,
  Member,
  Organization,
  Plan,
  Role,
  TableMap,
  TableName,
  Task,
  Team,
  Transcript,
} from "@/lib/types";

export interface PaymentReceipt {
  ok: true;
  mode: "test" | "live";
  order_id: string;
  payment_id: string;
  invoice_number: string;
  status: string;
  method: string | null;
  paid_at: string;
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
import { COST, estimateTokens, runScenario, SCENARIOS } from "@/lib/ai-sim";
import { currentPeriod, downloadFile, last10, normalizePhone, nowIso, randomCode } from "@/lib/utils";
import { leadsToCsv, type ImportRow } from "@/lib/csv";
import { DEMO_ORG_ID } from "@/lib/seed";
import { toast } from "@/components/ui/toast";

const DEMO_SESSION_KEY = "vistaleads-demo-session";

type OrgTable = Exclude<TableName, "organizations" | "transcripts">;
export type OrgData = { [K in OrgTable]: TableMap[K][] };

const ORG_TABLES: OrgTable[] = [
  "members",
  "leads",
  "calls",
  "call_insights",
  "field_edits",
  "activities",
  "tasks",
  "knowledge_base",
  "ignore_numbers",
  "usage_ledger",
  "subscriptions",
  "invites",
  "audit_log",
  "teams",
  "payments",
];

const emptyData = (): OrgData =>
  Object.fromEntries(ORG_TABLES.map((t) => [t, []])) as unknown as OrgData;

type Status = "loading" | "signed_out" | "needs_org" | "ready";

export interface AdminSnapshot {
  organizations: Organization[];
  members: Member[];
  usage: TableMap["usage_ledger"][];
  subscriptions: TableMap["subscriptions"][];
  failed: Call[];
}

function useAppState() {
  const [status, setStatus] = useState<Status>("loading");
  const [org, setOrg] = useState<Organization | null>(null);
  const [me, setMe] = useState<Member | null>(null);
  const [data, setData] = useState<OrgData>(emptyData);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const orgRef = useRef<Organization | null>(null);
  const meRef = useRef<Member | null>(null);
  orgRef.current = org;
  meRef.current = me;

  // ---------------- session ----------------
  const loadOrgData = useCallback(async (member: Member) => {
    const [orgs, ...tables] = await Promise.all([
      repo.list("organizations", { id: member.org_id }),
      ...ORG_TABLES.map((t) => repo.list(t, { org_id: member.org_id } as never)),
    ]);
    const next = emptyData() as Record<OrgTable, unknown[]>;
    ORG_TABLES.forEach((t, i) => (next[t] = tables[i] as unknown[]));
    setOrg(orgs[0] ?? null);
    setMe(member);
    setData(next as OrgData);
    setStatus("ready");
  }, []);

  const resolveSession = useCallback(async () => {
    if (isDemo) {
      const memberId = localStorage.getItem(DEMO_SESSION_KEY);
      if (!memberId) return setStatus("signed_out");
      const [member] = await repo.list("members", { id: memberId });
      if (!member) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        return setStatus("signed_out");
      }
      return loadOrgData(member);
    }
    const client = (repo as SupabaseRepo).client;
    const { data: s } = await client.auth.getSession();
    const user = s.session?.user;
    if (!user) return setStatus("signed_out");
    setAuthUserId(user.id);
    const members = await repo.list("members", { user_id: user.id, active: true });
    if (!members.length) return setStatus("needs_org");
    return loadOrgData(members[0]!);
  }, [loadOrgData]);

  useEffect(() => {
    resolveSession().catch((e) => {
      console.error(e);
      setStatus("signed_out");
    });
    if (!isDemo) {
      const client = (repo as SupabaseRepo).client;
      const { data: sub } = client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT") resolveSession();
      });
      return () => sub.subscription.unsubscribe();
    }
  }, [resolveSession]);

  const signInDemo = useCallback(
    async (memberId: string) => {
      localStorage.setItem(DEMO_SESSION_KEY, memberId);
      setStatus("loading");
      await resolveSession();
    },
    [resolveSession],
  );

  const signOut = useCallback(async () => {
    if (isDemo && supabaseConfigured) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      return exitDemo();
    }
    if (isDemo) localStorage.removeItem(DEMO_SESSION_KEY);
    else await (repo as SupabaseRepo).client.auth.signOut();
    setOrg(null);
    setMe(null);
    setData(emptyData());
    setStatus("signed_out");
  }, []);

  const createOrganization = useCallback(
    async (args: CreateOrgArgs) => {
      const res = await repo.createOrganization(args);
      if (isDemo) return signInDemo(res.member_id);
      await resolveSession();
    },
    [resolveSession, signInDemo],
  );

  const joinOrganization = useCallback(
    async (args: JoinOrgArgs) => {
      const res = await repo.joinOrganization(args);
      if (isDemo) return signInDemo(res.member_id);
      await resolveSession();
    },
    [resolveSession, signInDemo],
  );

  const reload = useCallback(async () => {
    if (meRef.current) await loadOrgData(meRef.current);
  }, [loadOrgData]);

  // ---------------- generic mutations ----------------
  const insert = useCallback(async <T extends OrgTable>(table: T, rows: Partial<TableMap[T]>[]) => {
    const orgId = orgRef.current!.id;
    const created = await repo.insert(table, rows.map((r) => ({ org_id: orgId, ...r })) as Partial<TableMap[T]>[]);
    setData((d) => ({ ...d, [table]: [...(d[table] as TableMap[T][]), ...created] }));
    return created;
  }, []);

  const update = useCallback(async <T extends OrgTable>(table: T, id: string, patch: Partial<TableMap[T]>) => {
    const row = await repo.update(table, id, patch);
    setData((d) => ({ ...d, [table]: (d[table] as (TableMap[T] & { id: string })[]).map((r) => (r.id === id ? row : r)) }));
    return row;
  }, []);

  const remove = useCallback(async <T extends OrgTable>(table: T, id: string) => {
    await repo.remove(table, id);
    setData((d) => ({ ...d, [table]: (d[table] as unknown as { id: string }[]).filter((r) => r.id !== id) }));
  }, []);

  const audit = useCallback(
    (action: TableMap["audit_log"]["action"], detail: string) =>
      insert("audit_log", [{ actor_id: meRef.current?.id ?? null, action, detail }]),
    [insert],
  );

  // ---------------- derived / permissions ----------------
  const role: Role = me?.role ?? "rep";
  const isRep = role === "rep";
  const can = useMemo(
    () => ({
      seeAllLeads: !isRep,
      manageTeam: role === "owner" || role === "manager",
      billing: role === "owner",
      settings: role === "owner",
      platformAdmin: !!me?.is_platform_admin,
    }),
    [role, isRep, me],
  );

  const hasGrowth = org?.plan === "growth" || org?.plan === "trial";

  const leads = useMemo(
    () => (isRep && me ? data.leads.filter((l) => l.owner_member_id === me.id) : data.leads),
    [data.leads, isRep, me],
  );
  const visibleLeadIds = useMemo(() => new Set(leads.map((l) => l.id)), [leads]);
  const calls = useMemo(
    () => (isRep && me ? data.calls.filter((c) => c.member_id === me.id || (c.lead_id && visibleLeadIds.has(c.lead_id))) : data.calls),
    [data.calls, isRep, me, visibleLeadIds],
  );
  const tasks = useMemo(
    () => (isRep && me ? data.tasks.filter((t) => t.assignee_id === me.id || (t.lead_id && visibleLeadIds.has(t.lead_id))) : data.tasks),
    [data.tasks, isRep, me, visibleLeadIds],
  );
  const insightByCall = useMemo(() => new Map(data.call_insights.map((i) => [i.call_id, i])), [data.call_insights]);
  const memberById = useMemo(() => new Map(data.members.map((m) => [m.id, m])), [data.members]);
  const leadById = useMemo(() => new Map(data.leads.map((l) => [l.id, l])), [data.leads]);
  const reps = useMemo(() => data.members.filter((m) => m.active && m.role === "rep"), [data.members]);

  // ---------------- leads ----------------
  const findLeadByPhone = useCallback((phone: string) => {
    const key = last10(phone);
    return data.leads.find((l) => last10(l.phone) === key) ?? null;
  }, [data.leads]);

  const createLead = useCallback(
    async (input: Partial<Lead> & { name: string; phone: string }) => {
      const phone = normalizePhone(input.phone);
      if (!phone || last10(phone).length !== 10) throw new Error("Enter a valid 10-digit mobile number");
      const existing = findLeadByPhone(phone);
      if (existing) throw new Error(`A lead with this number already exists: ${existing.name}`);
      const now = nowIso();
      const [lead] = await insert("leads", [
        {
          stage: orgRef.current!.pipeline_stages[0] ?? "New",
          source: "Manual",
          temperature: null,
          owner_member_id: meRef.current!.role === "rep" ? meRef.current!.id : null,
          next_follow_up_at: null,
          need: null,
          budget: null,
          city: null,
          created_at: now,
          ...input,
          phone,
          updated_at: now,
        },
      ]);
      return lead!;
    },
    [insert, findLeadByPhone],
  );

  const updateLead = useCallback(
    async (id: string, patch: Partial<Lead>) => {
      const before = data.leads.find((l) => l.id === id);
      const row = await update("leads", id, { ...patch, updated_at: nowIso() });
      if (before && patch.stage && patch.stage !== before.stage) {
        await insert("activities", [{ lead_id: id, type: "stage_change", body: `${before.stage} → ${patch.stage}`, member_id: meRef.current?.id ?? null, ref_id: null }]);
      }
      if (before && patch.owner_member_id !== undefined && patch.owner_member_id !== before.owner_member_id) {
        const to = patch.owner_member_id ? memberById.get(patch.owner_member_id)?.name : "Unassigned";
        await insert("activities", [{ lead_id: id, type: "assignment", body: `Assigned to ${to}`, member_id: meRef.current?.id ?? null, ref_id: null }]);
      }
      return row;
    },
    [data.leads, update, insert, memberById],
  );

  const assignLeads = useCallback(
    async (ids: string[], memberId: string | null) => {
      for (const id of ids) await updateLead(id, { owner_member_id: memberId });
      toast(`${ids.length} lead${ids.length > 1 ? "s" : ""} reassigned`);
    },
    [updateLead],
  );

  const deleteLead = useCallback(
    async (id: string) => {
      const lead = data.leads.find((l) => l.id === id);
      await remove("leads", id);
      await audit("delete", `Deleted lead ${lead?.name} (${lead?.phone})`);
    },
    [data.leads, remove, audit],
  );

  const mergeLeads = useCallback(
    async (keepId: string, dropId: string) => {
      const keep = data.leads.find((l) => l.id === keepId)!;
      const drop = data.leads.find((l) => l.id === dropId)!;
      for (const c of data.calls.filter((c) => c.lead_id === dropId)) await update("calls", c.id, { lead_id: keepId });
      for (const a of data.activities.filter((a) => a.lead_id === dropId)) await update("activities", a.id, { lead_id: keepId });
      for (const t of data.tasks.filter((t) => t.lead_id === dropId)) await update("tasks", t.id, { lead_id: keepId });
      await update("leads", keepId, {
        need: keep.need ?? drop.need,
        budget: keep.budget ?? drop.budget,
        city: keep.city ?? drop.city,
        temperature: keep.temperature ?? drop.temperature,
        owner_member_id: keep.owner_member_id ?? drop.owner_member_id,
        updated_at: nowIso(),
      });
      await remove("leads", dropId);
      await insert("activities", [{ lead_id: keepId, type: "note", body: `Merged duplicate lead "${drop.name}" (${drop.phone}) into this lead.`, member_id: meRef.current?.id ?? null, ref_id: null }]);
      await audit("merge", `Merged ${drop.name} (${drop.phone}) into ${keep.name} (${keep.phone})`);
      toast("Leads merged");
    },
    [data, update, remove, insert, audit],
  );

  const importLeads = useCallback(
    async (rows: ImportRow[], fileName: string) => {
      let created = 0,
        updated = 0,
        skipped = 0;
      const seen = new Set<string>();
      const toInsert: Partial<Lead>[] = [];
      const now = nowIso();
      const stages = orgRef.current!.pipeline_stages;
      for (const r of rows) {
        const phone = normalizePhone(r.phone);
        const key = last10(phone);
        if (key.length !== 10 || seen.has(key)) {
          skipped++;
          continue;
        }
        seen.add(key);
        const owner = r.owner ? data.members.find((m) => m.name.toLowerCase() === r.owner!.toLowerCase() || last10(m.phone) === last10(r.owner!)) : undefined;
        const existing = findLeadByPhone(phone);
        if (existing) {
          await update("leads", existing.id, {
            need: existing.need ?? (r.need || null),
            budget: existing.budget ?? (r.budget || null),
            city: existing.city ?? (r.city || null),
            updated_at: now,
          });
          updated++;
        } else {
          toInsert.push({
            name: r.name,
            phone,
            source: r.source || "CSV import",
            stage: r.stage && stages.includes(r.stage) ? r.stage : stages[0],
            city: r.city || null,
            need: r.need || null,
            budget: r.budget || null,
            owner_member_id: owner?.id ?? null,
            temperature: null,
            next_follow_up_at: null,
            created_at: now,
            updated_at: now,
          });
          created++;
        }
      }
      if (toInsert.length) await insert("leads", toInsert);
      await audit("import", `Imported ${created} new, updated ${updated}, skipped ${skipped} from ${fileName}`);
      return { created, updated, skipped };
    },
    [data.members, findLeadByPhone, update, insert, audit],
  );

  const exportLeads = useCallback(
    async (list: Lead[]) => {
      downloadFile(`leads-${new Date().toISOString().slice(0, 10)}.csv`, leadsToCsv(list, data.members));
      await audit("export", `Exported ${list.length} leads to CSV`);
    },
    [data.members, audit],
  );

  // ---------------- timeline ----------------
  const addNote = useCallback(
    (leadId: string, body: string) => insert("activities", [{ lead_id: leadId, type: "note", body, member_id: meRef.current?.id ?? null, ref_id: null }]),
    [insert],
  );

  const logWhatsApp = useCallback(
    (leadId: string, body: string, refId: string | null = null) =>
      insert("activities", [{ lead_id: leadId, type: "whatsapp_out", body, member_id: meRef.current?.id ?? null, ref_id: refId }]),
    [insert],
  );

  // ---------------- tasks ----------------
  const syncFollowUp = useCallback(
    async (leadId: string | null, allTasks: Task[]) => {
      if (!leadId) return;
      const next = allTasks
        .filter((t) => t.lead_id === leadId && !t.done_at)
        .sort((a, b) => a.due_at.localeCompare(b.due_at))[0];
      await update("leads", leadId, { next_follow_up_at: next?.due_at ?? null });
    },
    [update],
  );

  const createTask = useCallback(
    async (t: Partial<Task> & { title: string; due_at: string }) => {
      const [task] = await insert("tasks", [{ type: "follow_up", assignee_id: meRef.current?.id ?? null, lead_id: null, done_at: null, ...t }]);
      await syncFollowUp(task!.lead_id, [...data.tasks, task!]);
      return task!;
    },
    [insert, data.tasks, syncFollowUp],
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const t = data.tasks.find((x) => x.id === id)!;
      const row = await update("tasks", id, { done_at: t.done_at ? null : nowIso() });
      await syncFollowUp(t.lead_id, data.tasks.map((x) => (x.id === id ? row : x)));
    },
    [data.tasks, update, syncFollowUp],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const t = data.tasks.find((x) => x.id === id)!;
      await remove("tasks", id);
      await syncFollowUp(t.lead_id, data.tasks.filter((x) => x.id !== id));
    },
    [data.tasks, remove, syncFollowUp],
  );

  // ---------------- AI insights ----------------
  const editInsightField = useCallback(
    async (callId: string, field: InsightField, value: string | null) => {
      const ins = data.call_insights.find((i) => i.call_id === callId);
      if (!ins) return;
      const prev = ins[field as keyof CallInsight] as string | null;
      if ((prev ?? "") === (value ?? "")) return;
      const existing = data.field_edits.find((e) => e.call_id === callId && e.field === field);
      if (existing) await update("field_edits", existing.id, { human_value: value, edited_by: meRef.current!.id });
      else await insert("field_edits", [{ call_id: callId, field, ai_value: prev, human_value: value, edited_by: meRef.current!.id }]);
      await update("call_insights", ins.id, { [field]: value } as Partial<CallInsight>);

      // Propagate to the lead when this is the lead's most recent analysed call.
      const call = data.calls.find((c) => c.id === callId);
      if (!call?.lead_id) return;
      const latest = data.calls
        .filter((c) => c.lead_id === call.lead_id && c.status === "done")
        .sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
      if (latest?.id !== callId) return;
      const leadPatch: Partial<Lead> = {};
      if (field === "temperature") leadPatch.temperature = value as Lead["temperature"];
      if (field === "need") leadPatch.need = value;
      if (field === "budget") leadPatch.budget = value;
      if (field === "customer_name" && value) leadPatch.name = value;
      if (field === "follow_up_date") leadPatch.next_follow_up_at = value;
      if (Object.keys(leadPatch).length) await update("leads", call.lead_id, { ...leadPatch, updated_at: nowIso() });
    },
    [data.call_insights, data.field_edits, data.calls, update, insert],
  );

  const loadTranscript = useCallback(async (callId: string): Promise<Transcript | null> => {
    const [t] = await repo.list("transcripts", { call_id: callId });
    return t ?? null;
  }, []);

  const searchTranscripts = useCallback(async (q: string) => {
    if (!orgRef.current || q.trim().length < 2) return [];
    return repo.search("transcripts", orgRef.current.id, "text", q.trim());
  }, []);

  /**
   * Demo-mode stand-in for the worker pipeline: VAD → ASR → LLM → lead upsert.
   * Runs for a given call that already exists (status uploaded / failed).
   */
  const processCall = useCallback(
    async (call: Call, scenarioIdx?: number) => {
      await update("calls", call.id, { status: "processing", error: null });
      await new Promise((r) => setTimeout(r, 2200));
      let lead = call.lead_id ? data.leads.find((l) => l.id === call.lead_id) ?? null : null;
      const rep = call.member_id ? memberById.get(call.member_id) : null;
      const idx = scenarioIdx ?? Math.floor(Math.random() * SCENARIOS.length);
      const name = lead?.name ?? "Customer";
      const out = runScenario(idx, { name, rep: rep?.name.split(" ")[0] ?? "Team", biz: orgRef.current!.name }, new Date(call.started_at));
      const tokens = estimateTokens(out.transcript);
      const speech = Math.round(call.duration_s * 0.82);
      await repo.insert("transcripts", [{ org_id: orgRef.current!.id, call_id: call.id, text: out.transcript, language: out.language, asr_model: out.language === "en" ? "omnilingual-300m" : "indicconformer-600m", audio_seconds: speech }]);
      await insert("call_insights", [
        {
          call_id: call.id,
          customer_name: name,
          need: out.need,
          budget: out.budget,
          next_step: out.next_step,
          follow_up_date: out.follow_up_date,
          temperature: out.temperature,
          sentiment: out.sentiment,
          doubts: out.doubts,
          objections: out.objections,
          summary: out.summary,
          suggested_message: out.suggested_message,
          coaching_tip: out.coaching_tip,
          llm_tokens: tokens,
        },
      ]);
      await insert("usage_ledger", [
        { period: currentPeriod(), kind: "asr_seconds", quantity: speech, cost_inr: +(speech * COST.asrPerSecond).toFixed(3), call_id: call.id },
        { period: currentPeriod(), kind: "llm_tokens", quantity: tokens, cost_inr: +(tokens * COST.llmPerToken).toFixed(3), call_id: call.id },
      ]);
      if (lead) {
        const stages = orgRef.current!.pipeline_stages;
        const advance = stages.indexOf(out.stage) > stages.indexOf(lead.stage) && lead.stage !== "Won";
        lead = await update("leads", lead.id, {
          need: out.need,
          budget: out.budget ?? lead.budget,
          temperature: out.temperature,
          next_follow_up_at: out.follow_up_date,
          updated_at: nowIso(),
        });
        if (advance) await updateLead(lead.id, { stage: out.stage });
        if (out.follow_up_date) {
          await insert("tasks", [{ lead_id: lead.id, assignee_id: lead.owner_member_id, title: out.next_step, type: "follow_up", due_at: out.follow_up_date, done_at: null }]);
        }
      }
      await update("calls", call.id, { status: "done" });
      toast(`AI notes ready: ${name}`, { description: out.summary.slice(0, 110) + "…", href: lead ? `/leads/${lead.id}` : undefined });
    },
    [data.leads, memberById, insert, update, updateLead],
  );

  /** Demo: a rep finishes a call on their Android phone and the recording is uploaded. */
  const simulateCall = useCallback(async () => {
    const meNow = meRef.current!;
    const repPool = meNow.role === "rep" ? [meNow] : reps.length ? reps : [meNow];
    const rep = repPool[Math.floor(Math.random() * repPool.length)]!;
    const pool = data.leads.filter((l) => l.owner_member_id === rep.id && l.stage !== "Won" && l.stage !== "Lost");
    let lead: Lead;
    if (!pool.length || Math.random() < 0.3) {
      const phone = `+91${["98", "97", "88", "70"][Math.floor(Math.random() * 4)]}${Math.floor(10000000 + Math.random() * 89999999)}`;
      const names = ["Rohit Bhagat", "Ashwini Gokhale", "Manoj Tiwari", "Sayali Ranade", "Imran Shaikh", "Gauri Apte"];
      lead = await createLead({ name: names[Math.floor(Math.random() * names.length)]!, phone, source: "Inbound call", owner_member_id: rep.id });
    } else lead = pool[Math.floor(Math.random() * pool.length)]!;
    const scenario = Math.floor(Math.random() * SCENARIOS.length);
    const [range0, range1] = SCENARIOS[scenario]!({ name: lead.name, rep: "", biz: "" }).durationRange;
    const [call] = await insert("calls", [
      {
        lead_id: lead.id,
        member_id: rep.id,
        phone: lead.phone,
        direction: "outbound",
        started_at: new Date(Date.now() - 4 * 60000).toISOString(),
        duration_s: Math.round(range0 + Math.random() * (range1 - range0)),
        audio_path: `${orgRef.current!.id}/${crypto.randomUUID()}.opus`,
        status: "uploaded",
        channel: "rep_phone",
        outcome: null,
        error: null,
      },
    ]);
    await insert("activities", [{ lead_id: lead.id, type: "call", ref_id: call!.id, member_id: rep.id, body: null }]);
    await update("members", rep.id, { last_sync_at: nowIso() });
    toast(`Recording uploaded from ${rep.name}'s phone`, { description: `${lead.name} · processing with AI…` });
    await new Promise((r) => setTimeout(r, 1200));
    await processCall(call!, scenario);
  }, [data.leads, reps, createLead, insert, update, processCall]);

  const retryCall = useCallback(
    async (callId: string) => {
      const call = data.calls.find((c) => c.id === callId);
      if (!call) return;
      if (!isDemo) {
        // Production: the worker picks up calls set back to 'uploaded'.
        await update("calls", callId, { status: "uploaded", error: null });
        toast("Re-queued for processing");
        return;
      }
      await processCall(call);
    },
    [data.calls, update, processCall],
  );

  // ---------------- knowledge base / ignore list ----------------
  const saveKb = useCallback(
    async (item: Partial<KnowledgeItem> & { title: string }) => {
      if (item.id) return update("knowledge_base", item.id, item);
      const [row] = await insert("knowledge_base", [item]);
      return row!;
    },
    [insert, update],
  );
  const deleteKb = useCallback((id: string) => remove("knowledge_base", id), [remove]);

  const addIgnore = useCallback(
    async (n: Pick<IgnoreNumber, "phone" | "label" | "scope">) => {
      const phone = normalizePhone(n.phone);
      if (last10(phone).length !== 10) throw new Error("Enter a valid 10-digit number");
      return insert("ignore_numbers", [{ ...n, phone, member_id: n.scope === "personal" ? meRef.current?.id ?? null : null }]);
    },
    [insert],
  );
  const deleteIgnore = useCallback((id: string) => remove("ignore_numbers", id), [remove]);

  // ---------------- team ----------------
  const activeMembers = data.members.filter((m) => m.active).length;
  const pendingInvites = data.invites.filter((i) => !i.accepted_by).length;

  const createInvite = useCallback(
    async (inviteRole: Role) => {
      const seats = orgRef.current!.seats;
      if (activeMembers + pendingInvites >= seats) {
        throw new Error(`All ${seats} paid seats are used (including pending invites). Add seats in Billing first.`);
      }
      const [inv] = await insert("invites", [{ code: randomCode(6), role: inviteRole, created_by: meRef.current!.id, accepted_by: null }]);
      return inv!;
    },
    [insert, activeMembers, pendingInvites],
  );
  const revokeInvite = useCallback((id: string) => remove("invites", id), [remove]);
  const updateMember = useCallback(
    async (id: string, patch: Partial<Member>) => {
      if (patch.active === true) {
        const m = data.members.find((x) => x.id === id);
        if (m && !m.active && activeMembers >= orgRef.current!.seats) throw new Error("No free seats. Add seats in Billing first.");
      }
      return update("members", id, patch);
    },
    [update, data.members, activeMembers],
  );

  // ---------------- org ----------------
  const updateOrg = useCallback(async (patch: Partial<Organization>) => {
    const row = await repo.update("organizations", orgRef.current!.id, patch);
    setOrg(row);
    return row;
  }, []);

  const saveStages = useCallback(
    async (stages: string[], renames: Record<string, string>) => {
      const fallback = stages[0]!;
      for (const l of data.leads) {
        const renamed = renames[l.stage];
        const target = renamed ?? (stages.includes(l.stage) ? l.stage : fallback);
        if (target !== l.stage) await update("leads", l.id, { stage: target });
      }
      await updateOrg({ pipeline_stages: stages });
      toast("Pipeline stages saved");
    },
    [data.leads, update, updateOrg],
  );

  const changePlan = useCallback(
    async (plan: Exclude<Plan, "trial">, billing: "annual" | "monthly", seats: number) => {
      // With Supabase, the billing API (service role) has already updated plan/seats; just reload.
      if (!isDemo) return reload();
      const sub = data.subscriptions[0];
      const renews = new Date();
      if (billing === "annual") renews.setFullYear(renews.getFullYear() + 1);
      else renews.setMonth(renews.getMonth() + 1);
      const patch = { plan, billing, seats, status: "active" as const, renews_at: renews.toISOString(), razorpay_sub_id: isDemo ? `sub_demo_${randomCode(8)}` : sub?.razorpay_sub_id ?? null };
      if (sub) await update("subscriptions", sub.id, patch);
      else await insert("subscriptions", [patch]);
      await updateOrg({ plan, seats });
    },
    [data.subscriptions, update, insert, updateOrg, reload],
  );

  /** After /api/billing/verify succeeds: record the payment (demo) and activate the plan. */
  const recordPayment = useCallback(
    async (r: PaymentReceipt) => {
      if (isDemo) {
        await insert("payments", [{ razorpay_order_id: r.order_id, razorpay_payment_id: r.payment_id, amount_paise: r.amount_paise, currency: "INR", plan: r.plan, billing: r.billing, seats: r.seats, status: r.status, method: r.method, invoice_number: r.invoice_number }]);
      }
      await changePlan(r.plan, r.billing, r.seats);
    },
    [insert, changePlan],
  );

  // ---------------- teams / branches ----------------
  const saveTeam = useCallback(
    async (t: Partial<Team> & { name: string }) => {
      if (t.id) return update("teams", t.id, t);
      const [row] = await insert("teams", [t]);
      return row!;
    },
    [insert, update],
  );
  const deleteTeam = useCallback(
    async (id: string) => {
      for (const m of data.members.filter((m) => m.team_id === id)) await update("members", m.id, { team_id: null });
      await remove("teams", id);
    },
    [data.members, update, remove],
  );

  const exportAllData = useCallback(async () => {
    const transcripts = await repo.list("transcripts", { org_id: orgRef.current!.id });
    downloadFile(`${orgRef.current!.name.replace(/\W+/g, "-")}-data-export.json`, JSON.stringify({ organization: orgRef.current, ...data, transcripts }, null, 2), "application/json");
    await audit("data_export", "Full organization data export (DPDP request)");
  }, [data, audit]);

  const loadAdmin = useCallback(async (): Promise<AdminSnapshot> => {
    const [organizations, members, usage, subscriptions, allCalls] = await Promise.all([
      repo.list("organizations"),
      repo.list("members"),
      repo.list("usage_ledger"),
      repo.list("subscriptions"),
      repo.list("calls", { status: "failed" }),
    ]);
    return { organizations, members, usage, subscriptions, failed: allCalls };
  }, []);

  const resetDemo = useCallback(() => {
    LocalRepo.reset();
    localStorage.removeItem(DEMO_SESSION_KEY);
    window.location.href = "/";
  }, []);

  return {
    status,
    isDemo,
    authUserId,
    org,
    me,
    data,
    role,
    can,
    hasGrowth,
    leads,
    calls,
    tasks,
    reps,
    insightByCall,
    memberById,
    leadById,
    activeMembers,
    pendingInvites,
    // session
    signInDemo,
    signOut,
    createOrganization,
    joinOrganization,
    reload,
    // actions
    createLead,
    updateLead,
    assignLeads,
    deleteLead,
    mergeLeads,
    importLeads,
    exportLeads,
    findLeadByPhone,
    addNote,
    logWhatsApp,
    createTask,
    toggleTask,
    deleteTask,
    editInsightField,
    loadTranscript,
    searchTranscripts,
    simulateCall,
    retryCall,
    saveKb,
    deleteKb,
    addIgnore,
    deleteIgnore,
    createInvite,
    revokeInvite,
    updateMember,
    updateOrg,
    saveStages,
    changePlan,
    recordPayment,
    saveTeam,
    deleteTeam,
    exportAllData,
    loadAdmin,
    resetDemo,
    demoOrgId: DEMO_ORG_ID,
  };
}

export type AppState = ReturnType<typeof useAppState>;
const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const state = useAppState();
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

/** Convenience: an org's lead timeline, newest first. */
export function useLeadTimeline(leadId: string | undefined) {
  const { data } = useApp();
  return useMemo(() => {
    if (!leadId) return [] as Activity[];
    return data.activities.filter((a) => a.lead_id === leadId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [data.activities, leadId]);
}
