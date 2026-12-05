import type { TableMap, TableName } from "../types";
import { addDays, nowIso, uid } from "../utils";
import type { CreateOrgArgs, Filter, JoinOrgArgs, Repo, RpcResult } from "./repo";
import { buildSeed } from "../seed";

const STORAGE_KEY = "vistaleads-demo-db-v1";

type DB = { [K in TableName]: TableMap[K][] };

function emptyDb(): DB {
  return {
    organizations: [],
    members: [],
    leads: [],
    calls: [],
    transcripts: [],
    call_insights: [],
    field_edits: [],
    activities: [],
    tasks: [],
    knowledge_base: [],
    ignore_numbers: [],
    usage_ledger: [],
    subscriptions: [],
    invites: [],
    audit_log: [],
    teams: [],
    payments: [],
  };
}

function matches<T>(row: T, filter?: Filter<T>) {
  if (!filter) return true;
  for (const k in filter) {
    if ((row as Record<string, unknown>)[k] !== (filter as Record<string, unknown>)[k]) return false;
  }
  return true;
}

const clone = <T,>(v: T): T => structuredClone(v);

/** Demo backend: whole DB in localStorage. Simulates a little latency. */
export class LocalRepo implements Repo {
  readonly mode = "demo" as const;
  private _db: DB | null = null;
  private saveTimer: number | undefined;

  /** Seed lazily: the login screen paints instantly; demo data is built on first DB access. */
  private get db(): DB {
    if (this._db) return this._db;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        this._db = { ...emptyDb(), ...JSON.parse(raw) };
        return this._db!;
      } catch {
        /* fall through and reseed */
      }
    }
    this._db = { ...emptyDb(), ...buildSeed() };
    this.persist();
    return this._db!;
  }

  static reset() {
    localStorage.removeItem(STORAGE_KEY);
  }

  private persist() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.db));
      } catch (e) {
        console.warn("Demo DB could not be saved (storage full?)", e);
      }
    }, 150);
  }

  async list<T extends TableName>(table: T, filter?: Filter<TableMap[T]>) {
    return clone((this.db[table] as TableMap[T][]).filter((r) => matches(r, filter)));
  }

  async insert<T extends TableName>(table: T, rows: Partial<TableMap[T]>[]) {
    const now = nowIso();
    const created = rows.map((r) => ({ id: uid(), created_at: now, ...r }) as unknown as TableMap[T]);
    (this.db[table] as TableMap[T][]).push(...clone(created));
    this.persist();
    return created;
  }

  async update<T extends TableName>(table: T, id: string, patch: Partial<TableMap[T]>) {
    const rows = this.db[table] as (TableMap[T] & { id: string })[];
    const idx = rows.findIndex((r) => r.id === id);
    if (idx < 0) throw new Error(`${table} ${id} not found`);
    rows[idx] = { ...rows[idx]!, ...clone(patch) };
    this.persist();
    return clone(rows[idx]!);
  }

  async remove<T extends TableName>(table: T, id: string) {
    const rows = this.db[table] as unknown as { id: string }[];
    (this.db[table] as unknown) = rows.filter((r) => r.id !== id);
    this.persist();
  }

  async search<T extends TableName>(table: T, orgId: string, column: keyof TableMap[T] & string, query: string) {
    const q = query.toLowerCase();
    return clone(
      (this.db[table] as TableMap[T][]).filter(
        (r) =>
          (r as unknown as { org_id: string }).org_id === orgId &&
          String((r as unknown as Record<string, unknown>)[column] ?? "").toLowerCase().includes(q),
      ),
    );
  }

  async createOrganization(args: CreateOrgArgs): Promise<RpcResult> {
    const orgId = uid();
    const memberId = uid();
    const now = nowIso();
    this.db.organizations.push({
      id: orgId,
      name: args.org_name,
      industry: args.industry,
      plan: "trial",
      seats: 3,
      language: "mr",
      timezone: "Asia/Kolkata",
      virtual_number: null,
      pipeline_stages: ["New", "Contacted", "Interested", "Visit/Demo", "Won", "Lost"],
      retention_days: 90,
      digest_hour: 20,
      digest_email: args.email ?? null,
      receptionist_enabled: false,
      receptionist_minutes_included: 800,
      trial_ends_at: addDays(new Date(), 14).toISOString(),
      created_at: now,
    });
    this.db.members.push({
      id: memberId,
      org_id: orgId,
      user_id: null,
      name: args.member_name,
      role: "owner",
      phone: args.phone,
      email: args.email ?? null,
      device_id: null,
      device_model: null,
      last_sync_at: null,
      active: true,
      is_platform_admin: false,
      created_at: now,
    });
    this.db.subscriptions.push({
      id: uid(),
      org_id: orgId,
      razorpay_sub_id: null,
      plan: "trial",
      billing: "annual",
      seats: 3,
      status: "trialing",
      renews_at: addDays(new Date(), 14).toISOString(),
      created_at: now,
    });
    this.persist();
    return { org_id: orgId, member_id: memberId };
  }

  async joinOrganization(args: JoinOrgArgs): Promise<RpcResult> {
    const invite = this.db.invites.find((i) => i.code.toUpperCase() === args.code.trim().toUpperCase() && !i.accepted_by);
    if (!invite) throw new Error("Invalid or already used invite code");
    const org = this.db.organizations.find((o) => o.id === invite.org_id)!;
    const activeCount = this.db.members.filter((m) => m.org_id === org.id && m.active).length;
    if (activeCount >= org.seats) throw new Error(`All ${org.seats} paid seats are in use. Ask the owner to add seats.`);
    const memberId = uid();
    this.db.members.push({
      id: memberId,
      org_id: org.id,
      user_id: null,
      name: args.member_name,
      role: invite.role,
      phone: args.phone,
      email: null,
      device_id: null,
      device_model: null,
      last_sync_at: null,
      active: true,
      is_platform_admin: false,
      created_at: nowIso(),
    });
    invite.accepted_by = memberId;
    this.persist();
    return { org_id: org.id, member_id: memberId };
  }
}
