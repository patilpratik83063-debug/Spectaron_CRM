import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TableMap, TableName } from "../types";
import type { CreateOrgArgs, Filter, JoinOrgArgs, Repo, RpcResult } from "./repo";

const PAGE = 1000;

export class SupabaseRepo implements Repo {
  readonly mode = "supabase" as const;
  readonly client: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    });
  }

  async list<T extends TableName>(table: T, filter?: Filter<TableMap[T]>) {
    const out: TableMap[T][] = [];
    for (let from = 0; ; from += PAGE) {
      let q = this.client.from(table).select("*").range(from, from + PAGE - 1);
      if (filter && Object.keys(filter).length) q = q.match(filter as Record<string, unknown>);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...((data ?? []) as TableMap[T][]));
      if (!data || data.length < PAGE) break;
    }
    return out;
  }

  async insert<T extends TableName>(table: T, rows: Partial<TableMap[T]>[]) {
    const { data, error } = await this.client.from(table).insert(rows as never).select("*");
    if (error) throw error;
    return (data ?? []) as TableMap[T][];
  }

  async update<T extends TableName>(table: T, id: string, patch: Partial<TableMap[T]>) {
    const { data, error } = await this.client.from(table).update(patch as never).eq("id", id).select("*").single();
    if (error) throw error;
    return data as TableMap[T];
  }

  async remove<T extends TableName>(table: T, id: string) {
    const { error } = await this.client.from(table).delete().eq("id", id);
    if (error) throw error;
  }

  async search<T extends TableName>(table: T, orgId: string, column: keyof TableMap[T] & string, query: string) {
    const { data, error } = await this.client
      .from(table)
      .select("*")
      .eq("org_id", orgId)
      .ilike(column, `%${query.replace(/[%_]/g, "")}%`)
      .limit(200);
    if (error) throw error;
    return (data ?? []) as TableMap[T][];
  }

  async createOrganization(args: CreateOrgArgs): Promise<RpcResult> {
    const { data, error } = await this.client.rpc("create_organization", {
      p_org_name: args.org_name,
      p_industry: args.industry,
      p_member_name: args.member_name,
      p_phone: args.phone,
      p_email: args.email ?? null,
    });
    if (error) throw error;
    return data as RpcResult;
  }

  async joinOrganization(args: JoinOrgArgs): Promise<RpcResult> {
    const { data, error } = await this.client.rpc("join_organization", {
      p_code: args.code,
      p_member_name: args.member_name,
      p_phone: args.phone,
    });
    if (error) throw error;
    return data as RpcResult;
  }
}
