// Domain types — mirror supabase/migrations/0001_schema.sql

export type Role = "owner" | "manager" | "rep";
export type Temperature = "hot" | "warm" | "cold";
export type Sentiment = "positive" | "neutral" | "negative";
export type Plan = "trial" | "starter" | "growth" | "enterprise";
export type CallStatus = "uploaded" | "processing" | "done" | "failed" | "no_recording";
export type CallChannel = "rep_phone" | "ai_receptionist";
export type CallDirection = "inbound" | "outbound";
export type CallOutcome = "interested" | "not_interested" | "call_back" | "no_answer";
export type ActivityType = "call" | "note" | "whatsapp_in" | "whatsapp_out" | "stage_change" | "assignment";
export type TaskType = "follow_up" | "call_back" | "visit" | "other";
export type KbKind = "product" | "offer" | "faq" | "info";
export type LanguageCode = "mr" | "hi" | "en" | "hinglish";

export interface Organization {
  id: string;
  name: string;
  industry: string;
  plan: Plan;
  seats: number;
  language: LanguageCode;
  timezone: string;
  virtual_number: string | null;
  pipeline_stages: string[];
  retention_days: number;
  digest_hour: number;
  digest_email: string | null;
  receptionist_enabled: boolean;
  receptionist_minutes_included: number;
  trial_ends_at: string;
  gstin?: string | null;
  billing_name?: string | null;
  billing_address?: string | null;
  billing_state?: string | null;
  created_at: string;
}

export interface Team {
  id: string;
  org_id: string;
  name: string;
  city: string | null;
  manager_member_id: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  org_id: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  amount_paise: number;
  currency: string;
  plan: Plan;
  billing: "annual" | "monthly";
  seats: number;
  status: string;
  method: string | null;
  invoice_number: string | null;
  created_at: string;
}

export interface Member {
  id: string;
  org_id: string;
  user_id: string | null;
  name: string;
  role: Role;
  phone: string;
  email: string | null;
  device_id: string | null;
  device_model: string | null;
  last_sync_at: string | null;
  active: boolean;
  is_platform_admin: boolean;
  team_id?: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  org_id: string;
  phone: string;
  name: string;
  source: string;
  stage: string;
  temperature: Temperature | null;
  owner_member_id: string | null;
  next_follow_up_at: string | null;
  need: string | null;
  budget: string | null;
  city: string | null;
  created_at: string;
  updated_at: string;
}

export interface Call {
  id: string;
  org_id: string;
  lead_id: string | null;
  member_id: string | null;
  phone: string;
  direction: CallDirection;
  started_at: string;
  duration_s: number;
  audio_path: string | null;
  status: CallStatus;
  channel: CallChannel;
  outcome: CallOutcome | null;
  error: string | null;
  created_at: string;
}

export interface Transcript {
  id: string;
  call_id: string;
  org_id: string;
  text: string;
  language: LanguageCode;
  asr_model: string;
  audio_seconds: number;
}

export interface CallInsight {
  id: string;
  call_id: string;
  org_id: string;
  customer_name: string | null;
  need: string | null;
  budget: string | null;
  next_step: string | null;
  follow_up_date: string | null;
  temperature: Temperature | null;
  sentiment: Sentiment | null;
  doubts: string[];
  objections: string[];
  summary: string;
  suggested_message: string | null;
  coaching_tip: string | null;
  llm_tokens: number;
}

export interface FieldEdit {
  id: string;
  org_id: string;
  call_id: string;
  field: string;
  ai_value: string | null;
  human_value: string | null;
  edited_by: string;
  created_at: string;
}

export interface Activity {
  id: string;
  org_id: string;
  lead_id: string;
  type: ActivityType;
  ref_id: string | null;
  body: string | null;
  member_id: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  org_id: string;
  lead_id: string | null;
  assignee_id: string | null;
  title: string;
  type: TaskType;
  due_at: string;
  done_at: string | null;
  created_at: string;
}

export interface KnowledgeItem {
  id: string;
  org_id: string;
  kind: KbKind;
  title: string;
  body: string;
  price_min: number | null;
  price_max: number | null;
  link: string | null;
  created_at: string;
}

export interface IgnoreNumber {
  id: string;
  org_id: string;
  phone: string;
  label: string | null;
  scope: "personal" | "do_not_answer";
  member_id: string | null;
  created_at: string;
}

export interface UsageEntry {
  id: string;
  org_id: string;
  period: string; // YYYY-MM
  kind: "asr_seconds" | "llm_tokens" | "agent_minutes" | "telephony_minutes";
  quantity: number;
  cost_inr: number;
  call_id: string | null;
  created_at: string;
}

export interface Subscription {
  id: string;
  org_id: string;
  razorpay_sub_id: string | null;
  plan: Plan;
  billing: "annual" | "monthly";
  seats: number;
  status: "trialing" | "active" | "past_due" | "cancelled";
  renews_at: string | null;
  created_at: string;
}

export interface Invite {
  id: string;
  org_id: string;
  code: string;
  role: Role;
  created_by: string | null;
  accepted_by: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  org_id: string;
  actor_id: string | null;
  action: "export" | "delete" | "merge" | "import" | "data_export";
  detail: string;
  created_at: string;
}

export interface TableMap {
  organizations: Organization;
  members: Member;
  leads: Lead;
  calls: Call;
  transcripts: Transcript;
  call_insights: CallInsight;
  field_edits: FieldEdit;
  activities: Activity;
  tasks: Task;
  knowledge_base: KnowledgeItem;
  ignore_numbers: IgnoreNumber;
  usage_ledger: UsageEntry;
  subscriptions: Subscription;
  invites: Invite;
  audit_log: AuditEntry;
  teams: Team;
  payments: Payment;
}

export type TableName = keyof TableMap;

/** The 10 AI-extracted fields the PRD tracks for accuracy. */
export const INSIGHT_FIELDS = [
  "customer_name",
  "need",
  "budget",
  "next_step",
  "follow_up_date",
  "temperature",
  "sentiment",
  "summary",
  "suggested_message",
  "coaching_tip",
] as const;
export type InsightField = (typeof INSIGHT_FIELDS)[number];
